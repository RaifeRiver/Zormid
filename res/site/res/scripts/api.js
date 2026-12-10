import * as base64 from "./base64.js";

let websocket;
let connected = false;
let encoder = new TextEncoder();
let decoder = new TextDecoder();
let pendingUploads = {};

export const USER_ID_SIZE = 12;

export const CHANNEL_TYPE_TEXT = 0;
export const CHANNEL_TYPE_VOICE = 1;
export const CHANNEL_TYPE_CATEGORY = 2;

export let connectHandler;
export function setConnectHandler(handler) {
    connectHandler = handler;
}

export let authHandler;
export function setAuthHandler(handler) {
    authHandler = handler;
}

export let friendListRequestHandler;
export function setFriendListRequestHandler(handler) {
    friendListRequestHandler = handler;
}

export let usernameRequestHandler;
export function setUsernameRequestHandler(handler) {
    usernameRequestHandler = handler;
}

export let channelListRequestHandler;
export function setChannelListRequestHandler(handler) {
    channelListRequestHandler = handler;
}

export let messageHandler;
export function setMessageHandler(handler) {
    messageHandler = handler;
}

export let channelInfoHandler;
export function setChannelInfoHandler(handler) {
    channelInfoHandler = handler;
}

export let channelMessagesHandler;
export function setChannelMessagesHandler(handler) {
    channelMessagesHandler = handler;
}

export let connectionLostHandler;
export function setConnectionLostHandler(handler) {
    connectionLostHandler = handler;
}

export let timeoutHandler;
export function setTimeoutHandler(handler) {
    timeoutHandler = handler;
}

export let uploadFailedHandler;
export function setUploadFailedHandler(handler) {
    uploadFailedHandler = handler;
}

export let sessionsRequestHandler;
export function setSessionsRequestHandler(handler) {
    sessionsRequestHandler = handler;
}

export let userInfoHandler;
export function setUserInfoHandler(handler) {
    userInfoHandler = handler;
}

export let channelAddHandler;
export function setChannelAddHandler(handler) {
    channelAddHandler = handler;
}

export let channelRemoveHandler;
export function setChannelRemoveHandler(handler) {
    channelRemoveHandler = handler;
}

export let userTypingChangeHandler;
export function setUserTypingChangeHandler(handler) {
    userTypingChangeHandler = handler;
}

export let callJoinedHandler;
export function setCallJoinedHandler(handler) {
    callJoinedHandler = handler;
}

export let callOfferHandler;
export function setCallOfferHandler(handler) {
    callOfferHandler = handler;
}

export let callCandidateHandler;
export function setCallCandidateHandler(handler) {
    callCandidateHandler = handler;
}

export let callLeftHandler;
export function setCallLeftHandler(handler) {
    callLeftHandler = handler;
}

export let callChannelJoinedHandler;
export function setCallChannelJoinedHandler(handler) {
    callChannelJoinedHandler = handler;
}

export let messageEditHandler;
export function setMessageEditHandler(handler) {
    messageEditHandler = handler;
}

export let fileUploadSuccessHandler;
export function setFileUploadSuccessHandler(handler) {
    fileUploadSuccessHandler = handler;
}

function readString(packet, pos) {
    let size = packet.getUint32(pos, true);
    let bytes = new Uint8Array(packet.buffer, pos + 4, size);
    return {text: decoder.decode(bytes), bytes: size};
}

function readID(packet, pos, size) {
    let id = "";
    for (let i = 0; i < size; i++) {
        id += String.fromCharCode(packet.getUint8(pos + i));
    }
    return id;
}

