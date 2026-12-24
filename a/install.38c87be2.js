(function(){
"use strict";
const box=document.getElementById("t-ai");
if (!window.HTMLDialogElement || !window.fetch || !window.crypto || !crypto.subtle) { if (box) box.hidden=true; return }
const $=s=>dlg.querySelector(s), esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const kb=n=>n<1e6 ? Math.max(1,Math.round(n/1e3))+"KB" : (n/1e6).toFixed(1)+"MB", en=t=>`<bdi dir="ltr" lang="en">${t}</bdi>`;
const ICON=`<svg viewBox="0 0 34 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 2h14l10 10v22a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Z"/><path d="M21 2v10h10"/><path d="M11 8h2M13 12h2M11 16h2M13 20h2"/><rect x="10.500" y="24" width="5" height="7" rx="1.500"/></svg>`, phone=matchMedia("(max-width:640px) and (pointer:coarse)").matches;

let gate=null, IX;
const script=u=>new Promise((ok,no)=>{ const s=document.createElement("script"); s.src=u; s.onload=ok; s.onerror=()=>{ s.remove(); no(new Error("net")) }; document.head.append(s) });
function open(){
  if (!gate) gate=(async()=>{ if (typeof Core==="undefined") await script("study/core.js"); if (typeof Gate==="undefined") await script("study/gate.js"); return Gate })().catch(e=>{ gate=null; throw e });
  return gate;
}
async function index(){ const G=await open(); if (!IX) IX=await G.index(); paint(); return IX }
const kit=()=>IX && IX.kit, file=k=>kit() && (k==="gemini" ? kit().gemini : kit().files.find(f=>f.key===k));

const lag=()=>navigator.onLine===false ? "אין חיבור כרגע. זה ימשיך לבד כשהוא יחזור." : "זה לוקח יותר מהרגיל, וימשיך לבד.";
const back=()=>new Promise(ok=>{
  const go=()=>{ if (document.hidden) return; clearInterval(t); removeEventListener("online",go); document.removeEventListener("visibilitychange",go); ok() }, t=setInterval(go,5000);
  addEventListener("online",go); document.addEventListener("visibilitychange",go);
});

function paint(){
  const f=file("skill"), g=file("gemini"), day=(f,date)=>{ const [,m,d]=date.split("-"); return `${kb(f.size)} · עודכן ב-${+d}.${+m}` }; if (!f) return;
  for (const e of document.querySelectorAll("[data-ai-size]")) e.textContent=" · "+kb(f.size);
  for (const e of document.querySelectorAll("[data-ai-date]")) e.textContent=day(f,kit().date);
  for (const e of document.querySelectorAll("[data-ai-gem]")) e.textContent=g ? day(g,g.date) : "";
}

const dlg=document.createElement("dialog"); dlg.id="ai"; dlg.setAttribute("aria-labelledby","ai-title");
dlg.innerHTML=`<div class="set"><div class="sheet-h"><h2 id="ai-title" tabindex="-1" autofocus></h2><button type="button" class="icon-btn" data-ai-x aria-label="סגירה"><svg class="i" aria-hidden="true" focusable="false"><use href="#i-x"/></svg></button></div><div class="ai-w" role="group" aria-label="איפה משתמשים">${[["claude","Claude"],["chatgpt","ChatGPT"],["gemini","Gemini"]].map(([k,t])=>`<button type="button" class="btn" data-ai="${k}">${en(t)}</button>`).join("")}</div><div id="ai-b"></div></div>`;
document.body.append(dlg);
const row=(name,sub,key,main)=>`<div class="ai-f">${ICON}<p>${name}<small>${sub}</small></p><button type="button" class="btn${main?" primary":""}" data-ai-get="${key}">הורדה</button></div>`;
const zip=()=>row(`<b>${en("tzofen-biu.zip")}</b>`,`<span data-ai-date></span>`,"skill",true);
const PC=phone?`<p class="ai-pc">מתקינים במחשב. פתחו שם את היום ומחר, והורידו משם את הקובץ.</p>`:"";
const steps=l=>`<ol class="ai-s">${l.map(t=>`<li><span>${t}</span></li>`).join("")}</ol>`;
function files(){
  const K=kit(); if (!K) return "";
  const g=file("tzofen"), L=IX.courses.filter(c=>file(c.key));
  return `<div class="ai-c">${row("<b>הקובץ הכללי</b>",kb(g.size),"tzofen",true)}
    <div class="ai-f">${ICON}<p><select id="ai-course" aria-label="קורס">${L.map(c=>`<option value="${esc(c.key)}">${esc(c.short||c.name)}</option>`).join("")}</select></p><button type="button" class="btn primary" data-ai-get="course">הורדה</button></div></div>`;
}
const HOW={
  claude:{t:"התקנה ב-Claude", b:()=>PC+`<div class="ai-c">${zip()}</div>`+
    steps(["מורידים את הקובץ במחשב. לא פותחים אותו.",`גוררים אותו לצ'אט חדש ב-${en("Claude")}, כותבים <q>תתקין לי את הפלאגין הזה</q> ושולחים.`,`כשמופיע ${en("Save plugin")}, לוחצים עליו.`,"פותחים צ'אט חדש ושואלים כרגיל."])+
    `<p class="hint">לא הופיע הכפתור? ב-${en("Claude")} נכנסים אל ${en("Customize")}, משם ${en("Skills")}, לוחצים על + ובוחרים ${en("Upload a skill")}.</p>`},
  chatgpt:{t:"צופן ב-ChatGPT", b:()=>files()+steps(["מורידים את הקובץ הכללי ואת הקובץ של הקורס.","בשיחה חדשה לוחצים על + ומצרפים את שניהם.","שואלים. כדאי לשמור את השיחה ולחזור אליה."])},
  gemini:{t:"צופן ב-Gemini", b:()=>kit() && !file("gemini") ? `<p class="ai-pc">הקובץ ל-${en("Gemini")} עוד לא מוכן. בינתיים אפשר לעבוד עם ${en("Claude")} או ${en("ChatGPT")}.</p>` :
    PC+`<div class="ai-c">${row(`<b>${en("tzofen-biu-gemini.zip")}</b>`,`<span data-ai-gem></span>`,"gemini",true)}</div>`+
    steps(["מורידים את הקובץ במחשב. לא פותחים אותו.",`ב-${en("gemini.google.com")} לוחצים על ${en("Customize")}, ושם על ${en("Skills")}.`,`לוחצים על ${en("Create")} ואז על ${en("Upload")}, בוחרים את הקובץ ולוחצים שוב על ${en("Create")}. זה לוקח בערך חצי דקה.`,`פותחים צ'אט חדש, כותבים @ או /, בוחרים ${en("tzofen-biu")} ושואלים.`])+
    `<p class="hint">צריך חשבון ${en("Google")} פרטי, לא של האוניברסיטה. ניסינו בחשבון ${en("Pro")} באנגלית, ובחשבון אחר זה יכול להיראות אחרת. יצאה שגיאה? שואלים שוב.</p>`}
};
const LOCK=`<div class="ai-lock"><p>הקובץ נפתח רק מהקישור של הקבוצה בוואטסאפ. מדביקים אותו פעם אחת, והכול נפתח.</p><button type="button" class="btn primary" data-ai-key>הדבקת הקישור</button></div>`;
let now="";
function draw(how){
  now=how; $("#ai-title").textContent=HOW[how].t; for (const b of dlg.querySelectorAll("[data-ai]")) b.setAttribute("aria-pressed",b.dataset.ai===how);
  $("#ai-b").innerHTML=(IX===null ? LOCK : HOW[how].b())+`<p class="lag" role="status"></p>`; paint();
}
function show(how){
  if (IX===null) IX=undefined;            // the class link may have been pasted since
  draw(how); if (!dlg.open) dlg.showModal();
  if (!IX) list(how);
}
async function list(how){
  const here=()=>now===how && dlg.open;
  for (;;) {
    try{ await index(); if (here()) { $(".lag").textContent=""; if (IX===null || how!=="claude") draw(how) } return }
    catch(e){ if (!here()) return; $(".lag").textContent=lag(); await back(); if (!here()) return }
  }
}

async function save(key){
  try{ return await Gate.save(kit(),file(key)) }
  catch(e){ if (e.message==="net") throw e; IX=undefined; if (!await index() || !file(key)) return "list"; return Gate.save(kit(),file(key)) }
}
async function get(b){
  const was="הורדה", asked=b.dataset.aiGet==="course" ? $("#ai-course").value : b.dataset.aiGet, here=()=>dlg.open && b.isConnected;
  if (b.hasAttribute("aria-busy")) return;
  b.setAttribute("aria-busy","true"); b.textContent="רגע...";
  let to=was;
  for (;;) {
    try{
      const r=await index() ? await save(asked) : "list";
      if (r==="list") { if (here()) draw(now); return }
      if (r==="tap") to="לשמירה";            // an iPhone asks for one more tap when the file took long to come
      else if (r) { to="ירד"; if (typeof toast==="function") toast(file(asked).name+" ירד") }
      break;
    }catch(e){
      if (e.message!=="net" && e.message!=="gone") console.error(e);
      if (!here()) break;
      $(".lag").textContent=lag(); await back(); if (!here()) break;
    }
  }
  if (dlg.open) $(".lag").textContent="";
  b.removeAttribute("aria-busy"); b.textContent=b.dataset.aiGet==="course" && $("#ai-course") && $("#ai-course").value!==asked ? was : to;
}
dlg.addEventListener("change",e=>{ if (e.target.id==="ai-course"){ const b=$('[data-ai-get="course"]'); if (!b.hasAttribute("aria-busy")) b.textContent="הורדה" } });
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-ai],[data-ai-file]"); if (!b) return;
  if (b.dataset.ai) return show(b.dataset.ai);
  show("claude"); const g=!HOME.got() && $('[data-ai-get="skill"]'); if (g) get(g);      // the first time the file starts at once, and the next steps are already open. Later the sheet alone: the file is one tap away in it
});
dlg.addEventListener("close",()=>HOME.paint());
dlg.addEventListener("click",e=>{
  if (e.target===dlg || e.target.closest("[data-ai-x]")) return dlg.close();
  if (e.target.closest("[data-ai-key]")) { dlg.close(); if (typeof openSetup==="function") openSetup("link"); return }
  const g=e.target.closest("[data-ai-get]"); if (g) get(g);
});
if (box && window.IntersectionObserver) { const o=new IntersectionObserver(l=>{ if (l.some(x=>x.isIntersecting)) { o.disconnect(); if (storedDrive()) index().catch(()=>{}) } },{rootMargin:"200px"}); o.observe(box) }
})();
