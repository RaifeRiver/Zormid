#include "Client.h"

#include <cstring>
#include <filesystem>
#include <iostream>

#include "Zormid.h"
#include "chat/CallManager.h"
#include "chat/CategoryChannel.h"
#include "chat/VoiceChannel.h"
#include "util/Base64.h"
#include "util/Colour.h"
#include "util/ES256.h"
#include "util/FileStream.h"
#include "util/PushPayload.h"
#include "util/StringHelper.h"

namespace zormid::client {
	Client::Client(std::unique_ptr<net::http::WebSocket> socket) : mSocket(std::move(socket)) {}

	void Client::process() {
		std::optional<net::http::PayloadData> payload;
		while ((payload = mSocket->read()).has_value()) {
			net::http::PayloadReader payloadReader(*payload);
			processPacket(payloadReader);
		}
		if (!mSocket->isOpen() && mUser) {
			close_();
		}
	}

	void Client::writeAll() const {
		if (!mUser) {
			return;
		}
		for (net::http::PayloadData& writePayload : mUser->getWriteQueue()) {
			mSocket->write(writePayload);
		}
	}

	void Client::close() {
		mSocket->close();
		if (mUser) {
			close_();
		}
	}

	bool Client::isOpen() {
		const bool open = mSocket->isOpen();
		if (!open && mUser) {
			close_();
		}
		return open;
	}