function readExtendedChannel(packet, pos) {
    let startingPos = pos;
    let channelID = readID(packet, pos, 20);
    let channelType = packet.getUint32(pos + 20, true);
    let {text: channelName, bytes: channelSize} = readString(packet, pos + 24);
    pos += channelSize + 28;
    let userDataType = packet.getUint32(pos, true);
    pos += 4;
    let channel = {channelID: channelID, channelType: channelType, channelName: channelName};
    if (userDataType === 0) {
        channel.users = [];
        let userCount = packet.getUint32(pos, true);
        pos += 4;
        for (let i = 0; i < userCount; i++) {
            let userID = readID(packet, pos, USER_ID_SIZE);
            let {text: username, bytes: usernameSize} = readString(packet, pos + USER_ID_SIZE);
            pos += USER_ID_SIZE + 4 + usernameSize;
            let {text: avatar, bytes: avatarSize} = readString(packet, pos);
            let status = packet.getUint32(pos + 4 + avatarSize, true);
            pos += 8 + avatarSize;
            channel.users.push({userID: userID, username: username, avatar: avatar, status: status});
        }
    }
    else if (userDataType === 1) {
        let parent = readID(packet, pos, 20);
        pos += 20;
        channel.parent = parent;
    }
    if (channelType === CHANNEL_TYPE_TEXT) {
        channel.messageCount = packet.getUint32(pos, true);
        channel.lastMessage = packet.getUint32(pos + 4, true);
        pos += 8;
    }
    else if (channelType === CHANNEL_TYPE_VOICE) {
        channel.activeUsers = [];
        let activeUserCount = packet.getUint32(pos, true);
        pos += 4;
        for (let i = 0; i < activeUserCount; i++) {
            let userID = readID(packet, pos, USER_ID_SIZE);
            pos += USER_ID_SIZE;
            channel.activeUsers.push(userID);
        }
    }
    else if (channelType === CHANNEL_TYPE_CATEGORY) {
        channel.subchannels = [];
        let subchannelCount = packet.getUint32(pos, true);
        pos += 4;
        for (let i = 0; i < subchannelCount; i++) {
            let {channel: subchannel, size: size} = readExtendedChannel(packet, pos);
            pos += size;
            channel.subchannels.push(subchannel);
        }
    }
    return {channel: channel, size: pos - startingPos};
}

