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
    const rawUrl = (event.notification.data && event.notification.data.url) || "/";
    const targetUrl = new URL(rawUrl, self.location.origin).href;

    event.waitUntil(
        self.clients
            .matchAll({ type: "window", includeUncontrolled: true })
            .then(async (clientList) => {
                // Only reuse an already-focused or same-origin window if it matches
                const sameOriginClients = clientList.filter(
                    (c) => c.url && c.url.startsWith(self.location.origin)
                );

                // Prefer an existing app/tab already on the target URL
                const exactMatch = sameOriginClients.find((c) => c.url === targetUrl);
                if (exactMatch && "focus" in exactMatch) {
                    return exactMatch.focus();
                }

                // Otherwise openWindow with the full scoped URL so Android launches the installed WebAPK
                if (self.clients.openWindow) {
                    return self.clients.openWindow(targetUrl);
                }

                if (sameOriginClients[0] && "focus" in sameOriginClients[0]) {
                    await sameOriginClients[0].navigate(targetUrl).catch(() => {});
                    return sameOriginClients[0].focus();
                }
            })
    );
});
