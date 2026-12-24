/* The doors, as in the National Security trainer: the files are AES-256-GCM ciphertext and the site key reaches a browser in one of two
   ways, then stays there. The class door: content/class.json holds the key locked with SHA-256 of the class Drive folder id, which
   היום ומחר keeps in this browser (same origin) and a link may carry as &d=... . The password box: content/lock.json, PBKDF2.
   The class id is only read here, never written. */
const Gate = (() => {
  "use strict";
  /* where the study site stands: היום ומחר loads this file too, from the folder above (its install.js) */
  const AT = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const KEY = "tz-study-k", CLASS = "tzofen-home-v1-drive", enc = new TextEncoder(), dec = new TextDecoder();
  let raw = null, key = null;
  const ub64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const aes = b => crypto.subtle.importKey("raw", b, "AES-GCM", false, ["decrypt"]);
  const open = (k, box) => crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(box.iv) }, k, ub64(box.ct));

  async function once(url, ms) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
    try {
      const r = await fetch(AT + url, { cache: "no-store", signal: stop.signal });
      if (!r.ok) throw new Error(r.status === 404 ? "gone" : "net");
      return await r.json();
    } catch (e) { throw e.message === "gone" ? e : new Error("net"); } finally { clearTimeout(t); }
  }
  /* "gone" = the server says this file is not there any more, "net" = nothing usable came back. Neither is said before it was tried again:
     a short break in the network is over in a moment. Always the same address, because the offline copy is kept under it */
  async function load(url) {
    const gaps = [500, 1200, 2500];
    for (let i = 0; ; i++) {
      try { return await once(url, /\/k\//.test(url) ? 18e4 : 25e3); }
      catch (e) { if (e.message === "gone" ? i > 0 : i === gaps.length || navigator.onLine === false) throw e; }
      await new Promise(ok => setTimeout(ok, gaps[i]));
    }
  }
  async function unlock(box) {
    try { return JSON.parse(dec.decode(Core.inflate(new Uint8Array(await open(key, box))))); } catch (e) { throw new Error("locked"); }
  }
  function classIdFrom(text) {
    const t = String(text || "").trim();
    const m = /[#&?]d=([A-Za-z0-9_-]{20,80})/.exec(t) || /\/folders\/([A-Za-z0-9_-]{20,80})/.exec(t) || /[?&]id=([A-Za-z0-9_-]{20,80})/.exec(t);
    return m ? m[1] : null;
  }
  /* the id a link brought, taken out of the address bar (the route before it stays) */
  let fromLink = null;
  function takeLink() {
    const re = /[#&]d=([A-Za-z0-9_-]{20,80})(?=&|$)/, m = re.exec(location.hash);
    if (!m) return false;
    fromLink = m[1];
    const rest = location.hash.replace(re, "").replace(/^[#&]+/, "");
    try { history.replaceState(history.state, "", location.pathname + location.search + "#" + (rest || "home")); } catch (e) {}
    return true;
  }
  async function keep(bytes) { raw = b64u(bytes); key = await aes(bytes); }
  async function byClass(id) {
    const box = await load("content/class.json");
    try { await keep(await open(await aes(await crypto.subtle.digest("SHA-256", enc.encode(id))), box)); return true; } catch (e) { return false; }
  }
  async function byPassword(text) {
    let box;
    try { box = await load("content/lock.json"); } catch (e) { if (e.message === "gone") return false; throw e; }
    try {
      const base = await crypto.subtle.importKey("raw", enc.encode(text.normalize("NFC").trim()), "PBKDF2", false, ["deriveKey"]);
      const k = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: ub64(box.salt), iterations: box.iter }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      await keep(await open(k, box)); return true;
    } catch (e) { return false; }
  }
  /* the list of classes, or null when no key on this phone opens it */
  async function index() {
    const box = await load("content/index.json");
    const attempt = async () => { const ix = await unlock(box); put(KEY, raw); return ix; };
    const saved = raw || get(KEY);
    if (saved && /^[A-Za-z0-9_-]{43}$/.test(saved)) { try { await keep(ub64(saved + "=")); return await attempt(); } catch (e) { raw = key = null; } }   // the key was changed since: the class door
    for (const id of [fromLink, get(CLASS)]) if (id && /^[A-Za-z0-9_-]{20,80}$/.test(id) && await byClass(id)) return attempt();
    return null;
  }
  /* what a person typed: the class link, or the password */
  async function enter(text) {
    const id = classIdFrom(text);
    fromLink = id || fromLink;
    return !!text.trim() && (id ? byClass(id) : byPassword(text));
  }
  const lesson = async file => unlock(await load("content/l/" + file + ".json")), kit = async file => unlock(await load("content/k/" + file + ".json"));

  /* a locked file of the plugin/skill (K = kit of the index, f = one of its files), saved to the device. One download for all of them: the ZIP, and how
     the course files are put together out of it. A home-screen app on an iPhone has no downloads, so there it goes through the share sheet.
     -> true = saved, false = closed without saving, "tap" = it came too late for the tap that asked, and the next tap saves it at once */
  let guide = null, own = null;
  async function save(K, f) {
    /* whoever has the ZIP sees a small button on the home page in place of the card (kit-next, home.js) */
    const done = () => { if (f.key === "skill" || f.key === "gemini") put("tz-ai-got", K.date || "1"); return true; };
    const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    let data;
    if (f.file) {   // the ZIP for Gemini has a locked file of its own
      if (!own || own.file !== f.file) own = { file: f.file, zip: bytes((await kit(f.file)).zip) };
      data = own.zip;
    } else {
      if (!guide || guide.file !== K.file) { const k = await kit(K.file); guide = { file: K.file, zip: bytes(k.zip), make: k.make }; }
      data = guide.zip;
      if (f.key !== "skill") { const file = Core.unzip(guide.zip); data = guide.make[f.key].map(p => typeof p === "string" ? p : dec.decode(file(p.f)).slice(p.a, p.b)).join(""); }
    }
    const phone = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (phone && navigator.canShare) {
      const file = new File([data], f.name, { type: f.type });
      if (navigator.canShare({ files: [file] })) { window.TZ_OUT = Date.now(); try { await navigator.share({ files: [file] }); return done(); } catch (e) { if (e.name === "AbortError") return false; if (e.name === "NotAllowedError") return "tap"; } }
    }
    const url = URL.createObjectURL(new Blob([data], { type: f.type })), a = document.createElement("a"); a.href = url; a.download = f.name; a.hidden = true; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 6e4);
    return done();
  }
  return { CLASS, takeLink, index, enter, lesson, save, classId: () => fromLink || get(CLASS) };
})();
