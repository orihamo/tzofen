'use strict';
async function openNotes(draw) {
  const store = 'review-notes-session';
  const fragment = new URLSearchParams(location.hash.slice(1));
  let token = fragment.get('k');
  if (location.hash) history.replaceState(null, '', location.pathname);
  if (!token) {
    try { token = sessionStorage.getItem(store); } catch {}
  }
  function lock() {
    try { sessionStorage.removeItem(store); } catch {}
    location.replace(location.pathname);
  }
  if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) {
    byId('status').textContent = 'לפתיחה השתמשו בקישור האישי שקיבלתם. קישור הכיתה לבדו אינו פותח את המחברת.';
    return;
  }
  const bytes = str => Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')), x=>x.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw',bytes(token),'AES-GCM',false,['decrypt']);
  const response = await fetch('pages.json',{cache:'no-store'});
  if (!response.ok) throw new Error('missing');
  const data = await response.json();
  const raw = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(data.iv)},key,bytes(data.ct));
  try { sessionStorage.setItem(store,token); } catch {}
  byId('lock').hidden=false;
  byId('lock').onclick=lock;
  draw(JSON.parse(new TextDecoder().decode(raw)));
}
window.addEventListener('pageshow', e=>{if(e.persisted)location.reload()});
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#k='))location.reload()});
