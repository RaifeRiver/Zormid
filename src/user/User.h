#pragma once

#include <cstdint>
#include <vector>

#include "UserManager.h"
#include "chat/TextChannel.h"
#include "net/http/WebSocket.h"

namespace zormid::user {
	constexpr std::string USER_FILE_HEADER = "ZORMUSER";
	constexpr uint32_t USER_FILE_VERSION = 5;

	struct Session {
		explicit Session(const char* id, std::string userAgent);

		explicit operator const char*() const {
			return mID;
		}

		[[nodiscard]] std::string getUserAgent() const {
			return mUserAgent;
		}

		void setUserAgent(const std::string& userAgent);

	private:
		char mID[16] = {};
		std::string mUserAgent;
	};

	struct UserChannel {
		chat::ChannelID id;
		uint32_t lastMessage = UINT32_MAX;
	};

	struct Subscription {
		std::string endpoint;
		std::string p256dhKey;
		std::string authKey;
		std::string origin;
	};

	class User {
	public:
		explicit User(const manager::UserID& id);

		const Session& startSession(const std::string& userAgent);

		[[nodiscard]] const manager::UserID& getID() const {
			return mID;
		}

		[[nodiscard]] char* getPasswordSalt() {
			return mPasswordSalt;
		}

		void setPasswordSalt(const char* salt);

		[[nodiscard]] char* getPasswordDigest() {
			return mPasswordDigest;
		}

		void setPasswordDigest(const char* digest);

		[[nodiscard]] std::vector<Session>& getSessions() {
			return mSessions;
		}

		[[nodiscard]] std::string& getUsername() {
			return mUsername;
		}

		void setUsername(const std::string& username);

		[[nodiscard]] std::string& getAvatar() {
			return mAvatar;
		}

		void setAvatar(const std::string& avatar);

		[[nodiscard]] std::vector<manager::UserID>& getFriends() {
			return mFriends;
		}

		[[nodiscard]] std::vector<UserChannel>& getChannels() {
			return mChannels;
		}

		[[nodiscard]] uint32_t& getActiveUses() {
			return mActiveUses;
		}

		void setActiveUses(uint32_t uses);

		[[nodiscard]] uint32_t& getActiveClients() {
			return mActiveClients;
		}

		void setActiveClients(uint32_t clients);

		[[nodiscard]] uint32_t& getTypingClients() {
			return mTypingClients;
		}

		void setTypingClients(uint32_t clients);

		[[nodiscard]] std::vector<net::http::PayloadData>& getWriteQueue() {
			return mWriteQueue;
		}

		void pushPayload(const net::http::PayloadData& payload);

		void clearWriteQueue();

		[[nodiscard]] std::vector<Subscription>& getSubscriptions() {
			return mSubscriptions;
		}

		void subscribePushNotifications(const Subscription& subscription);

	private:
		manager::UserID mID;
		char mPasswordSalt[16] = {};
		char mPasswordDigest[20] = {};
		std::string mUsername;
		std::string mAvatar = "DEFAULT";
		std::vector<Session> mSessions = {};
		std::vector<manager::UserID> mFriends = {};
		std::vector<UserChannel> mChannels = {};
		std::vector<Subscription> mSubscriptions = {};
		uint32_t mActiveUses = 0;
		uint32_t mActiveClients = 0;
		uint32_t mTypingClients = 0;
		std::vector<net::http::PayloadData> mWriteQueue = {};
	};
}
