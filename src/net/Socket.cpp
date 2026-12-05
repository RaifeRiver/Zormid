#include "Socket.h"

#include <cstring>
#include <iostream>
#include <netdb.h>
#include <unistd.h>
#include <sys/socket.h>

#include "util/StringHelper.h"

namespace zormid::net {
	Socket::Socket(const int fd) : mFD(fd) {}

	Socket::Socket(const std::string& address, const uint16_t port) {
		addrinfo hints = {};
		hints.ai_family = AF_UNSPEC;
		hints.ai_socktype = SOCK_STREAM;
		addrinfo* res = nullptr;
		if (getaddrinfo(address.c_str(), std::to_string(port).c_str(), &hints, &res) != 0) {
			mOpen = false;
			throw std::runtime_error("Error resolving address");
		}
		mFD = socket(res->ai_family, res->ai_socktype, res->ai_protocol);
		if (mFD == -1) {
			mOpen = false;
			throw std::runtime_error("Error creating socket");
		}
		if (connect(mFD, res->ai_addr, res->ai_addrlen) == -1) {
			close();
			throw std::runtime_error("Error connecting to socket");
		}
		freeaddrinfo(res);
	}

	void Socket::write(const void* data, const size_t size) {
		size_t sent = 0;
		while (sent < size) {
			if (const ssize_t s = send(mFD, static_cast<const char*>(data) + sent, size - sent, MSG_NOSIGNAL); s > 0) {
				sent += s;
			}
			else if (s == -1) {
				if (errno == EPIPE || errno == ECONNRESET || errno == EBADF) {
					close();
					return;
				}
			}
		}
	}

	void Socket::writeString(const std::string& str) {
		size_t sent = 0;
		while (sent < str.length()) {
			if (const ssize_t result = send(mFD, str.c_str() + sent, str.length() - sent, MSG_NOSIGNAL); result == -1) {
				if (errno == EPIPE || errno == ECONNRESET || errno == EBADF) {
					close();
					return;
				}
			}
			else {
				sent += result;
			}
		}
	}

	size_t Socket::read(void* buffer, const size_t size) {
		size_t bufferCopySize = 0;
		if (const size_t bufferSize = mBufferEnd - mBufferPos; bufferSize > 0) {
			bufferCopySize = size > bufferSize ? bufferSize : size;
			memcpy(buffer, mBuffer + mBufferPos, bufferCopySize);
			mBufferPos += bufferCopySize;
			if (bufferCopySize == size) {
				return bufferCopySize;
			}
		}
		const ssize_t read = recv(mFD, static_cast<char*>(buffer) + bufferCopySize, size - bufferCopySize, 0);
		if (read == -1) {
			if (errno == EPIPE || errno == ECONNRESET || errno == EBADF) {
				close();
			}
			return bufferCopySize;
		}
		if (read == 0) {
			close();
			return bufferCopySize;
		}
		return read + bufferCopySize;
	}

	void Socket::readBlocking(void* buffer, const size_t size) {
		size_t s = 0;
		while (s < size) {
			s += read(static_cast<char*>(buffer) + s, size - s);
		}
	}

	std::string Socket::readString(const char delimiter) {
		std::string result;
		while (true) {
			for (size_t i = mBufferPos; i < mBufferEnd; i++) {
				if (mBuffer[i] == delimiter) {
					result.append(mBuffer + mBufferPos, i - mBufferPos);
					mBufferPos = i + 1;
					return result;
				}
			}
			result.append(mBuffer + mBufferPos, mBufferEnd - mBufferPos);
			mBufferPos = 0;
			if (const ssize_t read = recv(mFD, mBuffer, sizeof(mBuffer), 0); read > 0) {
				mBufferEnd = read;
			}
			else if (read == -1) {
				if (errno == EPIPE || errno == ECONNRESET || errno == EBADF) {
					close();
					return result;
				}
				mBufferEnd = 0;
			}
			else if (read == 0) {
				close();
				return result;
			}
		}
	}

	bool Socket::available() {
		if (mBufferPos < mBufferEnd) {
			return true;
		}
		mBufferPos = 0;
		mBufferEnd = 0;
		if (const ssize_t read = recv(mFD, mBuffer, sizeof(mBuffer), 0); read > 0) {
			mBufferEnd = read;
			return true;
		}
		else if (read == -1) {
			if (errno == EPIPE || errno == ECONNRESET || errno == EBADF) {
				close();
				return false;
			}
			mBufferEnd = 0;
		}
		else if (read == 0) {
			close();
			return false;
		}
		return false;
	}

	void Socket::close() {
		::close(mFD);
		mOpen = false;
	}
}
