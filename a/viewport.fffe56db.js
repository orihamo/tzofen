(function(){
"use strict";
var vv=window.visualViewport, root=document.documentElement;
var IOS=/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
if (!vv || !IOS) return;
var APP=navigator.standalone===true, MIN=40, KEY="tz-view-log";
var on=false, since=0, frame=0, timer=0, touching=false, moved=0, vt=0, vg=0, why="", box=null;

function typing(){
  var a=document.activeElement;
  try{ while (a && a.tagName==="IFRAME" && a.contentDocument) a=a.contentDocument.activeElement }catch(e){}
  if (!a) return false;
  if (a.isContentEditable || a.tagName==="TEXTAREA" || a.tagName==="SELECT") return !a.readOnly;
  return a.tagName==="INPUT" && !a.readOnly && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/.test(a.type);
}
function read(){
  var top=Math.round(vv.offsetTop);
  if (!(top>0) || Math.abs(vv.scale-1)>.02 || typing()) return [0,0];
  var h=APP ? Math.max(vv.height,innerHeight) : vv.height;
  return [top, Math.max(0,Math.round(top+h-innerHeight))];
}
function set(a,b){
  if (a!==vt){ vt=a; if (a) root.style.setProperty("--vt",a+"px"); else root.style.removeProperty("--vt") }
  if (b!==vg){ vg=b; if (b) root.style.setProperty("--vg",b+"px"); else root.style.removeProperty("--vg") }
  if (box) show();
}
function past(){ return vv.pageTop<0 || vv.pageTop+vv.height>root.scrollHeight+2 }
function check(){
  frame=0; var r=read();
  if (!on){
    if (r[0]<MIN){ since=0; set(0,0); return }
    if (!since) since=Date.now();
    if (touching || Date.now()-since<(past() ? 1200 : 250)){ later(120); return }
    on=true; note(r); nudge();
  }
  if (!r[0]){ on=false; since=0 }
  set(r[0],r[1]);
}
function ask(e){ if (e && e.type) why=e.type; if (!frame) frame=requestAnimationFrame(check) }
function later(ms){ clearTimeout(timer); timer=setTimeout(ask,ms) }
function nudge(){
  if (touching || Date.now()-moved<300 || root.classList.contains("in-study")) return;
  var y=window.scrollY; window.scrollTo({top:y>0 ? y-1 : 1,behavior:"instant"});
  requestAnimationFrame(function(){ window.scrollTo({top:y,behavior:"instant"}) });
}
function settle(e){ ask(e); setTimeout(ask,120); setTimeout(ask,650) }      // right after the event iOS still gives the old numbers

vv.addEventListener("resize",ask); vv.addEventListener("scroll",ask);
addEventListener("scroll",function(e){ moved=Date.now(); ask(e) },{passive:true});
addEventListener("resize",settle); addEventListener("pageshow",settle);
document.addEventListener("focusin",ask); document.addEventListener("focusout",settle);
document.addEventListener("visibilitychange",function(e){ if (!document.hidden) settle(e) });
document.addEventListener("touchstart",function(){ touching=true },{passive:true});
["touchend","touchcancel"].forEach(function(t){ document.addEventListener(t,function(e){ touching=e.touches.length>0; ask(e) },{passive:true}) });

function now(){ return {top:Math.round(vv.offsetTop), seen:Math.round(vv.height), page:innerHeight, screen:screen.height, y:Math.round(scrollY), app:APP} }
function log(){ try{ return JSON.parse(localStorage.getItem(KEY)) || [] }catch(e){ return [] } }
function note(){ var n=now(); n.at=new Date().toLocaleString("en-GB"); n.why=why; try{ localStorage.setItem(KEY,JSON.stringify([n].concat(log()).slice(0,5))) }catch(e){} }
function show(){
  var b=document.querySelector(".tabbar").getBoundingClientRect(), v=(navigator.userAgent.match(/(?:OS|Version)[ \/][\d_.]+/g)||[]).join(" ");
  box.textContent="now "+JSON.stringify(now())+"\nmoved "+vt+" / "+vg+"  bar "+Math.round(b.top)+"-"+Math.round(b.bottom)+"  "+v+"\n"+
    log().map(function(x){ return "stuck "+JSON.stringify(x) }).join("\n");
}
var taps=[], line=document.getElementById("data-date"); line=line && line.parentNode;
if (line) line.addEventListener("click",function(){
  var t=Date.now(); taps=taps.filter(function(x){ return t-x<4000 }).concat(t); if (taps.length<7) return; taps=[];
  if (box){ box.remove(); box=null; return }
  box=document.createElement("pre"); box.id="view-box"; box.dir="ltr"; document.body.appendChild(box); show();
});
settle();
})();
