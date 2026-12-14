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
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x0);
    packet.writeUserIDString(userID);
    packet.writeSessionIDString(sessionID);
    websocket.send(packet.buffer);
}

export function requestFriendList() {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x1);
    websocket.send(packet.buffer);
}

export function requestUsername(id) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x2);
    packet.writeUserIDString(id);
    websocket.send(packet.buffer);
}

export function acceptFriendRequest(userID) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x3);
    packet.writeUserIDString(userID);
    websocket.send(packet);
}

export function requestChannelList() {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x4);
    websocket.send(packet.buffer);
}

export function sendMessage(message, channelID, replyIndex) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x5);
    packet.writeChannelIDString(channelID);
    packet.writeString(message);
    packet.writeBool(replyIndex);
    if (replyIndex) {
        packet.writeUint32(replyIndex);
    }
    websocket.send(packet.buffer);
}

export function requestChannelInfo(channelID) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x6);
    packet.writeChannelIDString(channelID);
    websocket.send(packet.buffer);
}

export function requestChannelMessages(channelID, firstMessage) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x8);
    packet.writeChannelIDString(channelID);
    packet.writeUint32(firstMessage);
    websocket.send(packet.buffer);
}

export function createChannel(type, name, users, parent) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x7);
    packet.writeUint32(type);
    packet.writeString(name);
    packet.writeArray(users, packet.writeUserIDString);
    packet.writeBool(parent);
    if (parent) {
        packet.writeChannelIDString(parent);
    }
    websocket.send(packet.buffer);
}

export function changeUsername(name) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x9);
    packet.writeString(name);
    websocket.send(packet.buffer);
}

export function changeChannelUsers(channelID, users) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0xA);
    packet.writeChannelIDString(channelID);
    packet.writeArray(users, packet.writeUserIDString);
    websocket.send(packet.buffer);
}

export async function uploadFile(file) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0xB);
    let fileBuffer = await file.arrayBuffer();
    let hashBuffer = await crypto.subtle.digest("SHA-1", fileBuffer);
    packet.writeBuffer(hashBuffer);
    packet.writeUint32(file.size);
    websocket.send(packet.buffer);
    let hashArray = new Uint8Array(hashBuffer);
    let rawID = "";
    for (let i = 0; i < 20; i++) {
        rawID += String.fromCharCode(hashArray[i]);
    }
    let id = base64.encodeURL(rawID);
    pendingUploads[rawID] = file;
    return id;
}

export function requestSessions() {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0xD);
    websocket.send(packet.buffer);
}

export function logoutSession(session) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0xE);
    packet.writeString(session);
    websocket.send(packet.buffer);
}

export function setAvatar(url) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0xF);
    packet.writeString(url);
    websocket.send(packet.buffer);
}

export function setTyping(typing, channelID) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x10);
    packet.writeBool(typing);
    packet.writeChannelIDString(channelID);
    websocket.send(packet.buffer);
}

export function joinCall(channelID) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x11);
    packet.writeChannelIDString(channelID);
    websocket.send(packet.buffer);
}

export function sendCallOffer(userID, offer, response) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x12);
    packet.writeUserIDString(userID);
    packet.writeBool(response);
    packet.writeString(offer.sdp);
    websocket.send(packet.buffer);
}

export function sendCallCandidate(userID, candidate) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x13);
    packet.writeUserIDString(userID);
    packet.writeString(candidate.candidate);
    packet.writeString(candidate.sdpMid);
    packet.writeUint32(candidate.sdpMLineIndex);
    websocket.send(packet.buffer);
}

export function leaveCall() {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x14);
    websocket.send(packet.buffer);
}

export function markMessagesAsRead(channelID, messageIndex) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x15);
    packet.writeChannelIDString(channelID);
    packet.writeUint32(messageIndex);
    websocket.send(packet.buffer);
}

export function editMessage(channelID, index, content) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x16);
    packet.writeChannelIDString(channelID);
    packet.writeUint32(index);
    packet.writeString(content);
    websocket.send(packet.buffer);
}

export function leaveChannel(channelID) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x17);
    packet.writeChannelIDString(channelID);
    websocket.send(packet.buffer);
}

export function removeFriend(userID) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x18);
    packet.writeUserIDString(userID);
    websocket.send(packet.buffer);
}

export function createRole(channelID, name, colour, users) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x19);
    packet.writeChannelIDString(channelID);
    packet.writeString(name);
    packet.writeColour(colour);
    packet.writeArray(users, packet.writeUserIDString);
    websocket.send(packet.buffer);
}

export function editRole(channelID, role) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x1A);
    packet.writeChannelIDString(channelID);
    packet.writeRole(role);
    websocket.send(packet.buffer);
}

export function setUserRoles(channelID, userID, roles) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x1B);
    packet.writeChannelIDString(channelID);
    packet.writeUserIDString(userID);
    packet.writeArray(roles, packet.writeRoleIDString);
    websocket.send(packet.buffer);
}

export function renameChannel(channelID, name) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x1C);
    packet.writeChannelIDString(channelID);
    packet.writeString(name);
    websocket.send(packet.buffer);
}

export function deleteRole(channelID, roleID) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x1D);
    packet.writeChannelIDString(channelID);
    packet.writeRoleIDString(roleID);
    websocket.send(packet.buffer);
}

export function deleteChannel(channelID) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x1E);
    packet.writeChannelIDString(channelID);
    websocket.send(packet.buffer);
}

export function reorderChannelRoles(channelID, roles) {
    let packet = new packets.PacketWriter();
    packet.writeUint32(0x1F);
    packet.writeChannelIDString(channelID);
    packet.writeArray(roles, packet.writeRoleIDString);
    websocket.send(packet.buffer);
}