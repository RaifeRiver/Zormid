#pragma once

#include "net/http/HTTPHeader.h"
#include "user/UserManager.h"

namespace zormid::site {
	std::pair<bool, std::optional<user::manager::UserID>> verifySessionCookies(const net::http::HTTPRequestHeader& request);

	void auth(const net::http::HTTPRequestHeader& request, net::http::HTTPResponseHeader& response);
}
