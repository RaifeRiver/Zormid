#include "SSL.h"

#include <stdexcept>

#include "openssl/err.h"
#include "openssl/ssl.h"

namespace zormid::util::ssl {
	static SSL_CTX* clientCtx;
	static SSL_CTX* serverCtx;

	void init(const char* certificateFile, const char* privateKeyFile) {
		clientCtx = SSL_CTX_new(TLS_client_method());
		if (!clientCtx) {
			ERR_print_errors_fp(stderr);
			throw std::runtime_error("Failed to create client context");
		}
		SSL_CTX_set_default_verify_paths(clientCtx);
		SSL_CTX_set_verify(clientCtx, SSL_VERIFY_PEER, nullptr);

		serverCtx = SSL_CTX_new(TLS_server_method());
		if (!serverCtx) {
			ERR_print_errors_fp(stderr);
			throw std::runtime_error("Failed to create server context");
		}
		SSL_CTX_set_min_proto_version(serverCtx, TLS1_2_VERSION);
		if (SSL_CTX_use_certificate_file(serverCtx, certificateFile, SSL_FILETYPE_PEM) <= 0) {
			ERR_print_errors_fp(stderr);
			throw std::runtime_error("Failed to load certificate file");
		}
		if (SSL_CTX_use_PrivateKey_file(serverCtx, privateKeyFile, SSL_FILETYPE_PEM) <= 0) {
			ERR_print_errors_fp(stderr);
			throw std::runtime_error("Failed to load private key file");
		}
		if (!SSL_CTX_check_private_key(serverCtx)) {
			ERR_print_errors_fp(stderr);
			throw std::runtime_error("Private key validation failed");
		}
	}

	SSL_CTX* getClientSSLContext() {
		return clientCtx;
	}

	SSL_CTX* getServerSSLContext() {
		return serverCtx;
	}
}
