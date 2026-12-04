const CACHE_NAME = "kaizen-maintenance-v18";
const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/icons/campus-192.png",
  "/icons/campus-512.png",
];

/* =========================================================
   INSTALL
========================================================= */

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await Promise.all(
        STATIC_ASSETS.map(async (asset) => {
          try {
            const response = await fetch(asset);

            if (response.ok) {
              await cache.put(asset, response);
            }
          } catch (error) {
            console.warn(
              `[KAIZEN PWA] Could not cache ${asset}:`,
              error
            );
          }
        })
      );
    })()
  );

});

/* =========================================================
   ACTIVATE
========================================================= */

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("kaizen-maintenance-") &&
                key !== CACHE_NAME
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});
/* =========================================================
   FETCH
========================================================= */


self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Ignore external requests.
  if (url.origin !== self.location.origin) return;

  // Keep live responses and signed attachments out of the app cache.
  if (/^\/(?:api|socket\.io|uploads|\.well-known)(?:\/|$)/i.test(url.pathname)) return;
  if (url.searchParams.has("_kaizen_shell")) return;

// Navigation: network first with timeout and offline fallback.
if (request.mode === "navigate") {
  event.respondWith(
    (async () => {
      try {
const response = await Promise.race([
  fetch(request, { cache: "no-cache" }),
  new Promise((_, reject) =>
    setTimeout(() => reject(new Error("Navigation timeout")), 4000)
  ),
]);

if (!response.ok) {
  throw new Error(`Navigation failed: ${response.status}`);
}

// Cache only successful HTML navigation responses.
if (
  response.headers.get("content-type")?.includes("text/html") &&
  response.status === 200
) {
  const copy = response.clone();

  caches
    .open(CACHE_NAME)
    .then((cache) => cache.put("/", copy))
    .catch((error) => {
      console.warn("[KAIZEN PWA] App shell cache update failed:", error);
    });
}

return response;
      } catch {
        const cached = await caches.match("/");
        return cached || Response.error();
      }
    })()
  );

  return;
}
  // Vite JavaScript/CSS: network first, cache fallback.
  if (
    request.destination === "script" ||
    request.destination === "style"
  ) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        return cached || Response.error();
      })
    );
    return;
  }

  // Static resources: cache first, then network.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      } catch {
        return Response.error();
      }
    })()
  );
});

// ==========================================
// KAIZEN: BACKGROUND PUSH NOTIFICATIONS
// ==========================================

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let payload = {};

      try {
        payload = event.data ? event.data.json() : {};
      } catch {
        payload = {
          title: "KAIZEN",
          body: event.data?.text() || "You have a new notification.",
        };
      }

      const title = payload.title || "KAIZEN";
      const options = {
        body: payload.body || payload.message || "You have a new update.",
        icon: "/icons/campus-192.png",
        badge: "/icons/campus-192.png",
        data: {
          url: payload.url || payload.data?.url || "/",
        },
        tag: payload.tag || undefined,
        renotify: false,
      };

      await self.registration.showNotification(title, options);
    })()
  );
});

// Open the relevant page when the notification is tapped.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      const target = event.notification.data?.url || "/";
      const targetUrl = new URL(target, self.location.origin);

      // Never navigate to an external website from a push notification.
      if (targetUrl.origin !== self.location.origin) {
        targetUrl.href = self.location.origin + "/";
      }

      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of windows) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          await client.focus();

          if ("navigate" in client) {
            await client.navigate(targetUrl.href);
          }

          return;
        }
      }

      await self.clients.openWindow(targetUrl.href);
    })()
  );
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
