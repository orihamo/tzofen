const LINK=(()=>{
"use strict";
const RX=/(?:tzofen|moodlemobile):\/\/token=[A-Za-z0-9+\/=_-]+/;
const find=s=>(String(s||"").match(RX)||[""])[0];
const best=xs=>xs.map(find).find(Boolean) || xs.map(x=>String(x||"").replace(/<[^>]*>/g," ")).join(" ").trim();
const os=()=>/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1) ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "pc";
async function read(){
  const c=navigator.clipboard, out=[];
  if (!c.read) return best([await c.readText()]);
  for (const i of await c.read()) for (const t of ["text/html","text/plain"]) if (i.types.includes(t)) out.push(await (await i.getType(t)).text());
  return best(out);
}
function wire(box,got){
  let wait=0;
  const take=xs=>{ clearTimeout(wait); wait=0; box.textContent=""; got(best(xs)) }, landed=()=>take([box.innerHTML, box.textContent]);
  box.addEventListener("paste",e=>{
    const d=e.clipboardData, xs=d ? [d.getData("text/html"), d.getData("text/plain")] : [];
    if (xs.some(find)){ e.preventDefault(); take(xs) } else { clearTimeout(wait); wait=setTimeout(landed,120) }
  });
  box.addEventListener("input",()=>{ if (wait || find(box.innerHTML)) landed() });
  box.addEventListener("keydown",e=>{ if (e.key==="Enter"){ e.preventDefault(); landed() } });
}
const why=v=>/Moodle Mobile|הקליקו|Click here|אושרה|confirmed/i.test(v) ? "הועתק רק הטקסט, בלי הקישור. מסמנים שוב כך שגם \"הקליקו כאן\" מסומן, ומעתיקים." : "";
return {find, best, os, read, wire, why};
})();
