#include "Socket.h"

#include <cstring>
#include <fcntl.h>
#include <iostream>
#include <netdb.h>
#include <unistd.h>
#include <sys/socket.h>

#include "openssl/err.h"
#include "openssl/ssl.h"

#include "util/StringHelper.h"

namespace zormid::net {
	Socket::Socket(const int fd, const bool https) : mFD(fd), mHTTPS(https) {
		if (https) {
			mSSL = SSL_new(util::ssl::getServerSSLContext());
			SSL_set_fd(mSSL, fd);
			if (const int result = SSL_accept(mSSL); result <= 0) {
				close();
				return;
			}
			SSL_clear_mode(mSSL, SSL_MODE_AUTO_RETRY);
			fcntl(fd, F_SETFL, fcntl(fd, F_GETFL) | O_NONBLOCK);
		}
	}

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
		if (!mOpen) {
			return;
		}
		size_t sent = 0;
		while (sent < size) {
			ssize_t s;
			if (!mHTTPS) {
				s = send(mFD, static_cast<const char*>(data) + sent, size - sent, MSG_NOSIGNAL);
				if (s == -1) {
					if (errno == EPIPE || errno == ECONNRESET || errno == EBADF) {
						close();
						return;
					}
				}
			}
			else {
				size_t writeSize = size - sent;
				if (writeSize > 16384) {
					writeSize = 16384;
				}
				s = SSL_write(mSSL, static_cast<const char*>(data) + sent, static_cast<int>(writeSize));
				if (s < 0) {
					if (const int error = SSL_get_error(mSSL, static_cast<int>(s)); error == SSL_ERROR_SYSCALL || error == SSL_ERROR_SSL || error == SSL_ERROR_ZERO_RETURN) {
						close();
						return;
					}
				}
			}
			if (s > 0) {
				sent += s;
			}
		}
	}

	void Socket::writeString(const std::string& str) {
		write(str.c_str(), str.length());
	}

	size_t Socket::read(void* buffer, const size_t size) {
		size_t bufferCopySize = 0;
		if (const size_t bufferSize = mBufferEnd - mBufferPos; bufferSize > 0) {
			bufferCopySize = size > bufferSize ? bufferSize : size;
			memcpy(buffer, mBuffer + mBufferPos, bufferCopySize);
			mBufferPos += bufferCopySize;
			return bufferCopySize;
		}
		ssize_t read;
		if (!mHTTPS) {
			read = recv(mFD, static_cast<char*>(buffer) + bufferCopySize, size - bufferCopySize, 0);
		}
		else {
			read = SSL_read(mSSL, static_cast<char*>(buffer) + bufferCopySize, static_cast<int>(size - bufferCopySize));
		}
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
			ssize_t read;
			if (!mHTTPS) {
				read = recv(mFD, mBuffer, sizeof(mBuffer), 0);
				if (read == 0) {
					close();
					return result;
				}
				if (read == -1) {
					if (errno == EPIPE || errno == ECONNRESET || errno == EBADF) {
						close();
						return result;
					}
					mBufferEnd = 0;
				}
			}
			else {
				read = SSL_read(mSSL, mBuffer, sizeof(mBuffer));
				if (read <= 0) {
					if (const int error = SSL_get_error(mSSL, static_cast<int>(read)); error == SSL_ERROR_SYSCALL || error == SSL_ERROR_SSL || error == SSL_ERROR_ZERO_RETURN) {
						close();
						return result;
					}
				}
			}
			if (read > 0) {
				mBufferEnd = read;
			}
		}
	}

	bool Socket::available() {
		if (mBufferPos < mBufferEnd) {
			return true;
		}
		if (!mOpen) {
			return false;
		}
		if (mHTTPS && SSL_pending(mSSL) > 0) {
			return true;
		}
		mBufferPos = 0;
		mBufferEnd = 0;
		ssize_t read;
		if (!mHTTPS) {
			read = recv(mFD, mBuffer, sizeof(mBuffer), 0);
			if (read == -1) {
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
		}
		else {
			read = SSL_read(mSSL, mBuffer, sizeof(mBuffer));
			if (read < 0) {
				if (const int error = SSL_get_error(mSSL, static_cast<int>(read)); error == SSL_ERROR_SYSCALL || error == SSL_ERROR_SSL || error == SSL_ERROR_ZERO_RETURN) {
					close();
					return false;
				}
			}
		}
		if (read > 0) {
			mBufferEnd = read;
			return true;
		}
		return false;
	}

	void Socket::close() {
		if (!mOpen) {
			return;
		}
		if (mHTTPS) {
			SSL_shutdown(mSSL);
			SSL_free(mSSL);
		}
		shutdown(mFD, SHUT_WR);
		::close(mFD);
		mOpen = false;
	}
}
