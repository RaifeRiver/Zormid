#include "Subscribe.h"

#include "Auth.h"
#include "user/User.h"
#include "user/UserManager.h"
#include "util/StringHelper.h"

namespace zormid::site {
	void subscribe(const net::http::HTTPRequestHeader& request, net::http::HTTPResponseHeader& response) {
		auto [verified, userID] = verifySessionCookies(request);
		if (!verified) {
			response.statusCode = 401;
			response.statusMessage = "Unauthorized";
			return;
		}
		user::User& user = user::manager::loadUser(*userID);
		const std::vector<std::string> splitBody = util::string::split(request.body, "\n");
		user.subscribePushNotifications({.endpoint = splitBody[0], .p256dhKey = splitBody[1], .authKey = splitBody[2], .origin = splitBody[3]});
		user::manager::unloadUser(*userID);
		response.statusCode = 200;
		response.statusMessage = "OK";
	}
}
