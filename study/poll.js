/* The one-question poll of לומדים, sent to the same Google script as the uploads (uploads.gs, action "poll"). Stands on its own.
     Poll.send({poll: "learn-1", picks: ["steps", "pdf"], other: ""})  ->  a promise of true, only when the script said the answer is in. Anything else is false. It never throws
   Anonymous: no name, no course and no device go with it. An answer gets a number of its own, which stays on the phone only until the answer is in, so an
   answer whose confirmation got lost is not counted twice. Then the number is forgotten.
   The address stands in <meta name="tz-poll" content="https://script.google.com/macros/s/.../exec">. Without it there is no window.Poll and the page keeps the answer.
   That the phone has the class link is shown by the same proof the uploads use, which is one for the whole class.
   Needs in the CSP: connect-src https://script.google.com https://script.googleusercontent.com */
(function(){
"use strict";
const meta = document.querySelector("meta[name=tz-poll]"), url = meta ? meta.content : "", WAIT = "tz-poll-wait", CLASS = "tzofen-home-v1-drive";
if (!/* the second form is the stand-in of the tests */ /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$|^http:\/\/127\.0\.0\.1:\d+\//.test(url) || !window.fetch) return;
const get = k => { try{ return localStorage.getItem(k) }catch(e){ return null } };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
/* the class id: from the link that opened the page, else what היום ומחר keeps in this browser */
function classId(){
  let id = null; try{ id = Gate.classId() }catch(e){}
  id = id || get(CLASS); return /^[A-Za-z0-9_-]{20,80}$/.test(id || "") ? id : "";
}
/* the number of the answer that is not in yet. A changed answer keeps it, so it takes the place of the first */
let mem = null;
function number(poll){
  let w = mem; try{ w = JSON.parse(get(WAIT)) || mem }catch(e){}
  if (!w || w.p !== poll || !/^[a-f0-9]{32}$/.test(w.n)) w = {p: poll, n: hex(crypto.getRandomValues(new Uint8Array(16)))};
  mem = w; try{ localStorage.setItem(WAIT, JSON.stringify(w)) }catch(e){}
  return w.n;
}
function forget(){ mem = null; try{ localStorage.removeItem(WAIT) }catch(e){} }

async function post(poll, picks, other){
  const id = classId(); if (!id || !(picks.length || other)) return false;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30000);
  try{
    const proof = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tzofen-uploads|" + id)));
    const r = await fetch(url, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, redirect: "follow", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", signal: stop.signal,
      body: JSON.stringify({action: "poll", proof, poll, picks, other, rid: number(poll)})});
    const j = await r.json();
    if (!j || j.ok !== true) return false;
    forget(); return true;
  }catch(e){ return false }finally{ clearTimeout(t) }
}
/* one at a time; the same answer asked for twice at once is one request */
let last = Promise.resolve(false), going = "";
function send(q){
  const poll = String(q && q.poll || ""), picks = Array.isArray(q && q.picks) ? q.picks.map(String) : [], other = String(q && q.other || "").trim().slice(0, 200), now = JSON.stringify([poll, picks, other]);
  if (going === now) return last;
  going = now;
  return last = last.then(() => post(poll, picks, other)).then(ok => { if (going === now) going = ""; return ok });
}
window.Poll = {send};
})();
