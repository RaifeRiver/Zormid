#include "HTTPHeader.h"

#include <iostream>
#include <ranges>
#include <thread>

#include "openssl/err.h"
#include "openssl/ssl.h"

#include "util/SSL.h"
#include "util/StringHelper.h"

namespace zormid::net::http {
	void HTTPRequestHeader::write(Socket& socket) {
		socket.writeString(toString());
	}

	void HTTPRequestHeader::writeHTTPS(const std::string& host) {
		const std::string str = toString();
		std::thread([host, str] {
			Socket socket(host, 443);
			SSL* ssl = SSL_new(util::ssl::getClientSSLContext());
			SSL_set_fd(ssl, socket.getFD());
			SSL_set_tlsext_host_name(ssl, host.c_str());
	#if OPENSSL_VERSION_MAJOR >= 4
			SSL_set1_dnsname(ssl, host.c_str());
	#else
			SSL_set1_host(ssl, host.c_str());
	#endif
			if (SSL_connect(ssl) <= 0) {
				ERR_print_errors_fp(stderr);
			}
			SSL_write(ssl, str.c_str(), static_cast<int>(str.size()));
			char buffer[4096];
			if (SSL_read(ssl, buffer, sizeof(buffer)) == 0) {
				ERR_print_errors_fp(stderr);
			}
			SSL_shutdown(ssl);
			SSL_free(ssl);
			socket.close();
		}).detach();
	}

	std::string HTTPRequestHeader::toString() {
		std::string header = type + " " + path + " " + protocol + "\r\n";
		bool hasConnectionHeader = false;
		for (const auto& key : headers | std::views::keys) {
			if (util::string::toLower(key) == "connection") {
				hasConnectionHeader = true;
				break;
			}
		}
		if (!hasConnectionHeader) {
			headers["Connection"] = "close";
		}
		headers["Content-Length"] = std::to_string(body.size());
		for (const auto& [key, value] : headers) {
			header += key + ": " += value + "\r\n";
		}
		header += "\r\n";
		if (!body.empty()) {
			header += body;
		}
		return header;
	}

	void HTTPResponseHeader::write(Socket& socket) {
		std::string header = protocol + " " + std::to_string(statusCode) + " " + statusMessage + "\r\n";
		headers["Content-Length"] = std::to_string(body.size());
		for (const auto& [key, value] : headers) {
			header += key + ": " += value + "\r\n";
		}
		header += "\r\n";
		if (!body.empty()) {
			header += body;
		}
		socket.writeString(header);
	}
}