async function processPacket(packet) {
    let view = new DataView(packet);
    let id = view.getUint32(0, true);
    switch (id) {
        case 0x0:
            if (authHandler) {
                let {text: username, bytes: usernameLength} = readString(view, 4);
                let avatar = readString(view, 8 + usernameLength).text;
                authHandler({username: username, avatar: avatar});
            }
            break;
        case 0x1:
            if (friendListRequestHandler) {
                let friendCount = view.getUint32(4, true);
                let friends = [];
                let pos = 8;
                for (let i = 0; i < friendCount; i++) {
                    let id = readID(view, pos, USER_ID_SIZE);
                    let {text: username, bytes: usernameSize} = readString(view, pos + USER_ID_SIZE);
                    pos += 4 + USER_ID_SIZE + usernameSize;
                    let {text: avatar, bytes: avatarSize} = readString(view, pos);
                    let status = view.getUint32(pos + 4 + avatarSize, true);
                    pos += 8 + avatarSize;
                    friends.push({userID: id, username: username, avatar: avatar, status: status});
                }
                friendListRequestHandler(friends);
            }
            break;
        case 0x2:
            if (usernameRequestHandler) {
                let userID = readID(view, 4, USER_ID_SIZE);
                let username = readString(view, 4 + USER_ID_SIZE).text;
                usernameRequestHandler(username, userID);
            }
            break;
        case 0x3:
            if (channelListRequestHandler) {
                let channelCount = view.getUint32(4, true);
                let channels = [];
                let pos = 8;
                for (let i = 0; i < channelCount; i++) {
                    let {channel: channel, size: size} = readExtendedChannel(view, pos);
                    pos += size;
                    channels.push(channel);
                }
                channelListRequestHandler(channels);
            }
            break;
        case 0x4:
            if (messageHandler) {
                let userID = readID(view, 4, USER_ID_SIZE);
                let channelID = readID(view, 4 + USER_ID_SIZE, 20);
                let {text: content, bytes: contentSize} = readString(view, 24 + USER_ID_SIZE);
                let {text: username, bytes: usernameSize} = readString(view, 28 + USER_ID_SIZE + contentSize);
                let index = view.getUint32(32 + USER_ID_SIZE + contentSize + usernameSize, true);
                let timestamp = new Date(Number(view.getBigInt64(36 + USER_ID_SIZE + contentSize + usernameSize, true)));
                let message = {index: index, content: content, username: username, channelID: channelID, userID: userID, timestamp: timestamp};
                if (view.getUint8(44 + USER_ID_SIZE + contentSize + usernameSize) !== 0) {
                    message.replyIndex = view.getUint32(45 + USER_ID_SIZE + contentSize + usernameSize, true);
                }
                messageHandler(message);
            }
            break;
        case 0x5:
            if (channelInfoHandler) {
                let channel = readExtendedChannel(view, 4).channel;
                channelInfoHandler(channel);
            }
            break;
        case 0x6:
            if (channelMessagesHandler) {
                let channelID = readID(view, 4, 20);
                let firstMessage = view.getUint32(24, true);
                let messageCount = view.getUint32(28, true);
                let messages = [];
                let pos = 32;
                for (let i = 0; i < messageCount; i++) {
                    let userID = readID(view, pos, USER_ID_SIZE);
                    pos += USER_ID_SIZE;
                    let {text: content, bytes: contentSize} = readString(view, pos);
                    pos += contentSize + 4;
                    let {text: username, bytes: usernameSize} = readString(view, pos);
                    pos += usernameSize + 4;
                    let timestamp = new Date(Number(view.getBigInt64(pos, true)));
                    pos += 8;
                    let message = {userID: userID, content: content, username: username, timestamp: timestamp};
                    let isReply = view.getUint8(pos) !== 0;
                    pos += 1;
                    if (isReply) {
                        message.replyIndex = view.getUint32(pos, true);
                        pos += 4;
                    }
                    messages.push(message);
                }
                channelMessagesHandler({channelID: channelID, firstMessage: firstMessage, messages: messages});
            }
            break;
        case 0x7:
            let fileID = readID(view, 4, 20);
            if (!pendingUploads[fileID]) {
                break;
            }
            let status = view.getUint8(24);
            if (status === 0) {
                let file = pendingUploads[fileID];
                let nameBytes = encoder.encode(file.name);
                let fileBuffer = await file.arrayBuffer();
                let array = new Uint8Array(fileBuffer);
                let buffer = new ArrayBuffer(32 + nameBytes.length + array.length);
                let responseView = new DataView(buffer);
                responseView.setUint32(0, 0xC, true);
                for (let i = 0; i < 20; i++) {
                    responseView.setUint8(i + 4, fileID.charCodeAt(i));
                }
                responseView.setUint32(24, nameBytes.length, true);
                for (let i = 0; i < nameBytes.length; i++) {
                    responseView.setUint8(i + 28, nameBytes[i]);
                }
                responseView.setUint32(28 + nameBytes.length, array.length, true);
                for (let i = 0; i < array.length; i++) {
                    responseView.setUint8(i + 32 + nameBytes.length, array[i]);
                }
                websocket.send(buffer);
            }
            else if (status === 1) {
                if (uploadFailedHandler) {
                    uploadFailedHandler(base64.encodeURL(fileID), "File too large");
                }
            }
            else if (status === 2) {
                if (fileUploadSuccessHandler) {
                    fileUploadSuccessHandler(base64.encodeURL(fileID));
                }
            }
            delete pendingUploads[fileID];
            break;
        case 0x8:
            if (sessionsRequestHandler) {
                let sessionCount = view.getUint32(4, true);
                let sessions = [];
                let pos = 8;
                for (let i = 0; i < sessionCount; i++) {
                    let {text: userAgent, bytes: length} = readString(view, pos);
                    pos += 4 + length;
                    sessions.push(userAgent);
                }
                sessionsRequestHandler(sessions);
            }
            break;
        case 0x9:
            if (userInfoHandler) {
                let userID = readID(view, 4, USER_ID_SIZE);
                let {text: username, bytes: usernameLength} = readString(view, 4 + USER_ID_SIZE);
                let {text: avatar, bytes: avatarLength} = readString(view, 8 + USER_ID_SIZE + usernameLength);
                let status = view.getUint32(12 + USER_ID_SIZE + usernameLength + avatarLength, true);
                userInfoHandler({userID: userID, username: username, avatar: avatar, status: status});
            }
            break;
        case 0xA:
            if (channelAddHandler) {
                let channel = readExtendedChannel(view, 4).channel;
                channelAddHandler(channel);
            }
            break;
        case 0xB:
            if (channelRemoveHandler) {
                let channelID = readID(view, 4, 20);
                channelRemoveHandler(channelID);
            }
            break;
        case 0xC:
            if (userTypingChangeHandler) {
                let channelID = readID(view, 4, 20);
                let userID = readID(view, 24, USER_ID_SIZE);
                let typing = view.getUint8(24 + USER_ID_SIZE) !== 0;
                userTypingChangeHandler({channelID: channelID, userID: userID, typing: typing});
            }
            break;
        case 0xD:
            if (callJoinedHandler) {
                let userID = readID(view, 4, USER_ID_SIZE);
                callJoinedHandler(userID);
            }
            break;
        case 0xE:
            if (callOfferHandler) {
                let response = view.getUint8(4) !== 0;
                let userID = readID(view, 5, USER_ID_SIZE);
                let offer = readString(view, 5 + USER_ID_SIZE).text;
                callOfferHandler({type: response ? "answer" : "offer", sdp: offer}, response, userID);
            }
            break;
        case 0xF:
            if (callCandidateHandler) {
                let userID = readID(view, 4, USER_ID_SIZE);
                let {text: candidate, bytes: candidateLength} = readString(view, 4 + USER_ID_SIZE);
                let {text: sdpMid, bytes: sdpMidLength} = readString(view, 8 + USER_ID_SIZE + candidateLength);
                let sdpMLineIndex = view.getUint32(12 + USER_ID_SIZE + candidateLength + sdpMidLength, true);
                callCandidateHandler(userID, {candidate: candidate, sdpMid: sdpMid, sdpMLineIndex: sdpMLineIndex});
            }
            break;
        case 0x10:
            if (callLeftHandler) {
                let channelID = readID(view, 4, 20);
                let userID = readID(view, 24, USER_ID_SIZE);
                callLeftHandler(channelID, userID);
            }
            break;
        case 0x11:
            if (callChannelJoinedHandler) {
                let channelID = readID(view, 4, 20);
                let userID = readID(view, 24, USER_ID_SIZE);
                callChannelJoinedHandler(channelID, userID);
            }
            break;
        case 0x12:
            if (messageEditHandler) {
                let channelID = readID(view, 4, 20);
                let index = view.getUint32(24, true);
                let content = readString(view, 28).text;
                messageEditHandler(channelID, index, content);
            }
            break;
        case 0x13:
            if (fileUploadSuccessHandler) {
                let fileID = readID(view, 4, 20);
                fileUploadSuccessHandler(base64.encodeURL(fileID));
            }
            break;
        default:
            console.warn("Unknown packet ID: " + id);
            break;
    }
}

