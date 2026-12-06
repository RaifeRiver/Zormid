#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace zormid::util::push_payload {
	std::vector<uint8_t> encryptPushPayload(char* payload, size_t payloadLength, std::vector<char> p256dh, const std::vector<char>& auth);
}
