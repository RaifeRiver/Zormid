#pragma once

#include <cstdint>
#include <vector>

#include "Channel.h"

namespace zormid::chat {
	constexpr uint32_t MESSAGE_INFO_FILE_VERSION = 0;

	struct Message;

	class TextChannel : public Channel {
	public:
		explicit TextChannel(const ChannelID& id);

		uint32_t send(const Message& message);

		void edit(uint32_t index, const std::string& content) const;

		[[nodiscard]] uint32_t getMessageCount() const {
			return mMessageCount;
		}

		[[nodiscard]] std::vector<Message> getMessages(uint32_t startIndex, uint32_t count) const;

	protected:
		void deleteChannel_() override;

		void createNewSave_() override;

	private:
		uint32_t mMessageCount = 0;
	};
}
