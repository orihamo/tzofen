/* Study site, offline copy. Its scope is this folder only, so it never answers for היום ומחר, whose own worker sits one level up.
   Two stores: the code of this build, and the content that was opened (kept across builds, app.js drops files that left the list).
   Content is ciphertext here too. Stamped by tools/build_site.py. */
const BUILD = "b579b17a", SHELL = ["./", "app.js?v=cf1be9e8", "boot.js?v=c98b3cb3", "core.js?v=d300f70f", "gate.js?v=0dd36e8b", "poll.js?v=3f8a63ae", "styles.css?v=748c8fe1", "tokens.css?v=2b770e09", "use.js?v=a3d02e02", "fonts/Heebo-hebrew.woff2", "fonts/Heebo-latin.woff2"];
const CODE = "tzofen-study-code-" + BUILD, DATA = "tzofen-study";
const NET_MS = 3000;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CODE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tzofen-study-code-") && k !== CODE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const slow = ms => new Promise((_, no) => setTimeout(() => no(new Error("slow")), ms));
/* the network first, 3 seconds, then the last good copy */
async function newest(store, req, key) {
  const c = await caches.open(store);
  const net = fetch(req).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
  try { return await Promise.race([net, slow(NET_MS)]); } catch (e) {
    const hit = await c.match(key);
    if (!hit) return net;
    net.catch(() => {});
    return hit;
  }
}
/* a file named by its content: the copy never goes stale */
async function kept(store, req) {
  const c = await caches.open(store), hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req.url, r.clone());
  return r;
}
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url), base = new URL(self.registration.scope);
  if (r.method !== "GET" || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  const p = u.pathname.slice(base.pathname.length);
  if (r.mode === "navigate") e.respondWith(newest(CODE, r, base.href));             // the key never carries the query or the hash
  else if (/^content\/l\/[0-9a-f]{16}\.json$/.test(p)) e.respondWith(kept(DATA, r));
  else if (/^content\/(index|class|lock)\.json$/.test(p)) e.respondWith(newest(DATA, r, base.href + p));
  else if (/^fonts\//.test(p) || u.searchParams.has("v")) e.respondWith(kept(CODE, r));
});
