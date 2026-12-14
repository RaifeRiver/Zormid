import * as api from "./api.js";
import * as base64 from "./base64.js";
import * as colours from "./colours.js";
import * as cookies from "./cookies.js";
import * as emojis from "./emojis.js";
import * as markdown from "./markdown.js";
import * as packets from "./packets.js";
import * as users from "./users.js";

let appContainer = document.getElementById("app-container");
let loadingScreen = document.getElementById("loading-screen");
let sidePanel = document.getElementById("side-panel");
let mainArea = document.getElementById("main-area");

let textChannelContainer = document.getElementById("text-channel-container");
let messageInput = document.getElementById("message-input");
let messageTemplate = document.getElementById("message-template");
let continuationMessageTemplate = document.getElementById("continuation-message-template");
let messageReplyTemplate  = document.getElementById("message-reply-template");
let messageContainer = document.getElementById("message-container");
let typingIndicator = document.getElementById("typing-indicator");
let messageCurrentReply = document.getElementById("message-current-reply");
let messageCurrentReplyPreview = document.getElementById("message-current-reply-preview");
let messageCurrentReplyCancel = document.getElementById("message-current-reply-cancel");
let recordVoiceMessageButton = document.getElementById("record-voice-message");

let voiceChannelContainer = document.getElementById("voice-channel-container");
let joinCallButton = document.getElementById("voice-controls-join");
let voiceControlsContainer = document.getElementById("voice-controls-container");
let leaveCallButton = document.getElementById("voice-controls-leave");
let voiceChannelUsers = document.getElementById("voice-channel-users");
let voiceChannelUserTemplate = document.getElementById("voice-channel-user-template");
let muteCallButton = document.getElementById("voice-controls-mute");
let deafenCallButton = document.getElementById("voice-controls-deafen");
let videoCallButton = document.getElementById("voice-controls-video");
let shareScreenButton = document.getElementById("voice-controls-share-screen");

let sendButton = document.getElementById("send-button");

let addFriendMenu = document.getElementById("add-friend-menu");
let addFriendURL = document.getElementById("add-friend-url");
let addFriendClose = document.getElementById("add-friend-close");
let addFriendCopyError = document.getElementById("add-friend-copy-error");
let addFriendCopyURL;

let acceptFriendMenu = document.getElementById("accept-friend-menu");
let acceptFriendText = document.getElementById("accept-friend-text");
let acceptFriendAccept = document.getElementById("accept-friend-accept");
let acceptFriendDecline = document.getElementById("accept-friend-decline");
let acceptFriendClose = document.getElementById("accept-friend-close");
let openingAcceptFriendMenu = false;
let acceptFriendUserID;

let channelList = document.getElementById("channel-list");
let addChannelTemplate = document.getElementById("add-channel-template");
let channelTemplate = document.getElementById("channel-template");
let categoryChannelTemplate = document.getElementById("category-channel-template");

let channelName = document.getElementById("channel-name");

let friendListContainer = document.getElementById("friend-list-container");
let friendContainer = document.getElementById("friend-container");
let addFriendTemplate = document.getElementById("add-friend-template");
let friendTemplate = document.getElementById("friend-template");

let addChannelMenu = document.getElementById("add-channel-menu");
let addChannelClose = document.getElementById("add-channel-close");
let addChannelType = document.getElementById("add-channel-type");
let addChannelFriends = document.getElementById("add-channel-friends");
let addChannelFriendTemplate = document.getElementById("add-channel-friend-template");
let addChannelAdd = document.getElementById("add-channel-add");
let addChannelName = document.getElementById("add-channel-name");
let addChannelParent = document.getElementById("add-channel-parent");

let openFriendsListButton = document.getElementById("open-friends-list");

let userInfoContainer = document.getElementById("user-info");
let userSettingsButton = document.getElementById("user-settings-button");

let channelSettingsContainer = document.getElementById("channel-settings-container");
let channelSettingsButton = document.getElementById("channel-settings-button");
let channelUserListButton = document.getElementById("channel-user-list-button");

let userListContainer = document.getElementById("user-list-container");
let userListUserTemplate = document.getElementById("user-list-user-template");
let userListManageTemplate = document.getElementById("user-list-manage-template");

let insertInput = document.getElementById("insert-input");
let uploadFileButton = document.getElementById("upload-file-button");
let uploadFileInput = document.getElementById("file-upload-input");

let fileDownloadLink = document.getElementById("file-download-link");

let emojiList = document.getElementById("emoji-list");
let emojiListList = document.getElementById("emoji-list-list");
let emojiListInput = document.getElementById("emoji-list-input");
let emojiListCategories = document.getElementById("emoji-list-categories");

let userSettingsMenu = document.getElementById("user-settings-menu");
let userSettingsProfile = document.getElementById("user-settings-profile");
let userSettingsProfileChangeAvatar = document.getElementById("user-settings-profile-change-avatar");
let userSettingsProfileUsername = document.getElementById("user-settings-profile-username");
let userSettingsProfileLogout = document.getElementById("user-settings-profile-logout");
let userSettingsSessionsTab = document.getElementById("user-settings-sessions-tab");
let userSettingsSessionsList = document.getElementById("user-settings-sessions-list");
let userSettingsSessionsSessionTemplate = document.getElementById("user-settings-sessions-session-template");
let userSettingsAppearanceTheme = document.getElementById("user-settings-appearance-theme");
let userSettingsAppearanceShape = document.getElementById("user-settings-appearance-shape");
let userSettingsClose = document.getElementById("user-settings-close");

let backButton = document.getElementById("back-button");

let messageContextMenu = document.getElementById("message-context-menu");
let messageContextReply = document.getElementById("message-context-reply");
let messageContextEdit = document.getElementById("message-context-edit");
let messageContextDelete = document.getElementById("message-context-delete");

let notificationRequest = document.getElementById("notification-request");
let notificationAccept = document.getElementById("notification-accept");
let notificationDeny = document.getElementById("notification-deny");
let notificationRequestClose = document.getElementById("notification-request-close");

let filePreview = document.getElementById("file-preview");

let channelContextMenu = document.getElementById("channel-context-menu");
let channelContextLeave = document.getElementById("channel-context-leave");
let channelContextDelete = document.getElementById("channel-context-delete");

let friendContextMenu = document.getElementById("friend-context-menu");
let friendContextRemove = document.getElementById("friend-context-remove");

let dangerConfirmationMenu = document.getElementById("danger-confirmation-menu");
let dangerConfirmationTitle = document.getElementById("danger-confirmation-title");
let dangerConfirmationDescription = document.getElementById("danger-confirmation-description");
let dangerConfirmationCancel = document.getElementById("danger-confirmation-cancel");
let dangerConfirmationConfirm = document.getElementById("danger-confirmation-confirm");
let dangerConfirmationClose = document.getElementById("danger-confirmation-close");

let channelSettingsMenu = document.getElementById("channel-settings-menu");
let channelSettingsMenuContainer = document.getElementById("channel-settings-menu-container");
let channelSettingsTabs = document.getElementById("channel-settings-tabs");
let channelSettingsUsersTab = document.getElementById("channel-settings-users-tab")
let channelSettingsClose = document.getElementById("channel-settings-close");
let channelSettingsAppearanceName = document.getElementById("channel-settings-appearance-name");
let channelSettingsUsersContainer = document.getElementById("channel-settings-users-container");
let channelSettingsUsersConfirm = document.getElementById("channel-settings-users-confirm");
let channelSettingsRolesContainer = document.getElementById("channel-settings-roles-container");
let channelSettingsRolesNewRole = document.getElementById("channel-settings-roles-new-role");
let channelSettingsRolesRoleTemplate = document.getElementById("channel-settings-roles-role-template");

let editRoleMenu = document.getElementById("edit-role-menu");
let editRoleTitle = document.getElementById("edit-role-title");
let editRoleClose = document.getElementById("edit-role-close");
let editRoleName = document.getElementById("edit-role-name");
let editRoleColour = document.getElementById("edit-role-colour");
let editRoleUsers = document.getElementById("edit-role-users");
let editRoleDelete = document.getElementById("edit-role-delete");
let editRoleConfirm = document.getElementById("edit-role-confirm");

let portraitMedia = window.matchMedia("(orientation: portrait)");
let browserDarkTheme = window.matchMedia("(prefers-color-scheme: dark)");

let contextMenus = [messageContextMenu, channelContextMenu, friendContextMenu];

let userID;
let currentChannelID;
let currentChannelType;
let channelMessageCount;
let channelTypingUsers = [];
let friends = [];
let waitingForChannelMessages = false;
let connectionAttempts = 0;
let uploadType;
let connected = false;
let typing = false;
let stateSet = false;
let callStream;
let videoStream;
let callConnections = {};
let pendingICECandidates = {};
let editingMessage;
let channels = {};
let callDeafened = false;
let replyMessage;
let messages = {};
let pendingAvatarUpload;
let screenShareStream;
let pendingReplyIndex;
let recordingMessage;
let editingRole;
let draggingElement;
let draggingStartY;

