#include "ES256.h"

#include "openssl/core_names.h"
#include "openssl/ecdsa.h"
#include "openssl/err.h"
#include "openssl/evp.h"
#include "openssl/types.h"
#include "openssl/param_build.h"

namespace zormid::util::es256 {
	static EVP_PKEY* pKey;

	void init(const void* privateKey) {
		BIGNUM* privateBignum = BN_bin2bn(static_cast<const unsigned char*>(privateKey), 32, nullptr);
		OSSL_PARAM_BLD* bld = OSSL_PARAM_BLD_new();
		OSSL_PARAM_BLD_push_utf8_string(bld, OSSL_PKEY_PARAM_GROUP_NAME, "prime256v1", 0);
		OSSL_PARAM_BLD_push_BN(bld, OSSL_PKEY_PARAM_PRIV_KEY, privateBignum);
		OSSL_PARAM* param = OSSL_PARAM_BLD_to_param(bld);
		EVP_PKEY_CTX* ctx = EVP_PKEY_CTX_new_from_name(nullptr, "EC", nullptr);
		EVP_PKEY_fromdata_init(ctx);
		EVP_PKEY_fromdata(ctx, &pKey, EVP_PKEY_KEYPAIR, param);
		BN_free(privateBignum);
		OSSL_PARAM_free(param);
		OSSL_PARAM_BLD_free(bld);
		EVP_PKEY_CTX_free(ctx);
	}

	std::vector<uint8_t> sign(const void* input, const size_t size) {
		EVP_MD_CTX* ctx = EVP_MD_CTX_new();
		EVP_DigestSignInit(ctx, nullptr, EVP_sha256(), nullptr, pKey);;
		size_t signSize = 0;
		EVP_DigestSign(ctx, nullptr, &signSize, static_cast<const unsigned char*>(input), size);
		const auto sign = new unsigned char[signSize];
		EVP_DigestSign(ctx, sign, &signSize, static_cast<const unsigned char*>(input), size);
		EVP_MD_CTX_free(ctx);
		const unsigned char* constSign = sign;
		ECDSA_SIG* ecdsaSig = d2i_ECDSA_SIG(nullptr, &constSign, static_cast<long>(signSize));
		const BIGNUM* r;
		const BIGNUM* s;
		ECDSA_SIG_get0(ecdsaSig, &r, &s);
		std::vector<uint8_t> sig(64);
		BN_bn2binpad(r, sig.data(), 32);
		BN_bn2binpad(s, sig.data() + 32, 32);
		ECDSA_SIG_free(ecdsaSig);
		delete[] sign;
		return sig;
	}
}
