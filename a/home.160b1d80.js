const HOME=(()=>{
"use strict";
const LISTS={
  sum:{h:"סיכומים", say:"מהחדש לישן. למעלה אפשר לבחור קורס אחד.", none:"עוד אין סיכומים בקורס הזה."},
  class:{h:"מהסטודנטים", say:"מהחדש לישן. כדאי לבדוק מול החומר.", none:"עוד אין כאן משהו מסטודנטים."}
};
const GOT="tz-ai-got", wide=matchMedia("(min-width:1000px)"), el=id=>document.getElementById(id);
let view="", kept="", going=false, urgent=false;

const got=()=>{ try{ return !!localStorage.getItem(GOT) }catch(e){ return false } };
function paint(){
  const card=el("t-ai"), zip=el("go-zip"); if (!card || !zip) return;
  card.hidden=urgent || got(); zip.hidden=!card.hidden;
}
function top(parts){
  const h=wide.matches ? "" : parts.splice(0).join(""), hot=el("t-hot");
  hot.innerHTML=h; hot.hidden=!h; urgent=!!h; paint();
}
wide.addEventListener("change",()=>render(true));

function open(v){
  kept=PICK; view=v; PICK=""; going=true; SCROLLS.prep=0; setTab("prep");
  const h=el("today-long"); h.tabIndex=-1; h.focus({preventScroll:true});
}
function from(st,c){
  if (st.t==="prep" && LISTS[st.v]){ if (!view) kept=PICK; view=st.v; going=true }
  PICK=c;
}
function leave(t){
  if (going){ going=false; return }
  if (!view) return;
  view=""; PICK=kept; SCROLLS.prep=0;
  if (t===TAB && HS.ready) try{ history.replaceState(hsState(t),"",location.href) }catch(e){}
}
function page(cur){
  const L=LISTS[view], out=[];
  for (const k of cur ? [cur] : C_ORDER.mine.concat("")){
    if (view==="sum"){ if (k && libReady() && !isLauren(k)) out.push(...(cur ? lessonRows(k).map(h=>["",h]) : lessonRows(k,true))) }   // one course: the rows come without a date, already in order
    else for (const x of linksOf(k)) if (x.f==="class" && !isOfficial(x)) out.push([x.d||"", linkRow(x,{inClass:true, date:true, course:cur||!k?"":esc(shortOf(k))})]);
  }
  const rows=out.sort((a,b)=>b[0].localeCompare(a[0])).map(x=>x[1]), n=rows.length>20 ? 15 : rows.length;
  return hubTwo(`<section class="hub-s"><p class="sec-sub">${L.say}</p>`+(view==="class" && UP_PROOF ? '<div id="upl-mount"></div>' : "")+hubList(rows.slice(0,n))+
    (rows.length>n ? `<details class="hub-more" data-k="list-${view}"><summary>עוד ${rows.length-n}${ICON.chev}</summary>${hubList(rows.slice(n))}</details>` : "")+
    (rows.length || !libReady() ? "" : `<p class="quiet">${L.none}</p>`)+`</section>`+lockedNote());
}
document.addEventListener("click",e=>{ const b=e.target.closest("[data-list]"); if (b && LISTS[b.dataset.list]) open(b.dataset.list) });
return {top, paint, got, from, leave, page, get view(){ return view }, get name(){ return view ? LISTS[view].h : "" }};
})();