let messageScrollObserver;

userSettingsAppearanceTheme.value = localStorage.getItem("theme") || "sync";
updateTheme();
userSettingsAppearanceShape.value = localStorage.getItem("shape") || "default";
updateShape();

api.setConnectHandler(() => {
    if (connected) {
        window.location.reload();
        return;
    }
    connected = true;
    const userCookie = cookies.getCookie("user");
    if (!userCookie) {
        return;
    }
    const sessionCookie = cookies.getCookie("sessionID");
    if (!sessionCookie) {
        return;
    }
    userID = atob(userCookie);
    api.authenticate(userID, atob(sessionCookie));
});
api.setAuthHandler((info) => {
    info.id = userID;

    users.updateUserData(info);

    userInfoContainer.dataset.userId = base64.encodeURL(userID);
    users.initElement(userInfoContainer);
    userSettingsProfile.dataset.userId = base64.encodeURL(userID);
    users.initElement(userSettingsProfile);

    const addFriendCookie = cookies.getCookie("add-friend");
    if (addFriendCookie) {
        try {
            openAcceptFriendMenu(base64.decodeURL(addFriendCookie));
        }
        catch (e) {}
    }
    api.requestChannelList();
    api.requestFriendList();

    loadingScreen.style.display = "none";
    appContainer.style.display = "flex";

    document.title = "Zormid - Friends";

    window.addEventListener("popstate", (event) => setState(event.state));
});
api.setFriendListRequestHandler((f) => {
    friends = f;
    friendContainer.replaceChildren();
    let addFriendElement = document.importNode(addFriendTemplate.content, true);
    friendContainer.appendChild(addFriendElement);
    document.getElementById("add-friend").addEventListener("click", openAddFriendMenu);
    for (let friend of friends) {
        users.updateUserData(friend);
        let friendElement = document.importNode(friendTemplate.content, true).firstElementChild;
        friendElement.dataset.userId = base64.encodeURL(friend.id);
        users.initElement(friendElement)
        friendContainer.appendChild(friendElement);
    }
    sortFriends();
});
api.setUsernameRequestHandler((username, userID) => {
    if (openingAcceptFriendMenu && userID === acceptFriendUserID) {
        acceptFriendText.innerHTML = "Accept friend request from " + username + "?";
        acceptFriendMenu.showModal();
    }
});
api.setChannelListRequestHandler((list) => {
    channelList.replaceChildren();
    let addChannelElement = document.importNode(addChannelTemplate.content, true);
    addChannelElement.firstElementChild.dataset.unreadMessages = String(Number.MAX_SAFE_INTEGER)
    channelList.appendChild(addChannelElement);
    document.getElementById("add-channel").addEventListener("click", openAddChannelMenu);
    for (let channel of list) {
        addChannel(channel);
    }
    sortChannels();
    if (!stateSet) {
        stateSet = true;
        if (history.state) {
            setState(history.state);
        }
        else {
            let path = window.location.pathname;
            if (path.startsWith("/app/c/") && path.length === 34) {
                try {
                    let channelID = base64.decodeURL(path.substring(7));
                    if (channels[channelID]) {
                        changeChannel(channelID);
                    }
                }
                catch (e) {
                    console.error("Invalid channel ID in path");
                }
            }
        }
    }
});
api.setMessageHandler((channelID, index, message) => {
    if (channelID !== currentChannelID) {
        return;
    }
    messages[message.index] = message;
    insertMessage(index, message.sender, emojis.toEmojis(message.content), message.timestamp, message.replyIndex);
});
api.setChannelInfoHandler((info) => {
    channels[info.id] = info;
    let currentChannel = info;
    while (currentChannel.parent) {
        let channel = channels[currentChannel.parent];
        if (!channel) {
            break;
        }
        currentChannel = channel;
    }
    let currentChannel2 = currentChannelID;
    while (currentChannel2.parent) {
        let channel = channels[currentChannel2.parent];
        if (!channel) {
            break;
        }
        currentChannel2 = channel;
    }
    if (currentChannel.id === currentChannel2.id) {
        if (!currentChannel.parent) {
            users.updateRoles(currentChannel.roles);
        }
    }
    if (info.id !== currentChannelID) {
        return;
    }
    document.title = `Zormid - ${info.name}`;
    channelName.textContent = info.name;
    if (info.type === packets.ChannelType.VOICE) {
        channelName.innerHTML = `<i class="fa-solid fa-phone"></i> ${channelName.innerHTML}`;
    }
    else if (info.type === packets.ChannelType.TEXT) {
        channelMessageCount = info.messageInfo.count;
        if (channelMessageCount > 0) {
            api.requestChannelMessages(currentChannelID, Math.max(channelMessageCount - 50, 0));
            waitingForChannelMessages = true;
        }
        messageContainer.replaceChildren();
    }
    channelSettingsContainer.style.display = "flex";
    userListContainer.replaceChildren();
    let manageUsersElement = userListManageTemplate.content.cloneNode(true);
    manageUsersElement.querySelector("#user-list-manage-users").addEventListener("click", manageChannelUsers);
    userListContainer.appendChild(manageUsersElement);
    channelSettingsUsersContainer.replaceChildren();
    channelSettingsRolesContainer.replaceChildren();
    editRoleUsers.replaceChildren();
    if (!currentChannel.parent) {
        users.updateRoles(currentChannel.roles);
        for (let user of currentChannel.users) {
            users.updateUserData(user);
            let userElement = userListUserTemplate.content.cloneNode(true);
            userElement.firstElementChild.dataset.userId = base64.encodeURL(user.id);
            users.initElement(userElement.firstElementChild);
            userListContainer.appendChild(userElement);
            addManageChannelUser(user, false);
        }
        for (let user of friends) {
            if (currentChannel.users.map(user => user.id).includes(user.id)) {
                continue;
            }
            addManageChannelUser(user, true);
        }
        for (let role of currentChannel.roles) {
            let roleElement = channelSettingsRolesRoleTemplate.content.cloneNode(true);
            roleElement.firstElementChild.textContent = role.name;
            roleElement.firstElementChild.style.color = colours.rgbToHex(role.colour);
            roleElement.firstElementChild.dataset.id = base64.encodeURL(role.id);
            channelSettingsRolesContainer.append(roleElement);
        }
    }
    else {
        users.updateRoles([]);
    }
    if (info.type === packets.ChannelType.TEXT) {
        api.markMessagesAsRead(currentChannelID, info.messageInfo.count);
        let channelListEntry = channelList.querySelector(`[data-id="${base64.encodeURL(currentChannelID)}"]`);
        channelListEntry.textContent = info.name;
        channelListEntry.dataset.unreadMessages = "0";
    }
    else if (info.type === packets.ChannelType.VOICE) {
        voiceChannelUsers.replaceChildren();
        for (let activeUser of info.voiceInfo.activeUsers) {
            let userElement = voiceChannelUserTemplate.content.cloneNode(true);
            userElement.firstElementChild.dataset.userId = base64.encodeURL(activeUser);
            users.initElement(userElement);
            voiceChannelUsers.appendChild(userElement);
        }
    }
});
api.setChannelMessagesHandler((messageInfo) => {
    if (messageInfo.channelID !== currentChannelID) {
        return;
    }
    if (editingMessage === messageInfo.firstMessage) {
        let messageElement = messageContainer.querySelector(`.message-index-holder[data-index="${editingMessage}"]`);
        let messageContent = messageElement.querySelector(".message-content");
        messageContent.style.display = "none";
        let message = document.createElement("textarea");
        message.className = "editing-message";
        message.value = messageInfo.messages[0].content;
        message.addEventListener("keydown", (event) => {
            if (event.shiftKey) {
                return;
            }
            if (event.key === "Enter") {
                event.preventDefault();
                api.editMessage(currentChannelID, messageInfo.firstMessage, message.value);
                message.remove();
                messageContent.style.display = "flex";
            }
            if (event.key === "ArrowUp") {
                message.remove();
                messageContent.style.display = "flex";
                if (messageElement.previousElementSibling) {
                    let index = parseInt(messageContainer.previousElementSibling.dataset.index);
                    if (messages[index]?.sender === userID) {
                        editingMessage = index;
                        api.requestChannelMessages(currentChannelID, index);
                    }
                }
            }
            if (event.key === "ArrowDown") {
                message.remove();
                messageContent.style.display = "flex";
                if (messageElement.nextElementSibling) {
                    editingMessage = parseInt(messageElement.nextElementSibling.dataset.index);
                    api.requestChannelMessages(currentChannelID, editingMessage);
                }
                else {
                    messageInput.focus();
                }
            }
        });
        messageContent.parentElement.appendChild(message).focus();
        return;
    }
    for (let i = 0; i < messageInfo.messages.length; i++) {
        messages[messageInfo.firstMessage + i] = messageInfo.messages[i];
        insertMessage(messageInfo.firstMessage + i, messageInfo.messages[i].sender, emojis.toEmojis(messageInfo.messages[i].content), messageInfo.messages[i].timestamp, messageInfo.messages[i].replyIndex);
    }
    if (waitingForChannelMessages) {
        messageContainer.scrollTop = messageContainer.scrollHeight;
        waitingForChannelMessages = false;
    }
    if (pendingReplyIndex && messages[pendingReplyIndex]) {
        replyToMessageByIndex(pendingReplyIndex);
        pendingReplyIndex = undefined;
    }
});
api.setConnectionLostHandler(() => {
    appContainer.style.display = "none";
    loadingScreen.querySelector("#loading-text").innerHTML = "Connection lost. Reconnecting...";
    loadingScreen.style.display = "flex";
    connectionAttempts = 1;
    api.connect();
});

