#include "PushPayload.h"

#include <stdexcept>

#include "openssl/core_names.h"
#include "openssl/ec.h"
#include "openssl/kdf.h"
#include "openssl/param_build.h"
#include "openssl/rand.h"

namespace zormid::util::push_payload {
	static std::vector<uint8_t> hkdf(const std::vector<char>& salt, const std::vector<uint8_t>& ikm, const std::vector<uint8_t>& info, const size_t length) {
		EVP_KDF* kdf = EVP_KDF_fetch(nullptr, "HKDF", nullptr);
		EVP_KDF_CTX* ctx = EVP_KDF_CTX_new(kdf);
		EVP_KDF_free(kdf);
		OSSL_PARAM_BLD* bld = OSSL_PARAM_BLD_new();
		OSSL_PARAM_BLD_push_utf8_string(bld, OSSL_KDF_PARAM_DIGEST, "SHA256", 0);
		OSSL_PARAM_BLD_push_octet_string(bld, OSSL_KDF_PARAM_KEY, ikm.data(), ikm.size());
		OSSL_PARAM_BLD_push_octet_string(bld, OSSL_KDF_PARAM_SALT, salt.data(), salt.size());
		OSSL_PARAM_BLD_push_octet_string(bld, OSSL_KDF_PARAM_INFO, info.data(), info.size());
		const OSSL_PARAM* param = OSSL_PARAM_BLD_to_param(bld);
		std::vector<uint8_t> out(length);
		if (EVP_KDF_derive(ctx, out.data(), out.size(), param) <= 0) {
			EVP_KDF_CTX_free(ctx);
			throw std::runtime_error("HKDF failed");
		}
		EVP_KDF_CTX_free(ctx);
		return out;
	}

