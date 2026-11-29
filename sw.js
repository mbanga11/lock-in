// Train & Track service worker: shows push notifications sent by the GitHub Action in lock-in-data.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

// Always load the newest app: page loads go to the network first (skipping the HTTP cache),
// falling back to the last copy only when offline.
const SHELL = "lock-in-shell";
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.mode !== "navigate") return;
  e.respondWith(fetch(req, {cache: "no-store"}).then(res => {
    const copy = res.clone(); caches.open(SHELL).then(c => c.put("./", copy)); return res;
  }).catch(() => caches.match("./")));
});

self.addEventListener("push", e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (_) { data = {body: e.data && e.data.text()}; }
  const title = data.title || "Train & Track";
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