api.setTimeoutHandler(() => {
    if (connectionAttempts === 5) {
        loadingScreen.querySelector("#loading-text").innerHTML = "Failed to connect. Please try again later.";
        return;
    }
    loadingScreen.querySelector("#loading-text").innerHTML = "Error connecting. Retrying...";
    setTimeout(() => {
        connectionAttempts++;
        api.connect();
    }, 5000);
});

api.setUploadFailedHandler((id, message) => {
    messageInput.value = messageInput.value.replace(new RegExp(`!\\[.*?]\\(${window.location.origin}/u/${id}\\)`, "g"), "");
    console.error(message);
    window.requestAnimationFrame(() => alert(`Upload failed: ${message}`));
});

api.setSessionsRequestHandler((sessions) => {
    userSettingsSessionsList.replaceChildren();
    for (let i = 0; i < sessions.length; i++) {
        let session = userSettingsSessionsSessionTemplate.content.cloneNode(true);
        session.querySelector(".user-settings-sessions-session-user-agent").innerHTML = sessions[i];
        session.querySelector(".user-settings-sessions-session-logout").addEventListener("click", () => {
            let userAgent = sessions[i];
            api.logoutSession(userAgent);
            if (userAgent === navigator.userAgent) {
                window.location.href = "/auth";
            }
        });
        userSettingsSessionsList.appendChild(session);
    }
});

api.setUserInfoHandler(users.updateUserData);

api.setChannelAddHandler((channel) => {
    addChannel(channel);
    sortChannels();
});

api.setChannelRemoveHandler((channelID) => {
    if (channelID === currentChannelID) {
        openFriendsList();
    }
    delete channels[channelID];
    channelList.querySelector(`[data-id="${base64.encodeURL(channelID)}"]`)?.remove();
});

api.setUserTypingChangeHandler((info) => {
    if (info.channelID !== currentChannelID) {
        return;
    }
    if (info.typing) {
        if (!channelTypingUsers.includes(info.id)) {
            channelTypingUsers.push(info.id);
        }
    }
    else {
        channelTypingUsers.splice(channelTypingUsers.indexOf(info.id), 1);
    }
    if (channelTypingUsers.length === 0) {
        typingIndicator.textContent = "";
        return;
    }
    let typingString = "";
    let lastUsername;
    for (let userID of channelTypingUsers) {
        if (lastUsername) {
            typingString += ", " + lastUsername;
        }
        lastUsername = users.getUserData(userID)?.username || "Unknown";
    }
    if (lastUsername) {
        typingString += typingString.length === 0 ? lastUsername : ` and ${lastUsername}`;
    }
    else {
        typingString = typingString.substring(2);
    }
    typingIndicator.textContent = `${typingString} ${channelTypingUsers.length === 1 ? "is" : "are"} typing...`;
});

api.setCallJoinedHandler(async (joinedID) => {
    let connection = new RTCPeerConnection({iceServers: [{urls: "stun:stun.cloudflare.com:3478"}, {urls: "turn:free.expressturn.com:3478", username: "000000002111055202", credential: "+RFLZyMU/RHslWGpjuF6JyT4xt8="}]});
    connection.addEventListener("track", (event) => createCallTrack(event, joinedID));
    for (let track of callStream.getTracks()) {
        connection.addTrack(track, callStream);
    }
    if (videoStream) {
        for (let track of videoStream.getTracks()) {
            connection.addTrack(track, videoStream);
        }
    }
    let offer = await connection.createOffer();
    await connection.setLocalDescription(offer);
    connection.addEventListener("icecandidate", (event) => {
        if (event.candidate) {
            api.sendCallCandidate(joinedID, event.candidate);
        }
    });
    callConnections[joinedID] = connection;
    api.sendCallOffer(joinedID, offer, false);
});

api.setCallOfferHandler(async (offer, response, fromID) => {
    if (response) {
        await callConnections[fromID].setRemoteDescription(offer);
    }
    else {
        let connection = callConnections[fromID];
        if (!connection) {
            connection = new RTCPeerConnection({iceServers: [{urls: "stun:stun.cloudflare.com:3478"}, {urls: "turn:free.expressturn.com:3478", username: "000000002111055202", credential: "+RFLZyMU/RHslWGpjuF6JyT4xt8="}]});
            connection.addEventListener("icecandidate", (event) => {
                if (event.candidate) {
                    api.sendCallCandidate(fromID, event.candidate);
                }
            });
            connection.addEventListener("track", (event) => createCallTrack(event, fromID));
            for (let track of callStream.getTracks()) {
                connection.addTrack(track, callStream);
            }
            if (videoStream) {
                for (let track of videoStream.getTracks()) {
                    connection.addTrack(track, videoStream);
                }
            }
            callConnections[fromID] = connection;
        }
        await connection.setRemoteDescription(offer);
        let localOffer = await connection.createAnswer();
        await connection.setLocalDescription(localOffer);
        api.sendCallOffer(fromID, localOffer, true);
    }
    if (pendingICECandidates[fromID]) {
        for (let candidate of pendingICECandidates[fromID]) {
            await callConnections[fromID].addIceCandidate(candidate);
        }
        pendingICECandidates[fromID] = undefined;
    }
});

api.setCallCandidateHandler(async (fromID, candidate) => {
    if (callConnections[fromID]?.remoteDescription) {
        await callConnections[fromID].addIceCandidate(candidate);
    }
    else {
        if (!pendingICECandidates[fromID]) {
            pendingICECandidates[fromID] = [candidate];
        }
        else {
            pendingICECandidates[fromID].push(candidate);
        }
    }
});

api.setCallLeftHandler((channelID, leftID) => {
    if (currentChannelID !== channelID) {
        return;
    }
    callConnections[leftID]?.close();
    delete callConnections[leftID];
    voiceChannelUsers.querySelector(`[data-user-id="${base64.encodeURL(leftID)}"]`)?.remove();
});

api.setCallChannelJoinedHandler((channelID, joinedID) => {
    let userElement = voiceChannelUserTemplate.content.cloneNode(true);
    userElement.firstElementChild.dataset.userId = base64.encodeURL(joinedID);
    users.initElement(userElement);
    voiceChannelUsers.appendChild(userElement);
});

api.setMessageEditHandler((channelID, index, content) => {
    if (channelID !== currentChannelID) {
        return;
    }
    insertMessage(index, null, content, null);
});

api.setFileUploadSuccessHandler((fileID) => {
    if (fileID === pendingAvatarUpload) {
        let url = `${window.location.origin}/u/${pendingAvatarUpload}`;
        api.setAvatar(url);
        pendingAvatarUpload = undefined;
    }
});

connectionAttempts++;
api.connect();

emojis.setLoadHandler(searchEmojiList);
emojis.loadEmojis();

function sendMessage() {
    if (messageInput.value.length === 0) {
        return;
    }
    if (currentChannelID) {
        api.sendMessage(emojis.toPlainText(messageInput.value), currentChannelID, replyMessage);
    }
    messageInput.value = "";
    messageContainer.scrollTop = messageContainer.scrollHeight;
    messageInput.dispatchEvent(new Event("input"));
    messageCurrentReply.style.display = "none";
    replyMessage = undefined;
}

function tryDeprecatedFriendURLCopy() {
    if (document.queryCommandSupported("copy")) {
        let textArea = document.createElement("textarea");
        textArea.value = addFriendURL.innerText.substring(0, addFriendURL.innerText.length - 4);
        textArea.style.position = "fixed";
        textArea.style.left = "-10000px";
        addFriendMenu.appendChild(textArea);
        textArea.focus();
        textArea.select();
        if (document.execCommand("copy")) {
            addFriendMenu.removeChild(textArea);
            addFriendCopyURL.textContent = "Copied";
            setTimeout(() => {
                addFriendCopyURL.textContent = "Copy";
            }, 2000);
            return;
        }
        addFriendMenu.removeChild(textArea);
    }
    addFriendCopyError.textContent = "Failed to copy URL to clipboard";
    addFriendCopyError.style.display = "inline";
    setTimeout(() => {
        addFriendCopyError.style.display = "none";
    }, 2000);
}

