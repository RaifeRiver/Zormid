#include "SSL.h"

#include <openssl/err.h>
#include <openssl/ssl.h>

namespace zormid::util::ssl {
	static SSL_CTX* ctx;

	void init() {
		ctx = SSL_CTX_new(TLS_client_method());
		if (!ctx) {
			ERR_print_errors_fp(stderr);
		}
		SSL_CTX_set_default_verify_paths(ctx);
		SSL_CTX_set_verify(ctx, SSL_VERIFY_PEER, nullptr);
	}

	SSL_CTX* getSSLContext() {
		return ctx;
	}
}
