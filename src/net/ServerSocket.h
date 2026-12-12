#pragma once

#include <memory>

#include "Socket.h"

namespace zormid::net {
	class ServerSocket {
	public:
		explicit ServerSocket(uint16_t port, bool https = false);

		[[nodiscard]] std::unique_ptr<Socket> accept() const;

		~ServerSocket();

	private:
		int mFD;
		bool mHTTPS;
	};
}