function openAddFriendMenu() {
    addFriendURL.innerHTML = `<span>${window.location.origin}/f/${base64.encodeURL(userID)}</span><button id="copy-url-button" class="copy-button">Copy</button>`;
    addFriendMenu.showModal();
    addFriendCopyURL = document.getElementById("copy-url-button");
    addFriendCopyURL.addEventListener("click", () => {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(addFriendURL.innerText.substring(0, addFriendURL.innerText.length - 4)).then(() => {
                addFriendCopyURL.textContent = "Copied";
                setTimeout(() => {
                    addFriendCopyURL.textContent = "Copy";
                }, 2000);
            }).catch(() => {
                tryDeprecatedFriendURLCopy();
            });
        }
        else {
            tryDeprecatedFriendURLCopy();
        }
    });
}

function closeAddFriendMenu() {
    addFriendMenu.close();
}

function openAcceptFriendMenu(id) {
    if (userID === id) {
        cookies.deleteCookie("add-friend");
        return;
    }
    openingAcceptFriendMenu = true;
    acceptFriendUserID = id;
    api.requestUsername(id);
}

function closeAcceptFriendMenu() {
    acceptFriendMenu.close();
}

function acceptFriend() {
    api.acceptFriendRequest(acceptFriendUserID);
    closeAcceptFriendMenu();
    cookies.deleteCookie("add-friend");
}

function declineFriend() {
    closeAcceptFriendMenu();
    cookies.deleteCookie("add-friend");
}

function changeChannel(channelID) {
    if (channelID === currentChannelID) {
        return;
    }
    let encodedChannelID = base64.encodeURL(channelID);
    history.pushState({channel: channelID}, "", `/app/c/${encodedChannelID}`);
    let type = parseInt(channelList.querySelector(`[data-id="${encodedChannelID}"]`).dataset.type);
    if (!currentChannelID) {
        friendListContainer.style.display = "none";
        if (portraitMedia.matches) {
            sidePanel.style.display = "none";
            mainArea.style.display = "flex";
        }
    }
    else if (typing) {
        api.setTyping(false, currentChannelID);
        typing = false;
    }
    if (currentChannelType !== type) {
        if (type === packets.ChannelType.TEXT) {
            voiceChannelContainer.style.display = "none";
            textChannelContainer.style.display = "flex";
        }
        else if (type === packets.ChannelType.VOICE) {
            textChannelContainer.style.display = "none";
            voiceChannelContainer.style.display = "flex";
        }
    }
    channelTypingUsers.length = 0;
    messages = {};
    currentChannelID = channelID;
    pendingReplyIndex = undefined;
    if (type === packets.ChannelType.TEXT) {
        messageContainer.replaceChildren();
    }
    api.requestChannelInfo(channelID);
}

function openAddChannelMenu() {
    addChannelFriends.replaceChildren();
    for (let friend of friends) {
        let friendElement = document.importNode(addChannelFriendTemplate.content, true);
        friendElement.querySelector(".add-channel-friend-name").textContent = friend.username;
        friendElement.querySelector(".add-channel-friend-button").addEventListener("click", (e) => {
            e.target.textContent = e.target.textContent === "Add" ? "Remove" : "Add";
        });
        addChannelFriends.appendChild(friendElement);
    }
    addChannelParent.innerHTML = "<option value=\"none\">None</option>";
    for (let channel of Object.values(channels)) {
        if (channel.type !== packets.ChannelType.CATEGORY) {
            continue;
        }
        let parentElement = document.createElement("option");
        parentElement.textContent = channel.name;
        parentElement.value = base64.encodeURL(channel.id);
        addChannelParent.appendChild(parentElement);
    }
    addChannelMenu.showModal();
}

function closeAddChannelMenu() {
    addChannelMenu.close();
}

function addChannelFromMenu() {
    let name = addChannelName.value;
    if (name === "") {
        addChannelName.placeholder = "Name is required";
        return;
    }
    let selectedFriends = [];
    selectedFriends.push(userID);
    for (let friend of addChannelFriends.children) {
        let selected = friend.querySelector(".add-channel-friend-button").textContent === "Remove";
        if (selected) {
            let username = friend.querySelector(".add-channel-friend-name").textContent;
            for (let f of friends) {
                if (f.username === username) {
                    selectedFriends.push(f.id);
                }
            }
        }
    }
    let parent = addChannelParent.value;
    api.createChannel(parseInt(addChannelType.value), name, selectedFriends, parent === "none" ? undefined : base64.decodeURL(parent));
    addChannelMenu.close();
}

function forceOpenFriendsList() {
    history.pushState({}, "", "/app/");
    document.title = "Zormid - Friends";
    if (typing) {
        api.setTyping(false, currentChannelID);
        typing = false;
    }
    typing = false;
    currentChannelID = undefined;
    currentChannelType = undefined;
    textChannelContainer.style.display = "none";
    voiceChannelContainer.style.display = "none";
    channelName.textContent = "Friends";
    channelSettingsContainer.style.display = "none";
    userListContainer.style.display = "none";
    friendListContainer.style.display = "block";
    if (portraitMedia.matches) {
        sidePanel.style.display = "none";
        mainArea.style.display = "flex";
    }
}

function openFriendsList() {
    if (!currentChannelID && !portraitMedia.matches) {
        return;
    }
    forceOpenFriendsList();
}

function processMessageContents(message) {
    return markdown.convertToHTML(message);
}

function insertMessage(index, fromID, content, timestamp, replyIndex) {
    let user = users.getUserData(fromID);
    let shouldScroll = messageContainer.scrollTop + messageContainer.clientHeight >= messageContainer.scrollHeight - 2;
    let previousMessageElement;
    let previousIndex;
    let nextMessageElement;
    for (let i = 0; i < messageContainer.children.length; i++) {
        let child = messageContainer.children[i];
        let childIndex = parseInt(child.dataset.index);
        if (childIndex === index) {
            if (content === "") {
                child.remove();
            }
            else {
                child.querySelector(".message-content").innerHTML = processMessageContents(content);
            }
            return;
        }
        if (childIndex > index - 1) {
            if (child.dataset.username === user?.username) {
                nextMessageElement = child;
            }
            break;
        }
        if (child.dataset.username === user?.username) {
            previousMessageElement = child;
        }
        else {
            previousMessageElement = null;
        }
        previousIndex = i;
    }
    if (content === "") {
        return;
    }
    if (previousMessageElement && timestamp.getTime() - new Date(previousMessageElement.dataset.timestamp).getTime() < 300000 && !replyIndex) {
        let continuationMessageElement = document.importNode(continuationMessageTemplate.content, true);
        continuationMessageElement.querySelector(".message-content").innerHTML = processMessageContents(content);
        continuationMessageElement.firstElementChild.dataset.username = user.username;
        continuationMessageElement.firstElementChild.dataset.index = index;
        continuationMessageElement.firstElementChild.dataset.timestamp = timestamp.toISOString();
        continuationMessageElement.firstElementChild.dataset.userId = base64.encodeURL(fromID);
        messageContainer.insertBefore(continuationMessageElement, messageContainer.children[previousIndex + 1]);
    }
    else {
        if (replyIndex) {
            let replyElement = document.importNode(messageReplyTemplate.content, true);
            replyElement.querySelector(".message-reply-preview").textContent = messages[replyIndex]?.content;
            replyElement.firstElementChild.dataset.userId = base64.encodeURL(messages[replyIndex]?.sender);
            users.initElement(replyElement.firstElementChild);
            if (previousIndex !== undefined) {
                messageContainer.insertBefore(replyElement, messageContainer.children[previousIndex + 1]);
            }
            else {
                messageContainer.prepend(replyElement);
            }
        }
        let messageElement = document.importNode(messageTemplate.content, true);
        messageElement.querySelector(".message-timestamp").textContent = timestamp.toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"});
        messageElement.querySelector(".message-content").innerHTML = processMessageContents(content);
        messageElement.firstElementChild.dataset.username = user.username;
        messageElement.firstElementChild.dataset.index = index;
        messageElement.firstElementChild.dataset.timestamp = timestamp.toISOString();
        messageElement.firstElementChild.dataset.userId = base64.encodeURL(fromID);
        users.initElement(messageElement.firstElementChild);
        if (previousIndex !== undefined) {
            messageContainer.insertBefore(messageElement, messageContainer.children[previousIndex + (replyIndex ? 2 : 1)]);
        }
        else if (replyIndex) {
            messageContainer.insertBefore(messageElement, messageContainer.children[0].nextSibling);
        }
        else {
            messageContainer.prepend(messageElement);
        }
    }
    if (nextMessageElement && new Date(nextMessageElement.dataset.timestamp).getTime() - timestamp.getTime() < 300000) {
        let modifiedNextElement = document.importNode(continuationMessageTemplate.content, true);
        let contentElement = modifiedNextElement.querySelector(".message-content");
        contentElement.innerHTML = nextMessageElement.querySelector(".message-content").innerHTML;
        modifiedNextElement.firstElementChild.dataset.username = nextMessageElement.dataset.username;
        modifiedNextElement.firstElementChild.dataset.index = nextMessageElement.dataset.index;
        modifiedNextElement.firstElementChild.dataset.timestamp = nextMessageElement.dataset.timestamp;
        modifiedNextElement.firstElementChild.dataset.userId = base64.encodeURL(fromID);
        messageContainer.replaceChild(modifiedNextElement, nextMessageElement);
    }
    if (shouldScroll) {
        messageContainer.scrollTop = messageContainer.scrollHeight;
    }
    setupMessageScrollObserver();
}

