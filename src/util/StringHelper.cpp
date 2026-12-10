#include "StringHelper.h"

namespace zormid::util::string {
	std::string replaceAll(const std::string& str, const std::string& from, const std::string& to) {
		std::string result = str;
		size_t pos = 0;
		while ((pos = result.find(from, pos)) != std::string::npos) {
			result.replace(pos, from.length(), to);
			pos += to.length();
		}
		return result;
	}

	std::vector<std::string> split(const std::string& str, const std::string& delimiter, size_t max) {
		std::vector<std::string> result;
		size_t pos = 0;
		size_t nextPos;
		while ((nextPos = str.find(delimiter, pos)) != std::string::npos) {
			result.push_back(str.substr(pos, nextPos - pos));
			pos = nextPos + delimiter.length();
			if (max != 0) {
				max--;
				if (max == 0) {
					break;
				}
			}
		}
		if (pos < str.length()) {
			result.push_back(str.substr(pos));
		}
		return result;
	}

	std::string toLower(const std::string& str) {
		std::string result = str;
		for (char& c : result) {
			c = static_cast<char>(std::tolower(c));
		}
		return result;
	}

	static char hexToInt(const char c) {
		return static_cast<char>(c >= '0' && c <= '9' ? c - '0' : c >= 'A' && c <= 'F' ? c - 'A' + 10 : c - 'a' + 10);
	}

	std::string decodeURL(const std::string& str) {
		std::string result = replaceAll(str, "+", " ");
		size_t pos = 0;
		size_t nextPos;
		while ((nextPos = result.find('%', pos)) != std::string::npos) {
			if (nextPos + 2 >= str.size()) {
				break;
			}
			const char first = result[nextPos + 1];
			if (!((first >= '0' && first <= '9') || (first >= 'A' && first <= 'F') || (first >= 'a' && first <= 'f'))) {
				pos = nextPos + 1;
				continue;
			}
			const char second = result[nextPos + 2];
			if (!((second >= '0' && second <= '9') || (second >= 'A' && second <= 'F') || (second >= 'a' && second <= 'f'))) {
				pos = nextPos + 2;
				continue;
			}
			result.replace(nextPos, 3, std::string(1, static_cast<char>(hexToInt(first) << 4 | hexToInt(second))));
			pos = nextPos + 1;
		}
		return result;
	}
}