export function connect() {
    connected = false;
    let protocol = window.location.protocol === "https:" ? "wss" : "ws";
    websocket = new WebSocket(protocol + "://" + window.location.host);
    websocket.binaryType = "arraybuffer";
    websocket.addEventListener("message", (event) => processPacket(event.data));
    websocket.addEventListener("open", () => {
        connected = true;
        if (connectHandler) {
            connectHandler();
        }
    });
    websocket.addEventListener("close", (event) => {
        if (connected) {
            if (connectionLostHandler) {
                connectionLostHandler();
            }
        }
        else if (!event.wasClean && timeoutHandler) {
            timeoutHandler();
        }
    })
    setTimeout(() => {
        if (websocket.readyState === WebSocket.CONNECTING && timeoutHandler) {
            timeoutHandler();
        }
    }, 5000);
}

export function authenticate(userID, sessionID) {
    let buffer = new ArrayBuffer(20 + USER_ID_SIZE);
    let view = new DataView(buffer);
    view.setUint32(0, 0x0, true);
    for (let i = 0; i < USER_ID_SIZE; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    for (let i = 0; i < 16; i++) {
        view.setUint8(i + 4 + USER_ID_SIZE, sessionID.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function requestFriendList() {
    let buffer = new ArrayBuffer(4);
    let view = new DataView(buffer);
    view.setUint32(0, 0x1, true);
    websocket.send(buffer);
}

export function requestUsername(id) {
    let buffer = new ArrayBuffer(4 + USER_ID_SIZE);
    let view = new DataView(buffer);
    let rawID = atob(id);
    view.setUint32(0, 0x2, true);
    for (let i = 0; i < USER_ID_SIZE; i++) {
        view.setUint8(i + 4, rawID.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function acceptFriendRequest(userID) {
    let buffer = new ArrayBuffer(4 + USER_ID_SIZE);
    let view = new DataView(buffer);
    view.setUint32(0, 0x3, true);
    for (let i = 0; i < USER_ID_SIZE; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function requestChannelList() {
    let buffer = new ArrayBuffer(4);
    let view = new DataView(buffer);
    view.setUint32(0, 0x4, true);
    websocket.send(buffer);
}

export function sendMessage(message, channelID, replyIndex) {
    let bytes = encoder.encode(message);
    let buffer = new ArrayBuffer(bytes.length + 29 + (replyIndex ? 4: 0));
    let view = new DataView(buffer);
    view.setUint32(0, 0x5, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channelID.charCodeAt(i));
    }
    view.setUint32(24, bytes.length, true);
    for (let i = 0; i < bytes.length; i++) {
        view.setUint8(i + 28, bytes[i]);
    }
    view.setUint8(28 + bytes.length, replyIndex ? 1 : 0);
    if (replyIndex) {
        view.setUint32(29 + bytes.length, replyIndex, true);
    }
    websocket.send(buffer);
}

export function requestChannelInfo(channelID) {
    let buffer = new ArrayBuffer(24);
    let view = new DataView(buffer);
    view.setUint32(0, 0x6, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channelID.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function requestChannelMessages(channelID, firstMessage) {
    let buffer = new ArrayBuffer(28);
    let view = new DataView(buffer);
    view.setUint32(0, 0x8, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channelID.charCodeAt(i));
    }
    view.setUint32(24, firstMessage, true);
    websocket.send(buffer);
}

export function createChannel(type, name, users, parent) {
    let bytes = encoder.encode(name);
    let buffer = new ArrayBuffer(17 + bytes.length + users.length * USER_ID_SIZE + (parent ? 20 : 0));
    let view = new DataView(buffer);
    view.setUint32(0, 0x7, true);
    view.setUint32(4, type, true);
    view.setUint32(8, bytes.length, true);
    for (let i = 0; i < bytes.length; i++) {
        view.setUint8(i + 12, bytes[i]);
    }
    view.setUint32(12 + bytes.length, users.length, true);
    for (let i = 0; i < users.length; i++) {
        for (let j = 0; j < USER_ID_SIZE; j++) {
            view.setUint8(i * USER_ID_SIZE + j + 16 + bytes.length, users[i].charCodeAt(j));
        }
    }
    view.setUint8(users.length * USER_ID_SIZE + 16 + bytes.length, parent ? 1 : 0);
    if (parent) {
        for (let i = 0; i < 20; i++) {
            view.setUint8(i + users.length * USER_ID_SIZE + 17 + bytes.length, parent.charCodeAt(i));
        }
    }
    websocket.send(buffer);
}

export function changeUsername(name) {
    let bytes = encoder.encode(name);
    let buffer = new ArrayBuffer(8 + bytes.length);
    let view = new DataView(buffer);
    view.setUint32(0, 0x9, true);
    view.setUint32(4, bytes.length, true);
    for (let i = 0; i < bytes.length; i++) {
        view.setUint8(i + 8, bytes[i]);
    }
    websocket.send(buffer);
}

export function changeChannelUsers(channel, users) {
    let buffer = new ArrayBuffer(28 + users.length * USER_ID_SIZE);
    let view = new DataView(buffer);
    view.setUint32(0, 0xA, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channel.charCodeAt(i));
    }
    view.setUint32(24, users.length, true);
    for (let i = 0; i < users.length; i++) {
        for (let j = 0; j < USER_ID_SIZE; j++) {
            view.setUint8(i * USER_ID_SIZE + j + 28, users[i].charCodeAt(j));
        }
    }
    websocket.send(buffer);
}

export async function uploadFile(file) {
    let fileBuffer = await file.arrayBuffer();
    let hashBuffer = await crypto.subtle.digest("SHA-1", fileBuffer);
    let hash = new Uint8Array(hashBuffer);
    let buffer = new ArrayBuffer(28);
    let view = new DataView(buffer);
    view.setUint32(0, 0xB, true);
    let rawID = "";
    for (let i = 0; i < 20; i++) {
        rawID += String.fromCharCode(hash[i]);
        view.setUint8(i + 4, hash[i]);
    }
    view.setUint32(24, file.size, true);
    let id = base64.encodeURL(rawID);
    pendingUploads[rawID] = file;
    websocket.send(buffer);
    return id;
}

export function requestSessions() {
    let buffer = new ArrayBuffer(4);
    let view = new DataView(buffer);
    view.setUint32(0, 0xD, true);
    websocket.send(buffer);
}

export function logoutSession(session) {
    let buffer = new ArrayBuffer(8 + session.length);
    let view = new DataView(buffer);
    view.setUint32(0, 0xE, true);
    view.setUint32(4, session.length, true);
    for (let i = 0; i < session.length; i++) {
        view.setUint8(i + 8, session.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function setAvatar(url) {
    let buffer = new ArrayBuffer(8 + url.length);
    let view = new DataView(buffer);
    view.setUint32(0, 0xF, true);
    view.setUint32(4, url.length, true);
    for (let i = 0; i < url.length; i++) {
        view.setUint8(i + 8, url.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function setTyping(typing, channelID) {
    let buffer = new ArrayBuffer(25);
    let view = new DataView(buffer);
    view.setUint32(0, 0x10, true);
    view.setUint8(4, typing ? 1 : 0);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 5, channelID.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function joinCall(channelID) {
    let buffer = new ArrayBuffer(24);
    let view = new DataView(buffer);
    view.setUint32(0, 0x11, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channelID.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function sendCallOffer(userID, offer, response) {
    let buffer = new ArrayBuffer(9 + USER_ID_SIZE + offer.sdp.length);
    let view = new DataView(buffer);
    view.setUint32(0, 0x12, true);
    for (let i = 0; i < USER_ID_SIZE; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    view.setUint8(4 + USER_ID_SIZE, response ? 1 : 0);
    view.setUint32(5 + USER_ID_SIZE, offer.sdp.length, true);
    for (let i = 0; i < offer.sdp.length; i++) {
        view.setUint8(i + 9 + USER_ID_SIZE, offer.sdp.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function sendCallCandidate(userID, candidate) {
    let buffer = new ArrayBuffer(20 + USER_ID_SIZE + candidate.candidate.length + candidate.sdpMid.length);
    let view = new DataView(buffer);
    view.setUint32(0, 0x13, true);
    for (let i = 0; i < USER_ID_SIZE; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    view.setUint32(4 + USER_ID_SIZE, candidate.candidate.length, true);
    for (let i = 0; i < candidate.candidate.length; i++) {
        view.setUint8(i + 8 + USER_ID_SIZE, candidate.candidate.charCodeAt(i));
    }
    view.setUint32(8 + USER_ID_SIZE + candidate.candidate.length, candidate.sdpMid.length, true);
    for (let i = 0; i < candidate.sdpMid.length; i++) {
        view.setUint8(i + 12 + USER_ID_SIZE + candidate.candidate.length, candidate.sdpMid.charCodeAt(i));
    }
    view.setUint32(12 + USER_ID_SIZE + candidate.candidate.length + candidate.sdpMid.length, candidate.sdpMLineIndex, true);
    websocket.send(buffer);
}

export function leaveCall() {
    let buffer = new ArrayBuffer(4);
    let view = new DataView(buffer);
    view.setUint32(0, 0x14, true);
    websocket.send(buffer);
}

export function markMessagesAsRead(channelID, messageIndex) {
    let buffer = new ArrayBuffer(28);
    let view = new DataView(buffer);
    view.setUint32(0, 0x15, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channelID.charCodeAt(i));
    }
    view.setUint32(24, messageIndex, true);
    websocket.send(buffer);
}

export function editMessage(channelID, index, content) {
    let bytes = encoder.encode(content);
    let buffer = new ArrayBuffer(bytes.length + 32);
    let view = new DataView(buffer);
    view.setUint32(0, 0x16, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channelID.charCodeAt(i));
    }
    view.setUint32(24, index, true);
    view.setUint32(28, bytes.length, true);
    for (let i = 0; i < bytes.length; i++) {
        view.setUint8(i + 32, bytes[i]);
    }
    websocket.send(buffer);
}

export function leaveChannel(channelID) {
    let buffer = new ArrayBuffer(24);
    let view = new DataView(buffer);
    view.setUint32(0, 0x17, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channelID.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function removeFriend(userID) {
    let buffer = new ArrayBuffer(4 + USER_ID_SIZE);
    let view = new DataView(buffer);
    view.setUint32(0, 0x18, true);
    for (let i = 0; i < USER_ID_SIZE; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    websocket.send(buffer);
}