function setupMessageScrollObserver() {
    if (messageScrollObserver) {
        messageScrollObserver.disconnect();
    }
    messageScrollObserver = new IntersectionObserver((entries, _) => {
        for (let entry of entries) {
            if (!entry.isIntersecting) {
                continue;
            }
            let currentFirstMessage = parseInt(entry.target.dataset.index);
            api.requestChannelMessages(currentChannelID, currentFirstMessage <= 50 ? 0 : currentFirstMessage - 50);
        }
    }, {
        threshold: 1
    });
    messageScrollObserver.observe(messageContainer.firstElementChild);
}

function toggleUserList() {
    userListContainer.style.display = userListContainer.style.display === "none" ? "flex" : "none";
}

function documentClickHandler(event) {
    if (!emojiList.contains(event.target)) {
        emojiList.open = false;
    }
    if (!insertInput.contains(event.target)) {
        insertInput.open = false;
    }
    if (event.target.matches(".file-download")) {
        fileDownloadLink.href = atob(event.target.parentElement.dataset.download);
        fileDownloadLink.download = atob(event.target.parentElement.dataset.name);
        fileDownloadLink.click();
    }

    for (let contextMenu of contextMenus) {
        if (contextMenu.open && !contextMenu.contains(event.target.parentElement)) {
            contextMenu.close();
        }
    }

    if (editingMessage && !event.target.matches(".editing-message")) {
        let message = messageContainer.querySelector(".editing-message");
        if (message) {
            editingMessage = undefined;
            message.parentElement.querySelector(".message-content").style.display = "block";
            message.remove();
        }
    }
    if (event.target.matches(".markdown-image")) {
        filePreview.innerHTML = event.target.outerHTML;
        filePreview.showModal();
    }

    if (event.target.matches(".settings-tab")) {
        let tabContainer = event.target.parentElement;
        let index = [...tabContainer.children].indexOf(event.target);
        let settingsContainer = tabContainer.parentElement;
        let containers = settingsContainer.querySelectorAll(".settings-content");
        for (let container of containers) {
            container.style.display = "none";
        }
        containers[index].style.display = "flex";
    }
}

function searchEmojiList() {
    let search = emojiListInput.value.toLowerCase().split(" ");
    if (search.length === 0 || search[0].length === 0) {
        let emojiHTML = "";
        let categoriesHTML = "";
        for (let [name, category] of Object.entries(emojis.emojis)) {
            emojiHTML += `<li class="emoji-list-category-title"><p>${name}</p></li>`;
            for (let [emojiName, emoji] of Object.entries(category)) {
                if (emojiName === "category_icon") {
                    categoriesHTML += `<button title="${name}">${emoji}</button>`;
                    continue;
                }
                emojiHTML += `<li><button>${emoji}</button></li>`;
            }
        }
        emojiListList.innerHTML = emojiHTML;
        emojiListCategories.innerHTML = categoriesHTML;
        return;
    }
    let emojiHTML = "";
    for (let category of Object.values(emojis.emojis)) {
        for (let [name, emoji] of Object.entries(category)) {
            if (name === "category_icon") {
                continue;
            }
            let contains = true;
            for (let word of search) {
                if (!name.includes(word)) {
                    contains = false;
                    break;
                }
            }
            if (contains) {
                emojiHTML += `<li><button>${emoji}</button></li>`;
            }
        }
    }
    emojiListList.innerHTML = emojiHTML;
}

function openUserSettingsMenu() {
    userSettingsMenu.showModal();
}

function closeUserSettingsMenu() {
    userSettingsMenu.close();
}

function changeUsernameFromSettings() {
    if (userSettingsProfileUsername.value.length > 0) {
        api.changeUsername(userSettingsProfileUsername.value);
    }
}

