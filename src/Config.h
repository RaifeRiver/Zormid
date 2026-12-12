#pragma once

#include <cstdint>
#include <string>

namespace zormid {
	class Config {
	public:
		Config();

		[[nodiscard]] uint16_t getPort() const {
			return mPort;
		}

		void setPort(uint16_t port);

		[[nodiscard]] int64_t getMaxUploadSize() const {
			return mMaxUploadSize == -1 ? -1 : mMaxUploadSize * 1024 * 1024;
		}

		void setMaxUploadSize(int64_t maxUploadSize);

		[[nodiscard]] std::string getVapidPublicKey() const {
			return mVapidPublicKey;
		}

		[[nodiscard]] std::string getVapidPrivateKey() const {
			return mVapidPrivateKey;
		}

		[[nodiscard]] std::string getCertificatePath() const {
			return mCertificatePath;
		}

		[[nodiscard]] std::string getPrivateKeyPath() const {
			return mPrivateKeyPath;
		}

		void save() const;

	private:
		uint16_t mPort = 8443;
		int64_t mMaxUploadSize = -1;
		std::string mVapidPublicKey = "NONE";
		std::string mVapidPrivateKey = "NONE";
		std::string mCertificatePath = "REQUIRED";
		std::string mPrivateKeyPath = "REQUIRED";
	};
}
