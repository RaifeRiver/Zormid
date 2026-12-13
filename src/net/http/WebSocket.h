#pragma once

#include <memory>
#include <optional>
#include <vector>

#include "HTTPHeader.h"
#include "chat/TextChannel.h"
#include "net/Socket.h"
#include "util/Colour.h"

namespace zormid::user {
	struct Session;
}

namespace zormid::net::http {
	enum class PayloadType {
		TEXT,
		BINARY
	};

	struct PayloadData {
		char* data;
		uint64_t size;
		PayloadType type;
	};

	class PayloadWriter {
	public:
		PayloadWriter& write(const void* data, size_t size);

		PayloadWriter& operator<<(uint8_t data);

		PayloadWriter& operator<<(uint32_t data);

		PayloadWriter& operator<<(int64_t data);

		PayloadWriter& operator<<(bool data);

		PayloadWriter& operator<<(const std::string& data);

		PayloadWriter& operator<<(const chat::ChannelID& data);

		PayloadWriter& operator<<(const user::Session& data);

		PayloadWriter& operator<<(const user::manager::UserID& data);

		PayloadWriter& operator<<(const chat::RoleID& data);

		PayloadWriter& operator<<(util::Colour data);

		[[nodiscard]] PayloadData buildPayload();

		[[nodiscard]] PayloadData buildAllocatedPayload() const;

	private:
		std::vector<char> mBuffer;
	};

	class PayloadReader {
	public:
		explicit PayloadReader(const PayloadData& data);

		void read(void* data, size_t size);

		void operator>>(uint8_t& data);

		void operator>>(uint32_t& data);

		void operator>>(bool& data);

		void operator>>(std::string& data);

		void operator>>(util::Colour& data);

		chat::ChannelID readChannelID();

		user::Session readSession();

		user::manager::UserID readUserID();

		chat::RoleID readRoleID();

		~PayloadReader();

	private:
		PayloadData mData;
		size_t mIndex = 0;
	};

	class WebSocket {
	public:
		explicit WebSocket(std::unique_ptr<Socket> socket, HTTPRequestHeader request);

		[[nodiscard]] std::optional<PayloadData> read() const;

		void write(const PayloadData& data) const;

		[[nodiscard]] bool isOpen() const;

		void close();

	private:
		std::unique_ptr<Socket> mSocket;
		bool mClosing = false;

		void write_(const PayloadData& data, uint8_t opcode) const;
	};
}