function updateTheme() {
    let theme = localStorage.getItem("theme") || "sync";
    if (theme === "sync") {
        theme = browserDarkTheme.matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", theme);
    document.querySelector("meta[name=\"color-scheme\"]").content = `only ${theme === "light" ? "light" : "dark"}`;
}

function changeThemeFromSettings() {
    localStorage.setItem("theme", userSettingsAppearanceTheme.value);
    updateTheme();
}

function updateShape() {
    let shape = localStorage.getItem("shape") || "default";
    document.documentElement.setAttribute("data-shape", shape);
}

function changeShapeFromSettings() {
    localStorage.setItem("shape", userSettingsAppearanceShape.value);
    updateShape();
}

function manageChannelUsers() {
    let index = [...channelSettingsTabs.children].indexOf(channelSettingsUsersTab);
    let containers = channelSettingsMenuContainer.querySelectorAll(".settings-content");
    for (let container of containers) {
        container.style.display = "none";
    }
    containers[index].style.display = "flex";
    channelSettingsMenu.showModal();
}

function renameChannel() {
    api.renameChannel(currentChannelID, channelSettingsAppearanceName.value);
}

function changeChannelUsers() {
    let userList = []
    for (let user of channelSettingsUsersContainer.children) {
        if (user.querySelector(".add-channel-friend-button").textContent === "Remove") {
            userList.push(base64.decodeURL(user.dataset.userId));
        }
    }
    api.changeChannelUsers(currentChannelID, userList);
}

function logout() {
    cookies.deleteCookie("user");
    cookies.deleteCookie("sessionID");
    window.location.href = "/auth";
}

function setState(state) {
    if (state.channel) {
        changeChannel(state.channel);
    }
    else if (!portraitMedia.matches) {
        openFriendsList();
    }
}

async function uploadMessageFiles(files) {
    for (let file of files) {
        let id = await api.uploadFile(file);
        messageInput.setRangeText(`![${file.name}](${window.location.origin}/u/${id})`, messageInput.selectionStart, messageInput.selectionEnd, "end");
    }
}

function openUploadDialog() {
    uploadFileInput.click();
    uploadType = "message";
}

function openChangeAvatarDialog() {
    uploadFileInput.click();
    uploadType = "avatar";
}

async function uploadAvatarFile(file) {
    pendingAvatarUpload = await api.uploadFile(file);
}

function addChannel(channel) {
    channels[channel.id] = channel;
    let containerElement = channelList;
    if (channel.parent) {
        containerElement = channelList.querySelector(`[data-id="${base64.encodeURL(channel.parent)}"]`).parentElement;
    }
    let alreadyExists = channelList.querySelector(`[data-id="${base64.encodeURL(channel.id)}"]`) !== null;
    if (channel.type !== packets.ChannelType.CATEGORY) {
        if (alreadyExists) {
            return;
        }
        let channelElement = document.importNode(channelTemplate.content, true).firstElementChild;
        channelElement.textContent = channel.name;
        if (channel.type === packets.ChannelType.TEXT) {
            if (channel.lastMessage < channel.messageInfo.count) {
                let unreadMessages = channel.messageInfo.count - channel.messageInfo.lastRead;
                channelElement.innerHTML += ` <span class="channel-unread-icon">${unreadMessages}</span>`;
                channelElement.dataset.unreadMessages = String(unreadMessages);
            }
        }
        else if (channel.type === packets.ChannelType.VOICE) {
            channelElement.innerHTML = `<i class="fa-solid fa-phone"></i> ${channelElement.innerHTML}`;
        }
        channelElement.addEventListener("click", () => changeChannel(channel.id));
        channelElement.dataset.id = base64.encodeURL(channel.id);
        channelElement.dataset.type = channel.type;
        containerElement.appendChild(channelElement);
    }
    else {
        if (!alreadyExists) {
            let channelElement = document.importNode(categoryChannelTemplate.content, true).firstElementChild;
            let channelSummary = channelElement.querySelector(".channel");
            channelSummary.textContent = channel.name;
            channelSummary.dataset.id = base64.encodeURL(channel.id);
            channelSummary.dataset.type = channel.type;
            containerElement.appendChild(channelElement);
        }
        for (let child of channel.categoryInfo.children) {
            addChannel(child);
        }
    }
}

function changeToPortrait() {
    if (currentChannelID) {
        sidePanel.style.display = "none";
        mainArea.style.display = "flex";
    }
    else {
        sidePanel.style.display = "flex";
        mainArea.style.display = "none";
    }
}

function changeToLandscape() {
    mainArea.style.display = "flex";
    sidePanel.style.display = "flex";
}

function back() {
    mainArea.style.display = "none";
    sidePanel.style.display = "flex";
    history.pushState({}, "", "/app/");
    currentChannelID = null;
}

function joinCall() {
    navigator.mediaDevices.getUserMedia({
        audio: {
            noiseSuppression: true,
            echoCancellation: true,
            autoGainControl: true
        }
    }).then((stream) => {
        callStream = stream;
        callDeafened = false;
        joinCallButton.style.display = "none";
        voiceControlsContainer.style.display = "flex";
        let userElement = voiceChannelUserTemplate.content.cloneNode(true);
        userElement.firstElementChild.dataset.userId = base64.encodeURL(userID);
        users.initElement(userElement);
        voiceChannelUsers.appendChild(userElement);
        api.joinCall(currentChannelID);
    }).catch((error) => {
        console.error(error);
        alert(`Failed to join call, ensure the page has the microphone permission: ${error}`);
    });
}

function leaveCall() {
	voiceControlsContainer.style.display = "none";
    joinCallButton.style.display = "inline-block";
    for (let track of callStream.getTracks()) {
        track.stop();
    }
    if (videoStream) {
        for (let track of videoStream.getTracks()) {
            track.stop();
        }
        videoStream = undefined;
    }
    for (let connection of Object.values(callConnections)) {
        connection.close();
    }
    callConnections = {};
    pendingICECandidates = {};
    voiceChannelUsers.querySelector(`[data-user-id="${base64.encodeURL(userID)}"]`).remove();
    for (let audio of document.getElementsByClassName("call-audio")) {
        audio.remove();
    }
    for (let video of document.getElementsByClassName("call-video")) {
        video.remove();
    }
    api.leaveCall();
}

function sortChannels() {
    let fragment = document.createDocumentFragment();
    let channels = Array.from(channelList.children);
    channels.sort((a, b) => ((parseInt(b.dataset.unreadMessages) || 0) - (parseInt(a.dataset.unreadMessages || 0))) || a.textContent.trimStart().localeCompare(b.textContent.trimStart()));
    for (let channel of channels) {
        fragment.appendChild(channel);
    }
    channelList.appendChild(fragment);
}

function sortFriends() {
    let fragment = document.createDocumentFragment();
    let friends = Array.from(friendContainer.children);
    friends.sort((a, b) => {
        if (a.id === "add-friend") {
            return -1;
        }
        else if (b.id === "add-friend") {
            return 1;
        }
        if (a.id === "add-friend-separator") {
            return -1;
        }
        else if (b.id === "add-friend-separator") {
            return 1;
        }
        let aOnline = a.querySelector(".friend-status").style["background-color"].includes("online");
        let bOnline = b.querySelector(".friend-status").style["background-color"].includes("online");
        if (aOnline !== bOnline) {
            return aOnline ? -1 : 1;
        }
        return a.querySelector(".friend-username").textContent.localeCompare(b.querySelector(".friend-username").textContent);
    });
    for (let friend of friends) {
        fragment.appendChild(friend);
    }
    friendContainer.appendChild(fragment);
}

function openContextMenu(event) {
    event.preventDefault();

    let target = event.target;

    for (let contextMenu of contextMenus) {
        if (contextMenu.open && !contextMenu.contains(target.parentElement)) {
            contextMenu.close();
            target = document.elementFromPoint(event.clientX, event.clientY);
        }
    }

    let messageContent = target.closest(".message-content");
    if (messageContent) {
        let messageIndexHolder = messageContent.closest(".message-index-holder");
        if (base64.decodeURL(messageIndexHolder.dataset.userId) === userID) {
            messageContextMenu.querySelector("#message-context-personal").style.display = "flex";
        }
        else {
            messageContextMenu.querySelector("#message-context-personal").style.display = "none";
        }
        messageContextMenu.style.left = `${event.clientX}px`;
        messageContextMenu.style.top = `${event.clientY}px`;
        messageContextMenu.dataset.index = messageIndexHolder.dataset.index;
        messageContextMenu.showModal();
    }

    if (target.matches(".channel") && !target.className.includes("fake-channel")) {
        channelContextMenu.style.left = `${event.clientX}px`;
        channelContextMenu.style.top = `${event.clientY}px`;
        channelContextMenu.dataset.id = target.dataset.id;
        channelContextMenu.showModal();
    }

    let friendContainer = target.closest(".friend");
    if (friendContainer) {
        friendContextMenu.style.left = `${event.clientX}px`;
        friendContextMenu.style.top = `${event.clientY}px`;
        friendContextMenu.dataset.userId = friendContainer.dataset.userId;
        friendContextMenu.showModal();
    }
}

function startEditingMessage() {
    messageContextMenu.close();
    editingMessage = parseInt(messageContextMenu.dataset.index);
    api.requestChannelMessages(currentChannelID, editingMessage);
}

function documentKeydownHandler(event) {
    if (event.key === "Escape" && editingMessage) {
        let message = messageContainer.querySelector(".editing-message");
        if (message) {
            editingMessage = undefined;
            message.parentElement.querySelector(".message-content").style.display = "block";
            message.remove();
        }
    }
}

function deleteMessage() {
    messageContextMenu.close();
    let index = parseInt(messageContextMenu.dataset.index);
    openConfirmDialog("Are you sure you want to delete the message?", "This action cannot be undone.", () => api.editMessage(currentChannelID, index, ""));
}

function createCallAudio(event) {
    let audioElement = document.createElement("audio");
    audioElement.autoplay = true;
    audioElement.srcObject = event.streams[0];
    audioElement.style.display = "none";
    audioElement.className = "call-audio";
    audioElement.muted = callDeafened;
    document.body.appendChild(audioElement);
}

function toggleCallMute() {
    let track = callStream.getAudioTracks()[0];
    track.enabled = !track.enabled;
    if (track.enabled) {
        muteCallButton.innerHTML = "<i class=\"fa-solid fa-lg fa-microphone\"></i>";
    }
    else {
        muteCallButton.innerHTML = "<i class=\"fa-solid fa-lg fa-microphone-slash\"></i>";
    }
}

function toggleCallDeafen() {
    callDeafened = !callDeafened;
    for (let audio of document.getElementsByClassName("call-audio")) {
        audio.muted = callDeafened;
    }
    if (callDeafened) {
        deafenCallButton.innerHTML = "<span class=\"fa-stack\" style=\"width: 1.25em;\"><i class=\"fa-solid fa-lg fa-stack-1x fa-headphones\"></i><i class=\"fa-solid fa-lg fa-stack-1x fa-headphones fa-slash\" style=\"text-shadow: -1px 1px var(--theme-background-color);\"></i></span>";
    }
    else {
        deafenCallButton.innerHTML = "<i class=\"fa-solid fa-lg fa-headphones\"></i>";
    }
}

async function toggleVideoCall() {
    if (videoStream) {
        videoCallButton.innerHTML = "<i class=\"fa-solid fa-lg fa-video-slash\"></i>";
        for (let [user, connection] of Object.entries(callConnections)) {
            for (let track of videoStream.users[user]) {
                connection.removeTrack(track);
            }
            let offer = await connection.createOffer();
            await connection.setLocalDescription(offer);
            api.sendCallOffer(user, offer, false);
        }
        for (let track of videoStream.getTracks()) {
            track.stop();
        }
        videoStream.dispatchEvent(new MediaStreamTrackEvent("removetrack", {track: videoStream.getVideoTracks()[0]}));
        videoStream = undefined;
    }
    else {
        navigator.mediaDevices.getUserMedia({
            video: true
        }).then(async (stream) => {
            videoStream = stream;
            videoStream.users = [];
            for (let [user, connection] of Object.entries(callConnections)) {
                videoStream.users[user] = [];
                for (let track of videoStream.getTracks()) {
                    videoStream.users[user].push(connection.addTrack(track, videoStream));
                }
                let offer = await connection.createOffer();
                await connection.setLocalDescription(offer);
                api.sendCallOffer(user, offer, false);
            }
            videoCallButton.innerHTML = "<i class=\"fa-solid fa-lg fa-video\"></i>";
            createCallVideo(stream, userID);
        }).catch((error) => {
            console.error(error);
            alert(`Failed to start video, ensure the page has the camera permission: ${error}`);
        });
    }
}

function createCallVideo(stream, user) {
    let videoElement = document.createElement("video");
    videoElement.autoplay = true;
    videoElement.playsInline = true;
    videoElement.srcObject = stream;
    videoElement.className = "call-video";
    let userElement = voiceChannelUsers.querySelector(`[data-user-id="${base64.encodeURL(user)}"]`);
    let avatarElement = userElement.querySelector(".voice-channel-user-avatar");
    avatarElement.style.display = "none";
    userElement.appendChild(videoElement);
    stream.addEventListener("removetrack", () => {
        videoElement.remove();
        avatarElement.style.display = "inline";
    });
}

function createCallTrack(event, user) {
    let kind = event.track.kind;
    if (kind === "video") {
        createCallVideo(event.streams[0], user);
    }
    else if (kind === "audio") {
        createCallAudio(event);
    }
    else {
        console.warn(`Unknown call track type: ${kind}`);
    }
}

async function registerServiceWorker() {
    if (Notification.permission === "default") {
        notificationRequest.showModal();
    }
    await navigator.serviceWorker.register("/res/scripts/worker.js", {
        type: "module"
    });
    navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data.type === "change-channel") {
            let channelID = base64.decodeURL(event.data.channelID);
            if (channels[channelID]) {
                changeChannel(channelID);
            }
        }
        else if (event.data.type === "reply-to") {
            if (messages[event.data.replyIndex]) {
                replyToMessageByIndex(event.data.replyIndex);
            }
            else {
                pendingReplyIndex = event.data.replyIndex;
            }
        }
    });
}

