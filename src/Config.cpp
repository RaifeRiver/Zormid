#include "Config.h"

#include <fstream>

#include "util/StringHelper.h"

namespace zormid {
	Config::Config() {
		std::ifstream file("../data/zormid.conf");
		if (!file.is_open()) {
			save();
			return;
		}
		std::string line;
		while (std::getline(file, line)) {
			if (line.starts_with('#')) {
				continue;
			}
			std::vector<std::string> splitLine = util::string::split(line, "=", 1);
			if (splitLine.size() != 2) {
				continue;
			}
			if (splitLine[0] == "port") {
				if (const int port = std::stoi(splitLine[1]); port > 0 && port < 65535) {
					mPort = port;
				}
			}
			else if (splitLine[0] == "max_upload_size") {
				try {
					mMaxUploadSize = std::stoll(splitLine[1]);
				}
				catch (std::exception&) {}
				if (mMaxUploadSize < -1) {
					mMaxUploadSize = -1;
				}
			}
			else if (splitLine[0] == "vapid_public_key") {
				mVapidPublicKey = splitLine[1];
			}
			else if (splitLine[0] == "vapid_private_key") {
				mVapidPrivateKey = splitLine[1];
			}
			else if (splitLine[0] == "certificate_path") {
				mCertificatePath = splitLine[1];
			}
			else if (splitLine[0] == "private_key_path") {
				mPrivateKeyPath = splitLine[1];
			}
		}
		save();
	}

	void Config::setPort(const uint16_t port) {
		mPort = port;
	}

	void Config::setMaxUploadSize(const int64_t maxUploadSize) {
		mMaxUploadSize = maxUploadSize == -1 ? -1 : maxUploadSize / 1024 / 1024;
	}

	void Config::save() const {
		std::ofstream file("../data/zormid.conf");
		if (!file.is_open()) {
			return;
		}
		file << "# The port of the web server used to connect to Zormid" << std::endl;
		file << "port=" << mPort << std::endl;

		file << std::endl;
		file << "# The maximum file size in megabytes to allow uploading" << std::endl;
		file << "# Set to -1 to disable limit and 0 to disable uploading" << std::endl;
		file << "max_upload_size=" << mMaxUploadSize << std::endl;

		file << std::endl;
		file << "# The public VAPID key" << std::endl;
		file << "# Only required for push notifications" << std::endl;
		file << "vapid_public_key=" << mVapidPublicKey << std::endl;

		file << std::endl;
		file << "# The private VAPID key" << std::endl;
		file << "# Only required for push notifications" << std::endl;
		file << "vapid_private_key=" << mVapidPrivateKey << std::endl;

		file << std::endl;
		file << "# The path to the certificate file" << std::endl;
		file << "# Used for HTTPS encryption" << std::endl;
		file << "certificate_path=" << mCertificatePath << std::endl;

		file << std::endl;
		file << "# The path to the private key file" << std::endl;
		file << "# Used for HTTPS encryption" << std::endl;
		file << "private_key_path=" << mPrivateKeyPath << std::endl;
	}
}
