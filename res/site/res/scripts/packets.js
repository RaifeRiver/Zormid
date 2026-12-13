let textDecoder = new TextDecoder();
let textEncoder = new TextEncoder();

export const USER_ID_LENGTH = 12;
export const CHANNEL_ID_LENGTH = 20;
export const FILE_ID_LENGTH = 20;
export const SESSION_ID_LENGTH = 16;
export const ROLE_ID_LENGTH = 8;

export const UserStatus = Object.freeze({
    OFFLINE: 0,
    ONLINE: 1
});

export const ChannelType = Object.freeze({
    TEXT: 0,
    VOICE: 1,
    CATEGORY: 2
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
        let parent = this.readOptional(this.readChannelIDString);
        return {id, type, name, parent};
    }

    readChannelUser() {
        let id = this.readUserIDString();
        let role = this.readOptional(this.readRoleIDString);
        return {id, role};
    }

    readRoleIDString() {
        return this.readIDString(ROLE_ID_LENGTH);
    }

    readColour() {
        let red = this.readUint8();
        let green = this.readUint8();
        let blue = this.readUint8();
        return [red, green, blue];
    }

    readRole() {
        let id = this.readRoleIDString();
        let name = this.readString();
        let colour = this.readColour();
        return {id, name, colour};
    }

    readExtendedChannelBase() {
        let channel = this.readChannel();
        if (!channel.parent) {
            channel.users = this.readArray(this.readChannelUser);
            channel.roles = this.readArray(this.readRole);
        }
        return channel;
    }

    readExtendedChannel() {
        let channel = this.readExtendedChannelBase();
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
            channel.categoryInfo.chilren = this.readArray(this.readExtendedChannel);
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

export class PacketWriter {
    #buffer;
    #view;
    #array;
    #index = 0;

    constructor() {
        this.#buffer = new ArrayBuffer(0, {maxByteLength: 1024 * 1024});
        this.#view = new DataView(this.#buffer);
        this.#array = new Uint8Array(this.#buffer);
    }

    #checkBufferSize(required) {
        let requiredIndex = this.#index + required;
        if (requiredIndex < this.#buffer.maxByteLength) {
            this.#buffer.resize(requiredIndex);
            return;
        }
        let newMaxByteLength = this.#buffer.maxByteLength * 2;
        while (newMaxByteLength < required) {
            newMaxByteLength *= 2;
        }
        let newBuffer = new ArrayBuffer(requiredIndex, {maxByteLength: newMaxByteLength});
        let newArray = new Uint8Array(newBuffer);
        newArray.set(this.#array.subarray(0, this.#index));
        this.#buffer = newBuffer;
        this.#view = new DataView(this.#buffer);
        this.#array = newArray;
    }

    writeUint8(value) {
        this.#checkBufferSize(1);
        this.#view.setUint8(this.#index++, value);
    }

    writeUint32(value) {
        this.#checkBufferSize(4);
        this.#view.setUint32(this.#index, value, true);
        this.#index += 4;
    }

    writeBool(value) {
        this.writeUint8(value ? 1 : 0);
    }

    writeIDString(id, length) {
        this.#checkBufferSize(length);
        for (let i = 0; i < length; i++) {
            this.writeUint8(id.charCodeAt(i));
        }
    }

    writeUserIDString(id) {
        this.writeIDString(id, USER_ID_LENGTH);
    }

    writeSessionIDString(id) {
        this.writeIDString(id, SESSION_ID_LENGTH);
    }

    writeChannelIDString(id) {
        this.writeIDString(id, CHANNEL_ID_LENGTH);
    }

    writeString(string) {
        let encoded = textEncoder.encode(string);
        this.writeUint32(encoded.length);
        this.#checkBufferSize(encoded.length);
        this.#array.set(encoded, this.#index);
        this.#index += encoded.length;
    }

    writeArray(array, writer) {
        this.writeUint32(array.length);
        for (let value of array) {
            writer.call(this, value);
        }
    }

    writeOptional(value, writer) {
        this.writeBool(value);
        if (value) {
            writer.call(this, value);
        }
    }

    writeBuffer(buffer) {
        let array = new Uint8Array(buffer);
        this.#checkBufferSize(array.length);
        this.#array.set(array, this.#index);
        this.#index += array.length;
    }

    writeColour(value) {
        this.#checkBufferSize(3);
        this.writeUint8(value[0]);
        this.writeUint8(value[1]);
        this.writeUint8(value[2]);
    }

    writeRoleIDString(id) {
        this.writeIDString(id, ROLE_ID_LENGTH);
    }

    writeRole(value) {
        this.writeRoleIDString(value.id);
        this.writeString(value.name);
        this.writeColour(value.colour);
    }

    get buffer() {
        return this.#buffer.slice();
    }
}