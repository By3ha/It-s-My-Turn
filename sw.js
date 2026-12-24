/* It’s My Turn — offline support.
   Network first, so updates (including a newly filled-in firebase-config.js) show up straight away;
   the saved copy is used only when there is no connection. Bump VERSION when you publish changes. */
const VERSION = "its-my-turn-v12";
const SHELL = [
  "./", "./index.html", "./style.css", "./script.js", "./questions.js", "./auth.js", "./firebase-config.js",
  "./manifest.webmanifest", "./icons/logo.png", "./icons/favicon-64.png", "./icons/icon-192.png", "./icons/icon-512.png",
  "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png",
  "./privacy.html", "./vendor/firebase/firebase-app.js", "./vendor/firebase/firebase-auth.js", "./vendor/firebase/firebase-firestore.js", "./chat.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  // only this site's own files; sign-in and Google Fonts always go to the network
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match("./index.html")))
  );
});
