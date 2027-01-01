// ComunitariasCaba Service Worker (PWA + Offline Fallback + Web Push)

const CACHE_NAME = "comunitarias-offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.add(OFFLINE_URL))
            .catch(() => {})
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE_NAME)
                        .map((key) => caches.delete(key))
                )
            )
            .then(() => self.clients.claim())
    );
});

// Network-first for HTML page navigations, with clean offline fallback
self.addEventListener("fetch", (event) => {
    if (event.request.mode !== "navigate") return;

    event.respondWith(
        fetch(event.request).catch(async () => {
            const cachedOffline = await caches.match(OFFLINE_URL);
            return (
                cachedOffline ||
                new Response("Sin conexión a internet.", {
                    status: 503,
                    headers: { "Content-Type": "text/plain; charset=utf-8" },
                })
            );
        })
    );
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
                const sameOriginClients = clientList.filter(
                    (c) => c.url && c.url.startsWith(self.location.origin)
                );

                const exactMatch = sameOriginClients.find((c) => c.url === targetUrl);
                if (exactMatch && "focus" in exactMatch) {
                    return exactMatch.focus();
                }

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
