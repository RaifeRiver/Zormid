let textDecoder = new TextDecoder();

export const USER_ID_LENGTH = 12;
export const CHANNEL_ID_LENGTH = 20;
export const FILE_ID_LENGTH = 20;

export const UserStatus = Object.freeze({
    OFFLINE: 0,
    ONLINE: 1
});

export const ChannelType = Object.freeze({
    TEXT: 0,
    VOICE: 1,
    CATEGORY: 2
});

export const ChannelUsersType = Object.freeze({
    USER_LIST: 0,
    PARENT: 1
});

export const UploadStatus = Object.freeze({
    UPLOAD: 0,
    TOO_LARGE: 1,
    EXISTS: 2
});

export class PacketReader {
    #view;
    #index = 0;

    constructor(buffer) {
        this.#view = new DataView(buffer);
    }

    readUint8() {
        return this.#view.getUint8(this.#index++);
    }

    readUint32() {
        let value = this.#view.getUint32(this.#index, true);
        this.#index += 4;
        return value;
    }

    readInt64() {
        let value = this.#view.getBigInt64(this.#index, true);
        this.#index += 8;
        return value;
    }

    readBool() {
        return this.readUint8() !== 0;
    }

    readString() {
        let length = this.readUint32();
        let bytes = new Uint8Array(this.#view.buffer, this.#index, length);
        this.#index += length;
        return textDecoder.decode(bytes);
    }

    readIDString(length) {
        let idString = "";
        for (let i = 0; i < length; i++) {
            idString += String.fromCharCode(this.readUint8());
        }
        return idString;
    }

    readArray(reader) {
        let length = this.readUint32();
        let array = [];
        for (let i = 0; i < length; i++) {
            array.push(reader.call(this));
        }
        return array;
    }

    readOptional(reader) {
        let present = this.readBool();
        if (present) {
            return reader.call(this);
        }
        return null;
    }

    readUserIDString() {
        return this.readIDString(USER_ID_LENGTH);
    }

    readUserStatus() {
        let status = this.readUint32();
        if (status > 1) {
            throw new TypeError("Invalid user status");
        }
        return status;
    }

    readUser() {
        let id = this.readUserIDString();
        let username = this.readString();
        let avatar = this.readString();
        let status = this.readUserStatus();
        return {id, username, avatar, status};
    }

    readChannelIDString() {
        return this.readIDString(CHANNEL_ID_LENGTH);
    }

    readChannelType() {
        let type = this.readUint32();
        if (type > 2) {
            throw new TypeError("Invalid channel type");
        }
        return type;
    }

    readChannel() {
        let id = this.readChannelIDString();
        let type = this.readChannelType();
        let name = this.readString();
        return {id, type, name};
    }

    readChannelUsersType() {
        let type = this.readUint32();
        if (type > 1) {
            throw new TypeError("Invalid channel users type");
        }
        return type;
    }

    readChannelUsers() {
        let type = this.readChannelUsersType();
        if (type === ChannelUsersType.USER_LIST) {
            let users = this.readArray(this.readUser);
            return {type, users};
        }
        else if (type === ChannelUsersType.PARENT) {
            let parent = this.readChannelIDString();
            return {type, parent};
        }
    }

    readExtendedChannel() {
        let channel = this.readChannel();
        channel.users = this.readChannelUsers();
        if (channel.type === ChannelType.TEXT) {
            channel.messageInfo = {};
            channel.messageInfo.count = this.readUint32();
            channel.messageInfo.lastRead = this.readUint32();
        }
        else if (channel.type === ChannelType.VOICE) {
            channel.voiceInfo = {};
            channel.voiceInfo.activeUsers = this.readArray(this.readUserIDString);
        }
        else if (channel.type === ChannelType.CATEGORY) {
            channel.categoryInfo = {};
            channel.categoryInfo.subchannels = this.readArray(this.readExtendedChannel);
        }
        return channel;
    }

    readTimestamp() {
        return new Date(Number(this.readInt64()));
    }

    readMessage() {
        let sender = this.readUserIDString();
        let content = this.readString();
        let senderUsername = this.readString();
        let timestamp = this.readTimestamp();
        let replyIndex = this.readOptional(this.readUint32);
        return {sender, content, senderUsername, timestamp, replyIndex};
    }

    readFileIDString() {
        return this.readIDString(FILE_ID_LENGTH);
    }

    readUploadStatus() {
        let status = this.readUint8();
        if (status > 2) {
            throw new TypeError("Invalid upload status");
        }
        return status;
    }
}