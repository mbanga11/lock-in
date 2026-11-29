// Lock In service worker: shows push notifications sent by the GitHub Action in lock-in-data.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("push", e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (_) { data = {body: e.data && e.data.text()}; }
  const title = data.title || "Lock In";
  e.waitUntil(self.registration.showNotification(title, {
    body: data.body || "",
    icon: "icon.png",
    badge: "icon.png",
    tag: data.tag || "lock-in",
    data: {url: data.url || "./"}
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
