#pragma once

#include <cstdint>
#include <vector>

namespace zormid::util::es256 {
	void init(const void* privateKey);

	std::vector<uint8_t> sign(const void* input, size_t size);
}
