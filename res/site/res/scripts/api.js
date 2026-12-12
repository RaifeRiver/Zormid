import * as base64 from "./base64.js";
import * as packets from "./packets.js";

let websocket;
let connected = false;
let encoder = new TextEncoder();
let pendingUploads = {};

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

async function processPacket(buffer) {
    let packet = new packets.PacketReader(buffer);
    let id = packet.readUint32();
    switch (id) {
        case 0x0:
            if (authHandler) {
                let username = packet.readString();
                let avatar = packet.readString();
                authHandler({username: username, avatar: avatar});
            }
            break;
        case 0x1:
            if (friendListRequestHandler) {
                let friends = packet.readArray(packet.readUser);
                friendListRequestHandler(friends);
            }
            break;
        case 0x2:
            if (usernameRequestHandler) {
                let id = packet.readUserIDString();
                let username = packet.readString();
                usernameRequestHandler(username, id);
            }
            break;
        case 0x3:
            if (channelListRequestHandler) {
                let channels = packet.readArray(packet.readExtendedChannel);
                channelListRequestHandler(channels);
            }
            break;
        case 0x4:
            if (messageHandler) {
                let channelID = packet.readChannelIDString();
                let index = packet.readUint32();
                let message = packet.readMessage();
                messageHandler(channelID, index, message);
            }
            break;
        case 0x5:
            if (channelInfoHandler) {
                let channel = packet.readExtendedChannel();
                channelInfoHandler(channel);
            }
            break;
        case 0x6:
            if (channelMessagesHandler) {
                let channelID = packet.readChannelIDString();
                let firstMessage = packet.readUint32();
                let messages = packet.readArray(packet.readMessage);
                channelMessagesHandler({channelID: channelID, firstMessage: firstMessage, messages: messages});
            }
            break;
        case 0x7:
            let fileID = packet.readFileIDString();
            if (!pendingUploads[fileID]) {
                break;
            }
            let status = packet.readUploadStatus();
            if (status === packets.UploadStatus.UPLOAD) {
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
            else if (status === packets.UploadStatus.TOO_LARGE) {
                if (uploadFailedHandler) {
                    uploadFailedHandler(base64.encodeURL(fileID), "File too large");
                }
            }
            else if (status === packets.UploadStatus.EXISTS) {
                if (fileUploadSuccessHandler) {
                    fileUploadSuccessHandler(base64.encodeURL(fileID));
                }
            }
            delete pendingUploads[fileID];
            break;
        case 0x8:
            if (sessionsRequestHandler) {
                let sessions = packet.readArray(packet.readString);
                sessionsRequestHandler(sessions);
            }
            break;
        case 0x9:
            if (userInfoHandler) {
                let user = packet.readUser();
                userInfoHandler(user);
            }
            break;
        case 0xA:
            if (channelAddHandler) {
                let channel = packet.readExtendedChannel();
                channelAddHandler(channel);
            }
            break;
        case 0xB:
            if (channelRemoveHandler) {
                let channelID = packet.readChannelIDString();
                channelRemoveHandler(channelID);
            }
            break;
        case 0xC:
            if (userTypingChangeHandler) {
                let channelID = packet.readChannelIDString();
                let userID = packet.readUserIDString();
                let typing = packet.readBool();
                userTypingChangeHandler({channelID: channelID, userID: userID, typing: typing});
            }
            break;
        case 0xD:
            if (callJoinedHandler) {
                let userID = packet.readUserIDString();
                callJoinedHandler(userID);
            }
            break;
        case 0xE:
            if (callOfferHandler) {
                let response = packet.readBool();
                let userID = packet.readUserIDString();
                let offer = packet.readString();
                callOfferHandler({type: response ? "answer" : "offer", sdp: offer}, response, userID);
            }
            break;
        case 0xF:
            if (callCandidateHandler) {
                let userID = packet.readUserIDString();
                let candidate = packet.readString();
                let sdpMid = packet.readString();
                let sdpMLineIndex = packet.readUint32();
                callCandidateHandler(userID, {candidate: candidate, sdpMid: sdpMid, sdpMLineIndex: sdpMLineIndex});
            }
            break;
        case 0x10:
            if (callLeftHandler) {
                let channelID = packet.readChannelIDString();
                let userID = packet.readUserIDString();
                callLeftHandler(channelID, userID);
            }
            break;
        case 0x11:
            if (callChannelJoinedHandler) {
                let channelID = packet.readChannelIDString();
                let userID = packet.readUserIDString();
                callChannelJoinedHandler(channelID, userID);
            }
            break;
        case 0x12:
            if (messageEditHandler) {
                let channelID = packet.readChannelIDString();
                let index = packet.readUint32();
                let content = packet.readString();
                messageEditHandler(channelID, index, content);
            }
            break;
        case 0x13:
            if (fileUploadSuccessHandler) {
                let fileID = packet.readFileIDString();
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
    let buffer = new ArrayBuffer(20 + packets.USER_ID_LENGTH);
    let view = new DataView(buffer);
    view.setUint32(0, 0x0, true);
    for (let i = 0; i < packets.USER_ID_LENGTH; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    for (let i = 0; i < 16; i++) {
        view.setUint8(i + 4 + packets.USER_ID_LENGTH, sessionID.charCodeAt(i));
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
    let buffer = new ArrayBuffer(4 + packets.USER_ID_LENGTH);
    let view = new DataView(buffer);
    let rawID = atob(id);
    view.setUint32(0, 0x2, true);
    for (let i = 0; i < packets.USER_ID_LENGTH; i++) {
        view.setUint8(i + 4, rawID.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function acceptFriendRequest(userID) {
    let buffer = new ArrayBuffer(4 + packets.USER_ID_LENGTH);
    let view = new DataView(buffer);
    view.setUint32(0, 0x3, true);
    for (let i = 0; i < packets.USER_ID_LENGTH; i++) {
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
    let buffer = new ArrayBuffer(17 + bytes.length + users.length * packets.USER_ID_LENGTH + (parent ? 20 : 0));
    let view = new DataView(buffer);
    view.setUint32(0, 0x7, true);
    view.setUint32(4, type, true);
    view.setUint32(8, bytes.length, true);
    for (let i = 0; i < bytes.length; i++) {
        view.setUint8(i + 12, bytes[i]);
    }
    view.setUint32(12 + bytes.length, users.length, true);
    for (let i = 0; i < users.length; i++) {
        for (let j = 0; j < packets.USER_ID_LENGTH; j++) {
            view.setUint8(i * packets.USER_ID_LENGTH + j + 16 + bytes.length, users[i].charCodeAt(j));
        }
    }
    view.setUint8(users.length * packets.USER_ID_LENGTH + 16 + bytes.length, parent ? 1 : 0);
    if (parent) {
        for (let i = 0; i < 20; i++) {
            view.setUint8(i + users.length * packets.USER_ID_LENGTH + 17 + bytes.length, parent.charCodeAt(i));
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
    let buffer = new ArrayBuffer(28 + users.length * packets.USER_ID_LENGTH);
    let view = new DataView(buffer);
    view.setUint32(0, 0xA, true);
    for (let i = 0; i < 20; i++) {
        view.setUint8(i + 4, channel.charCodeAt(i));
    }
    view.setUint32(24, users.length, true);
    for (let i = 0; i < users.length; i++) {
        for (let j = 0; j < packets.USER_ID_LENGTH; j++) {
            view.setUint8(i * packets.USER_ID_LENGTH + j + 28, users[i].charCodeAt(j));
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
    let buffer = new ArrayBuffer(9 + packets.USER_ID_LENGTH + offer.sdp.length);
    let view = new DataView(buffer);
    view.setUint32(0, 0x12, true);
    for (let i = 0; i < packets.USER_ID_LENGTH; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    view.setUint8(4 + packets.USER_ID_LENGTH, response ? 1 : 0);
    view.setUint32(5 + packets.USER_ID_LENGTH, offer.sdp.length, true);
    for (let i = 0; i < offer.sdp.length; i++) {
        view.setUint8(i + 9 + packets.USER_ID_LENGTH, offer.sdp.charCodeAt(i));
    }
    websocket.send(buffer);
}

export function sendCallCandidate(userID, candidate) {
    let buffer = new ArrayBuffer(20 + packets.USER_ID_LENGTH + candidate.candidate.length + candidate.sdpMid.length);
    let view = new DataView(buffer);
    view.setUint32(0, 0x13, true);
    for (let i = 0; i < packets.USER_ID_LENGTH; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    view.setUint32(4 + packets.USER_ID_LENGTH, candidate.candidate.length, true);
    for (let i = 0; i < candidate.candidate.length; i++) {
        view.setUint8(i + 8 + packets.USER_ID_LENGTH, candidate.candidate.charCodeAt(i));
    }
    view.setUint32(8 + packets.USER_ID_LENGTH + candidate.candidate.length, candidate.sdpMid.length, true);
    for (let i = 0; i < candidate.sdpMid.length; i++) {
        view.setUint8(i + 12 + packets.USER_ID_LENGTH + candidate.candidate.length, candidate.sdpMid.charCodeAt(i));
    }
    view.setUint32(12 + packets.USER_ID_LENGTH + candidate.candidate.length + candidate.sdpMid.length, candidate.sdpMLineIndex, true);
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
    let buffer = new ArrayBuffer(4 + packets.USER_ID_LENGTH);
    let view = new DataView(buffer);
    view.setUint32(0, 0x18, true);
    for (let i = 0; i < packets.USER_ID_LENGTH; i++) {
        view.setUint8(i + 4, userID.charCodeAt(i));
    }
    websocket.send(buffer);
}