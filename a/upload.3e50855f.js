(function(){
"use strict";
if (!window.HTMLDialogElement || !window.fetch || !window.Promise) return;
const MB = 1024*1024, MAX = 30*MB, DAY = 864e5, SHOW = 6;
const TYPES = {pdf:"PDF", doc:"Word", docx:"Word", ppt:"מצגת", pptx:"מצגת", png:"תמונה", jpg:"תמונה", jpeg:"תמונה", webp:"תמונה", heic:"תמונה", heif:"תמונה",
  mp3:"הקלטה", m4a:"הקלטה", wav:"הקלטה", ogg:"הקלטה", opus:"הקלטה", aac:"הקלטה"};
const PICS_OF = ["png","jpg","jpeg","webp","heic","heif"];
const KINDS = {
  file:{t:"קובץ", pick:"בחירת קובץ", hint:'PDF, Word, PowerPoint או הקלטה, עד 30 מ"ב.', ext:Object.keys(TYPES).filter(x=>!PICS_OF.includes(x))},
  image:{t:"תמונה", pick:"בחירת תמונה", hint:'PNG, JPG או WebP, עד 30 מ"ב.', ext:["png","jpg","jpeg","webp"]},   // without HEIC here an iPhone turns a photo into a JPG, which opens everywhere
  site:{t:"אתר", hint:"אתר, או קובץ בדרייב. בדקו קודם שהקישור נפתח גם אצל אחרים."},
  notebook:{t:"NotebookLM", hint:"בדקו קודם שהמחברת משותפת לכל מי שיש לו את הקישור."},
  video:{t:"סרטון", hint:"סרטון ב-YouTube. בדקו קודם שהקישור נפתח גם אצל אחרים."}
};
const SITES = {site:"אתר", notebook:"NotebookLM", video:"סרטון", drive:"דרייב"};
const WHY = {exam:"מבחן או תשובות", personal:"פרטים אישיים", unrelated:"לא קשור ללימודים", other:"משהו אחר"};
const SAY = {
  net:"אין חיבור כרגע. מה שמילאתם נשמר כאן, ואפשר לנסות שוב.", again:"משהו לא עבד אצל גוגל. נסו שוב בעוד דקה.", server:"משהו לא עבד אצל גוגל. נסו שוב בעוד דקה.", busy:"המערכת עסוקה כרגע. נסו שוב בעוד דקה.",
  big:'הקובץ גדול מ-30 מ"ב. אפשר להעלות אותו לדרייב ולהוסיף כאן קישור.', type:"הסוג הזה לא מתאים, או שהתוכן של הקובץ לא תואם לסיומת שלו.", macro:"יש בקובץ פקודות מאקרו. שמרו אותו כ-PDF והעלו שוב.",
  empty:"הקובץ ריק.", broken:"הקובץ השתבש בדרך. נסו שוב.", read:"המכשיר לא מצליח לקרוא את הקובץ. בחרו אותו שוב.", lost:"השליחה נקטעה. נסו שוב.",
  seen:"זה כבר נשלח, ואורי בודק אותו.", gone:"זה הוסר מהרשימה, ולכן אי אפשר להוסיף אותו שוב.", slow:"הוספתם הרבה בשעה האחרונה. נסו שוב מאוחר יותר.", crowd:"נוספו הרבה דברים בשעה האחרונה. נסו שוב מאוחר יותר.",
  full:"הרשימה מלאה. כתבו לאורי.", space:"אין יותר מקום בדרייב של הכיתה. כתבו לאורי.", today:"נוספו היום יותר מדי דברים, וגוגל לא מקבל עוד. נסו שוב מחר.", off:"אי אפשר להוסיף כרגע.", proof:"כדי להוסיף צריך לפתוח את הדף מהקישור של הקבוצה.",
  url:"הכתובת לא תקינה. העתיקו אותה שוב, מההתחלה.", host:"קישורים של וואטסאפ, טלגרם וזום לא נכנסים לכאן.", key:"יש בכתובת סיסמה או מפתח אישי. העתיקו קישור שיתוף רגיל.", ours:"זו התיקייה של הכיתה, והיא כבר בדף.", contact:"יש כאן מספר טלפון או מייל. הורידו אותם.",
  title:"צריך שם של 2 עד 90 תווים, בלי כתובת אינטרנט.", name:"צריך שם פרטי, באותיות בלבד.", course:"בחרו קורס.", date:"בחרו שיעור, או כללי / מבחן.", file:"בחרו קובץ."
};
const FIELD = {file:"file", type:"file", big:"file", empty:"file", macro:"file", read:"file", url:"url", host:"url", key:"url", ours:"url", title:"title", name:"name", course:"course", date:"date"};
const AGAIN = ["net","again","busy","server"];

const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iso = h => `<bdi${/[א-ת]/.test(h)?' dir="rtl"':""}>${h}</bdi>`;
const IC = (n,cls) => `<svg class="i${cls?" "+cls:""}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
const dm = d => d.slice(8,10)+"."+d.slice(5,7);
const wait = ms => new Promise(ok=>setTimeout(ok,ms));
const no = (code,more) => Object.assign(new Error(code),{code},more);
const hex = buf => [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const sget = k => { try{ return localStorage.getItem(k) }catch(e){ return null } };
const sset = (k,v) => { try{ localStorage.setItem(k,v) }catch(e){} };
const sha = async data => window.crypto && crypto.subtle ? hex(await crypto.subtle.digest("SHA-256",data)) : "";
let DEV = sget("tzup-device");
if (!/^[A-Za-z0-9_-]{22,64}$/.test(DEV||"")){ const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; DEV=Array.from(rnd(32),v=>A[v&63]).join(""); sset("tzup-device",DEV) }

let O=null, LIST=null, ALL=false, ASK=null, at0=0, JOB=null;   // O: what init was given. ASK: the row that is asking something. JOB: what is being sent

async function call(q,ms){
  const stop=new AbortController(), t=setTimeout(()=>stop.abort(),ms||30000);
  let j=null;
  try{
    const r=await fetch(O.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({proof:O.proof,device:DEV},q)),redirect:"follow",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:stop.signal});
    j=await r.json();
  }catch(e){ throw no("net") }finally{ clearTimeout(t) }
  if (!j || !j.ok) throw no(j && typeof j.error==="string" ? j.error : "server", {c:j&&j.c, d:j&&j.d});
  return j;
}
async function sure(q,ms,still){
  for (let i=0;;i++){
    try{ const j=await call(q,ms); if (i && still()) still.slow(false); return j }catch(e){
      if (!AGAIN.includes(e.code) || i>=4 || !still()) throw e;
      still.slow(true);
      if (navigator.onLine===false) await Promise.race([new Promise(ok=>addEventListener("online",ok,{once:true})), wait(60000)]);
      await wait([800,2500,6000,12000][i]);
      if (!still()) throw e;
    }
  }
}

const root=document.createElement("div"); root.className="upl";
root.innerHTML=`<div class="upl-in"></div><button type="button" class="btn upl-add">${IC("plus")}<span>הוספת קובץ או קישור</span></button><p class="upl-go" hidden><span></span><button type="button" class="linkbtn">פתיחה</button></p><p class="sr" role="status"></p>`;
const inBox=root.querySelector(".upl-in"), goBox=root.querySelector(".upl-go"), said=root.querySelector("[role=status]");
const good = u => { try{ const x=new URL(u); return x.protocol==="https:" && !x.username ? x.href : "" }catch(e){ return "" } };
function clean(x){
  if (!x || !/^u[a-f0-9]{16}$/.test(x.id) || typeof x.t!=="string" || typeof x.n!=="string") return null;
  const u=x.hid ? "" : good(x.u); if (!u && !x.hid) return null;
  return {id:x.id, c:String(x.c||""), d:/^\d{4}-\d\d-\d\d$/.test(x.d)?x.d:"", k:x.k==="file"?"file":"link", x:String(x.x||""), t:x.t.slice(0,90), n:x.n.slice(0,30), by:typeof x.by==="string"?x.by.slice(0,40):"", at:+x.at||0, s:+x.s||0, u,
    mine:!!x.mine, hid:!!x.hid, chk:!!x.chk, p:!!x.p, rep:!!x.rep};
}
const word = x => (x.k==="file" ? TYPES : SITES)[x.x] || (x.k==="file" ? "קובץ" : "קישור");
const first = s => s.split(" ")[0];
function rowHtml(x,now){
  const fresh=now-x.at<3*DAY, credit=x.by && x.by!==x.n;
  const sub=[O.course==="*" ? esc(((O.courses||[]).find(c=>c.key===x.c)||{}).name||"כללי") : "", word(x), x.d ? "שיעור "+dm(x.d) : "", credit ? "מאת "+esc(x.by) : "", credit && first(x.by)===first(x.n) ? "" : 'הועלה ע"י '+esc(x.n), !x.chk && !x.hid ? "עוד לא נבדק" : ""].filter(Boolean).map(iso).join(" · ");
  const pic=x.k==="link" && x.x==="site" && x.p ? `<img class="upl-p" alt="" width="72" height="54" data-pic="${x.id}"${PICS[x.id]?` src="${PICS[x.id]}"`:""}>` : "";
  const body=pic+`<span class="hub-t"><b>${iso(esc(x.t))}${fresh && !x.hid?'<span class="tag"><span class="sr"> </span>חדש</span>':""}</b><small>${x.hid?iso("הוסתר, ואורי בודק אותו. רק אתם רואים את השורה הזאת."):sub}</small></span>`;
  const main=x.hid ? `<div class="hub-r upl-r">${body}</div>` : `<a class="hub-r upl-r${pic?" has-p":""}" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${body}</a>`;
  const act=x.mine ? `<button type="button" class="linkbtn upl-x" data-do="rm" aria-label="הסרה: ${esc(x.t)}">הסרה</button>`
    : x.rep ? `<span class="upl-x">דיווחתם</span>` : `<button type="button" class="linkbtn upl-x" data-do="rep" aria-label="דיווח: ${esc(x.t)}">דיווח</button>`;
  return `<li class="upl-i" data-id="${x.id}">${main}${act}${ASK && ASK.id===x.id ? askHtml(x) : ""}</li>`;
}
function askHtml(x){
  const off=ASK.busy?" disabled":"", err=`<p class="err" role="alert">${esc(ASK.err||"")}</p>`;
  return ASK.do==="rm" ? `<div class="upl-q" role="group" aria-label="הסרה"><p>להסיר מהרשימה? הקובץ או הקישור לא יופיע יותר אצל אף אחד.</p><div><button type="button" class="btn" data-do="rm-yes"${off}>להסיר</button><button type="button" class="btn" data-do="no">ביטול</button></div>${err}</div>`
    : `<div class="upl-q" role="group" aria-label="דיווח"><p>מה לא בסדר? הדיווח מגיע לאורי, בלי השם שלכם.</p><div>${Object.entries(WHY).map(([k,t])=>`<button type="button" class="btn" data-why="${k}"${off}>${t}</button>`).join("")}<button type="button" class="btn" data-do="no">ביטול</button></div>${err}</div>`;
}
const PICS={};
let drawn="", kept=null;
root.addEventListener("focusin",e=>{ kept=e.target });
root.addEventListener("focusout",e=>{ if (e.relatedTarget) kept=null });
document.addEventListener("pointerdown",e=>{ if (!root.contains(e.target)) kept=null },true);
function refocus(){
  const a=document.activeElement; if (!kept || (a && a!==document.body && a.isConnected)) return;
  let t=kept.isConnected ? kept : null;
  if (!t){ const li=kept.__li && inBox.querySelector(`[data-id="${kept.__li}"]`); t=li && (kept.__do && li.querySelector(`[data-do="${kept.__do}"]`) || li.querySelector(".upl-x")) }
  if (t) t.focus({preventScroll:true});
}
function paint(){
  if (!O || !LIST){ root.hidden=true; return }
  const sec=O.mount && O.mount.closest("[data-upl-sec]"); root.hidden=false; if (sec) sec.hidden=false;   // a section that holds nothing but this block stays hidden until now
  const now=Date.now(), xs=LIST.filter(x=>O.course==="*" || x.c===O.course).sort((a,b)=>b.at-a.at), some=ALL ? xs : xs.slice(0,SHOW);
  const h=(some.length ? `<ul class="hub-c">${some.map(x=>rowHtml(x,now)).join("")}</ul>` : "")+(xs.length>some.length ? `<button type="button" class="linkbtn upl-all">עוד ${xs.length-some.length===1?"פריט אחד":xs.length-some.length+" פריטים"}</button>` : "");
  if (h!==drawn){
    const a=document.activeElement, li=a && root.contains(a) && a.closest("[data-id]");
    if (li){ kept=a; a.__li=li.dataset.id; a.__do=a.dataset.do||"" }
    inBox.innerHTML=drawn=h; refocus(); getPics(some);
  }
  paintGo();
}
async function getPics(xs){
  const ids=xs.filter(x=>x.p && x.k==="link" && !(x.id in PICS)).map(x=>x.id).slice(0,12); if (!ids.length) return;
  for (const id of ids) PICS[id]="";
  try{
    const j=await call({action:"pics",ids});
    for (const id of ids){ const s=j.pics && j.pics[id]; if (typeof s==="string" && /^data:image\/webp;base64,[A-Za-z0-9+\/]+={0,2}$/.test(s)) PICS[id]=s; for (const im of inBox.querySelectorAll(`[data-pic="${id}"]`)) if (PICS[id]) im.src=PICS[id] }
  }catch(e){ for (const id of ids) delete PICS[id] }
}
async function load(){
  if (load.on) return; load.on=true; at0=Date.now();
  try{ const j=await call({action:"list"},20000); LIST=(Array.isArray(j.items)?j.items:[]).map(clean).filter(Boolean); paint() }catch(e){ if (["off","proof"].includes(e.code)){ LIST=null; paint() } }   // no answer: as it was
  load.on=false;
}
const put = x => { const y=clean(x); if (!y) return; LIST=(LIST||[]).filter(z=>z.id!==y.id).concat(y); drawn=""; paint() };
const tell = t => { said.textContent=""; setTimeout(()=>{ said.textContent=t },60) };

inBox.addEventListener("click",async e=>{
  const b=e.target.closest("button"); if (!b) return;
  if (b.classList.contains("upl-all")){ ALL=true; paint(); const li=inBox.querySelectorAll(".upl-i a")[SHOW]; if (li) li.focus(); return }
  const li=b.closest("[data-id]"), id=li && li.dataset.id, d=b.dataset.do; if (!id) return;
  const back=()=>{ const t=inBox.querySelector(`[data-id="${id}"] .upl-x`); if (t && t.focus) t.focus() };
  if (d==="rm" || d==="rep"){ const same=ASK && ASK.id===id && ASK.do===d; ASK=same ? null : {id,do:d}; paint(); if (same) back(); else { const t=inBox.querySelector(".upl-q button"); if (t) t.focus() } return }
  if (d==="no"){ ASK=null; paint(); back(); return }
  if (!ASK || ASK.busy) return;
  ASK.busy=true; ASK.err=""; const why=b.dataset.why; paint();
  try{
    if (why){ const j=await call({action:"report",id,why}); LIST=LIST.filter(x=>x.id!==id || !j.hid).map(x=>x.id===id ? Object.assign({},x,{rep:true}) : x); tell("הדיווח נשלח לאורי.") }
    else { await call({action:"remove",id}); LIST=LIST.filter(x=>x.id!==id); tell("הפריט הוסר.") }
    ASK=null; paint(); add.focus({preventScroll:true});
  }catch(err){ if (ASK){ ASK.busy=false; ASK.err=err.code==="none"?"הפריט כבר לא ברשימה.":SAY[err.code]||SAY.server; paint(); const t=inBox.querySelector(".upl-q button"); if (t) t.focus() } }
});
inBox.addEventListener("keydown",e=>{ if (e.key==="Escape" && ASK){ const id=ASK.id; ASK=null; paint(); const t=inBox.querySelector(`[data-id="${id}"] .upl-x`); if (t) t.focus(); e.stopPropagation() } });
const add=root.querySelector(".upl-add"); add.onclick=()=>open();
goBox.querySelector("button").onclick=()=>open();

const dlg=document.createElement("dialog"); dlg.id="upl"; dlg.setAttribute("aria-labelledby","upl-title");
const field = (id,label,ctl,hint) => `<div class="upl-f" data-f="${id}"><label for="${/id="([\w-]+)"/.exec(ctl)[1]}">${label}</label>${ctl}<p class="err" id="upl-${id}-e"></p>${hint?`<p class="hint" id="upl-${id}-h">${hint}</p>`:""}</div>`;
dlg.innerHTML=`<form class="set" method="dialog" novalidate>
  <div class="sheet-h"><h2 id="upl-title" tabindex="-1" autofocus>הוספה לחומרי הכיתה</h2><button type="button" class="icon-btn" data-up-close aria-label="סגירה">${IC("x")}</button></div>
  <div id="upl-form">
    <p class="lead">מה שתוסיפו מופיע מיד אצל כל הכיתה, ונבדק אחר כך.</p>
    <p class="lead upl-no">לא מעלים צילומים של מבחנים או תשובות, ולא ספרים סרוקים.</p>
    <fieldset><legend>מה מוסיפים?</legend><div class="upl-k">${Object.entries(KINDS).map(([k,x])=>`<label><input type="radio" name="upl-kind" value="${k}"${k==="file"?" checked":""}> ${x.t}</label>`).join("")}</div></fieldset>
    <div class="upl-f" data-f="file"><span class="upl-lab" id="upl-file-l">הקובץ</span><label class="upl-pick"><input type="file" id="upl-file" aria-labelledby="upl-file-l upl-file-n" aria-describedby="upl-file-e upl-file-h"><span id="upl-file-n"></span></label><p class="err" id="upl-file-e"></p><p class="hint" id="upl-file-h"></p></div>
    ${field("url","הכתובת",'<div dir="ltr"><input type="url" id="upl-url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="1500" aria-describedby="upl-url-e upl-url-h"></div>'," ")}
    ${field("title","איך לקרוא לזה?",'<input type="text" id="upl-title-in" maxlength="90" autocomplete="off" aria-describedby="upl-title-e">')}
    ${field("course","קורס",'<div class="upl-s"><select id="upl-course" aria-describedby="upl-course-e"></select></div>')}
    ${field("date","שיעור",'<div class="upl-s"><select id="upl-date" aria-describedby="upl-date-e"></select></div>')}
    ${field("name","השם שלכם",'<input type="text" id="upl-name" maxlength="30" autocomplete="name" aria-describedby="upl-name-e upl-name-h">',"השם מופיע ליד הפריט. אם מישהו שלח את זה קודם בקבוצה, גם השם שלו יופיע.")}
  </div>
  <div id="upl-send" hidden><p class="upl-w" id="upl-w"></p><progress id="upl-pr" max="100" value="0" aria-labelledby="upl-w"></progress><p class="hint" id="upl-w2"></p></div>
  <div id="upl-done" hidden><p class="upl-w" tabindex="-1" id="upl-ok"></p><p class="hint">רוצים להסיר? ברשימה של הקורס יש ליד הפריט כפתור הסרה, במכשיר הזה בלבד.</p></div>
  <p class="sr" role="status" id="upl-say"></p>
  <div class="bar"><p class="err upl-err" role="alert" id="upl-err"></p><div class="bar-btns"><button class="btn" type="button" id="upl-b2" hidden></button><button class="btn primary" type="submit" id="upl-b1">הוספה</button></div></div>
</form>`;
const $=id=>dlg.querySelector("#upl-"+id), kindOf=()=>dlg.querySelector("input[name=upl-kind]:checked").value, isFile=()=>!!KINDS[kindOf()].ext;
const form=dlg.querySelector("form"), F={file:$("file"),url:$("url"),title:$("title-in"),course:$("course"),date:$("date"),name:$("name")};
let FILE=null, autoTitle="";
(function mountDialog(){ if (document.body) document.body.appendChild(dlg); else document.addEventListener("DOMContentLoaded",mountDialog,{once:true}) })();

function err(id,code){ const p=$(id+"-e"), t=F[id]; p.textContent=code?SAY[code]||code:""; if (code) t.setAttribute("aria-invalid","true"); else t.removeAttribute("aria-invalid") }
function clearErrs(){ for (const id in F) err(id,""); $("err").textContent="" }
const opt = (v,t) => { const o=document.createElement("option"); o.value=v; o.textContent=t; return o };
const DAYS=["א'","ב'","ג'","ד'","ה'","ו'","ש'"];
function fillDates(){
  const xs=(O.classes||{})[F.course.value]||[], old=F.date.value;
  F.date.replaceChildren(opt("-","בחרו שיעור"),opt("","כללי / מבחן"),...xs.map(x=>opt(x.date,`${DAYS[new Date(x.date+"T12:00:00Z").getUTCDay()]} ${dm(x.date)}${x.label?" · "+x.label:""}`)));
  F.date.value=!xs.length ? "" : old && [...F.date.options].some(o=>o.value===old) ? old : "-";   // the class is always a choice, never a guess
  F.date.closest("[data-f]").hidden=!xs.length;
}
function fillCourses(){ const old=F.course.value; F.course.replaceChildren(...(O.course==="*" ? [opt("-","בחרו קורס")] : []),opt("","כללי, לא לקורס אחד"),...(O.courses||[]).map(c=>opt(c.key,c.name))); F.course.value=old; if (F.course.selectedIndex<0) F.course.value="" }
function paintKind(){
  const x=KINDS[kindOf()], f=isFile(); dlg.querySelector("[data-f=file]").hidden=!f; dlg.querySelector("[data-f=url]").hidden=f;
  $(f?"file-h":"url-h").textContent=x.hint; if (!f) return;
  $("file-l").textContent=x.t==="תמונה"?"התמונה":"הקובץ"; F.file.accept=x.ext.map(e=>"."+e).join(","); if (!FILE) $("file-n").textContent=x.pick;
}
function setKind(k){ if (k===kindOf()) return; dlg.querySelector(`input[name=upl-kind][value=${k}]`).checked=true; paintKind(); $("say").textContent="סוג: "+KINDS[k].t }
function kindAt(u){
  const h=new URL(u).hostname.replace(/^www\./,""), on=(...ns)=>ns.some(n=>h===n || h.endsWith("."+n));
  return on("notebook.google.com","notebooklm.google.com","notebooklm.google") ? "notebook" : on("youtube.com","youtu.be") ? "video" : on("drive.google.com","docs.google.com") ? kindOf() : "site";
}
const size = n => n>=MB ? (n/MB).toFixed(1).replace(/\.0$/,"")+' מ"ב' : Math.max(1,Math.round(n/1024))+' ק"ב';
const extOf = f => (/\.([A-Za-z0-9]{2,5})$/.exec(f.name)||[])[1]?.toLowerCase() || {"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png","image/heic":"heic","audio/mpeg":"mp3","audio/mp4":"m4a","audio/x-m4a":"m4a"}[f.type] || "";
function title(t){ if (!F.title.value.trim() || F.title.value===autoTitle) F.title.value=autoTitle=t.slice(0,90) }
function pick(f){
  FILE=f||null; const n=$("file-n"); err("file",""); JOB=JOB && JOB.on ? JOB : null;
  if (!f){ paintKind(); return }
  if (extOf(f) in TYPES) setKind(PICS_OF.includes(extOf(f)) ? "image" : "file");
  n.replaceChildren(Object.assign(document.createElement("bdi"),{textContent:f.name}),Object.assign(document.createElement("small"),{textContent:size(f.size)+" · לחיצה מחליפה"}));
  err("file", !(extOf(f) in TYPES) ? "type" : f.size>MAX ? "big" : !f.size ? "empty" : "");
  title(f.name.replace(/\.[^.]*$/,"").replace(/[_]+/g," ").trim());
}
F.file.addEventListener("change",()=>{ if (F.file.files.length) pick(F.file.files[0]) });   // closing the picker with nothing keeps the file that was there
dlg.addEventListener("change",e=>{ if (e.target.name==="upl-kind"){ clearErrs(); if (FILE && isFile() && PICS_OF.includes(extOf(FILE))!==(kindOf()==="image")){ F.file.value=""; pick(null) } paintKind() } if (e.target===F.course) fillDates(); if (e.target===F.url){ const u=address(F.url.value); if (u) setKind(kindAt(u)) } });
dlg.addEventListener("input",e=>{ for (const id in F) if (F[id]===e.target && e.target!==F.file) err(id,"") });

function address(s){ s=s.trim(); const m=/https?:\/\/\S+/i.exec(s); if (m) s=m[0]; else if (/^[\w-]+(\.[\w-]+)+([\/?#]|$)/.test(s)) s="https://"+s; try{ const u=new URL(s.replace(/^http:/i,"https:")); return u.protocol==="https:" ? u.href : "" }catch(e){ return "" } }
function read(){
  clearErrs(); const k=isFile()?"file":"link", bad=[], q={title:F.title.value.trim(), course:F.course.value, date:F.date.value, name:F.name.value.trim()};
  if (k==="file"){ if (!FILE) bad.push(["file","file"]); else if (!(extOf(FILE) in TYPES)) bad.push(["file","type"]); else if (FILE.size>MAX) bad.push(["file","big"]); else if (!FILE.size) bad.push(["file","empty"]) }
  else { q.url=address(F.url.value); if (q.url) setKind(kindAt(q.url)); else bad.push(["url","url"]) }
  if (q.title.length<2) bad.push(["title","title"]);
  if (q.course==="-") bad.push(["course","course"]);   // from the list of every course: the course is a choice, never a guess
  if (q.date==="-") bad.push(["date","date"]);
  if (q.name.length<2) bad.push(["name","name"]);
  for (const [id,code] of bad) err(id,code);
  if (bad.length){ F[bad[0][0]].focus(); return null }
  return {k,q};
}

async function scrub(f,ext){
  if (ext!=="jpg" && ext!=="jpeg") return f;
  const b=new Uint8Array(await f.arrayBuffer()), keep=[]; let i=2, up=0, cut=false;
  while (i+4<=b.length && b[i]===255 && b[i+1]!==0xDA){
    const n=2+(b[i+2]<<8|b[i+3]), m=b[i+1];
    if (m===0xE1 || m===0xED){ cut=true; up=up||upOf(b.subarray(i+4,i+n)) } else keep.push(b.subarray(i,i+n));
    i+=n;
  }
  if (!cut || i>=b.length || b[i]!==255) return f;
  return new Blob([b.subarray(0,2), ...(up>1 ? [new Uint8Array([255,225,0,34,69,120,105,102,0,0,77,77,0,42,0,0,0,8,0,1,1,18,0,3,0,0,0,1,0,up,0,0,0,0,0,0])] : []), ...keep, b.subarray(i)],{type:"image/jpeg"});
}
function upOf(b){   // the Orientation tag of an Exif block, 0 when there is none
  if (String.fromCharCode(...b.subarray(0,4))!=="Exif") return 0;
  const v=new DataView(b.buffer,b.byteOffset+6,b.length-6), le=v.getUint16(0)===0x4949;
  try{ const at=v.getUint32(4,le); for (let i=0,n=v.getUint16(at,le);i<n;i++){ const e=at+2+12*i; if (v.getUint16(e,le)===0x0112){ const o=v.getUint16(e+8,le); return o>=1 && o<=8 ? o : 0 } } }catch(e){}
  return 0;
}
const b64 = blob => new Promise((ok,bad)=>{ const r=new FileReader(); r.onload=()=>ok(r.result.slice(r.result.indexOf(",")+1)); r.onerror=()=>bad(no("read")); r.readAsDataURL(blob) });

async function sendFile(job,still){
  if (!job.data){
    try{ job.data=await scrub(job.file,job.ext); job.sha=await sha(await job.data.arrayBuffer()) }catch(e){ throw no("read") }
  }
  for (let round=0;;round++){
    let r=await sure(Object.assign({action:"begin",rid:job.rid,ext:job.ext,size:job.data.size,sha:job.sha},job.q),45000,still), stuck=0;
    const u=r.u, part=r.part;
    try{
      while (!r.item){
        const at=r.got; job.pct=Math.round(100*at/job.data.size); paintGo();
        const data=await b64(job.data.slice(at,at+part));
        r=await sure({action:"part",rid:job.rid,u,at,data},150000,still);
        if (!r.item && r.got<=at && ++stuck>5) throw no("again");
      }
      return r.item;
    }catch(e){ if (!["lost","broken"].includes(e.code) || round>=1) throw e }   // Google let go of the upload: once more from the start
  }
}
async function send(job){
  const run=job.run={}, still=()=>job.run===run;   // a second try takes over from the first
  still.slow=v=>{ job.slow=v; paintGo() };
  job.on=true; job.slow=false; job.err=null; JOB=job; paintSend();
  try{
    const item=job.k==="file" ? await sendFile(job,still) : (await sure(Object.assign({action:"link",rid:job.rid},job.q),45000,still)).item;
    if (!still()) return;
    job.on=false; job.item=item; sset("tzup-name",job.q.name); JOB=null;
    put(item); done(job);
    if (window.Use) window.Use.mark("upload");   // the count of use (use.js): that something was added, not what
  }catch(e){
    if (!still()) return;
    job.on=false; job.err=e.code ? e : no("server"); paintSend();
  }
}
addEventListener("online",resume); document.addEventListener("visibilitychange",()=>{ if (!document.hidden) resume() });   // a phone that slept or lost its network goes on by itself
function resume(){ if (JOB && !JOB.on && JOB.err && JOB.err.code==="net" && JOB.k==="file") send(JOB) }
addEventListener("beforeunload",e=>{ if (JOB && JOB.on){ e.preventDefault(); e.returnValue="" } });

function view(v){ for (const id of ["form","send","done"]) $(id).hidden=id!==v; dlg.scrollTop=0 }
function buttons(a,b){ const [b1,b2]=[$("b1"),$("b2")]; b1.textContent=a; b2.hidden=!b; b2.textContent=b||"" }
function paintSend(){
  const j=JOB, e=j.err, soft=e && AGAIN.concat("lost").includes(e.code);
  if (e && !soft){   // something in the form has to change
    JOB=null; view("form"); buttons("הוספה"); paintGo();
    const f=FIELD[e.code]; if (f && F[f] && !F[f].closest("[data-f]").hidden){ err(f,e.code); F[f].focus() } else { $("err").textContent=e.code==="dup" ? dupText(e) : SAY[e.code]||SAY.server; $("b1").focus() }
    if (["type","macro","broken"].includes(e.code)) j.data=null;
    return;
  }
  view("send"); $("err").textContent="";
  if (e){ const pct=j.pct ? `השליחה נעצרה ב-${j.pct}%. ` : ""; $("err").textContent=pct ? pct+(e.code==="net"?"אין חיבור כרגע. ":"")+"אפשר להמשיך מאותו מקום." : SAY[e.code]; buttons(j.pct?"המשך":"עוד ניסיון","חזרה לטופס"); $("b1").focus() }
  else { buttons("סגירה"); $("title").focus({preventScroll:true}); $("say").textContent="שולח" }
  paintGo();
}
function dupText(e){ const c=(O.courses||[]).find(x=>x.key===e.c); return "זה כבר ברשימה, תחת "+(c?c.name:"כללי")+(e.d?", שיעור "+dm(e.d):"")+"." }
function paintGo(){
  const j=JOB, file=j && j.k==="file", t=!j ? "" : j.err ? "השליחה נעצרה" : file ? `נשלח... ${j.pct||0}%` : "נשלח...";
  $("w").textContent=t; $("pr").hidden=!file; $("pr").value=j&&j.pct||0;
  $("w2").textContent=j && !j.err ? (j.slow ? "החיבור נקטע, מנסים שוב." : file ? "אפשר לסגור את החלון ולהמשיך בדף. לא סוגרים את הדף עצמו." : "") : "";
  goBox.hidden=!j; goBox.firstChild.textContent=t+" "; if (goBox.firstChild.className!==(j&&j.err?"bad":"")) goBox.firstChild.className=j&&j.err?"bad":"";
}
function done(job){
  view("done"); buttons("סגירה","עוד פריט"); $("err").textContent=""; $("say").textContent="";
  const c=(O.courses||[]).find(x=>x.key===job.q.course);
  $("ok").textContent=`"${job.q.title}" נוסף, תחת ${c?c.name:"כללי"}${job.q.date?", שיעור "+dm(job.q.date):""}.`;
  if (dlg.open) $("ok").focus(); else { tell("הפריט נוסף לרשימה."); fresh() }
}
function fresh(){   // a new item: the course and the name stay
  F.file.value=""; pick(null); F.url.value=""; F.title.value=autoTitle=""; F.date.value="-"; if (O) fillDates(); clearErrs(); view("form"); buttons("הוספה"); paintGo();
}
form.addEventListener("submit",e=>{
  e.preventDefault();
  if (!$("done").hidden || (JOB && JOB.on)){ dlg.close(); return }
  if (JOB && JOB.err){ send(JOB); return }
  const r=read(); if (!r) return;
  const old=form.__last, same=old && old.k===r.k && (r.k==="file" ? old.file===FILE : old.q.url===r.q.url);   // the same thing again keeps its number, so a lost answer never makes two
  send(form.__last=Object.assign(same ? old : {rid:hex(rnd(16)),pct:0},{k:r.k,q:r.q,file:FILE,ext:r.k==="file"?extOf(FILE):""}));
});
$("b2").onclick=()=>{ if (!$("done").hidden){ fresh(); $("title").focus() } else { JOB=null; view("form"); buttons("הוספה"); $("err").textContent=""; paintGo(); $("b1").focus() } };
dlg.querySelector("[data-up-close]").onclick=()=>dlg.close();
dlg.addEventListener("click",e=>{ if (e.target===dlg && !F.title.value && !F.url.value && !FILE) dlg.close() });   // a tap beside the sheet closes only an empty form
dlg.addEventListener("close",()=>{ if (!$("done").hidden) fresh() });

function open(){
  if (!O) return;
  if (!dlg.isConnected) document.body.appendChild(dlg);
  if (!JOB){ fillCourses(); if (!FILE && !F.url.value && !F.title.value){ F.course.value=O.course==="*" ? "-" : O.course; if (F.course.selectedIndex<0) F.course.value="" } fillDates(); if (!F.name.value) F.name.value=sget("tzup-name")||""; paintKind() }
  if (!dlg.open) dlg.showModal();
}

const later = f => document.readyState==="complete" ? setTimeout(f,0) : addEventListener("load",()=>setTimeout(f,0),{once:true});
function init(o){
  const ok=o && o.mount && /* the second form is the stand-in of the tests */ /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$|^http:\/\/127\.0\.0\.1:\d+\//.test(o.url||"") && /^[a-f0-9]{64}$/.test(o.proof||"");
  if (!ok){ root.remove(); O=null; return null }
  const old=O; O=Object.assign({},o,{course:o.course||""});
  if (!old || old.url!==O.url || old.proof!==O.proof) LIST=null;
  if (!old || old.course!==O.course){ ALL=false; ASK=null }
  if (root.parentNode!==O.mount) O.mount.appendChild(root);
  if ((add.nextElementSibling===inBox)!==!!O.top) root.insertBefore(add, O.top ? inBox : inBox.nextSibling);   // in the list of every course the button comes first
  paint(); refocus();
  if (!old || Date.now()-at0>(LIST?10:5)*60e3) later(load);
  return {open, refresh:load};
}
window.TZUP={init, proof:key=>sha(new TextEncoder().encode("tzofen-uploads|"+key))};
})();