	void Client::sendUserInfoToAll() const {
		for (const user::manager::UserID& friendID : mUser->getFriends()) {
			if (!user::manager::isActive(friendID)) {
				continue;
			}
			user::User& user = user::manager::loadUser(friendID);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(friendID);
				continue;
			}
			net::http::PayloadWriter response;
			response << 0x9u;
			response << mUser->getID();
			response << mUser->getUsername();
			response << mUser->getAvatar();
			response << (mUser->getActiveClients() == 0 ? 0u : 1u);
			user.pushPayload(response.buildAllocatedPayload());
			user::manager::unloadUser(friendID);
		}
		for (const auto [id, lastMessage] : mUser->getChannels()) {
			for (const std::unique_ptr<chat::Channel> channel = chat::loadChannel(id); const auto& [userID, role] : channel->getUsers()) {
				if (userID == mUser->getID()) {
					continue;
				}
				if (!user::manager::isActive(userID)) {
					continue;
				}
				user::User& user = user::manager::loadUser(userID);
				if (user.getActiveClients() == 0) {
					user::manager::unloadUser(userID);
					continue;
				}
				net::http::PayloadWriter response;
				response << 0x9u;
				response << mUser->getID();
				response << mUser->getUsername();
				response << mUser->getAvatar();
				response << (mUser->getActiveClients() == 0 ? 0u : 1u);
				user.pushPayload(response.buildAllocatedPayload());
				user::manager::unloadUser(userID);
			}
		}
		net::http::PayloadWriter response;
		response << 0x9u;
		response << mUser->getID();
		response << mUser->getUsername();
		response << mUser->getAvatar();
		response << (mUser->getActiveClients() == 0 ? 0u : 1u);
		mUser->pushPayload(response.buildAllocatedPayload());
	}

	void Client::sendTypingToAllInChannels() const {
		for (const auto [id, lastMessage] : mUser->getChannels()) {
			for (const std::unique_ptr<chat::Channel> channel = chat::loadChannel(id); const auto& [userID, role] : channel->getUsers()) {
				if (userID == mUser->getID()) {
					continue;
				}
				if (!user::manager::isActive(userID)) {
					continue;
				}
				user::User& user = user::manager::loadUser(userID);
				if (user.getActiveClients() == 0) {
					user::manager::unloadUser(userID);
					continue;
				}
				net::http::PayloadWriter response;
				response << 0xCu;
				response << (mTypingChannel.has_value() ? *mTypingChannel : id);
				response << mUser->getID();
				response << mTypingChannel.has_value();
				user.pushPayload(response.buildAllocatedPayload());
				user::manager::unloadUser(userID);
			}
		}
	}

	void Client::sendExtendedChannel(net::http::PayloadWriter& payload, chat::Channel* channel) const {
		payload << channel->getID();
		payload << static_cast<uint32_t>(channel->getType());
		payload << channel->getName();
		if (const std::optional<chat::ChannelID> parent = channel->getParent()) {
			payload << true;
			payload << *parent;
		}
		else {
			payload << false;
			const std::vector<chat::ChannelUser>& users = channel->getUsers();
			payload << static_cast<uint32_t>(users.size());
			for (const auto& [id, roles] : users) {
				payload << id;
				payload << static_cast<uint32_t>(roles.size());
				for (const chat::RoleID& roleID : roles) {
					payload << roleID;
				}
			}
			const std::vector<chat::Role>& roles = channel->getRoles();
			payload << static_cast<uint32_t>(roles.size());
			for (const auto& [id, name, colour] : roles) {
				payload << id;
				payload << name;
				payload << colour;
			}
		}
		if (const chat::ChannelType channelType = channel->getType(); channelType == chat::ChannelType::TEXT) {
			const auto* textChannel = dynamic_cast<chat::TextChannel*>(channel);
			payload << textChannel->getMessageCount();
			bool found = false;
			for (auto& [id, lastMessage] : mUser->getChannels()) {
				if (id == channel->getID()) {
					payload << lastMessage;
					found = true;
					break;
				}
			}
			if (!found) {
				payload << 0u;
			}
		}
		else if (channelType == chat::ChannelType::VOICE) {
			const std::vector<Client*>& clients = chat::call::getClientsInCall(channel->getID());
			payload << static_cast<uint32_t>(clients.size());
			for (const Client* client : clients) {
				payload << client->getUserID();
			}
		}
		else if (channelType == chat::ChannelType::CATEGORY) {
			auto* categoryChannel = dynamic_cast<chat::CategoryChannel*>(channel);
			const std::vector<chat::ChannelID>& children = categoryChannel->getChildren();
			payload << static_cast<uint32_t>(children.size());
			for (const chat::ChannelID& channelID : children) {
				std::unique_ptr<chat::Channel> child = chat::loadChannel(channelID);
				sendExtendedChannel(payload, child.get());
			}
		}
	}

	void Client::close_() {
		if (mTypingChannel.has_value()) {
			mTypingChannel = {};
			if (--mUser->getTypingClients() == 0) {
				sendTypingToAllInChannels();
			}
		}
		if (mCallChannel) {
			processLeaveCallPacket();
		}
		mUser->getActiveClients()--;
		sendUserInfoToAll();
		user::manager::unloadUser(mUser->getID());
		mUser = nullptr;
	}

	void Client::processPacket(net::http::PayloadReader& payload) {
		uint32_t id = 0;
		payload >> id;
		if (!mUser) {
			if (id == 0x0) {
				processAuthPacket(payload);
			}
			return;
		}
		switch (id) {
			case 0x1:
				processFriendListRequestPacket();
				break;
			case 0x2:
				processUsernameRequestPacket(payload);
				break;
			case 0x3:
				processAcceptFriendRequestPacket(payload);
				break;
			case 0x4:
				processChannelListRequestPacket();
				break;
			case 0x5:
				processMessagePacket(payload);
				break;
			case 0x6:
				processChannelInfoRequestPacket(payload);
				break;
			case 0x7:
				processCreateChannelPacket(payload);
				break;
			case 0x8:
				processChannelMessageRequestPacket(payload);
				break;
			case 0x9:
				processChangeUsernamePacket(payload);
				break;
			case 0xA:
				processChangeChannelUsersPacket(payload);
				break;
			case 0xB:
				processFileUploadRequestPacket(payload);
				break;
			case 0xC:
				processFileUploadPacket(payload);
				break;
			case 0xD:
				processSessionsRequestPacket();
				break;
			case 0xE:
				processLogoutSessionPacket(payload);
				break;
			case 0xF:
				processSetAvatarPacket(payload);
				break;
			case 0x10:
				processTypingPacket(payload);
				break;
			case 0x11:
				processJoinCallPacket(payload);
				break;
			case 0x12:
				processCallOfferPacket(payload);
				break;
			case 0x13:
				processCallCandidatePacket(payload);
				break;
			case 0x14:
				processLeaveCallPacket();
				break;
			case 0x15:
				processMessageReadPacket(payload);
				break;
			case 0x16:
				processMessageEditPacket(payload);
				break;
			case 0x17:
				processLeaveChannelPacket(payload);
				break;
			case 0x18:
				processRemoveFriendPacket(payload);
				break;
			case 0x19:
				processCreateRolePacket(payload);
				break;
			case 0x1A:
				processEditRolePacket(payload);
				break;
			case 0x1B:
				processSetUserRolesPacket(payload);
				break;
			case 0x1C:
				processRenameChannelPacket(payload);
				break;
			case 0x1D:
				processDeleteRolePacket(payload);
				break;
			case 0x1E:
				processDeleteChannelPacket(payload);
				break;
			case 0x1F:
				processReorderChannelRolesPacket(payload);
				break;
			default:
				std::cout << "Unknown packet ID: " << id << std::endl;
				break;
		}
	}

	void Client::processAuthPacket(net::http::PayloadReader& payload) {
		const user::manager::UserID userID = payload.readUserID();
		const user::Session sessionID = payload.readSession();
		if (!user::manager::exists(userID)) {
			close();
			return;
		}
		for (user::User& user = user::manager::loadUser(userID); const user::Session& session : user.getSessions()) {
			if (memcmp(static_cast<const char*>(sessionID), static_cast<const char*>(session), 16) == 0) {
				mUser = &user;
				mUser->getActiveClients()++;
				net::http::PayloadWriter response;
				response << 0x0u;
				response << mUser->getUsername();
				response << mUser->getAvatar();
				mSocket->write(response.buildPayload());
				sendUserInfoToAll();
				return;
			}
		}
		user::manager::unloadUser(userID);
	}

	void Client::processFriendListRequestPacket() const {
		net::http::PayloadWriter response;
		response << 0x1u;
		const std::vector<user::manager::UserID>& friends = mUser->getFriends();
		response << static_cast<uint32_t>(friends.size());
		for (const user::manager::UserID& friendID : friends) {
			response << friendID;
			user::User& user = user::manager::loadUser(friendID);
			response << user.getUsername();
			response << user.getAvatar();
			response << (user.getActiveClients() > 0 ? 1u : 0u);
			user::manager::unloadUser(friendID);
		}
		mSocket->write(response.buildPayload());
	}

	void Client::processUsernameRequestPacket(net::http::PayloadReader& payload) const {
		const user::manager::UserID userID = payload.readUserID();
		if (!user::manager::exists(userID)) {
			return;
		}
		user::User& user = user::manager::loadUser(userID);
		const std::string& username = user.getUsername();
		net::http::PayloadWriter response;
		response << 0x2u;
		response << userID;
		response << username;
		mSocket->write(response.buildPayload());
		user::manager::unloadUser(userID);
	}

	void Client::processAcceptFriendRequestPacket(net::http::PayloadReader& payload) const {
		const user::manager::UserID userID = payload.readUserID();
		for (const user::manager::UserID& friendID : mUser->getFriends()) {
			if (userID == friendID) {
				return;
			}
		}
		mUser->getFriends().push_back(userID);
		user::User& user = user::manager::loadUser(userID);
		user.getFriends().push_back(mUser->getID());
		if (user.getActiveClients() != 0) {
			net::http::PayloadWriter response;
			response << 0x1u;
			const std::vector<user::manager::UserID>& friends = user.getFriends();
			response << static_cast<uint32_t>(friends.size());
			for (const user::manager::UserID& friendID : friends) {
				response << friendID;
				user::User& user2 = user::manager::loadUser(friendID);
				response << user2.getUsername();
				response << user2.getAvatar();
				response << (user2.getActiveClients() > 0 ? 1u : 0u);
				user::manager::unloadUser(friendID);
			}
			user.pushPayload(response.buildAllocatedPayload());
		}
		user::manager::unloadUser(userID);
		net::http::PayloadWriter response;
		response << 0x1u;
		const std::vector<user::manager::UserID>& friends = mUser->getFriends();
		response << static_cast<uint32_t>(friends.size());
		for (const user::manager::UserID& friendID : friends) {
			response << friendID;
			user::User& user2 = user::manager::loadUser(friendID);
			response << user2.getUsername();
			response << user2.getAvatar();
			response << (user2.getActiveClients() > 0 ? 1u : 0u);
			user::manager::unloadUser(friendID);
		}
		mUser->pushPayload(response.buildAllocatedPayload());
	}

	void Client::processChannelListRequestPacket() const {
		const std::vector<user::UserChannel>& channels = mUser->getChannels();
		net::http::PayloadWriter response;
		response << 0x3u;
		response << static_cast<uint32_t>(channels.size());
		for (const auto& [id, lastMessage]: channels) {
			const std::unique_ptr<chat::Channel> channel = chat::loadChannel(id);
			sendExtendedChannel(response, channel.get());
		}
		mSocket->write(response.buildPayload());
	}

	void Client::processMessagePacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		std::string message;
		payload >> message;
		uint32_t replyIndex = UINT32_MAX;
		bool isReply;
		payload >> isReply;
		if (isReply) {
			payload >> replyIndex;
		}
		const int64_t timestamp = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::system_clock::now().time_since_epoch()).count();
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		auto* textChannel = dynamic_cast<chat::TextChannel*>(channel.get());
		if (!textChannel) {
			return;
		}
		const uint32_t index = textChannel->send({.content = message, .from = mUser->getUsername(), .fromID = mUser->getID(), .channelID = channelID, .timestamp = timestamp, .replyIndex = replyIndex});
		std::unique_ptr<chat::Channel> rootChannel;
		while ((rootChannel ? rootChannel : channel)->getParent()) {
			rootChannel = chat::loadChannel(*(rootChannel ? rootChannel : channel)->getParent());
		}
		for (const auto& [userID, role] : (rootChannel ? rootChannel : channel)->getUsers()) {
			user::User& user = user::manager::loadUser(userID);
			if (std::vector<user::Subscription>& subscriptions = user.getSubscriptions(); !subscriptions.empty() && userID != mUser->getID()) {
				net::http::PayloadWriter bodyWriter;
				bodyWriter << 0x0u;
				bodyWriter << message;
				bodyWriter << user.getAvatar();
				bodyWriter << channelID;
				bodyWriter << mUser->getUsername();
				bodyWriter << index;
				net::http::PayloadData body = bodyWriter.buildPayload();
				for (const auto& [endpoint, p256dhKey, authKey, origin]: subscriptions) {
					net::http::HTTPRequestHeader requestHeader = {};
					requestHeader.type = "POST";
					std::vector<std::string> splitEndpoint = util::string::split(endpoint, "/", 3);
					const std::string& domain = splitEndpoint[2];
					const std::string url = "/" + splitEndpoint[3];
					requestHeader.path = url;
					std::string authPayload = R"({"aud":"https://)" + domain + R"(","exp":)" + std::to_string(std::time(nullptr) + 43200) + R"(,"sub":")" += origin + R"("})";
					std::string encodedAuthPayload = util::base64::encodeURL(authPayload.c_str(), authPayload.length());
					std::string unsignedAuth = "eyJ0eXAiOiJKV1QiLCJhbGciOiJFUzI1NiJ9." + encodedAuthPayload;
					std::vector<uint8_t> signedAuthBytes = util::es256::sign(unsignedAuth.c_str(), unsignedAuth.length());
					std::string signedAuth = util::base64::encodeURL(signedAuthBytes.data(), signedAuthBytes.size());
					requestHeader.headers["Authorization"] = "vapid t=" + unsignedAuth + "." += signedAuth + ",k=" + Zormid::getInstance().getConfig().getVapidPublicKey();
					requestHeader.headers["Host"] = domain;
					requestHeader.headers["TTL"] = "86400";
					std::vector<uint8_t> encryptedBody = util::push_payload::encryptPushPayload(body.data, body.size, util::base64::decodeURL(p256dhKey), util::base64::decodeURL(authKey));
					requestHeader.body = std::string(encryptedBody.begin(), encryptedBody.end());
					requestHeader.headers["Content-Encoding"] = "aes128gcm";
					requestHeader.writeHTTPS(domain);
				}
			}
			if (!user::manager::isActive(userID)) {
				continue;
			}
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(userID);
				continue;
			}
			net::http::PayloadWriter messagePayload;
			messagePayload << 0x4u;
			messagePayload << channelID;
			messagePayload << index;
			messagePayload << mUser->getID();
			messagePayload << message;
			messagePayload << mUser->getUsername();
			messagePayload << timestamp;
			messagePayload << isReply;
			if (isReply) {
				messagePayload << replyIndex;
			}
			user.pushPayload(messagePayload.buildAllocatedPayload());
			user::manager::unloadUser(userID);
		}
		for (auto& [id, lastMessage] : mUser->getChannels()) {
			if (id == channelID) {
				lastMessage = index;
				break;
			}
		}
	}

	void Client::processChannelInfoRequestPacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		net::http::PayloadWriter response;
		response << 0x5u;
		sendExtendedChannel(response, channel.get());
		mSocket->write(response.buildPayload());
	}

	void Client::processChannelMessageRequestPacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		const auto* textChannel = dynamic_cast<chat::TextChannel*>(channel.get());
		if (!textChannel) {
			return;
		}
		uint32_t firstMessage;
		payload >> firstMessage;
		net::http::PayloadWriter response;
		response << 0x6u;
		response << channelID;
		response << firstMessage;
		const uint32_t messageCount = std::min(textChannel->getMessageCount() - firstMessage, 50u);
		const std::vector<chat::Message> messages = textChannel->getMessages(firstMessage, messageCount);
		response << static_cast<uint32_t>(messages.size());
		for (const chat::Message& message : messages) {
			response << message.fromID;
			response << message.content;
			response << message.from;
			response << message.timestamp;
			const bool isReply = message.replyIndex != UINT32_MAX;
			response << isReply;
			if (isReply) {
				response << message.replyIndex;
			}
		}
		mSocket->write(response.buildPayload());
	}

	void Client::processChangeUsernamePacket(net::http::PayloadReader& payload) const {
		std::string username;
		payload >> username;
		user::manager::changeUsername(mUser->getID(), username);
		sendUserInfoToAll();
	}

	void Client::processFileUploadRequestPacket(net::http::PayloadReader& payload) const {
		char id[20];
		payload.read(id, 20);
		uint32_t size;
		payload >> size;
		const std::string encodedID = util::base64::encodeURL(id, 20);
		net::http::PayloadWriter response;
		response << 0x7u;
		response.write(id, 20);
		if (const int64_t maxUploadSize = Zormid::getInstance().getConfig().getMaxUploadSize(); maxUploadSize != -1 && size > maxUploadSize) {
			response << 1u;
		}
		else if (std::filesystem::exists("../data/uploads/" + encodedID.substr(0, 2) + "/" + encodedID.substr(2))) {
			response << 2u;
		}
		else {
			response << 0u;
		}
		mSocket->write(response.buildPayload());
	}

	void Client::processSessionsRequestPacket() const {
		const std::vector<user::Session>& sessions = mUser->getSessions();
		net::http::PayloadWriter response;
		response << 0x8u;
		response << static_cast<uint32_t>(sessions.size());
		for (const user::Session& session : sessions) {
			response << session.getUserAgent();
		}
		mSocket->write(response.buildPayload());
	}

	void Client::processLogoutSessionPacket(net::http::PayloadReader& payload) const {
		std::string userAgent;
		payload >> userAgent;
		std::erase_if(mUser->getSessions(), [&userAgent](const user::Session& session) {
			return session.getUserAgent() == userAgent;
		});
	}

	void Client::processSetAvatarPacket(net::http::PayloadReader& payload) const {
		std::string avatar;
		payload >> avatar;
		mUser->setAvatar(avatar);
		sendUserInfoToAll();
	}

	void Client::processTypingPacket(net::http::PayloadReader& payload) {
		bool typing;
		payload >> typing;
		chat::ChannelID channelID = payload.readChannelID();
		if (typing != mTypingChannel.has_value()) {
			mTypingChannel = typing ? channelID : std::optional<chat::ChannelID>{};
			if (typing) {
				if (mUser->getTypingClients()++ == 0) {
					sendTypingToAllInChannels();
				}
			}
			else if (--mUser->getTypingClients() == 0) {
				sendTypingToAllInChannels();
			}
		}
	}

	void Client::processJoinCallPacket(net::http::PayloadReader& payload) {
		const chat::ChannelID channelID = payload.readChannelID();
		std::vector<Client*>& clientsInCall = chat::call::getClientsInCall(channelID);
		net::http::PayloadWriter response;
		response << 0xDu;
		response << mUser->getID();
		const net::http::PayloadData data = response.buildPayload();
		for (const Client* client : clientsInCall) {
			client->getSocket().write(data);
		}
		for (const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID); const auto& [userID, role] : channel->getUsers()) {
			if (userID == mUser->getID()) {
				continue;
			}
			if (!user::manager::isActive(userID)) {
				continue;
			}
			user::User& user = user::manager::loadUser(userID);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(userID);
				continue;
			}
			net::http::PayloadWriter response2;
			response2 << 0x11u;
			response2 << channelID;
			response2 << mUser->getID();
			user.pushPayload(response2.buildAllocatedPayload());
			user::manager::unloadUser(userID);
		}
		clientsInCall.push_back(this);
		mCallChannel = channelID;
	}

	void Client::processCallOfferPacket(net::http::PayloadReader& payload) const {
		const user::manager::UserID userID = payload.readUserID();
		bool responseOffer;
		payload >> responseOffer;
		std::string offer;
		payload >> offer;
		net::http::PayloadWriter response;
		response << 0xEu;
		response << responseOffer;
		response << mUser->getID();
		response << offer;
		const net::http::PayloadData data = response.buildPayload();
		for (const Client* client : chat::call::getClientsInCall(*mCallChannel)) {
			if (client->getUserID() == userID) {
				client->getSocket().write(data);
			}
		}
	}

	void Client::processCallCandidatePacket(net::http::PayloadReader& payload) const {
		const user::manager::UserID userID = payload.readUserID();
		std::string candidate;
		payload >> candidate;
		std::string sdpMid;
		payload >> sdpMid;
		uint32_t sdpMLineIndex;
		payload >> sdpMLineIndex;
		net::http::PayloadWriter response;
		response << 0xFu;
		response << mUser->getID();
		response << candidate;
		response << sdpMid;
		response << sdpMLineIndex;
		const net::http::PayloadData data = response.buildPayload();
		for (const Client* client : chat::call::getClientsInCall(*mCallChannel)) {
			if (client->getUserID() == userID) {
				client->getSocket().write(data);
			}
		}
	}

	void Client::processLeaveCallPacket() {
		if (!mCallChannel) {
			return;
		}
		chat::call::leaveCall(*mCallChannel, this);
		for (const std::unique_ptr<chat::Channel> channel = chat::loadChannel(*mCallChannel); const auto& [userID, role] : channel->getUsers()) {
			if (userID == mUser->getID()) {
				continue;
			}
			if (!user::manager::isActive(userID)) {
				continue;
			}
			user::User& user = user::manager::loadUser(userID);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(userID);
				continue;
			}
			net::http::PayloadWriter response;
			response << 0x10u;
			response << *mCallChannel;
			response << mUser->getID();
			user.pushPayload(response.buildAllocatedPayload());
			user::manager::unloadUser(userID);
		}
		mCallChannel = {};
	}

	void Client::processMessageReadPacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		uint32_t lastMessage;
		payload >> lastMessage;
		for (auto& [id, lastChannelMessage] : mUser->getChannels()) {
			if (id == channelID) {
				lastChannelMessage = lastMessage;
				break;
			}
		}
	}

	void Client::processMessageEditPacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		const auto* textChannel = dynamic_cast<chat::TextChannel*>(channel.get());
		if (!textChannel) {
			return;
		}
		uint32_t index;
		payload >> index;
		if (textChannel->getMessages(index, 1)[0].fromID != mUser->getID()) {
			return;
		}
		std::string content;
		payload >> content;
		textChannel->edit(index, content);
		for (const auto& [userID, role] : textChannel->getUsers()) {
			if (!user::manager::isActive(userID)) {
				continue;
			}
			user::User& user = user::manager::loadUser(userID);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(userID);
				continue;
			}
			net::http::PayloadWriter messagePayload;
			messagePayload << 0x12u;
			messagePayload << channelID;
			messagePayload << index;
			messagePayload << content;
			user.pushPayload(messagePayload.buildAllocatedPayload());
			user::manager::unloadUser(userID);
		}
	}

	void Client::processFileUploadPacket(net::http::PayloadReader& payload) const {
		char id[20];
		payload.read(id, 20);
		std::string name;
		payload >> name;
		uint32_t size;
		payload >> size;
		if (int64_t maxUploadSize = Zormid::getInstance().getConfig().getMaxUploadSize(); maxUploadSize != -1 && size > maxUploadSize) {
			return;
		}
		const std::string encodedID = util::base64::encodeURL(id, 20);
		const std::string dir = "../data/uploads/" + encodedID.substr(0, 2);
		if (!std::filesystem::exists(dir)) {
			std::filesystem::create_directories(dir);
		}
		std::string file = dir + "/" + encodedID.substr(2);
		util::OFileStream fileStream(file);
		fileStream << name;
		fileStream << size;
		auto contents = static_cast<char*>(malloc(size));
		payload.read(contents, size);
		fileStream.write(contents, size);
		free(contents);
		net::http::PayloadWriter response;
		response << 0x13u;
		response.write(id, 20);
		mSocket->write(response.buildPayload());
	}

	void Client::processChangeChannelUsersPacket(net::http::PayloadReader& payload) const {
		std::unique_ptr<chat::Channel> channel = chat::loadChannel(payload.readChannelID());
		while (channel->getParent()) {
			channel = chat::loadChannel(*channel->getParent());
		}
		uint32_t userCount;
		payload >> userCount;
		std::vector<chat::ChannelUser> oldUsers = channel->getUsers();
		std::function<void(chat::Channel*, user::User&)> addUser = [this, &addUser](chat::Channel* c, user::User& user) {
			c->addUser({.id = user.getID(), .roles = {}});
			if (user.getActiveClients() != 0) {
				net::http::PayloadWriter response;
				response << 0xAu;
				sendExtendedChannel(response, c);
				user.pushPayload(response.buildAllocatedPayload());
			}
			user.getChannels().push_back({.id = c->getID()});
			if (c->getType() == chat::ChannelType::CATEGORY) {
				for (const chat::ChannelID& subchannelID: dynamic_cast<chat::CategoryChannel*>(c)->getChildren()) {
					std::unique_ptr<chat::Channel> subchannel = chat::loadChannel(subchannelID);
					addUser(subchannel.get(), user);
				}
			}
		};
		for (uint32_t i = 0; i < userCount; i++) {
			user::manager::UserID userID = payload.readUserID();
			if (auto it = std::ranges::find_if(oldUsers, [&](const chat::ChannelUser& user) {
				return user.id == userID;
			}); it == oldUsers.end()) {
				user::User& user = user::manager::loadUser(userID);
				addUser(channel.get(), user);
				user::manager::unloadUser(userID);
			}
			else {
				oldUsers.erase(it);
			}
		}
		std::function<void(chat::Channel*, user::User&)> removeUser = [&removeUser](chat::Channel* c, user::User& user) {
			c->removeUser(user.getID());
			if (user.getActiveClients() != 0) {
				net::http::PayloadWriter response;
				response << 0xBu;
				response << c->getID();
				user.pushPayload(response.buildAllocatedPayload());
			}
			std::vector<user::UserChannel>& channels = user.getChannels();
			for (uint32_t i = 0; i < channels.size(); i++) {
				if (channels[i].id == c->getID()) {
					channels.erase(channels.begin() + i--);
				}
			}
			if (c->getType() == chat::ChannelType::CATEGORY) {
				for (const chat::ChannelID& subchannelID: dynamic_cast<chat::CategoryChannel*>(c)->getChildren()) {
					std::unique_ptr<chat::Channel> subchannel = chat::loadChannel(subchannelID);
					removeUser(subchannel.get(), user);
				}
			}
		};
		for (const auto& [userID, role] : oldUsers) {
			user::User& user = user::manager::loadUser(userID);
			removeUser(channel.get(), user);
			user::manager::unloadUser(userID);
		}
		if (channel->getUsers().empty()) {
			std::function<void(chat::Channel*)> deleteChannel = [&deleteChannel](chat::Channel* c) {
				if (c->getType() == chat::ChannelType::CATEGORY) {
					for (const chat::ChannelID& subchannelID: dynamic_cast<chat::CategoryChannel*>(c)->getChildren()) {
						std::unique_ptr<chat::Channel> subchannel = chat::loadChannel(subchannelID);
						deleteChannel(subchannel.get());
					}
				}
				c->deleteChannel();
			};
			deleteChannel(channel.get());
		}
		else {
			for (const auto& [userID, role] : channel->getUsers()) {
				user::User& user = user::manager::loadUser(userID);
				if (user.getActiveClients() == 0) {
					user::manager::unloadUser(userID);
					continue;
				}
				net::http::PayloadWriter response;
				response << 0x5u;
				sendExtendedChannel(response, channel.get());
				user.pushPayload(response.buildAllocatedPayload());
				user::manager::unloadUser(userID);
			}
		}
	}

	void Client::processCreateChannelPacket(net::http::PayloadReader& payload) const {
		chat::ChannelType channelType;
		payload >> reinterpret_cast<uint32_t&>(channelType);
		const chat::ChannelID channelID;
		std::unique_ptr<chat::Channel> channel;
		switch (channelType) {
			case chat::ChannelType::TEXT:
				channel = std::make_unique<chat::TextChannel>(channelID);
				break;
			case chat::ChannelType::VOICE:
				channel = std::make_unique<chat::VoiceChannel>(channelID);
				break;
			case chat::ChannelType::CATEGORY:
				channel = std::make_unique<chat::CategoryChannel>(channelID);
				break;
			default:
				return;
		}
		channel->create();
		std::string channelName;
		payload >> channelName;
		channel->setName(channelName);
		uint32_t userCount;
		payload >> userCount;
		std::vector<user::manager::UserID> userIDs;
		userIDs.reserve(userCount);
		for (uint32_t i = 0; i < userCount; i++) {
			userIDs.push_back(payload.readUserID());
		}
		bool hasParent;
		payload >> hasParent;
		if (hasParent) {
			const chat::ChannelID parentID = payload.readChannelID();
			channel->setParent(parentID);
			const std::unique_ptr<chat::Channel> parent = chat::loadChannel(parentID);
			if (parent->getType() != chat::ChannelType::CATEGORY) {
				return;
			}
			const auto categoryChannel = dynamic_cast<chat::CategoryChannel*>(parent.get());
			categoryChannel->getChildren().push_back(channelID);
		}
		for (const user::manager::UserID& userID : userIDs) {
			channel->addUser({.id = userID, .roles = {}});
			user::User& user = user::manager::loadUser(userID);
			user.getChannels().push_back({.id = channelID});
			if (user.getActiveClients() != 0) {
				net::http::PayloadWriter response;
				response << 0xAu;
				sendExtendedChannel(response, channel.get());
				user.pushPayload(response.buildAllocatedPayload());
			}
			user::manager::unloadUser(userID);
		}
	}

	void Client::processLeaveChannelPacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		std::function<void(chat::Channel*, user::User&)> removeUser = [&removeUser](chat::Channel* c, user::User& user) {
			c->removeUser(user.getID());
			if (user.getActiveClients() != 0) {
				net::http::PayloadWriter response;
				response << 0xBu;
				response << c->getID();
				user.pushPayload(response.buildAllocatedPayload());
			}
			std::vector<user::UserChannel>& channels = user.getChannels();
			for (uint32_t i = 0; i < channels.size(); i++) {
				if (channels[i].id == c->getID()) {
					channels.erase(channels.begin() + i--);
				}
			}
			if (c->getType() == chat::ChannelType::CATEGORY) {
				for (const chat::ChannelID& subchannelID: dynamic_cast<chat::CategoryChannel*>(c)->getChildren()) {
					std::unique_ptr<chat::Channel> subchannel = chat::loadChannel(subchannelID);
					removeUser(subchannel.get(), user);
				}
			}
		};
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		removeUser(channel.get(), *mUser);
		if (channel->getUsers().empty()) {
			std::function<void(chat::Channel*)> deleteChannel = [&deleteChannel](chat::Channel* c) {
				if (c->getType() == chat::ChannelType::CATEGORY) {
					for (const chat::ChannelID& subchannelID: dynamic_cast<chat::CategoryChannel*>(c)->getChildren()) {
						std::unique_ptr<chat::Channel> subchannel = chat::loadChannel(subchannelID);
						deleteChannel(subchannel.get());
					}
				}
				c->deleteChannel();
			};
			deleteChannel(channel.get());
		}
		else {
			for (const auto& [userID, role] : channel->getUsers()) {
				user::User& user = user::manager::loadUser(userID);
				if (user.getActiveClients() == 0) {
					user::manager::unloadUser(userID);
					continue;
				}
				net::http::PayloadWriter response;
				response << 0x5u;
				sendExtendedChannel(response, channel.get());
				user.pushPayload(response.buildAllocatedPayload());
				user::manager::unloadUser(userID);
			}
		}
	}

	void Client::processRemoveFriendPacket(net::http::PayloadReader& payload) const {
		const user::manager::UserID friendID = payload.readUserID();
		bool found = false;
		std::vector<user::manager::UserID>& friends = mUser->getFriends();
		for (size_t i = 0; i < friends.size(); i++) {
			if (friendID == friends[i]) {
				friends.erase(friends.begin() + static_cast<long>(i));
				found = true;
				break;
			}
		}
		if (!found) {
			return;
		}
		user::User& user = user::manager::loadUser(friendID);
		std::vector<user::manager::UserID>& friendFriends = user.getFriends();
		for (size_t i = 0; i < friendFriends.size(); i++) {
			if (mUser->getID() == friendFriends[i]) {
				friendFriends.erase(friendFriends.begin() + static_cast<long>(i));
				break;
			}
		}
		if (user.getActiveClients() != 0) {
			net::http::PayloadWriter response;
			response << 0x1u;
			response << static_cast<uint32_t>(friends.size());
			for (const user::manager::UserID& id : friendFriends) {
				response << id;
				user::User& user2 = user::manager::loadUser(id);
				response << user2.getUsername();
				response << user2.getAvatar();
				response << (user2.getActiveClients() > 0 ? 1u : 0u);
				user::manager::unloadUser(id);
			}
			user.pushPayload(response.buildAllocatedPayload());
		}
		user::manager::unloadUser(friendID);
		net::http::PayloadWriter response;
		response << 0x1u;
		response << static_cast<uint32_t>(friends.size());
		for (const user::manager::UserID& id : friends) {
			response << id;
			user::User& user2 = user::manager::loadUser(id);
			response << user2.getUsername();
			response << user2.getAvatar();
			response << (user2.getActiveClients() > 0 ? 1u : 0u);
			user::manager::unloadUser(id);
		}
		mUser->pushPayload(response.buildAllocatedPayload());
	}

	void Client::processCreateRolePacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		std::string name;
		payload >> name;
		util::Colour colour;
		payload >> colour;
		std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		while (!channel->isRoot()) {
			channel = chat::loadChannel(*channel->getParent());
		}
		const chat::Role& role = channel->createRole(name, colour);
		uint32_t userCount;
		payload >> userCount;
		for (uint32_t i = 0; i < userCount; i++) {
			user::manager::UserID userID = payload.readUserID();
			channel->addUserRole(userID, role.id);
		}
		for (const auto& [userID, roleID] : channel->getUsers()) {
			user::User& user = user::manager::loadUser(userID);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(userID);
				continue;
			}
			net::http::PayloadWriter response;
			response << 0x5u;
			sendExtendedChannel(response, channel.get());
			user.pushPayload(response.buildAllocatedPayload());
			user::manager::unloadUser(userID);
		}
	}

	void Client::processEditRolePacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		const chat::RoleID roleID = payload.readRoleID();
		std::string name;
		payload >> name;
		util::Colour colour;
		payload >> colour;
		std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		while (!channel->isRoot()) {
			channel = chat::loadChannel(*channel->getParent());
		}
		channel->editRole({.id = roleID, .name = name, .colour = colour});
		for (const auto& [userID, role] : channel->getUsers()) {
			user::User& user = user::manager::loadUser(userID);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(userID);
				continue;
			}
			net::http::PayloadWriter response;
			response << 0x5u;
			sendExtendedChannel(response, channel.get());
			user.pushPayload(response.buildAllocatedPayload());
			user::manager::unloadUser(userID);
		}
	}

	void Client::processSetUserRolesPacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		while (!channel->isRoot()) {
			channel = chat::loadChannel(*channel->getParent());
		}
		const user::manager::UserID userID = payload.readUserID();
		uint32_t roleCount;
		payload >> roleCount;
		std::vector<chat::RoleID> roles;
		for (uint32_t i = 0; i < roleCount; i++) {
			roles.push_back(payload.readRoleID());
		}
		channel->setUserRoles(userID, roles);
		for (const auto& [id, role] : channel->getUsers()) {
			user::User& user = user::manager::loadUser(id);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(id);
				continue;
			}
			net::http::PayloadWriter response;
			response << 0x5u;
			sendExtendedChannel(response, channel.get());
			user.pushPayload(response.buildAllocatedPayload());
			user::manager::unloadUser(id);
		}
	}

	void Client::processRenameChannelPacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		std::string name;
		payload >> name;
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		channel->setName(name);
		std::unique_ptr<chat::Channel> rootChannel;
		while ((rootChannel ? rootChannel : channel)->getParent()) {
			rootChannel = chat::loadChannel(*(rootChannel ? rootChannel : channel)->getParent());
		}
		for (const auto& [id, role] : (rootChannel ? rootChannel : channel)->getUsers()) {
			user::User& user = user::manager::loadUser(id);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(id);
				continue;
			}
			net::http::PayloadWriter response;
			response << 0x5u;
			sendExtendedChannel(response, channel.get());
			user.pushPayload(response.buildAllocatedPayload());
			user::manager::unloadUser(id);
		}
	}

	void Client::processDeleteRolePacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		const chat::RoleID roleID = payload.readRoleID();
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		channel->deleteRole(roleID);
		for (const auto& [id, role] : channel->getUsers()) {
			user::User& user = user::manager::loadUser(id);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(id);
				continue;
			}
			net::http::PayloadWriter response;
			response << 0x5u;
			sendExtendedChannel(response, channel.get());
			user.pushPayload(response.buildAllocatedPayload());
			user::manager::unloadUser(id);
		}
	}

	void Client::processDeleteChannelPacket(net::http::PayloadReader& payload) {
		const chat::ChannelID channelID = payload.readChannelID();
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		std::unique_ptr<chat::Channel> rootChannel;
		while ((rootChannel ? rootChannel : channel)->getParent()) {
			rootChannel = chat::loadChannel(*(rootChannel ? rootChannel : channel)->getParent());
		}
		std::vector<user::User*> users;
		for (const auto& [id, role] : (rootChannel ? rootChannel : channel)->getUsers()) {
			users.push_back(&user::manager::loadUser(id));
		}
		std::function<void(chat::Channel*)> deleteChannel = [&](chat::Channel* c) {
			if (c->getType() == chat::ChannelType::CATEGORY) {
				for (const chat::ChannelID& childID: dynamic_cast<chat::CategoryChannel*>(c)->getChildren()) {
					std::unique_ptr<chat::Channel> child = chat::loadChannel(childID);
					deleteChannel(child.get());
				}
			}
			for (user::User* user : users) {
				std::vector<user::UserChannel>& channels = user->getChannels();
				std::erase_if(channels, [&](const user::UserChannel& userChannel) {
					return userChannel.id == channelID;
				});
				if (user->getActiveClients() > 0) {
					net::http::PayloadWriter response;
					response << 0xBu;
					response << c->getID();
					user->pushPayload(response.buildAllocatedPayload());
				}
			}
			c->deleteChannel();
		};
		deleteChannel(channel.get());
		for (const user::User* user : users) {
			user::manager::unloadUser(user->getID());
		}
	}

	void Client::processReorderChannelRolesPacket(net::http::PayloadReader& payload) const {
		const chat::ChannelID channelID = payload.readChannelID();
		const std::unique_ptr<chat::Channel> channel = chat::loadChannel(channelID);
		uint32_t roleCount;
		payload >> roleCount;
		std::vector<chat::RoleID> roles;
		roles.reserve(roleCount);
		for (uint32_t i = 0; i < roleCount; i++) {
			roles.push_back(payload.readRoleID());
		}
		channel->reorderRoles(roles);
		for (const auto& [id, role] : channel->getUsers()) {
			user::User& user = user::manager::loadUser(id);
			if (user.getActiveClients() == 0) {
				user::manager::unloadUser(id);
				continue;
			}
			net::http::PayloadWriter response;
			response << 0x5u;
			sendExtendedChannel(response, channel.get());
			user.pushPayload(response.buildAllocatedPayload());
			user::manager::unloadUser(id);
		}
	}
}
