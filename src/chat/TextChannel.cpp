#include "TextChannel.h"

#include <filesystem>
#include <iostream>

#include "Message.h"
#include "user/User.h"
#include "util/Base16.h"
#include "util/FileStream.h"

namespace zormid::chat {
	TextChannel::TextChannel(const ChannelID& id) : Channel(id, ChannelType::TEXT) {
		if (needsNewSave()) {
			return;
		}
		const std::string hash = util::base16::encode(static_cast<const char*>(id), 20);
		const std::string dir = hash.substr(0, 2);
		const std::string file = CHANNELS_DIR + dir + "/" + hash.substr(2);
		auto messageInfoFileStream = std::make_unique<util::IFileStream>(file + ".message_info.new.dat");
		if (!messageInfoFileStream->isOpen()) {
			util::IFileStream legacyMessageInfoFileStream(file + ".message_info.dat");
			uint32_t messageCount;
			legacyMessageInfoFileStream >> messageCount;
			util::OFileStream messageInfoOutFileStream(file + ".message_info.new.dat");
			messageInfoOutFileStream << 0u;
			messageInfoOutFileStream << messageCount;
			for (uint32_t i = 0; i < messageCount; i++) {
				messageInfoOutFileStream << legacyMessageInfoFileStream.readUserID();
				uint32_t pos;
				legacyMessageInfoFileStream >> pos;
				messageInfoOutFileStream << pos;
				int64_t timestamp;
				legacyMessageInfoFileStream >> timestamp;
				messageInfoOutFileStream << timestamp;
				messageInfoOutFileStream << UINT32_MAX;
			}
			std::filesystem::remove(file + ".message_info.dat");
			messageInfoFileStream = std::make_unique<util::IFileStream>(file + ".message_info.new.dat");
		}
		uint32_t version;
		*messageInfoFileStream >> version;
		if (version > MESSAGE_INFO_FILE_VERSION) {
			int32_t attempt = -1;
			while (std::filesystem::exists(file + ".message_info.new.dat." + std::to_string(++attempt))) {}
			std::filesystem::rename(file + ".message_info.new.dat", file + ".message_info.new.dat." + std::to_string(attempt));
			std::cerr << "Invalid message info file for channel " << hash << std::endl;
			util::OFileStream messageInfoOutFileStream(file + ".message_info.new.dat");
			messageInfoOutFileStream << MESSAGE_INFO_FILE_VERSION;
			messageInfoOutFileStream << 0u;
			return;
		}
		*messageInfoFileStream >> mMessageCount;
	}

	uint32_t TextChannel::send(const Message& message) {
		uint32_t index = mMessageCount++;
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		const std::string file = CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2);
		util::OFileStream messageInfoFileStream(file + ".message_info.new.dat", true);
		messageInfoFileStream.seek(4);
		messageInfoFileStream << mMessageCount;
		messageInfoFileStream.seekEnd();
		util::OFileStream messageFileStream(file + ".messages.dat", true);
		messageFileStream.seekEnd();
		messageInfoFileStream << message.fromID;
		messageInfoFileStream << messageFileStream.getPosition();
		messageInfoFileStream << message.timestamp;
		messageInfoFileStream << message.replyIndex;
		messageFileStream << message.content;
		return index;
	}

	void TextChannel::edit(uint32_t index, const std::string& content) const {
		if (index >= mMessageCount) {
			return;
		}
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		const std::string file = CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2);
		util::OFileStream messageInfoFileStream(file + ".message_info.new.dat", true);
		messageInfoFileStream.seek(index * (16 + user::manager::USER_ID_SIZE) + 8 + user::manager::USER_ID_SIZE);
		util::OFileStream messageFileStream(file + ".messages.dat", true);
		messageFileStream.seekEnd();
		messageInfoFileStream << messageFileStream.getPosition();
		messageFileStream << content;
	}

	std::vector<Message> TextChannel::getMessages(uint32_t startIndex, uint32_t count) const {
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		const std::string file = CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2);
		util::IFileStream messageInfoFileStream(file + ".message_info.new.dat");
		util::IFileStream messageFileStream(file + ".messages.dat");
		messageInfoFileStream.seek(startIndex * (16 + user::manager::USER_ID_SIZE) + 8);
		std::vector<Message> messages;
		messages.reserve(count);
		for (uint32_t i = 0; i < count; i++) {
			user::manager::UserID fromID = messageInfoFileStream.readUserID();
			uint32_t pos;
			messageInfoFileStream >> pos;
			int64_t timestamp;
			messageInfoFileStream >> timestamp;
			uint32_t replyIndex;
			messageInfoFileStream >> replyIndex;
			messageFileStream.seek(pos);
			std::string content;
			messageFileStream >> content;
			messages.push_back({.content = content, .from = user::manager::loadUser(fromID).getUsername(), .fromID = fromID, .channelID = getID(), .timestamp = timestamp, .replyIndex = replyIndex});
			user::manager::unloadUser(fromID);
		}
		return messages;
	}

	void TextChannel::deleteChannel_() {
		mMessageCount = 0;
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		const std::string dir = hash.substr(0, 2);
		const std::string file = CHANNELS_DIR + dir + "/" + hash.substr(2);
		std::filesystem::remove(file + ".message_info.new.dat");
		std::filesystem::remove(file + ".messages.dat");
	}

	void TextChannel::createNewSave_() {
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		const std::string dir = hash.substr(0, 2);
		const std::string file = CHANNELS_DIR + dir + "/" + hash.substr(2);
		util::OFileStream messageInfoFileStream(file + ".message_info.new.dat");
		messageInfoFileStream << MESSAGE_INFO_FILE_VERSION;
		messageInfoFileStream << 0u;
		util::OFileStream messageFileStream(file + ".messages.dat");
	}
}
