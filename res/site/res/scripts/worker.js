import * as base64 from "./base64.js";

const VAPID_PUBLIC_KEY = "%VAPID_PUBLIC_KEY%";

let decoder = new TextDecoder();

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

self.addEventListener("activate", async () => {
    try {
        let subscription = await self.registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: Uint8Array.fromBase64(VAPID_PUBLIC_KEY, {alphabet: "base64url"}).buffer
        });
        let subscriptionJSON = subscription.toJSON();
        await fetch(`${self.location.origin}/subscribe`, {
            method: "POST",
            body: `${subscriptionJSON.endpoint}\n${subscriptionJSON.keys.p256dh}\n${subscriptionJSON.keys.auth}\n${self.location.origin}`
        })
    }
    catch (e) {
        console.error(`Error subscribing to push manager: ${e}`);
    }
});

self.addEventListener("push", (event) => {
    event.waitUntil((async () => {
        let buffer = await event.data.arrayBuffer();
        let view = new DataView(buffer);
        let notificationID = view.getUint32(0, true);
        if (notificationID === 0) {
            let {text: message, bytes: messageSize} = readString(view, 4);
            let {text: avatar, bytes: avatarSize} = readString(view, 8 + messageSize);
            let channelID = readID(view, 12 + messageSize + avatarSize, 20);
            let {text: username, bytes: usernameSize} = readString(view, 32 + messageSize + avatarSize);
            let replyIndex = view.getUint32(36 + messageSize + avatarSize + usernameSize, true);
            await self.registration.showNotification(`Zormid - ${username}`, {
                body: message,
                badge: "/res/images/favicon.png",
                icon: avatar === "DEFAULT" ? "/res/images/default-avatar.png" : avatar,
                actions: [
                    {
                        action: "reply",
                        title: "Reply"
                    },
                    {
                        action: "dismiss",
                        title: "Dismiss"
                    }
                ],
                data: {
                    channelID: base64.encodeURL(channelID),
                    replyIndex: replyIndex
                }
            });
        }
        else {
            console.warn(`Unknown notification id: ${notificationID}`);
        }
    })());
})

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    if (event.action === "reply") {
        event.waitUntil((async () => {
            let clientList = await clients.matchAll({type: "window", includeUncontrolled: true});
            let windowURL = `${self.location.origin}/app/`;
            for (let client of clientList) {
                if (client.url.startsWith(windowURL)) {
                    return client.focus();
                }
            }
            return clients.openWindow(`${windowURL}c/${event.notification.data.channelID}`);
        })().then((client) => {
            client.postMessage({
                type: "change-channel",
                channelID: event.notification.data.channelID
            });
            client.postMessage({
                type: "reply-to",
                replyIndex: event.notification.data.replyIndex
            });
        }));
    }
});