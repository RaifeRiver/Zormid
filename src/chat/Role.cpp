#include "Role.h"

#include <cstring>
#include <random>

namespace zormid::chat {
	RoleID::RoleID() {
		std::random_device randomDevice;
		for (char& c : mID) {
			c = static_cast<char>(randomDevice());
		}
	}

	RoleID::RoleID(const char* id) {
		memcpy(mID, id, 8);
	}
}
