// PLAY LEAGUE — service worker DOAR pentru notificări.
// Intenționat FĂRĂ „fetch”: nu ține nimic în cache, aplicația se încarcă exact ca înainte.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "PLAY LEAGUE", {
    body: d.body || "",
    icon: d.icon || "/icon-192.png",
    badge: "/badge-96.png",
    tag: d.tag || "pl",
    renotify: true,
    data: { url: d.url || "/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) { if ("focus" in w) return w.focus(); }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
