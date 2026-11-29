#include "CategoryChannel.h"

#include <filesystem>
#include <iostream>

#include "util/Base16.h"
#include "util/FileStream.h"

namespace zormid::chat {
	CategoryChannel::CategoryChannel(const ChannelID& id) : Channel(id, ChannelType::CATEGORY) {
		if (needsNewSave()) {
			return;
		}
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		std::filesystem::create_directories(CHANNELS_DIR + hash.substr(0, 2));
		const std::string file = CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2);
		util::IFileStream fileStream(file + ".subchannels.dat");
		uint32_t count;
		fileStream >> count;
		mSubchannels.reserve(count);
		for (uint32_t i = 0; i < count; i++) {
			mSubchannels.emplace_back(fileStream.readChannelID());
		}
	}

	CategoryChannel::~CategoryChannel() {
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		std::filesystem::create_directories(CHANNELS_DIR + hash.substr(0, 2));
		const std::string file = CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2);
		util::OFileStream fileStream(file + ".subchannels.dat");
		fileStream << static_cast<uint32_t>(mSubchannels.size());
		for (const ChannelID& mSubchannel: mSubchannels) {
			fileStream << mSubchannel;
		}
	}

	void CategoryChannel::deleteChannel_() {
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		const std::string dir = hash.substr(0, 2);
		const std::string file = CHANNELS_DIR + dir + "/" + hash.substr(2);
		std::filesystem::remove(file + ".subchannels.dat");
	}

	void CategoryChannel::createNewSave_() {
		const std::string hash = util::base16::encode(static_cast<const char*>(getID()), 20);
		std::filesystem::create_directories(CHANNELS_DIR + hash.substr(0, 2));
		const std::string file = CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2);
		util::OFileStream fileStream(file + ".subchannels.dat");
		fileStream << 0u;
	}
}