	std::vector<uint8_t> encryptPushPayload(char* payload, const size_t payloadLength, std::vector<char> p256dh, const std::vector<char>& auth) {
		EVP_PKEY* asKey = nullptr;
		EVP_PKEY_CTX* ctx = EVP_PKEY_CTX_new_id(EVP_PKEY_EC, nullptr);
		EVP_PKEY_keygen_init(ctx);
		EVP_PKEY_CTX_set_ec_paramgen_curve_nid(ctx, NID_X9_62_prime256v1);
		EVP_PKEY_keygen(ctx, &asKey);
		EVP_PKEY_CTX_free(ctx);
		size_t asPublicSize;
		EVP_PKEY_get_octet_string_param(asKey, OSSL_PKEY_PARAM_PUB_KEY, nullptr, 0, &asPublicSize);
		std::vector<uint8_t> asPublic(asPublicSize);
		EVP_PKEY_get_octet_string_param(asKey, OSSL_PKEY_PARAM_PUB_KEY, asPublic.data(), asPublicSize, &asPublicSize);
		EVP_PKEY_CTX* ecCtx = EVP_PKEY_CTX_new_from_name(nullptr, "EC", nullptr);
		EVP_PKEY_fromdata_init(ecCtx);
		OSSL_PARAM_BLD* bld = OSSL_PARAM_BLD_new();
		OSSL_PARAM_BLD_push_utf8_string(bld, OSSL_PKEY_PARAM_GROUP_NAME, "prime256v1", 0);
		OSSL_PARAM_BLD_push_octet_string(bld, OSSL_PKEY_PARAM_PUB_KEY, p256dh.data(), p256dh.size());
		OSSL_PARAM* param = OSSL_PARAM_BLD_to_param(bld);
		EVP_PKEY* ecKey = nullptr;
		EVP_PKEY_fromdata(ecCtx, &ecKey, EVP_PKEY_PUBLIC_KEY, param);
		EVP_PKEY_CTX_free(ecCtx);
		EVP_PKEY_CTX* deriveCtx = EVP_PKEY_CTX_new(asKey, nullptr);
		EVP_PKEY_derive_init(deriveCtx);
		EVP_PKEY_derive_set_peer(deriveCtx, ecKey);
		size_t secretSize = 0;
		EVP_PKEY_derive(deriveCtx, nullptr, &secretSize);
		std::vector<uint8_t> secret(secretSize);
		EVP_PKEY_derive(deriveCtx, secret.data(), &secretSize);
		EVP_PKEY_CTX_free(deriveCtx);
		EVP_PKEY_free(asKey);
		EVP_PKEY_free(ecKey);
		std::vector<uint8_t> keyInfo = {'W', 'e', 'b', 'P', 'u', 's', 'h', ':', ' ', 'i', 'n', 'f', 'o', 0};
		keyInfo.insert(keyInfo.end(), p256dh.begin(), p256dh.end());
		keyInfo.insert(keyInfo.end(), asPublic.begin(), asPublic.end());
		const std::vector<uint8_t> ikm = hkdf(auth, secret, keyInfo, 32);
		std::vector<char> salt(16);
		if (RAND_bytes(reinterpret_cast<unsigned char*>(salt.data()), static_cast<int>(salt.size())) != 1) {
			throw std::runtime_error("Error generating random salt");
		}
		const std::vector<uint8_t> cekInfo = {'C', 'o', 'n', 't', 'e', 'n', 't', '-', 'E', 'n', 'c', 'o', 'd', 'i', 'n' ,'g', ':', ' ', 'a', 'e', 's', '1', '2', '8', 'g', 'c', 'm', 0};
		const std::vector<uint8_t> cek = hkdf(salt, ikm, cekInfo, 16);
		const std::vector<uint8_t> nonceInfo = {'C', 'o', 'n', 't', 'e', 'n', 't', '-', 'E', 'n', 'c', 'o', 'd', 'i', 'n', 'g', ':', ' ', 'n', 'o', 'n', 'c', 'e', 0};
		const std::vector<uint8_t> nonce = hkdf(salt, ikm, nonceInfo, 12);
		std::vector<uint8_t> payloadText(payload, payload + payloadLength);
		payloadText.push_back(2);
		EVP_CIPHER_CTX* cipherCtx = EVP_CIPHER_CTX_new();
		EVP_EncryptInit_ex(cipherCtx, EVP_aes_128_gcm(), nullptr, nullptr, nullptr);
		EVP_CIPHER_CTX_ctrl(cipherCtx, EVP_CTRL_GCM_SET_IVLEN, static_cast<int>(nonce.size()), nullptr);
		EVP_EncryptInit_ex(cipherCtx, nullptr, nullptr, cek.data(), nonce.data());
		std::vector<uint8_t> cipherText(payloadText.size() + 16);
		int length = 0;
		EVP_EncryptUpdate(cipherCtx, cipherText.data(), &length, payloadText.data(), static_cast<int>(payloadText.size()));
		int cipherTextLength = length;
		EVP_EncryptFinal_ex(cipherCtx, cipherText.data() + length, &cipherTextLength);
		cipherTextLength += length;
		EVP_CIPHER_CTX_ctrl(cipherCtx, EVP_CTRL_GCM_GET_TAG, 16, cipherText.data() + cipherTextLength);
		cipherText.resize(cipherTextLength + 16);
		EVP_CIPHER_CTX_free(cipherCtx);
		std::vector<uint8_t> body;
		body.reserve(21 + asPublic.size() + cipherText.size());
		body.insert(body.end(), salt.begin(), salt.end());
		constexpr uint32_t rs = 4096;
		body.push_back((rs >> 24) & 0xFF);
		body.push_back((rs >> 16) & 0xFF);
		body.push_back((rs >> 8) & 0xFF);
		body.push_back(rs & 0xFF);
		body.push_back(static_cast<uint8_t>(asPublic.size()));
		body.insert(body.end(), asPublic.begin(), asPublic.end());
		body.insert(body.end(), cipherText.begin(), cipherText.end());
		return body;
	}
}
