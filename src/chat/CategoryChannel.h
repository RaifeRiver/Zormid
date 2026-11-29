#pragma once

#include "Channel.h"

namespace zormid::chat {
	class CategoryChannel : public Channel {
	public:
		explicit CategoryChannel(const ChannelID& id);

		[[nodiscard]] std::vector<ChannelID>& getSubchannels() {
			return mSubchannels;
		}

		~CategoryChannel() override;

	protected:
		void deleteChannel_() override;

		void createNewSave_() override;

	private:
		std::vector<ChannelID> mSubchannels = {};
	};
}