async function acceptNotifications() {
    notificationRequest.close();
    let permission = await Notification.requestPermission();
    if (permission !== "granted") {
        alert("Notification permission not accepted");
    }
}

function denyNotifications() {
    notificationRequest.close();
}

function closeNotificationRequest() {
    notificationRequest.close();
}

function replyToMessageByIndex(index) {
    replyMessage = index;
    messageCurrentReplyPreview.textContent = messages[replyMessage].content;
    messageCurrentReply.dataset.userId = base64.encodeURL(messages[replyMessage].sender);
    users.initElement(messageCurrentReply);
    messageCurrentReply.style.display = "flex";
}

function replyToMessage() {
    messageContextMenu.close();
    replyToMessageByIndex(parseInt(messageContextMenu.dataset.index));
}

function addManageChannelUser(user, add) {
    let manageElement = addChannelFriendTemplate.content.cloneNode(true);
    let manageButton = manageElement.querySelector(".add-channel-friend-button");
    manageButton.textContent = add ? "Add" : "Remove";
    manageButton.addEventListener("click", (e) => {
        e.target.textContent = e.target.textContent === "Add" ? "Remove" : "Add";
    });
    manageElement.firstElementChild.dataset.userId = base64.encodeURL(user.id);
    users.initElement(manageElement.firstElementChild);
    channelSettingsUsersContainer.appendChild(manageElement);
}

async function toggleScreenSharing() {
    if (screenShareStream) {
        shareScreenButton.innerHTML = "<span class=\"fa-stack\" style=\"width: 1.25em;\"><i class=\"fa-solid fa-lg fa-stack-1x fa-display\"></i><i class=\"fa-solid fa-lg fa-stack-1x fa-headphones fa-slash\" style=\"text-shadow: -1px 1px var(--theme-background-color);\"></i></span>";
        for (let [user, connection] of Object.entries(callConnections)) {
            for (let track of screenShareStream.users[user]) {
                connection.removeTrack(track);
            }
            let offer = await connection.createOffer();
            await connection.setLocalDescription(offer);
            api.sendCallOffer(user, offer, false);
        }
        for (let track of screenShareStream.getTracks()) {
            track.stop();
        }
        screenShareStream.dispatchEvent(new MediaStreamTrackEvent("removetrack", {track: screenShareStream.getVideoTracks()[0]}));
        screenShareStream = undefined;
    }
    else {
        navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true
        }).then(async (stream) => {
            screenShareStream = stream;
            screenShareStream.users = [];
            for (let [user, connection] of Object.entries(callConnections)) {
                screenShareStream.users[user] = [];
                for (let track of screenShareStream.getTracks()) {
                    screenShareStream.users[user].push(connection.addTrack(track, screenShareStream));
                }
                let offer = await connection.createOffer();
                await connection.setLocalDescription(offer);
                api.sendCallOffer(user, offer, false);
            }
            shareScreenButton.innerHTML = "<i class=\"fa-solid fa-lg fa-display\"></i>";
            createCallVideo(screenShareStream, userID);
        }).catch((error) => {
            console.error(error);
            alert(`Failed to start stream, ensure the page has the screen capture permission: ${error}`);
        });
    }
}

function cancelMessageReply() {
    messageCurrentReply.style.display = "none";
    replyMessage = undefined;
}

function toggleRecordingVoiceMessage() {
    if (recordingMessage) {
        recordingMessage.stop();
        recordingMessage = undefined;
        recordVoiceMessageButton.innerHTML = "<i class=\"fa-solid fa-lg fa-microphone\"></i>";
    }
    else {
        navigator.mediaDevices.getUserMedia({
            audio: true
        }).then(async (stream) => {
            let recorder = new MediaRecorder(stream, {
                mimeType: MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4"
            });
            recorder.addEventListener("dataavailable", (event) => {
                let extension = recorder.mimeType === "audio/webm" ? "webm" : "m4a";
                let timeString = new Date().toISOString().substring(0, 19).replace("T", "_");
                let file = new File([event.data], `voice-recording-${timeString}.${extension}`, {
                    type: recorder.mimeType
                });
                uploadMessageFiles([file]);
            })
            recorder.start();
            recordVoiceMessageButton.innerHTML = "<i class=\"fa-solid fa-lg fa-stop\"></i>";
            recordingMessage = recorder;
        }).catch((error) => {
            console.error(error);
            alert(`Failed to start recording, ensure the page has microphone permission: ${error}`);
        });
    }
}

function leaveChannel() {
    channelContextMenu.close();
    api.leaveChannel(base64.decodeURL(channelContextMenu.dataset.id));
}

function removeFriend() {
    friendContextMenu.close();
    let friendID = base64.decodeURL(friendContextMenu.dataset.userId);
    openConfirmDialog(`Are you sure you want to remove ${users.getUserData(friendID)?.username}?`, "This action cannot be undone.", () => api.removeFriend(friendID));
}

function openConfirmDialog(title, description, callback) {
    dangerConfirmationTitle.textContent = title;
    dangerConfirmationDescription.textContent = description;
    dangerConfirmationConfirm.onclick = () => {
        dangerConfirmationMenu.close();
        callback();
    };
    dangerConfirmationMenu.showModal();
}

function closeConfirmDialog() {
    dangerConfirmationMenu.close();
}

function jumpToEmojiCategory(event) {
    let category = event.target?.title;
    for (let categoryMarker of emojiListList.querySelectorAll("p")) {
        if (categoryMarker.textContent === category) {
            emojiListList.scrollTo({
                top: categoryMarker.offsetTop - emojiListList.offsetTop,
                behavior: "smooth"
            });
            break;
        }
    }
}

function insertEmojiFromList(event) {
    if (event.target.tagName === "BUTTON") {
        messageInput.setRangeText(event.target.textContent, messageInput.selectionStart, messageInput.selectionEnd, "end");
    }
}

function openChannelSettingsMenu() {
    channelSettingsMenu.showModal();
}

function closeChannelSettingsMenu() {
    channelSettingsMenu.close();
}

function closeCreateRoleMenu() {
    editRoleMenu.close();
}

function editOrCreateRole() {
    if (!currentChannelID || editRoleName.value.length === 0) {
        return;
    }
    let rootChannelID = getRootChannel(currentChannelID).id;
    if (editingRole) {
        api.editRole(rootChannelID, {
            id: editingRole,
            name: editRoleName.value,
            colour: colours.hexToRGB(editRoleColour.value)
        });
        for (let user of editRoleUsers.children) {
            if (user.dataset.set === "true") {
                let decodedID = base64.decodeURL(user.dataset.userId);
                let roles = users.getUserData(decodedID).roles;
                let roleIndex = roles.indexOf(editingRole);
                if (user.querySelector(".add-channel-friend-button").textContent === "Add") {
                    if (roleIndex !== -1) {
                        roles.splice(roleIndex, 1);
                    }
                }
                else {
                    if (roleIndex === -1) {
                        roles.push(editingRole);
                    }
                }
                api.setUserRoles(rootChannelID, decodedID, roles);
            }
        }
        editingRole = undefined;
    }
    else {
        let users = [];
        for (let user of editRoleUsers.children) {
            if (user.querySelector(".add-channel-friend-button").textContent === "Remove") {
                users.push(base64.decodeURL(user.dataset.userId));
            }
        }
        api.createRole(rootChannelID, editRoleName.value, colours.hexToRGB(editRoleColour.value), users);
    }
    editRoleMenu.close();
}

function deleteRole() {
    editRoleMenu.close();
    openConfirmDialog("Are you sure you want to delete a role?", "This action cannot be undone.", () => api.deleteRole(currentChannelID, editingRole));
}

function deleteChannel() {
    channelContextMenu.close();
    openConfirmDialog("Are you sure you want to delete a channel?", "This action cannot be undone.", () => api.deleteChannel(base64.decodeURL(channelContextMenu.dataset.id)));
}

