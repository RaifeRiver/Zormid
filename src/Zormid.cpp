#include "Zormid.h"

#include <csignal>
#include <filesystem>
#include <iostream>
#include <ranges>
#include <thread>

#include "CommandProcessor.h"
#include "client/Client.h"
#include "net/Socket.h"
#include "net/http/HTTPServer.h"
#include "net/http/WebSocket.h"
#include "site/App.h"
#include "site/Auth.h"
#include "site/Subscribe.h"
#include "user/UserManager.h"
#include "util/Base64.h"
#include "util/ES256.h"
#include "util/FileHelper.h"
#include "util/FileStream.h"
#include "util/MimeType.h"
#include "util/SSL.h"
#include "util/StringHelper.h"

namespace zormid {
	void Zormid::run() {
		std::chrono::time_point<std::chrono::steady_clock> previousTime = std::chrono::steady_clock::now();
		while (mRunning) {
			mServer->accept();
			for (uint32_t i = 0; i < mClients.size(); i++) {
				mClients[i]->process();
				if (!mClients[i]->isOpen()) {
					mClients.erase(mClients.begin() + i--);
				}
			}
			for (const std::unique_ptr<client::Client>& client: mClients) {
				client->writeAll();
			}
			for (user::User& user : user::manager::getLoadedUsers() | std::views::values) {
				user.clearWriteQueue();
			}
			command::processInput(*this);
			std::chrono::time_point<std::chrono::steady_clock> time = std::chrono::steady_clock::now();
			auto loopTime = std::chrono::duration_cast<std::chrono::milliseconds>(time - previousTime);
			previousTime = time;
			std::this_thread::sleep_for(std::chrono::milliseconds(10) - loopTime);
		}
		user::manager::unloadAllUsers();
	}

	void Zormid::stop() {
		mRunning = false;
		std::cout << "Stopping Zormid..." << std::endl;
	}

	void Zormid::init() {
		sInstance = std::unique_ptr<Zormid>(new Zormid());
	}

	static void write404Message(const std::unique_ptr<net::Socket>& client) {
		const std::optional<std::string> data = util::file::readFile("../res/site/not-found.html");
		net::http::HTTPResponseHeader response;
		response.statusCode = 404;
		response.statusMessage = "Not Found";
		response.headers["Content-Type"] = "text/html";
		if (data.has_value()) {
			response.body = *data;
		}
		else {
			response.body = "404 Not Found";
		}
		response.write(*client);
		client->close();
	}

	Zormid::Zormid() {
		std::cout << "Starting Zormid server " << ZORMID_VERSION << "..." << std::endl;
		user::manager::init();
		const std::vector<char> privateKey = util::base64::decodeURL(mConfig.getVapidPrivateKey());
		util::es256::init(privateKey.data());
		util::ssl::init(mConfig.getCertificatePath().c_str(), mConfig.getPrivateKeyPath().c_str());
		std::signal(SIGPIPE, SIG_IGN);
		std::cout << "Starting HTTP server..." << std::endl;
		mServer = std::make_unique<net::http::HTTPServer>(mConfig.getPort(), true);
		mServer->setClientHandler([&](net::http::HTTPRequestHeader request, std::unique_ptr<net::Socket> client) {
			net::http::HTTPResponseHeader response;
			if (auto upgradeInsecureRequestsIt = request.headers.find("upgrade-insecure-requests"); !client->isHTTPS() && upgradeInsecureRequestsIt != request.headers.end() && upgradeInsecureRequestsIt->second == "1") {
				if (request.headers.contains("via")) {
					goto skipHTTPSCheck;
				}
				if (auto forwardedIt = request.headers.find("forwarded"); forwardedIt != request.headers.end() && util::string::toLower(forwardedIt->second).find("proto=https") != std::string::npos) {
					goto skipHTTPSCheck;
				}
				if (auto xForwardedProtoIt = request.headers.find("x-forwarded-proto"); xForwardedProtoIt != request.headers.end() && util::string::toLower(xForwardedProtoIt->second).find("https") != std::string::npos) {
					goto skipHTTPSCheck;
				}
				response.statusCode = 307;
				response.statusMessage = "Temporary Redirect";
				response.headers["Location"] = "https://" + request.headers["host"] + request.path;
				response.write(*client);
				client->close();
				return;
			}
			skipHTTPSCheck:
			if (util::string::toLower(request.headers["connection"]) == "upgrade" && util::string::toLower(request.headers["upgrade"]) == "websocket") {
				mClients.push_back(std::make_unique<client::Client>(std::make_unique<net::http::WebSocket>(std::move(client), request)));
				return;
			}
			if (request.path == "/app" || request.path.starts_with("/app/")) {
				site::app(request, response);
				response.write(*client);
				client->close();
				return;
			}
			if (request.path.starts_with("/auth")) {
				site::auth(request, response);
				response.write(*client);
				client->close();
				return;
			}
			if (request.path.starts_with("/f/")) {
				response.statusCode = 302;
				response.statusMessage = "Found";
				response.headers["Location"] = "/app/";
				response.headers["Set-Cookie"] = "add-friend=" + std::string(request.path.substr(3)) + "; Path=/";
				response.write(*client);
				client->close();
				return;
			}
			if (bool startsWithU = request.path.starts_with("/u/"); startsWithU || request.path.starts_with("/upload/")) {
				std::string dir = "../data/uploads/" + request.path.substr(startsWithU ? 3 : 8, 2);
				if (!std::filesystem::is_directory(dir)) {
					write404Message(client);
					return;
				}
				std::string file = dir + "/" + request.path.substr(startsWithU ? 5 : 10);
				if (!std::filesystem::exists(file)) {
					write404Message(client);
					return;
				}
				util::IFileStream fileStream(file);
				std::string fileName;
				fileStream >> fileName;
				uint32_t size;
				fileStream >> size;
				auto buffer = static_cast<char*>(malloc(size));
				fileStream.read(buffer, size);
				response.statusCode = 200;
				response.statusMessage = "OK";
				response.headers["Zormid-File-Name"] = util::base64::encode(fileName.c_str(), fileName.length());
				response.headers["Content-Type"] = util::getMimeType(fileName, file);
				response.body = std::string(buffer, size);
				response.write(*client);
				free(buffer);
				client->close();
				return;
			}
			if (request.path == "/subscribe") {
				site::subscribe(request, response);
				response.write(*client);
				client->close();
				return;
			}
			if (request.path == "/") {
				const std::optional<std::string> data = util::file::readFile("../res/site/home.html");
				if (!data.has_value()) {
					write404Message(client);
					return;
				}
				response.statusCode = 200;
				response.statusMessage = "OK";
				response.body = data.value();
				response.headers["Content-Type"] = "text/html";
				response.write(*client);
				client->close();
				return;
			}
			std::optional<std::string> data = util::file::readFile("../res/site/" + request.path);
			if (!data.has_value()) {
				write404Message(client);
				return;
			}
			if (request.path == "/res/scripts/worker.js") {
				data = {util::string::replaceAll(*data, "%VAPID_PUBLIC_KEY%", mConfig.getVapidPublicKey())};
			}
			response.statusCode = 200;
			response.statusMessage = "OK";
			response.body = data.value();
			response.headers["Content-Type"] = util::getMimeType(request.path, "../res/site/" + request.path);
			response.write(*client);
			client->close();
		});
		std::cout << "Zormid started successfully" << std::endl;
	}
}
