#include "Auth.h"

#include <chrono>
#include <cstring>
#include <iostream>

#include "user/User.h"
#include "user/UserManager.h"
#include "util/Base64.h"
#include "util/FileHelper.h"
#include "util/StringHelper.h"

namespace zormid::site {
	static std::string getPage(const std::string& type, const std::string& message = "") {
		if (const std::optional<std::string> data = util::file::readFile("../res/site/auth.html"); data) {
			std::string page = *data;
			page = util::string::replaceAll(page, "%login-type%", type);
			page = util::string::replaceAll(page, "%response-message%", message.empty() ? "" : "<p id=\"response-error\">" + message + "</p>");
			if (type == "Login") {
				page = util::string::replaceAll(page, "%switch-link%", "<p>No account? <a href=\"?type=signup\">Sign up</a></p>");
			}
			else if (type == "Sign Up") {
				page = util::string::replaceAll(page, "%switch-link%", "<p>Already have an account? <a href=\"?type=login\">Login</a></p>");
			}
			return page;
		}
		return "Internal server error";
	}

	std::pair<bool, std::optional<user::manager::UserID>> verifySessionCookies(const net::http::HTTPRequestHeader& request) {
		if (const auto cookieIt = request.headers.find("cookie"); cookieIt != request.headers.end()) {
			const std::string& cookieHeader = cookieIt->second;
			std::string userCookie;
			std::string sessionCookie;
			size_t pos = 0;
			while (pos < cookieHeader.length()) {
				size_t end = cookieHeader.find_first_of(';', pos);
				if (end == std::string::npos) {
					end = cookieHeader.length();
				}
				std::string cookie(cookieHeader.substr(pos, cookieHeader.find_first_of('=', pos) - pos));
				if (cookie.starts_with(' ')) {
					cookie = cookie.substr(1);
					pos++;
				}
				if (cookie == "user") {
					userCookie = cookieHeader.substr(pos + 5, end - pos - 5);
				}
				else if (cookie == "sessionID") {
					sessionCookie = cookieHeader.substr(pos + 10, end - pos - 10);
				}
				pos = end + 1;
			}
			if (!userCookie.empty() && !sessionCookie.empty()) {
				const std::vector<char> userChars = util::base64::decode(userCookie);
				if (userChars.size() != user::manager::USER_ID_SIZE) {
					return {false, {}};
				}
				const std::vector<char> sessionChars = util::base64::decode(sessionCookie);
				if (sessionChars.size() != 16) {
					return {false, {}};
				}
				const user::manager::UserID userID(userChars.data());
				if (!user::manager::exists(userID)) {
					return {false, {}};
				}
				std::string userAgent = "Unknown";
				if (const auto userAgentIt = request.headers.find("user-agent"); userAgentIt != request.headers.end()) {
					userAgent = userAgentIt->second;
				}
				for (user::User& user = user::manager::loadUser(userID); user::Session& session : user.getSessions()) {
					if (memcmp(sessionChars.data(), static_cast<const char*>(session), 16) == 0) {
						session.setUserAgent(userAgent);
						user::manager::unloadUser(userID);
						return {true, {userID}};
					}
				}
				user::manager::unloadUser(userID);
			}
		}
		return {false, {}};
	}

	void auth(const net::http::HTTPRequestHeader& request, net::http::HTTPResponseHeader& response) {
		if (verifySessionCookies(request).first) {
			response.statusCode = 303;
			response.statusMessage = "See Other";
			response.headers["Location"] = "/app/";
			return;
		}
		const bool signup = request.query == "type=signup";
		if (request.type == "GET") {
			response.statusCode = 200;
			response.statusMessage = "OK";
			response.headers["Content-Type"] = "text/html";
			response.body = getPage(signup ? "Sign Up" : "Login");
		}
		else if (request.type == "POST") {
			const std::string body = request.body;
			std::cout << util::string::replaceAll(body, "\n", "\\n") << std::endl;
			std::optional<std::string> username = {};
			std::optional<std::string> password = {};
			bool remember = false;
			for (const std::string& s : util::string::split(body, "&")) {
				std::vector<std::string> pair = util::string::split(s, "=", 1);
				if (pair.size() < 2) {
					response.statusCode = 400;
					response.statusMessage = "Bad Request";
					response.headers["Content-Type"] = "text/html";
					response.body = getPage(signup ? "Sign Up" : "Login", "Invalid form data");
					return;
				}
				const std::string& name = pair[0];
				const std::string& value = util::string::decodeURL(pair[1]);
				if (name == "username") {
					username = value;
				}
				else if (name == "password") {
					password = value;
				}
				else if (name == "remember") {
					remember = true;
				}
				else {
					response.statusCode = 400;
					response.statusMessage = "Bad Request";
					response.headers["Content-Type"] = "text/html";
					response.body = getPage(signup ? "Sign Up" : "Login", "Invalid form data");
					return;
				}
			}
			if (!username.has_value() || !password.has_value()) {
				response.statusCode = 400;
				response.statusMessage = "Bad Request";
				response.headers["Content-Type"] = "text/html";
				response.body = getPage(signup ? "Sign Up" : "Login", "Invalid form data");
				return;
			}
			std::optional<user::manager::UserID> userID = user::manager::getUserID(*username);
			user::User* user;
			if (signup) {
				if (userID && user::manager::exists(*userID)) {
					response.statusCode = 409;
					response.statusMessage = "Conflict";
					response.headers["Content-Type"] = "text/html";
					response.body = getPage("Sign Up", "User already exists");
					return;
				}
				user = &user::manager::create(*username, *password);
				userID = user->getID();
			}
			else {
				if (!userID || !user::manager::exists(*userID)) {
					response.statusCode = 404;
					response.statusMessage = "Not Found";
					response.headers["Content-Type"] = "text/html";
					response.body = getPage("Login", "User not found");
					return;
				}
				if (!user::manager::verify(*userID, *password)) {
					response.statusCode = 401;
					response.statusMessage = "Unauthorized";
					response.headers["Content-Type"] = "text/html";
					response.body = getPage("Login", "Incorrect password");
					return;
				}
				user = &user::manager::loadUser(*userID);
			}
			response.statusCode = 303;
			response.statusMessage = "See Other";
			response.headers["Location"] = "/app/";
			std::string userAgent = "Unknown";
			if (const auto userAgentIt = request.headers.find("user-agent"); userAgentIt != request.headers.end()) {
				userAgent = userAgentIt->second;
			}
			const user::Session& session = user->startSession(userAgent);
			const std::string sessionStr = util::base64::encode(static_cast<const char*>(session), 16);
			if (remember) {
				std::chrono::system_clock::time_point expiryTime = std::chrono::system_clock::now() + std::chrono::days(30);
				const std::string expiryStr = std::format("{:%A, %d %B %Y  %T}", expiryTime);
				response.headers["Set-Cookie"] = "user=" + util::base64::encode(static_cast<const char*>(*userID), user::manager::USER_ID_SIZE) + "; Expires=" + expiryStr + "\nSet-Cookie: sessionID=" + sessionStr + "; Expires=" + expiryStr;
			}
			else {
				response.headers["Set-Cookie"] = "user=" + util::base64::encode(static_cast<const char*>(*userID), user::manager::USER_ID_SIZE) + "\nSet-Cookie: sessionID=" + sessionStr;
			}
			user::manager::unloadUser(*userID);
		}
	}
}
