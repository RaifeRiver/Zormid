#pragma once

#include <openssl/types.h>

namespace zormid::util::ssl {
	void init();

	SSL_CTX* getSSLContext();
}
