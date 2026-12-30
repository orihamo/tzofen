/* The doors, as in the National Security trainer: the files are AES-256-GCM ciphertext and the site key reaches a browser in one of two
   ways, then stays there. The class door: ../study/content/class.json holds the key locked with SHA-256 of the class Drive folder id, which
   היום ומחר keeps in this browser (same origin) and a link may carry as &d=... . The password box: ../study/content/lock.json, PBKDF2.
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
    const box = await load("../study/content/class.json");
    try { await keep(await open(await aes(await crypto.subtle.digest("SHA-256", enc.encode(id))), box)); return true; } catch (e) { return false; }
  }
  async function byPassword(text) {
    let box;
    try { box = await load("../study/content/lock.json"); } catch (e) { if (e.message === "gone") return false; throw e; }
    try {
      const base = await crypto.subtle.importKey("raw", enc.encode(text.normalize("NFC").trim()), "PBKDF2", false, ["deriveKey"]);
      const k = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: ub64(box.salt), iterations: box.iter }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      await keep(await open(k, box)); return true;
    } catch (e) { return false; }
  }
  /* the list of classes, or null when no key on this phone opens it */
  async function index() {
    const box = await load("guide.json?v=20261230.2");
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
  const downloads = async () => unlock(await load("print.json?v=20261230.1"));
  // Only handle content-addressed encrypted files in this guide's own directory.
  async function media(id, signal) {
    if (!key || !/^[a-f0-9]{32}$/.test(id)) throw new Error("locked");
    const response = await fetch(AT + "media/" + id + ".bin", {
      signal, credentials: "same-origin", referrerPolicy: "no-referrer", redirect: "error"
    });
    if (!response.ok || Number(response.headers.get("Content-Length")) > 8388608) throw new Error("media");
    const data = new Uint8Array(await response.arrayBuffer());
    if (signal.aborted || data.length < 29 || data.length > 8388608) throw new Error("media");
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    if (Array.from(hash.slice(0, 16), x => x.toString(16).padStart(2, "0")).join("") !== id) throw new Error("digest");
    return crypto.subtle.decrypt({
      name: "AES-GCM", iv: data.subarray(0, 12), additionalData: enc.encode("tzofen/negotiation/media/v1")
    }, key, data.subarray(12));
  }
  return {takeLink, enter, index, downloads, media};
})();
