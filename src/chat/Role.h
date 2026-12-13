#pragma once

#include <string>

#include "util/Colour.h"

namespace zormid::chat {
	struct RoleID {
		RoleID();

		explicit RoleID(const char* id);

		explicit operator const char*() const {
			return mID;
		}

		bool operator==(const RoleID& other) const = default;

	private:
		char mID[8] = {};
	};

	struct Role {
		RoleID id;
		std::string name;
		util::Colour colour;
	};
}
