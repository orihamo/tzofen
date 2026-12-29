'use strict';
const byId = id => document.getElementById(id);
function tag(type, text, cls) {
  const node = document.createElement(type);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function draw(data) {
  const {items,groups,method} = data;
  const search = byId('search'), pattern = byId('pattern'), expand = byId('expand');
  for (const field of ['label','heading','intro','note']) byId(field).textContent = data[field];
  document.title = data.heading + ' · היום ומחר';
  for (const [name, body] of method) {
    const p = tag('p'); p.append(tag('strong',name+' '),body);
    document.querySelector('#method div').append(p);
  }
  const variants = [...new Set(items.map(x => x.pattern))];
  for (const type of variants) pattern.add(new Option(type,type));
  pattern.add(new Option('שחזורים חלקיים','partial'));
  const headings = new Map(), rows = [];
  function answer(x) {
    const body = tag('div', null, 'answer');
    const reason = tag('p');
    reason.append(tag('strong','איך מזהים? ','why'),x.tell);
    body.append(tag('p',x.a),reason);
    if (x.gap) body.append(tag('p',x.gap,'gap'));
    if (x.pair) {
      const other = items.find(y => y.id === x.pair);
      const pair = tag('details',null,'pair');
      pair.append(tag('summary','השוואה לנוסח המקביל'),tag('strong',other.q),tag('p',other.a));
      if (other.gap) pair.append(tag('p',other.gap,'gap'));
      pair.append(tag('p','29.12 · '+other.time+' · '+other.source,'source'));
      body.append(pair);
    }
    const english = tag('details');
    const gloss = tag('p',x.en); gloss.lang='en'; gloss.dir='ltr';
    english.append(tag('summary','English'),gloss);
    const source=tag('p','29.12.2026 · '+x.time+' · '+x.source,'source');
    if (x.url) {
      const link=tag('a','מקור נוסף ↗');link.href=x.url;link.target='_blank';link.rel='noopener noreferrer';
      source.append(link);
    }
    body.append(english,source);
    return body;
  }
  for (const [i,x] of items.entries()) {
    if (!headings.has(x.group)) {
      const h=tag('h2',groups[x.group]);headings.set(x.group,h);byId('list').append(h);
    }
    const row=tag('article');
    const eyebrow=tag('div',null,'eyebrow');
    eyebrow.append(tag('span',String(i+1).padStart(2,'0'),'num'),tag('span',x.pattern),
      tag('span',x.gap?'שחזור חלקי':x.options?'מדף הדוגמה':'שחזור',x.gap?'uncertain':'' ));
    row.append(eyebrow,tag('h3',x.q));
    if (x.options) {
      const choices=tag('ol');
      x.options.forEach(option=>choices.append(tag('li',option)));
      row.append(choices);
    }
    const d=tag('details'), s=tag('summary','הצגת תשובה והסבר');
    d.append(s,answer(x));
    d.addEventListener('toggle',()=>{s.textContent=d.open?'הסתרת התשובה':'הצגת תשובה והסבר';refresh()});
    row.append(d);
    byId('list').append(row);
    rows.push({x,row,d,index:normalize(row.textContent+' '+x.time+' '+(x.options||[]).join(' '))});
  }
  function normalize(str) {return str.toLowerCase().replace(/[׳״“”"'’]/g,'').replace(/[-־]/g,' ').trim()}
  const visible = () => rows.filter(r=>!r.row.hidden);
  function refresh(){
    const active=visible();
    expand.hidden=!active.length;
    expand.textContent=active.every(r=>r.d.open)?'הסתרת כל התשובות':'הצגת כל התשובות';
    byId('count').textContent=active.length?active.length+' מתוך '+items.length:'אין התאמות';
  }
  function filter() {
    const words=normalize(search.value).split(/\s+/), v=pattern.value;
    for (const {row,x,index} of rows) row.hidden=!(words.every(w=>index.includes(w)) &&
      (!v || (v==='partial'?x.gap:x.pattern===v)));
    for (const [key,h] of headings) h.hidden=!visible().some(r=>r.x.group===key);
    byId('reset').hidden=!v&&!search.value;
    refresh();
  }
  search.oninput=pattern.onchange=filter;
  byId('reset').onclick=()=>{search.value=pattern.value='';filter();search.focus()};
  expand.onclick=()=>{const active=visible(),show=active.some(r=>!r.d.open);active.forEach(r=>r.d.open=show);refresh()};
  window.addEventListener('beforeprint',()=>rows.forEach(r=>{r.wasOpen=r.d.open;r.d.open=true}));
  window.addEventListener('afterprint',()=>rows.forEach(r=>r.d.open=r.wasOpen));
  filter();byId('page').hidden=false;byId('door').hidden=true;
}

async function unlockReview() {
  // Strip legacy private shortcuts. Only the shared study site's gate is used.
  if (location.hash.startsWith('#k=')) history.replaceState(null, '', location.pathname);
  try { sessionStorage.removeItem('review-notes-session'); } catch {}
  Gate.takeLink();
  const status = byId('status'), form = byId('login'), input = byId('credential');
  const error = 'לא הצלחנו לטעון את המחברת. בדקו את החיבור ונסו שוב.';
  function show(data) {
    form.reset();
    draw(data);
  }
  try {
    const data = await Gate.index();
    if (data) return show(data);
    status.textContent = 'הכניסה פתוחה למי שיש להם גישה ללימוד ותרגול.';
  } catch { status.textContent = error; }
  form.hidden = false;
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = 'בודקים את פרטי הכניסה…';
    try {
      const data = await Gate.enter(input.value) && await Gate.index();
      if (data) return show(data);
      status.textContent = 'הקישור או הסיסמה לא התקבלו. נסו שוב עם הקישור המלא של הכיתה.';
      input.select();
    } catch { status.textContent = error; }
    finally { button.disabled = false; }
  };
}
unlockReview();
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
window.addEventListener('hashchange', () => { if (Gate.takeLink()) unlockReview(); });
