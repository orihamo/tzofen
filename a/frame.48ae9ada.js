const FRAME=(()=>{
"use strict";
const APP=navigator.standalone===true && window===window.top, SHORT=30*60e3, AGAIN=8000, AT="tz-exam-open";
const STUDY=new URL("study/",location.href).pathname, HERE=new URL("./",location.href).pathname, root=document.documentElement;
let box=null, fr=null, on=false, want="", timer=0, tries=0, out=0, left=0, beat=Date.now(), known=null, bars=[], quiet=[], eye=null;
const doc=()=>{ try{ return fr && fr.contentDocument }catch(e){ return null } };
const screenOf=()=>{ const d=doc(); return d ? d.documentElement.dataset.view||"" : "" };
const exam=()=>{ try{ const m=JSON.parse(localStorage.getItem("tzofen-study-v1")).mock; return !!m && m.end>Date.now() }catch(e){ return false } };
const inStudy=u=>u.origin===location.origin && (u.pathname===STUDY || u.pathname===STUDY+"index.html");
const isHere=u=>u.origin===location.origin && (u.pathname===HERE || u.pathname===HERE+"index.html");

function open(href){
  if (box) shut();
  want=new URL(href,location.href).href; tries=0;
  box=document.createElement("div"); box.id="study-box"; fr=document.createElement("iframe");
  fr.title="לימוד ותרגול"; fr.setAttribute("allow","web-share; clipboard-read; clipboard-write"); fr.addEventListener("load",look);
  fr.src=want; box.append(fr); document.body.append(box);
  timer=setInterval(look,150); beat=Date.now();
}
function look(){
  if (!box) return;
  const d=doc(), u=d && d.URL && d.URL.startsWith("http") ? new URL(d.URL) : null;
  if (u && isHere(u)){ shut(u.search); return }                       // it went to this page by itself: this page is already here
  if (u && inStudy(u) && d.getElementById("out") && (d.documentElement.dataset.view || d.readyState==="complete")){ hold(d); if (!on) show(d); return }
  if (on || Date.now()-beat<AGAIN) return;
  beat=Date.now(); tries++; if (tries===1) toast("לימוד ותרגול ייפתח כאן עוד רגע");
  fr.src=want;                                                         // a slow or missing network: once more, and this page can be used meanwhile
}
function hold(d){
  if (known===d) return; known=d;
  edges();
  d.addEventListener("click",e=>{ const a=e.target.closest && e.target.closest("a"); out=a && (a.target==="_blank" || a.hasAttribute("download")) ? Date.now() : 0 },true);
  d.defaultView.addEventListener("click",e=>{
    const a=e.target.closest && e.target.closest("a[href]"); if (!a || e.defaultPrevented || a.target==="_blank") return;
    const u=new URL(a.href,d.URL); if (isHere(u)){ e.preventDefault(); shut(u.search) }
  });
  const m=d.querySelector('meta[name="theme-color"]'); if (eye) eye.disconnect();
  if (m){ eye=new MutationObserver(()=>{ if (on) paint(m.content) }); eye.observe(m,{attributes:true}) }
}
function edges(){
  const d=doc(); if (!d) return;
  const p=document.createElement("i"); p.style.cssText="position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)"; document.body.append(p);
  const c=getComputedStyle(p); d.documentElement.style.setProperty("--sat",c.paddingTop); d.documentElement.style.setProperty("--sab",c.paddingBottom); p.remove();
}
function paint(colour){ document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{ m.removeAttribute("media"); m.setAttribute("content",colour) }) }
function show(d){
  for (let i=0;i<4 && document.querySelector("dialog[open]");i++) if (!closeTopSheet()) break;
  if (HS.stack.some(dlgLive)){ shut(); return }                        // a sheet that asks something first stays, and the layer does not come
  on=true; clearInterval(timer); beat=Date.now();
  bars=[...document.querySelectorAll('meta[name="theme-color"]')].map(m=>[m,m.getAttribute("content"),m.getAttribute("media")]);
  const m=d.querySelector('meta[name="theme-color"]'); if (m) paint(m.content);
  quiet=[...document.body.children].filter(x=>x!==box && !x.inert && x.tagName!=="SCRIPT"); quiet.forEach(x=>{ x.inert=true });
  root.classList.add("in-study"); box.classList.add("on");
  try{ if (HS.held>0){ HS.held--; history.replaceState({tz:"study"},"",location.href) } else history.pushState({tz:"study"},"",location.href) }catch(e){}    // the swipe back closes the layer. A sheet that was open hands its entry over, as in hsTab
  fr.focus();
}

function shut(search,back){
  if (!box) return;
  const was=on; clearInterval(timer); if (eye) eye.disconnect();
  try{ const a=doc().activeElement; if (a && a.blur) a.blur() }catch(e){}      // the keyboard closes before its page is gone, or iOS leaves this page moved (viewport.js)
  box.remove(); box=fr=known=eye=null; on=false; out=left=0; root.classList.remove("in-study");
  quiet.forEach(x=>{ x.inert=false }); quiet=[];
  bars.forEach(([m,c,q])=>{ m.setAttribute("content",c); if (q) m.setAttribute("media",q) }); bars=[];
  try{ localStorage.removeItem(AT) }catch(e){}
  if (!was) return;
  if (!back) try{ if ((history.state||{}).tz==="study") history.replaceState(hsState(TAB),"",location.href) }catch(e){}
  const q=new URLSearchParams(search||""), t=tabName(q.get("t")||""), c=q.get("c");
  if (TABS.includes(t) && t!==TAB) setTab(t); else render(true);
  if (t==="prep" && c && c!==PICK && DATA.courses && Object.values(DATA.courses).some(x=>x.key===c)) setPick(c);
}
addEventListener("popstate",e=>{
  const mine=!!e.state && e.state.tz==="study";
  if (on){ if (mine) e.stopImmediatePropagation(); else shut("",true); return }
  if (mine){ e.stopImmediatePropagation(); try{ history.back() }catch(x){} }      // an entry of a layer that is closed
});

function stays(){
  const v=screenOf(), d=doc();
  if (v==="exam" && exam()) return true;
  let share=0; try{ share=fr.contentWindow.TZ_OUT||0 }catch(e){}
  return !/^(home|material|errors|mock)$/.test(v) || !!(d && d.querySelector("dialog[open]")) || Date.now()-Math.max(out,share)<120e3;
}
function today(){ shut(); setTab("today"); window.scrollTo(0,0) }
function leave(){
  if (!box) return;
  if (!on){ shut(); return }
  left=Date.now();
  if (screenOf()==="exam" && exam()) try{ localStorage.setItem(AT,doc().defaultView.location.hash) }catch(e){}
  if (!stays()) today();
}
function back(){
  beat=Date.now(); if (!on) return;
  const long=left && Date.now()-left>=SHORT; left=0; out=0; try{ fr.contentWindow.TZ_OUT=0; localStorage.removeItem(AT) }catch(e){}
  if (long && !(screenOf()==="exam" && exam())) today();
}
if (APP){
  window.TZ_FRAME={open, shut};
  const ready=()=>{ try{ return HS.ready }catch(e){ return false } };      // app.js has run
  const early=setInterval(()=>{ if (!ready()) return; clearInterval(early); const h=window.TZ_TAP; window.TZ_TAP=""; if (h && !box) open(h) },50);   // the tap that came before the code (boot.js)
  document.addEventListener("click",e=>{
    if (box && !on) shut();                                              // something else was chosen while it was loading
    window.TZ_TAP="";
    const a=e.target.closest && e.target.closest("a[href]"); if (!a || e.defaultPrevented || a.target==="_blank" || e.metaKey || e.ctrlKey) return;
    const u=new URL(a.href,location.href); if (inStudy(u)){ e.preventDefault(); if (ready()) open(u.href); else window.TZ_TAP=u.href }
  },true);
  document.addEventListener("visibilitychange",()=>{ if (document.hidden) leave(); else back() });
  setInterval(()=>{ const t=Date.now(), gap=t-beat; if (!on) return; beat=t; if (gap>6000 && !document.hidden && !left && !stays()) today() },1000);   // the phone slept and did not say so
  addEventListener("resize",edges);
  addEventListener("load",()=>{
    let at=""; try{ at=localStorage.getItem(AT)||""; localStorage.removeItem(AT) }catch(e){}
    if (/^#\/?exam/.test(at) && exam()) open("study/?from=today"+at);
    else if (/^(prac|practice|study)$/.test(hashParam("t")||"")) open("study/?from=today");
  });
}
return {APP};
})();
