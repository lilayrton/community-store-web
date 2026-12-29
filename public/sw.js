// ComunitariasCaba Service Worker (PWA + Web Push Notifications)

self.addEventListener("install", (event) => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
    let data = {
        title: "ComunitariasCaba",
        body: "Tenés una nueva actualización disponible.",
        url: "/",
        tag: "comunitarias-general",
    };

    if (event.data) {
        try {
            const parsed = event.data.json();
            data = {
                title: parsed.title || data.title,
                body: parsed.body || data.body,
                url: parsed.url || data.url,
                tag: parsed.tag || data.tag,
            };
        } catch {
            const text = event.data.text();
            if (text) data.body = text;
        }
    }

    const options = {
        body: data.body,
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-monochrome.png",
        tag: data.tag,
        renotify: true,
        silent: false,
        vibrate: [150, 75, 150],
        data: {
            url: data.url,
        },
    };

    event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const targetUrl = (event.notification.data && event.notification.data.url) || "/";

    event.waitUntil(
        self.clients
            .matchAll({ type: "window", includeUncontrolled: true })
            .then((clientList) => {
                for (const client of clientList) {
                    if ("focus" in client) {
                        client.navigate(targetUrl).catch(() => {});
                        return client.focus();
                    }
                }
                if (self.clients.openWindow) {
                    return self.clients.openWindow(targetUrl);
                }
            })
    );
});
