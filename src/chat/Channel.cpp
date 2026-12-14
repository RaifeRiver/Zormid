#include "Channel.h"

#include <algorithm>
#include <cstring>
#include <filesystem>
#include <iostream>
#include <random>

#include "CategoryChannel.h"
#include "TextChannel.h"
#include "VoiceChannel.h"
#include "util/Base16.h"
#include "util/FileStream.h"

namespace zormid::chat {
	ChannelID::ChannelID() {
		std::string hash;
		do {
			std::random_device randomDevice;
			for (char& c : mID) {
				c = static_cast<char>(randomDevice());
			}
			hash = util::base16::encode(mID, 20);
		}
		while (std::filesystem::exists(CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2) + ".dat"));
	}

	ChannelID::ChannelID(const char* id) {
		memcpy(mID, id, 20);
	}

	void Channel::create() {
		if (mNeedsNewSave) {
			createNewSave_();
			mNeedsNewSave = false;
		}
	}

	void Channel::setName(const std::string& name) {
		mName = name;
		const std::string hash = util::base16::encode(static_cast<const char*>(mID), 20);
		util::OFileStream fileStream(CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2) + ".dat");
		fileStream.write(CHANNEL_FILE_HEADER.c_str(), CHANNEL_FILE_HEADER.size());
		fileStream << CHANNEL_FILE_VERSION;
		fileStream << static_cast<uint32_t>(mType);
		fileStream << mName;
		fileStream << mParent.has_value();
		if (mParent) {
			fileStream << *mParent;
		}
	}

	void Channel::addUser(const ChannelUser& user) {
		mUsers.push_back(user);
		writeUserFile();
	}

	void Channel::removeUser(const user::manager::UserID& id) {
		const size_t index = std::ranges::find_if(mUsers.begin(), mUsers.end(), [&](const ChannelUser& user) {
			return user.id == id;
		}) - mUsers.begin();
		if (index != mUsers.size() - 1) {
			mUsers[index] = mUsers.back();
		}
		mUsers.pop_back();
		writeUserFile();
	}

	void Channel::setUserRoles(const user::manager::UserID& userID, const std::vector<RoleID>& roles) {
		std::ranges::find_if(mUsers, [&](const ChannelUser& user) {
			return user.id == userID;
		})->roles = roles;
		writeUserFile();
	}

	void Channel::addUserRole(const user::manager::UserID& userID, const RoleID roleID) {
		if (const auto userRolesIt = std::ranges::find_if(mUsers, [&](const ChannelUser& channelUser) {
			return channelUser.id == userID;
		}); userRolesIt != mUsers.end() && std::ranges::find_if(userRolesIt->roles, [&](const RoleID& id) {
			return id == roleID;
		}) == userRolesIt->roles.end()) {
			userRolesIt->roles.push_back(roleID);
		}
	}

	void Channel::removeUserRole(const user::manager::UserID& userID, const RoleID roleID) {
		std::erase_if(std::ranges::find_if(mUsers, [&](const ChannelUser& channelUser) {
			return channelUser.id == userID;
		})->roles, [&](const RoleID& id) {
			return roleID == id;
		});
	}

	void Channel::setParent(const std::optional<ChannelID>& parent) {
		mParent = parent;
		const std::string hash = util::base16::encode(static_cast<const char*>(mID), 20);
		util::OFileStream fileStream(CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2) + ".dat");
		fileStream.write(CHANNEL_FILE_HEADER.c_str(), CHANNEL_FILE_HEADER.size());
		fileStream << CHANNEL_FILE_VERSION;
		fileStream << static_cast<uint32_t>(mType);
		fileStream << mName;
		fileStream << mParent.has_value();
		if (mParent) {
			fileStream << *mParent;
		}
	}

	const Role& Channel::createRole(const std::string& name, util::Colour colour) {
		RoleID id;
		while (std::ranges::find_if(mRoles, [&](const Role& role) {
			return role.id == id;
		}) != mRoles.end()) {
			id = RoleID();
		}
		Role role = {.id = id, .name = name, .colour = colour};
		mRoles.push_back(role);
		const std::string hash = util::base16::encode(static_cast<const char*>(mID), 20);
		util::OFileStream roleFileStream(CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2) + ".roles.dat", true);
		roleFileStream << static_cast<uint32_t>(mRoles.size());
		roleFileStream.seekEnd();
		roleFileStream << id;
		roleFileStream << name;
		roleFileStream << colour;
		return mRoles.back();
	}

	void Channel::editRole(const Role& role) {
		const auto roleIt = std::ranges::find_if(mRoles, [&](const Role& r) {
			return r.id == role.id;
		});
		*roleIt = role;
		writeRoleFile();
	}

	void Channel::deleteRole(const RoleID& roleID) {
		std::erase_if(mRoles, [&](const Role& r) {
			return r.id == roleID;
		});
		for (auto& [id, roles] : mUsers) {
			std::erase_if(roles, [&](const RoleID& r) {
				return r == roleID;
			});
		}
		writeUserFile();
		writeRoleFile();
	}

	void Channel::reorderRoles(const std::vector<RoleID>& roles) {
		std::ranges::sort(mRoles, [&](const Role& a, const Role& b) {
			const uint32_t aIndex = std::ranges::find(roles, a.id) - roles.begin();
			const uint32_t bIndex = std::ranges::find(roles, b.id) - roles.begin();
			return aIndex < bIndex;
		});
		writeRoleFile();
	}

	void Channel::save() {
		save_();
	}

	void Channel::deleteChannel() {
		mUsers.clear();
		const std::string hash = util::base16::encode(static_cast<const char*>(mID), 20);
		const std::string file = CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2);
		std::filesystem::remove(file + ".dat");
		std::filesystem::remove(file + ".users.dat");
		std::filesystem::remove(file + ".roles.dat");
		deleteChannel_();
	}

	Channel::Channel(const ChannelID& id, const ChannelType type) : mID(id), mType(type) {
		const std::string hash = util::base16::encode(static_cast<const char*>(id), 20);
		const std::string dir = hash.substr(0, 2);
		if (!std::filesystem::exists(CHANNELS_DIR + dir)) {
			createNewSave();
			return;
		}
		const std::string file = CHANNELS_DIR + dir + "/" + hash.substr(2);
		if (!std::filesystem::exists(file + ".dat")) {
			createNewSave();
			return;
		}
		auto fileStream = std::make_unique<util::IFileStream>(file + ".dat");
		char header[CHANNEL_FILE_HEADER.size() + 1];
		header[CHANNEL_FILE_HEADER.size()] = '\0';
		if (const uint32_t read = fileStream->read(header, CHANNEL_FILE_HEADER.size()); read != CHANNEL_FILE_HEADER.size() || header != CHANNEL_FILE_HEADER) {
			int32_t attempt = -1;
			while (std::filesystem::exists(file + ".dat." + std::to_string(++attempt))) {}
			std::filesystem::rename(file + ".dat", file + ".dat." + std::to_string(attempt));
			std::cerr << "Invalid channel file for channel " << hash << std::endl;
			createNewSave();
			return;
		}
		uint32_t version;
		*fileStream >> version;
		if (version > CHANNEL_FILE_VERSION) {
			int32_t attempt = -1;
			while (std::filesystem::exists(file + ".dat." + std::to_string(++attempt))) {}
			std::filesystem::rename(file + ".dat", file + ".dat." + std::to_string(attempt));
			std::cerr << "Unsupported channel file version for channel " << hash << std::endl;
			createNewSave();
			return;
		}
		if (version < 3) {
			fileStream = nullptr;
			if (!migrateChannelFile(file)) {
				std::cerr << "Failed to migrate channel file for channel " << hash << std::endl;
				createNewSave();
				return;
			}
			fileStream = std::make_unique<util::IFileStream>(file + ".dat");
			fileStream->read(nullptr, CHANNEL_FILE_HEADER.size() + 4);
		}
		*fileStream >> reinterpret_cast<uint32_t&>(mType);
		if (mType != type) {
			throw std::runtime_error("Invalid channel type");
		}
		*fileStream >> mName;
		if (version > 3) {
			bool hasParent;
			*fileStream >> hasParent;
			if (hasParent) {
				mParent = fileStream->readChannelID();
			}
		}
		if (!mParent) {
			util::IFileStream userFileStream(file + ".users.dat");
			uint32_t userCount;
			userFileStream >> userCount;
			mUsers.reserve(userCount);
			for (uint32_t i = 0; i < userCount; i++) {
				char userIDChars[user::manager::USER_ID_SIZE];
				userFileStream.read(userIDChars, user::manager::USER_ID_SIZE);
				std::vector<RoleID> roles;
				if (version > 5) {
					uint32_t roleCount;
					userFileStream >> roleCount;
					roles.reserve(roleCount);
					for (uint32_t j = 0; j < roleCount; j++) {
						roles.push_back(userFileStream.readRoleID());
					}
				}
				else if (version > 4) {
					bool hasRole;
					userFileStream >> hasRole;
					if (hasRole) {
						roles.push_back(userFileStream.readRoleID());
					}
				}
				mUsers.emplace_back(user::manager::UserID(userIDChars), roles);
			}
		}
		if (version < 5) {
			if (mParent) {
				std::filesystem::remove(file + ".users.dat");
			}
			else {
				writeUserFile();
			}
		}
		else {
			util::IFileStream roleFileStream(file + ".roles.dat");
			uint32_t roleCount;
			roleFileStream >> roleCount;
			for (uint32_t i = 0; i < roleCount; i++) {
				char idChars[8];
				roleFileStream.read(idChars, 8);
				std::string name;
				roleFileStream >> name;
				util::Colour colour;
				roleFileStream >> colour;
				mRoles.emplace_back(RoleID(idChars), name, colour);
			}
		}
		if (version < 6) {
			writeUserFile();
		}
		if (version < CHANNEL_FILE_VERSION) {
			util::OFileStream outFileStream(file + ".dat", true);
			outFileStream.seek(CHANNEL_FILE_HEADER.size());
			outFileStream << CHANNEL_FILE_VERSION;
		}
	}

	void Channel::load_() {}

	void Channel::save_() {}

	void Channel::deleteChannel_() {}

	void Channel::createNewSave_() {}

	void Channel::createNewSave() {
		const std::string hash = util::base16::encode(static_cast<const char*>(mID), 20);
		std::filesystem::create_directories(CHANNELS_DIR + hash.substr(0, 2));
		const std::string file = CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2);
		util::OFileStream fileStream(file + ".dat");
		fileStream.write(CHANNEL_FILE_HEADER.c_str(), CHANNEL_FILE_HEADER.size());
		fileStream << CHANNEL_FILE_VERSION;
		fileStream << static_cast<uint32_t>(mType);
		fileStream << mName;
		fileStream << mParent.has_value();
		if (mParent) {
			fileStream << *mParent;
		}
		else {
			util::OFileStream userFileStream(file + ".users.dat");
			userFileStream << 0u;
			util::OFileStream roleFileStream(file + ".roles.dat");
			roleFileStream << 0u;
		}
		mNeedsNewSave = true;
	}

	void Channel::writeUserFile() {
		const std::string hash = util::base16::encode(static_cast<const char*>(mID), 20);
		util::OFileStream userFileStream(CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2) + ".users.dat");
		userFileStream << static_cast<uint32_t>(mUsers.size());
		for (auto& [id, roles]: mUsers) {
			userFileStream << id;
			userFileStream << static_cast<uint32_t>(roles.size());
			for (const RoleID& roleID: roles) {
				userFileStream << roleID;
			}
		}
	}

	void Channel::writeRoleFile() {
		const std::string hash = util::base16::encode(static_cast<const char*>(mID), 20);
		util::OFileStream roleFileStream(CHANNELS_DIR + hash.substr(0, 2) + "/" + hash.substr(2) + ".roles.dat");
		roleFileStream << static_cast<uint32_t>(mRoles.size());
		for (const auto& [id, name, colour]: mRoles) {
			roleFileStream << id;
			roleFileStream << name;
			roleFileStream << colour;
		}
	}

	std::unique_ptr<Channel> loadChannel(ChannelID id) {
		const std::string hash = util::base16::encode(static_cast<const char*>(id), 20);
		const std::string dir = hash.substr(0, 2);
		if (!std::filesystem::exists(CHANNELS_DIR + dir)) {
			return nullptr;
		}
		const std::string file = CHANNELS_DIR + dir + "/" + hash.substr(2);
		if (!std::filesystem::exists(file + ".dat")) {
			return nullptr;
		}
		ChannelType type;
		{
			util::IFileStream fileStream(file + ".dat");
			fileStream.seek(CHANNEL_FILE_HEADER.size() + 4);
			fileStream >> reinterpret_cast<uint32_t&>(type);
		}
		switch (type) {
			case ChannelType::TEXT:
				return std::make_unique<TextChannel>(id);
			case ChannelType::VOICE:
				return std::make_unique<VoiceChannel>(id);
			case ChannelType::CATEGORY:
				return std::make_unique<CategoryChannel>(id);
			default:
				return nullptr;
		}
	}

	bool migrateChannelFile(const std::string& file) {
		util::IFileStream fileStream(file + ".dat");
		char header[CHANNEL_FILE_HEADER.size() + 1];
		header[CHANNEL_FILE_HEADER.size()] = '\0';
		if (const uint32_t read = fileStream.read(header, CHANNEL_FILE_HEADER.size()); read != CHANNEL_FILE_HEADER.size() || header != CHANNEL_FILE_HEADER) {
			int32_t attempt = -1;
			while (std::filesystem::exists(file + ".dat." + std::to_string(++attempt))) {}
			std::filesystem::rename(file + ".dat", file + ".dat." + std::to_string(attempt));
			std::cerr << "Invalid channel file " << file << std::endl;
			return false;
		}
		uint32_t version;
		fileStream >> version;
		if (version > CHANNEL_FILE_VERSION) {
			int32_t attempt = -1;
			while (std::filesystem::exists(file + ".dat." + std::to_string(++attempt))) {}
			std::filesystem::rename(file + ".dat", file + ".dat." + std::to_string(attempt));
			std::cerr << "Unsupported channel file " << file << std::endl;
			return false;
		}
		if (version < 3) {
			std::cerr << "Channel file too old " << file << std::endl;
			return false;
		}
		bool migrated = false;
		return migrated;
	}

	uint32_t migrateAllChannels() {
		uint32_t count = 0;
		for (const std::filesystem::directory_entry& channelFolder : std::filesystem::directory_iterator(CHANNELS_DIR)) {
			if (channelFolder.is_directory()) {
				for (const std::filesystem::directory_entry& channelFile : std::filesystem::directory_iterator(channelFolder.path())) {
					if (std::string path = channelFile.path().string(); channelFile.is_regular_file() && path.ends_with(".dat")) {
						count += migrateChannelFile(path.substr(0, path.size() - 4));
					}
				}
			}
		}
		return count;
	}
}

std::size_t std::hash<zormid::chat::ChannelID>::operator()(const zormid::chat::ChannelID& id) const noexcept {
	return std::hash<std::string_view>{}(std::string_view(static_cast<const char*>(id), 20));
}