function startDraggingRole(event) {
    if (!event.target.matches(".channel-settings-roles-role")) {
        return;
    }
    event.target.setPointerCapture(event.pointerId);
    draggingElement = event.target;
    draggingStartY = event.clientY;
}

function stopDraggingRole(event) {
    if (!draggingElement) {
        return;
    }
    if (Math.abs(event.clientY - draggingStartY) < 3) {
        editRoleUsers.replaceChildren();
        editingRole = base64.decodeURL(event.target.dataset.id);
        editRoleTitle.textContent = "Edit Role";
        editRoleDelete.style.display = "inline-block";
        editRoleName.value = event.target.textContent;
        editRoleColour.value = event.target.style.color;
        for (let user of getRootChannel(currentChannelID).users) {
            let userElement = addChannelFriendTemplate.content.cloneNode(true);
            let manageButton = userElement.querySelector(".add-channel-friend-button");
            manageButton.textContent = user.roles.includes(editingRole) ? "Remove" : "Add";
            manageButton.addEventListener("click", (e) => {
                e.target.parentElement.dataset.set = "true";
                e.target.textContent = e.target.textContent === "Add" ? "Remove" : "Add";
            });
            userElement.firstElementChild.dataset.userId = base64.encodeURL(user.id);
            users.initElement(userElement.firstElementChild);
            editRoleUsers.appendChild(userElement);
        }
        editRoleMenu.showModal();
        return;
    }
    draggingElement.releasePointerCapture(event.pointerId);
    let moveDown = event.clientY - draggingStartY > 0;
    let moved = false;
    for (let child of channelSettingsRolesContainer.children) {
        let childRect = child.getBoundingClientRect();
        if (moveDown) {
            if (event.clientY < childRect.top + childRect.height / 2) {
                channelSettingsRolesContainer.insertBefore(draggingElement, child);
                moved = true;
                break;
            }
        }
        else {
            if (event.clientY < childRect.bottom - childRect.height / 2) {
                channelSettingsRolesContainer.insertBefore(draggingElement, child);
                moved = true;
                break;
            }
        }
    }
    if (!moved && moveDown) {
        channelSettingsRolesContainer.append(draggingElement);
    }
    draggingElement = undefined;
    let roles = [];
    for (let child of channelSettingsRolesContainer.children) {
        roles.push(base64.decodeURL(child.dataset.id));
    }
    api.reorderChannelRoles(currentChannelID, roles);
}

function getRootChannel(channelID) {
    let channel = channels[channelID];
    while (channel.parent) {
        channel = channels[channel.parent];
    }
    return channel;
}

messageInput.addEventListener("keydown", (event) => {
    if (event.shiftKey) {
        return;
    }
    if (event.key === "Enter") {
        event.preventDefault();
        sendMessage();
    }
    if (event.key === "ArrowUp") {
        let index = parseInt(messageContainer.lastElementChild.dataset.index);
        if (messages[index]?.sender === userID) {
            editingMessage = index;
            api.requestChannelMessages(currentChannelID, index);
        }
    }
});
messageInput.addEventListener("input", (event) => {
    let t = event.target.value.length !== 0;
    if (t !== typing) {
        api.setTyping(t, currentChannelID);
        typing = t;
    }
});
messageInput.addEventListener("drop", (event) => uploadMessageFiles(event.dataTransfer.files));
messageInput.addEventListener("paste", async (event) => {
    if (event.clipboardData) {
        await uploadMessageFiles(event.clipboardData.files);
    }
});

messageCurrentReplyCancel.addEventListener("click", cancelMessageReply);

recordVoiceMessageButton.addEventListener("click", toggleRecordingVoiceMessage);

sendButton.addEventListener("click", sendMessage);

addFriendClose.addEventListener("click", closeAddFriendMenu);

acceptFriendClose.addEventListener("click", closeAcceptFriendMenu);
acceptFriendAccept.addEventListener("click", acceptFriend);
acceptFriendDecline.addEventListener("click", declineFriend);

addChannelClose.addEventListener("click", closeAddChannelMenu);
addChannelAdd.addEventListener("click", addChannelFromMenu);

openFriendsListButton.addEventListener("click", openFriendsList);

channelSettingsButton.addEventListener("click", openChannelSettingsMenu);
channelUserListButton.addEventListener("click", toggleUserList);

document.addEventListener("click", documentClickHandler);
document.addEventListener("contextmenu", openContextMenu);
document.addEventListener("keydown", documentKeydownHandler);

uploadFileButton.addEventListener("click", openUploadDialog);
uploadFileInput.addEventListener("change", async (event) => {
    if (uploadType === "message") {
        return uploadMessageFiles(event.target.files);
    }
    else if (uploadType === "avatar") {
        if (event.target.files[0].type.startsWith("image/")) {
            return uploadAvatarFile(event.target.files[0]);
        }
        else {
            alert("Profile avatar must be an image or gif");
        }
    }
});

emojiListInput.addEventListener("input", searchEmojiList);
emojiListCategories.addEventListener("click", jumpToEmojiCategory);
emojiListList.addEventListener("click", insertEmojiFromList);

userSettingsButton.addEventListener("click", openUserSettingsMenu);
userSettingsProfileChangeAvatar.addEventListener("click", openChangeAvatarDialog);
userSettingsProfileUsername.addEventListener("change", changeUsernameFromSettings);
userSettingsProfileLogout.addEventListener("click", logout);
userSettingsSessionsTab.addEventListener("click", () => api.requestSessions());
userSettingsAppearanceTheme.addEventListener("change", changeThemeFromSettings);
userSettingsAppearanceShape.addEventListener("change", changeShapeFromSettings);
userSettingsClose.addEventListener("click", closeUserSettingsMenu);

backButton.addEventListener("click", back);

joinCallButton.addEventListener("click", joinCall);
leaveCallButton.addEventListener("click", leaveCall);
muteCallButton.addEventListener("click", toggleCallMute);
deafenCallButton.addEventListener("click", toggleCallDeafen);
videoCallButton.addEventListener("click", toggleVideoCall);
shareScreenButton.addEventListener("click", toggleScreenSharing);

messageContextReply.addEventListener("click", replyToMessage);
messageContextEdit.addEventListener("click", startEditingMessage);
messageContextDelete.addEventListener("click", deleteMessage);

notificationAccept.addEventListener("click", acceptNotifications);
notificationDeny.addEventListener("click", denyNotifications);
notificationRequestClose.addEventListener("click", closeNotificationRequest);

channelContextLeave.addEventListener("click", leaveChannel);
channelContextDelete.addEventListener("click", deleteChannel);

friendContextRemove.addEventListener("click", removeFriend);

dangerConfirmationCancel.addEventListener("click", closeConfirmDialog);
dangerConfirmationClose.addEventListener("click", closeConfirmDialog);

channelSettingsClose.addEventListener("click", closeChannelSettingsMenu);
channelSettingsAppearanceName.addEventListener("change", renameChannel);
channelSettingsUsersConfirm.addEventListener("click", changeChannelUsers);
channelSettingsRolesNewRole.addEventListener("click", () => {
    editingRole = undefined;
    editRoleTitle.textContent = "Create Role";
    editRoleDelete.style.display = "none";
    editRoleUsers.replaceChildren();
    for (let user of getRootChannel(currentChannelID).users) {
        let userElement = addChannelFriendTemplate.content.cloneNode(true);
        let manageButton = userElement.querySelector(".add-channel-friend-button");
        manageButton.textContent = "Add";
        manageButton.addEventListener("click", (e) => {
            e.target.parentElement.dataset.set = "true";
            e.target.textContent = e.target.textContent === "Add" ? "Remove" : "Add";
        });
        userElement.firstElementChild.dataset.userId = base64.encodeURL(user.id);
        users.initElement(userElement.firstElementChild);
        editRoleUsers.appendChild(userElement);
    }
    editRoleMenu.showModal();
});
channelSettingsRolesContainer.addEventListener("pointerdown", startDraggingRole);
channelSettingsRolesContainer.addEventListener("pointerup", stopDraggingRole);

editRoleClose.addEventListener("click", closeCreateRoleMenu);
editRoleDelete.addEventListener("click", deleteRole);
editRoleConfirm.addEventListener("click", editOrCreateRole);

window.addEventListener("drop", (event) => event.preventDefault());
window.addEventListener("dragover", (event) => event.preventDefault());

portraitMedia.addEventListener("change", (event) => {
    if (event.matches) {
        changeToPortrait();
    }
    else {
        changeToLandscape();
        if (!currentChannelID) {
            forceOpenFriendsList();
        }
    }
});
if (portraitMedia.matches) {
    changeToPortrait();
}

browserDarkTheme.addEventListener("change", updateTheme);

registerServiceWorker().catch((error) => console.error(`Error registering service worker: ${error}`));