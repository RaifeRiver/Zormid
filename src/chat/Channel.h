#pragma once

#include <memory>
#include <vector>

#include "Role.h"
#include "user/UserManager.h"
#include "util/Colour.h"

namespace zormid::chat {
	const std::string CHANNELS_DIR = "../data/channels/";
	constexpr std::string CHANNEL_FILE_HEADER = "ZORMCHAN";
	constexpr uint32_t CHANNEL_FILE_VERSION = 6;

	struct ChannelID {
		ChannelID();

		explicit ChannelID(const char* id);

		explicit operator const char*() const {
			return mID;
		}

		bool operator==(const ChannelID& other) const = default;

	private:
		char mID[20] = {};
	};

	enum class ChannelType : uint32_t {
		TEXT = 0,
		VOICE = 1,
		CATEGORY = 2
	};

	struct ChannelUser {
		user::manager::UserID id;
		std::vector<RoleID> roles;
	};

	class Channel {
	public:
		void create();

		[[nodiscard]] ChannelID getID() const {
			return mID;
		}

		[[nodiscard]] ChannelType getType() const {
			return mType;
		}

		[[nodiscard]] std::string& getName() {
			return mName;
		}

		void setName(const std::string& name);

		void addUser(const ChannelUser& user);

		void removeUser(const user::manager::UserID& id);

		void setUserRoles(const user::manager::UserID& user, const std::vector<RoleID>& roles);

		void addUserRole(const user::manager::UserID& userID, RoleID roleID);

		void removeUserRole(const user::manager::UserID& userID, RoleID roleID);

		[[nodiscard]] const std::vector<ChannelUser>& getUsers() const {
			return mUsers;
		}

		[[nodiscard]] const std::optional<ChannelID>& getParent() const {
			return mParent;
		}

		[[nodiscard]] bool needsNewSave() const {
			return mNeedsNewSave;
		}

		void setParent(const std::optional<ChannelID>& parent);

		[[nodiscard]] bool isRoot() const {
			return !mParent.has_value();
		}

		[[nodiscard]] const std::vector<Role>& getRoles() const {
			return mRoles;
		}

		const Role& createRole(const std::string& name, util::Colour colour);

		void editRole(const Role& role);

		void deleteRole(const RoleID& roleID);

		void reorderRoles(const std::vector<RoleID>& roles);

		void save();

		void deleteChannel();

		virtual ~Channel() = default;

	protected:
		explicit Channel(const ChannelID& id, ChannelType type);

		virtual void load_();

		virtual void save_();

		virtual void deleteChannel_();

		virtual void createNewSave_();

	private:
		bool mNeedsNewSave = false;
		ChannelID mID;
		ChannelType mType;
		std::string mName;
		std::vector<ChannelUser> mUsers;
		std::vector<Role> mRoles;
		std::optional<ChannelID> mParent;

		void createNewSave();

		void writeUserFile();

		void writeRoleFile();
	};

	std::unique_ptr<Channel> loadChannel(ChannelID id);

	bool migrateChannelFile(const std::string& file);

	uint32_t migrateAllChannels();
}

template <> struct std::hash<zormid::chat::ChannelID> {
	size_t operator()(const zormid::chat::ChannelID& id) const noexcept;
};