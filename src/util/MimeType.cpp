#include "MimeType.h"

#include <algorithm>
#include <fstream>
#include <iostream>

#include "StringHelper.h"

namespace zormid::util {
	constexpr char WEBM_CLUSTER[] = "\x1F\x43\xB6\x75";
	constexpr char WEBM_VIDEO[] = "\x83\x81\x01";
	constexpr char WEBM_AUDIO[] = "\x83\x81\x02";

	bool isWebmAudio(const std::string& name) {
		char buffer[8192];
		std::ifstream file(name, std::ifstream::binary);
		if (!file.is_open()) {
			return false;
		}
		char* end = buffer + file.read(buffer, sizeof(buffer)).gcount();
		end = std::search(buffer, end, WEBM_CLUSTER, WEBM_CLUSTER + 4);
		if (std::search(buffer, end, WEBM_VIDEO, WEBM_VIDEO + 3) != end) {
			return false;
		}
		if (std::search(buffer, end, WEBM_AUDIO, WEBM_AUDIO + 3) != end) {
			return true;
		}
		return false;
	}

	std::string getMimeType(std::string name, const std::string& path) {
		name = string::toLower(name);
		if (name.ends_with(".html")) {
			return "text/html";
		}
		else if (name.ends_with(".css")) {
			return "text/css";
		}
		if (name.ends_with(".js")) {
			return "text/javascript";
		}
		if (name.ends_with(".json")) {
			return "application/json";
		}
		if (name.ends_with(".png")) {
			return "image/png";
		}
		if (name.ends_with(".jpg") || name.ends_with(".jpeg")) {
			return "image/jpeg";
		}
		if (name.ends_with(".webp")) {
			return "image/webp";
		}
		if (name.ends_with(".gif")) {
			return "image/gif";
		}
		if (name.ends_with(".mp4")) {
			return "video/mp4";
		}
		if (name.ends_with(".mov")) {
			return "video/quicktime";
		}
		if (name.ends_with(".mkv")) {
			return "video/x-matroska";
		}
		if (name.ends_with("avi")) {
			return "video/x-msvideo";
		}
		if (name.ends_with(".mp3")) {
			return "audio/mpeg";
		}
		if (name.ends_with(".wav")) {
			return "audio/wav";
		}
		if (name.ends_with(".aac")) {
			return "audio/aac";
		}
		if (name.ends_with(".ogg")) {
			return "audio/ogg";
		}
		if (name.ends_with(".flac")) {
			return "audio/flac";
		}
		if (name.ends_with(".weba")) {
			return "audio/webm";
		}
		if (name.ends_with(".ttf")) {
			return "font/ttf";
		}
		if (name.ends_with(".woff2")) {
			return "font/woff2";
		}
		if (name.ends_with(".webm")) {
			return isWebmAudio(path) ? "audio/webm" : "video/webm";
		}
		return "text/plain";
	}
}
