#include "ServerSocket.h"

#include <fcntl.h>
#include <iostream>
#include <netinet/in.h>
#include <stdexcept>
#include <unistd.h>
#include <sys/socket.h>

namespace zormid::net {
	ServerSocket::ServerSocket(const uint16_t port, const bool https) : mHTTPS(https) {
		mFD = socket(AF_INET6, SOCK_STREAM, 0);
		if (mFD == -1) {
			throw std::runtime_error("Failed to create socket");
		}
		if (fcntl(mFD, F_SETFL, fcntl(mFD, F_GETFL) | O_NONBLOCK) == -1) {
			throw std::runtime_error("Failed to set socket flags");
		}
		constexpr int optTrue = 1;
		if (setsockopt(mFD, SOL_SOCKET, SO_REUSEADDR, &optTrue, sizeof(optTrue)) == -1) {
			throw std::runtime_error("Failed to set socket options");
		}
		constexpr int optFalse = 0;
		if (setsockopt(mFD, IPPROTO_IPV6, IPV6_V6ONLY, &optFalse, sizeof(optFalse)) == -1) {
			throw std::runtime_error("Failed to set socket options");
		}
		sockaddr_in6 addr = {};
		addr.sin6_family = AF_INET6;
		addr.sin6_addr = in6addr_any;
		addr.sin6_port = htons(port);
		if (bind(mFD, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) == -1) {
			throw std::runtime_error("Failed to bind socket");
		}
		if (listen(mFD, SOMAXCONN) == -1) {
			throw std::runtime_error("Failed to listen on socket");
		}
	}

	std::unique_ptr<Socket> ServerSocket::accept() const {
		sockaddr_in addr = {};
		socklen_t len = sizeof(addr);
		const int fd = ::accept(mFD, reinterpret_cast<sockaddr*>(&addr), &len);
		if (fd == -1) {
			return nullptr;
		}
		if (!mHTTPS && fcntl(fd, F_SETFL, fcntl(fd, F_GETFL) | O_NONBLOCK) == -1) {
			return nullptr;
		}
		bool https = false;
		if (mHTTPS) {
			uint8_t firstByte;
			recv(fd, &firstByte, sizeof(firstByte), MSG_PEEK);
			if (firstByte == 0x16) {
				https = true;
			}
		}
		return std::make_unique<Socket>(fd, https);
	}

	ServerSocket::~ServerSocket() {
		close(mFD);
	}
}
