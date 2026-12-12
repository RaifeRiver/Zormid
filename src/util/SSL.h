#pragma once

#include "openssl/types.h"

namespace zormid::util::ssl {
	void init(const char* certificateFile, const char* privateKeyFile);

	SSL_CTX* getClientSSLContext();

	SSL_CTX* getServerSSLContext();
}
