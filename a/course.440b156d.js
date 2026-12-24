function nextTest(x){ const n=/בוחן/.test(kindOf(x)) ? "הבוחן" : "המבחן"; return /^מועד ב'/.test(x.text) ? "מועד ב' של "+n : n+" הבא" }
function wpRow(r,now,done,isNew,day){
  const s=r.next, t=Date.now(), nq=r.tasks.find(x=>x.type.test), lec=lecturerOf(r.key);
  const out=x=>(x.kind==="due" && !done.has(hwId(x))) || (x.dueMs>t && x.dueMs-t<=48*3600e3);
  const line=l=>l.k==="topic"||l.k==="note"
      ? `<li><p class="m"><b>${l.label}</b><span>${bidi(l.text)}</span></p></li>`
      : `<li><span class="ty${l.k==="unmarked"?" un":""}">${l.label}</span><span class="ci-tx">${bidi(l.text)}</span>${l.src?`<small class="ci-src">מקור: ${esc(l.src)}</small>`:""}</li>`;
  const list=xs=>xs.length?`<ul class="ci-list">${xs.join("")}</ul>`:"", task=x=>wpTask(x,now,done,r.name), read=l=>l.k==="reading";
  const where=s ? esc(whereText({place:s.where, mine:!!(s.ref&&s.ref.mine)}) || "המקום עוד לא פורסם") : "";
  const chg=s&&s.change?`<p class="cw-change">${CHANGE_RX.test(s.change)?"שינוי ביום הזה":"הערה"}: ${esc(s.change)}. <a class="ext" href="${esc(DATA.source)}" target="_blank" rel="noopener">לצפייה בלו"ז הרשמי</a></p>`:"";
  const more=r.lines.filter(l=>!read(l)), rest=r.tasks.filter(x=>!out(x)), tests=rest.filter(x=>x.type.test).length, less=lessonBtn(s&&s.ref, r.name);
  const has=[lec?"מרצה":"", more.some(l=>l.k==="topic")?"נושא השיעור":"", tests>1?"כל המבחנים":tests?"פרטי המבחן":"", rest.length>tests?"תאריכים":"", "עדכון אחרון"].filter(Boolean);
  return `<li class="cw one has-fb" data-course="${esc(r.key)}"><div class="cw-h"><h2 class="cw-name">${bidi(r.name)}${isNew?` <span class="tag"><span class="sr"> </span>חדש</span>`:""}</h2><div class="cw-fb">${fbLink(r.name,"קורסים")}</div></div>`+
    `<p class="cw-when">${s?`<b>השיעור הבא:</b> ${day(s.date)} · <span class="num">${s.start}</span>, ${where}`:'אין שיעורים נוספים בלו"ז'}</p>`+
    (nq&&!out(nq)?`<p class="cw-when"><b>${nextTest(nq)}:</b> ${DAYS[wday(nq.date)]} <span class="num">${dm(nq.date)}</span>, ${countText("dl",nq.dueMs-t,dlKind(nq))}</p>`:"")+chg+
    list(r.lines.filter(read).map(line).concat(r.tasks.filter(out).map(task)))+less+
    `<details class="cw-more" data-k="cw:${esc(r.key)}"><summary><span>${has.length>1?and(has.slice(0,-1).join(", "),has[has.length-1]):has[0]}</span>${ICON.chev}</summary><div>`+
    (lec?`<p class="cw-meta">מרצה: ${esc(lec.name)}</p>`:"")+(s&&!r.info?`<p class="ci-empty">בלי נושא או קריאה עדיין, בדקו בלמדה.</p>`:"")+list(more.map(line).concat(rest.map(task)))+
    `<p class="cw-ck">${checkedText(now)}</p></div></details></li>`;
}

function jumpRow(k){
  const bs=[["sum","סיכומים",libReady() && !isLauren(k) && filesOf(k).some(g=>g[0]==="summaries" && g[3].length)], ["class","מהסטודנטים",!!UP_PROOF || classRows(k).length], ["rec","הקלטות",!!recList(k)], ["files","כל הקבצים",libReady() && filesOf(k).some(g=>g[3].length)]].filter(b=>b[2]);
  return bs.length>1 ? `<nav class="cw-jump" aria-label="מה יש בעמוד של הקורס">${bs.map(([id,name])=>`<button type="button" class="jmp" data-jump="${id}">${name}</button>`).join("")}</nav>` : "";
}
document.addEventListener("click",e=>{
  const b=e.target.closest("#c-body [data-jump]"); if (!b) return;
  const q={sum:'[data-sec="sum"]', class:'[data-sec="class"]', rec:"details.rec-c", files:"details.lib-c"}[b.dataset.jump], el=document.querySelector("#c-body "+q); if (!el || el.hidden) return;
  const to=el.querySelector("summary,h2"), go=()=>el.scrollIntoView({behavior:REDUCED.matches?"auto":"smooth",block:"start"}); if (to.tagName==="H2") to.tabIndex=-1;
  to.focus({preventScroll:true});
  if (el.tagName==="DETAILS" && !el.open){ el.addEventListener("toggle",()=>requestAnimationFrame(go),{once:true}); el.open=true }   // a list that fills itself when it opens: go there once the page has its full length
  else go();
});

function coursePage(k,now,sess,dls,day){
  const c=Object.values(DATA.courses).find(c=>c.key===k)||{}, name=c.name||k, mine=C_ORDER.mine.includes(k);
  const own=sess.filter(s=>s.key===k && !s.mine), r=weekPlan(own, dls.filter(x=>x.course===k).map(x=>Object.assign({dueMs:dueAt(x).getTime()},x)), Date.now(), {[k]:name}, {sessMs:Infinity}).rows[0]
    || {key:k, name, next:null, info:false, lines:[], tasks:[]};
  const next=mine ? `<section><ul class="dls prep">${wpRow(r,now,hwDone(),PREP_NEW.has(k+"|"+(r.next&&r.next.date)),day)}</ul>${jumpRow(k)}</section>`
    : `<p class="quiet box">${bidi(name)} לא מסומן בהגדרות שלכם, לכן השיעורים והמבחנים שלו לא מופיעים. <button type="button" class="linkbtn" data-open-set>להגדרות</button></p>`+jumpRow(k);
  const lemida=r.next && r.next.ref ? r.next.ref.lemida : isLauren(k) ? "" : c.lemida, folder=!isLauren(k) && FOLDERS[k];
  return hubTwo(next+hubSec("אתרים ללימוד", hubList(learnRows(k)))+(libReady() && !isLauren(k) ? hubSec("סיכומים לפי שיעור", hubList(lessonRows(k))) : lockedNote()),
    upSec(classSec(k))+
    officialHtml([[lemida?"הקורס בלמדה":"למדה",lemida||"https://lemida.biu.ac.il/my/"],["התיקייה בדרייב",folder?"https://drive.google.com/drive/folders/"+encodeURIComponent(folder):""]],k,recList(k),isLauren(k)?c.lemida:"")+filesHtml(k,now));
}
