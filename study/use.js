/* The count of use, without names: how many phones and computers opened היום ומחר and לומדים each day, how many came back, how many saved it to the
   home screen, and what was used. Never who. One file for both sites: they share one address, so they share the number. It goes to the same Google
   script as the uploads (uploads.gs, action "use"), and hub/upload/use_report.py shows it.
     Use.mark("upload")       a name of LIST was used (upload.js says so, the others are seen here on the page itself)
     Use.wire(input, note)    the switch in the settings and the line under it
   All that leaves the device: the proof that it has the class link (one for the whole class), a random number made here for this alone, "phone" or
   "computer", whether it runs from the home screen, and which names of LIST were used today.
   At most MOST requests a day, and only when there is something new. Nothing is sent when the switch is off, when the browser asks not to be tracked,
   without the class link, or without storage (every visit would look like a new device). Offline or any error: nothing, without a word.
   The address stands in <meta name="tz-use" content="https://script.google.com/macros/s/.../exec">. Without it there is no window.Use.
   Needs in the CSP: connect-src https://script.google.com https://script.googleusercontent.com */
(function(){
"use strict";
const meta = document.querySelector("meta[name=tz-use]"), url = meta ? meta.content : "";
if (!/* the second form is the stand-in of the tests */ /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$|^http:\/\/127\.0\.0\.1:\d+\//.test(url) || !window.fetch || !window.crypto || !crypto.subtle) return;
const LIST = ["today","learn","practice","mock","courses","pdf","ask-ai","guide-download","search","upload"];   // the same list as USED in uploads.gs
const VIEWS = {home:"today", session:"practice", learn:"learn", read:"learn", practice:"practice", mock:"mock", exam:"mock", review:"mock", ai:"ask-ai"};   // לומדים: <html data-view>
const ID = "tz-use-id", OFF = "tz-use-off", DAY = "tz-use", CLASS = "tzofen-home-v1-drive", MOST = 6, WAIT = 5000;
const root = document.documentElement;
const get = k => { try{ return localStorage.getItem(k) }catch(e){ return null } };
const put = (k, v) => { try{ localStorage.setItem(k, v); return localStorage.getItem(k) === v }catch(e){ return false } };
const drop = k => { try{ localStorage.removeItem(k) }catch(e){} };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");

let off = false;   // the switch, also when it cannot be stored
const asked = () => navigator.globalPrivacyControl === true || /^(1|yes)$/.test(navigator.doNotTrack || window.doNotTrack || "");
const on = () => !off && !asked() && get(OFF) !== "1";
/* only these two words leave the device: what the browser says about itself is read here and stays here. A tablet counts as a phone */
const kind = () => /Mobi|Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "phone" : "computer";
const home = () => navigator.standalone === true || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);

/* what was used today, and what the script already has. A new day starts empty */
function load(){
  const d = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Jerusalem"}).format(new Date());
  let s = null; try{ s = JSON.parse(get(DAY)) }catch(e){}
  return s && s.d === d && Array.isArray(s.f) ? s : {d, f: [], h: 0, sent: "", n: 0};
}
function mark(name){
  try{
    if (!on() || !LIST.includes(name)) return;
    const s = load(); if (s.f.includes(name)) return;
    s.f = LIST.filter(x => x === name || s.f.includes(x)); put(DAY, JSON.stringify(s));
  }catch(e){}
}

/* ---------- sending ---------- */
/* made once, for this count alone: it is not the code of the uploads, which stands beside a name */
function number(){
  let n = get(ID); if (/^[a-f0-9]{32}$/.test(n || "")) return n;
  n = hex(crypto.getRandomValues(new Uint8Array(16))); return put(ID, n) ? n : "";
}
const classId = () => { let id = null; try{ id = Gate.classId() }catch(e){} id = id || get(CLASS); return /^[A-Za-z0-9_-]{20,80}$/.test(id || "") ? id : "" };
/* the proof is made ahead: a page that is being closed has no time to wait for it */
let proof = "", proofOf = "";
async function prove(){
  const id = classId(); if (!id || id === proofOf) return;
  proof = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tzofen-uploads|" + id))); proofOf = id;
}
let flying = "";   // what is on its way now
function send(){
  try{
    if (!on() || navigator.onLine === false) return;
    const id = classId(); if (!id) return;
    if (id !== proofOf){ prove().then(() => { if (id === proofOf) send() }).catch(() => {}); return }
    const s = load();
    if (home()) s.h = 1;
    const now = JSON.stringify([s.h, s.f]);   // what would be new. The kind is not: a phone that asks for the desktop page is the same phone
    if (now === s.sent || now === flying || s.n >= MOST) return;   // nothing new, or enough for today
    const me = number(); if (!me) return;
    s.n++; if (!put(DAY, JSON.stringify(s))) return;   // requests that cannot be counted would have no end
    flying = now;
    fetch(url, {method: "POST", keepalive: true, headers: {"Content-Type": "text/plain;charset=utf-8"}, redirect: "follow", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
      body: JSON.stringify({action: "use", proof, id: me, kind: kind(), home: !!s.h, used: s.f})})
      .then(r => r.json()).then(j => { if (j && j.ok === true){ const t = load(); if (t.d === s.d){ t.sent = now; put(DAY, JSON.stringify(t)) } } })
      .catch(() => {}).then(() => { if (flying === now) flying = "" });
  }catch(e){}
}
const soon = () => setTimeout(() => { look(); send() }, WAIT);

/* ---------- what is used, from the page itself ---------- */
function look(){
  try{
    const view = root.getAttribute("data-view"), shown = id => { const e = document.getElementById(id); return !!e && !e.hidden };
    if (VIEWS.hasOwnProperty(view)) mark(VIEWS[view]);
    if (shown("v-today")) mark("today");   // היום ומחר
    if (shown("v-prep")) mark("courses");
    if (document.querySelector("#sheet .ask-ai")) mark("ask-ai");
  }catch(e){}
}
/* a link that opens a PDF: the address says so, or it is a summary button of a class ("נייד", "מחשב"), or the line under its name says PDF */
function pdf(a){
  const href = a.getAttribute("href") || "";
  if (/\.pdf($|[?#])/i.test(href) || (href.includes("/file/d/") && a.closest(".hub-l"))) return true;
  const line = (a.closest(".lib-row") || a).querySelector("small");
  return !!line && /(^|[^A-Za-z])PDF($|[^A-Za-z])/.test(line.textContent);
}
addEventListener("click", e => {
  try{
    const a = e.target.closest("a[href]"), b = e.target.closest("button");
    if (a && pdf(a)) mark("pdf");
    if (b && b.querySelector('use[href="#l-package"]')) mark("guide-download");   // לומדים, the AI page
  }catch(err){}
}, true);
addEventListener("input", e => { if (e.target && e.target.id === "lib-q" && e.target.value.trim()) mark("search") }, true);

/* ---------- the switch ---------- */
let paint = null;
function wire(box, note){
  try{
    const says = note ? note.textContent : "";
    paint = () => { box.checked = on(); box.disabled = asked(); if (note) note.textContent = asked() ? "הדפדפן ביקש לא לעקוב, ולכן לא נשלח כלום." : says };
    box.addEventListener("change", () => {
      off = !box.checked;
      if (off){ put(OFF, "1"); drop(DAY) } else { drop(OFF); soon() }
      paint();
    });
    paint();
  }catch(e){}
}
addEventListener("storage", e => { if (e.key === OFF){ off = false; if (paint) paint() } });   // switched in the other site, in another tab

window.Use = {mark, wire};
try{
  const watch = (e, how, then) => { if (e) new MutationObserver(then || look).observe(e, how) }, main = document.getElementById("main"), box = document.getElementById("use-sw");
  watch(root, {attributes: true, attributeFilter: ["data-view"]});
  for (const id of ["v-today", "v-prep"]) watch(document.getElementById(id), {attributes: true, attributeFilter: ["hidden"]});
  watch(document.getElementById("sheet"), {childList: true});
  watch(main, {childList: true, subtree: true}, () => { if (root.getAttribute("data-view") === "session" && main.querySelector(".learn")) mark("learn") });   // the session of the day also teaches a class
  if (box){ wire(box, document.getElementById("use-note")) }
  look(); soon();
  prove().catch(() => {}); addEventListener("load", () => prove().catch(() => {}));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") send(); else soon() });
  addEventListener("pagehide", send);
  addEventListener("online", soon);
}catch(e){}
})();
