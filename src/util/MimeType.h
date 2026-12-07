#pragma once

#include <string>

namespace zormid::util {
	bool isWebmAudio(const std::string& name);

	std::string getMimeType(std::string name, const std::string& path);
}
