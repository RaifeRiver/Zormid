const VAPID_PUBLIC_KEY = "%VAPID_PUBLIC_KEY%";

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
    event.waitUntil(self.registration.showNotification("Zormid", {
            body: "New message received"
    }));
})