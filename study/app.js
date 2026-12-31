/* "לימוד ותרגול", the screens. Places: today (#home), the material (#material), mistakes (#errors), mock exam (#mock); a class step by step (#learn/<id>)
   or on one page (#read/<id>); practice (#practice?lesson= | course= | weak=1), the session of the day (#session), an open exam (#exam), a result (#review/<n>).
   Every word of a lesson reaches the page through text nodes (h, rich), never as HTML. Progress stays on this device; without storage everything still works. */
(() => {
  "use strict";
  const STORE = "tzofen-study-v1", PAGE = "tzofen-home-v1", CACHE = "tzofen-study", FROM = "tz-study-from";
  const LET = ["א", "ב", "ג", "ד"], DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
  const RM = matchMedia("(prefers-reduced-motion: reduce)"), WIDE = matchMedia("(min-width:1000px)");
  const $ = id => document.getElementById(id), root = document.documentElement, main = $("main"), sheet = $("sheet"), live = $("live"), tools = $("tools");
  const EASE = "cubic-bezier(.2,.9,.25,1)", lag = () => navigator.onLine === false ? "אין חיבור כרגע. זה ימשיך לבד כשהוא יחזור." : "זה לוקח יותר מהרגיל, וימשיך לבד.";
  /* without a network there is nothing to press and nothing to read about it: what was asked for goes on by itself, when the phone has a network
     again, when the page comes back to the front, and every few seconds in between */
  const back = () => new Promise(ok => {
    const go = () => { if (document.hidden) return; clearInterval(t); removeEventListener("online", go); document.removeEventListener("visibilitychange", go); ok(); }, t = setInterval(go, 5000);
    addEventListener("online", go); document.addEventListener("visibilitychange", go);
  });
  const waiting = more => h("div", { class: "wait" }, h("h1", {}, "עוד רגע"), h("p", { role: "status" }, lag()), more);
  const bug = e => { if (!/^(net|gone|locked|door)$/.test(e.message)) console.error(e); };
  const UNOFFICIAL = "לא רשמי. נכתב על ידי סטודנט לפי מה שנאמר בכיתה, וייתכנו טעויות. כשחשוב, בודקים מול המרצה.";
  const today = () => Core.ymd(new Date());

  /* ---------- small builders ---------- */
  function add(e, kids) { for (const k of kids) { if (k == null || k === false) continue; if (Array.isArray(k)) add(e, k); else e.append(k); } return e; }
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.append(rich(v));
      else if (k === "on") for (const [n, f] of Object.entries(v)) e.addEventListener(n, f);
      else e.setAttribute(k, v === true ? "" : v);
    }
    return add(e, kids);
  }
  /* lesson text: English terms and formulas in their own direction. A short one stays on one line together with what holds it:
     the Hebrew prefix ("ב-AI") and the brackets, which belong to the Hebrew sentence */
  function rich(text) {
    const f = document.createDocumentFragment(), list = Core.runs(text);
    let from = 0;                                          // how much of the next plain piece already went with the run before it
    list.forEach((r, i) => {
      const next = list[i + 1];
      if (!r.k) {
        const hold = Math.max(from, next && next.t.length <= 26 ? /(?:[א-ת]+-)?["(]*$/.exec(r.t).index : r.t.length);
        /* "ב-5%" does not break after its hyphen */
        r.t.slice(from, hold).split(/([א-ת]{1,4}-\d[\d.,:]*%?[)".,:;?]*)/).forEach((t, k) => { if (t) f.append(k % 2 ? h("span", { class: "nb" }, t) : t); });
        r.hold = r.t.slice(hold); from = 0;
        return;
      }
      const b = h("bdi", { dir: "ltr", lang: r.k === "en" ? "en" : null }); b.textContent = r.t;
      if (r.t.length > 26) { f.append(b); return; }
      const tail = next && !next.k ? /^[)".,:;?]*/.exec(next.t)[0] : "";
      from = tail.length;
      f.append(h("span", { class: "nb" }, (list[i - 1] || {}).hold || "", b, tail));
    });
    return f;
  }
  function ic(name, cls) {
    const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), u = document.createElementNS(NS, "use"), id = $(name) ? name : "l-lightbulb";
    s.setAttribute("class", "l " + (cls || "")); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    u.setAttribute("href", "#" + id); s.append(u);
    return s;
  }
  const btn = (text, fn, cls, props) => h("button", { type: "button", class: "btn " + (cls || ""), on: { click: fn }, ...props }, text);
  const link = (text, href, cls, props) => h("a", { href, class: "btn " + (cls || ""), ...props }, text);
  const iconBtn = (icon, label, fn, cls) => h("button", { type: "button", class: "icon-btn " + (cls || ""), "aria-label": label, title: label, on: { click: fn } }, ic(icon));
  const num = t => h("bdi", { dir: "ltr", class: "num" }, String(t));
  const many = (n, one, more) => n === 1 ? one : n + " " + more;
  const plural = u => u === "מפגש" ? "מפגשים" : "שיעורים";
  function say(t) { live.textContent = ""; setTimeout(() => { live.textContent = t; }, 60); }
  function buzz(ms) { try { if (!RM.matches && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function bar(part, all) { const i = h("i"); i.style.width = Math.round(100 * part / Math.max(1, all)) + "%"; return h("span", { class: "track", "aria-hidden": "true" }, i); }
  const rise = (e, x, y) => e.animate(RM.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translate3d(${x || 0}px,${y || 0}px,0)` }, { opacity: 1, transform: "none" }], { duration: RM.matches ? 140 : 300, easing: EASE });

  /* ---------- what this device remembers ---------- */
  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  const O = v => v && typeof v === "object" && !Array.isArray(v) ? v : {}, A = v => Array.isArray(v) ? v : [];
  const S = (s => ({ poll: O(s.poll).at ? s.poll : null, later: A(s.later).slice(-3), since: s.since || O(s.poll).at || A(s.later)[0] || Object.keys(O(s.days)).sort()[0] || today(), pick: typeof s.pick === "string" ? s.pick : "", kit: typeof s.kit === "string" ? s.kit : "", gem: typeof s.gem === "string" ? s.gem : "", full: s.full === true, dark: s.dark === true, size: s.size === 1 || s.size === 2 ? s.size : 0, q: O(s.q), l: O(s.l), days: O(s.days), run: s.run || null, mock: s.mock || null, mocks: A(s.mocks).slice(0, 10) }))(O(read(STORE)));
  function save() { try { localStorage.setItem(STORE, JSON.stringify({ v: 1, ...S })); } catch (e) {} }
  function prog(lid) { const p = O(S.l[lid]); return S.l[lid] = { s: p.s | 0, c: O(p.c), g: O(p.g), done: p.done || "", at: p.at || 0 }; }
  const learned = lid => !!(S.l[lid] && S.l[lid].done);
  const box = ref => Core.box(S.q[ref]);
  function dayRec() { const k = today(); return S.days[k] = { n: 0, r: 0, s: 0, ...O(S.days[k]) }; }
  function record(ref, ok) { S.q[ref] = Core.grade(S.q[ref], ok, Date.now()); const d = dayRec(); d.n++; if (ok) d.r++; save(); badge(); }

  /* ---------- lessons ---------- */
  let IDX = null, EXAMS = {};                              // {course: date of its exam}
  const LES = {}, QS = {};
  const row = lid => IDX.lessons.find(x => x.id === lid) || null;
  const course = k => IDX.courses.find(c => c.key === k) || { key: k, name: k, unit: "שיעור" };
  const courseOf = ref => course((row(Core.lidOf(ref)) || {}).course);
  const rowsOf = k => IDX.lessons.filter(x => x.course === k);
  const refsOf = x => x.q.map(q => x.id + ":" + q);
  const dueOf = (x, t) => refsOf(x).filter(r => Core.isDue(S.q[r], t, EXAMS[x.course]));
  function setIndex(ix) {
    IDX = ix; EXAMS = Object.fromEntries(ix.courses.filter(c => c.exam).map(c => [c.key, c.exam[0]]));
    for (const r of Object.keys(S.q)) { const x = row(Core.lidOf(r)); if (!x || !x.q.includes(r.slice(r.lastIndexOf(":") + 1))) delete S.q[r]; }   // a question that left the site
    save(); tidy();
  }
  function lesson(lid) {
    if (!LES[lid]) LES[lid] = (async () => {
      const get = async () => { const r = row(lid); if (!r) throw new Error("gone"); return Gate.lesson(r.file); };
      let L;
      try { L = await get(); } catch (e) { if (e.message === "net") throw e; const ix = await Gate.index(); if (!ix) throw new Error("door"); setIndex(ix); L = await get(); }   // published again while the page was open
      L.quiz.forEach(q => { const x = Core.fromQuiz(L, q); QS[x.ref] = x; });
      return L;
    })().catch(e => { delete LES[lid]; throw e; });
    return LES[lid];
  }
  /* loads the classes a list of questions comes from; answers which questions are really there */
  async function need(refs) {
    let failed = null;
    await Promise.all([...new Set(refs.map(Core.lidOf))].filter(row).map(l => lesson(l).catch(e => { failed = e; })));
    const got = refs.filter(r => QS[r]);
    if (failed && got.length < refs.length) throw failed;
    return got;
  }
  /* content of older builds leaves the offline store; a class that was opened before is fetched again in its new form */
  async function tidy() {
    try {
      if (!window.caches || !navigator.onLine) return;
      const c = await caches.open(CACHE), files = new Set(IDX.lessons.map(x => x.file)), have = new Set(), old = [];
      for (const r of await c.keys()) { const m = /\/content\/l\/([0-9a-f]{16})\.json$/.exec(r.url); if (m) { have.add(m[1]); if (!files.has(m[1])) old.push(r); } }
      await Promise.all(IDX.lessons.filter(x => S.l[x.id] && !have.has(x.file)).map(x => fetch("content/l/" + x.file + ".json").catch(() => {})));
      await Promise.all(old.map(r => c.delete(r)));
    } catch (e) {}
  }

  /* ---------- courses, dates ---------- */
  function clock() {
    const p = {}; for (const x of new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date())) p[x.type] = x.value;
    return { day: p.year + "-" + p.month + "-" + p.day, hm: p.hour + ":" + p.minute };
  }
  /* one course, or all the ones the student takes (their own settings in היום ומחר). The course bar sets it, and every place follows */
  const pick = () => S.pick && rowsOf(S.pick).length ? S.pick : "";
  const takes = k => Core.takes(read(PAGE), k), isIn = k => pick() ? k === pick() : takes(k);
  function courses(all) {
    const c = clock(), at = x => Core.nearest(x, IDX.next[x.key], c.day, c.hm);
    return IDX.courses.filter(x => all || isIn(x.key)).sort((a, b) => at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0);
  }
  const chosen = () => IDX.lessons.filter(x => isIn(x.course));
  const shown = () => pick() ? [course(pick())] : [...courses(), ...courses(true).filter(c => !takes(c.key))].filter(c => rowsOf(c.key).length);
  const inDays = n => n === 0 ? "היום" : n === 1 ? "מחר" : n === 2 ? "בעוד יומיים" : "בעוד " + n + " ימים";
  function nextLine(c) {
    const t = clock(), n = Core.nextClass(IDX.next[c.key], t.day, t.hm); if (!n) return null;
    const k = Core.daysBetween(t.day, n[0]);
    return [`ה${c.unit} הבא: ` + (k < 2 ? inDays(k) : DAYS[new Date(n[0] + "T12:00:00Z").getUTCDay()] + " " + Core.dm(n[0])) + " ", num(n[1])];
  }
  function examLine(c) {
    const t = clock().day; if (!c.exam || c.exam[0] < t) return null;
    return [c.exam[1] + ": ", num(Core.dm(c.exam[0])), ", " + inDays(Core.daysBetween(t, c.exam[0]))];
  }
  /* by date, because a recording is numbered from 101. A class never stands before one with a lower number: an online class can carry an earlier date */
  const byDate = k => { let top = ""; const at = {}; for (const x of rowsOf(k).slice().sort((a, b) => a.n - b.n)) at[x.id] = x.n < 100 ? (top = x.date > top ? x.date : top) : x.date; return rowsOf(k).slice().sort((a, b) => at[a.id] < at[b.id] ? -1 : at[a.id] > at[b.id] ? 1 : a.n - b.n); };
  /* in one course: the class after the last one learned. Before any was learned, or when the last ones are done, the newest that is left */
  function nextIn(k) {
    const rows = byDate(k), at = rows.reduce((n, x, i) => learned(x.id) ? i : n, -1);
    return (at >= 0 && rows[at + 1]) || rows.filter(x => !learned(x.id)).pop() || null;
  }
  /* the class to learn now: the one that was started, or the next one in the course whose class or exam comes first */
  function nextLesson() {
    const x = inProgress(); if (x) return x;
    for (const c of courses()) { const y = nextIn(c.key); if (y) return y; }
    return null;
  }
  const inProgress = () => chosen().filter(x => S.l[x.id] && S.l[x.id].s > 0 && !learned(x.id)).sort((a, b) => S.l[b.id].at - S.l[a.id].at)[0] || null;
  const missed = k => IDX.lessons.reduce((a, x) => a.concat(k && x.course !== k ? [] : refsOf(x).filter(r => box(r) === 1)), []);

  /* ---------- the bar, the way out, moving between screens ---------- */
  let asked = false;                                       // a link from the class page opened this one: the course in it is the choice
  const under = /\/tzofen\/[^/]+\/(index\.html)?$/.test(location.pathname);   // this folder sits inside the class page, or beside it
  (function wayOut() {
    const q = new URLSearchParams(location.search), f = q.get("from"); asked = !!f;
    let tab = "";
    try { if (f && /^[a-z]{2,8}$/.test(f)) sessionStorage.setItem(FROM, f); tab = sessionStorage.getItem(FROM) || ""; } catch (e) { tab = /^[a-z]{2,8}$/.test(f || "") ? f : ""; }
    if (f) try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
    $("out").href = (under ? "../" : "../tzofen/") + (tab ? "?t=" + tab : "");
    let sure = false;                                      // the way out is always a tap on this link: in the app היום ומחר lies under this page and listens to it (frame.js)
    $("out").addEventListener("click", e => {
      if (sure || route.name !== "exam" || !S.mock) { sure = false; return; }
      e.preventDefault();
      openSheet("לצאת מהמבחן?", h("p", {}, "התשובות נשמרות, ואפשר להמשיך אותו מהמסך \"לפני מבחן\"." + (S.mock.end ? " השעון ממשיך לרוץ." : "")),
        [btn("להישאר במבחן", () => closeSheet(), "primary"), btn("לצאת להיום ומחר", () => closeSheet(() => { sure = true; $("out").click(); }))]);
    });
  })();
  const PLACE = { home: "today", session: "today", material: "material", learn: "material", read: "material", practice: "material", errors: "errors", mock: "mock", exam: "mock", review: "mock", ai: "" };
  const NAMES = { home: "מה לומדים היום", session: "המפגש של היום", material: "החומר", learn: "שיעור", read: "שיעור", practice: "תרגול", errors: "טעויות", mock: "לפני מבחן", exam: "בוחן דמה", review: "תוצאה", ai: "AI" };
  let route = { name: "", arg: "", q: new URLSearchParams() }, turn = 0, timer = 0, came = "";
  const scrolls = {};
  const plain = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };   // a cut address is "not found", not an error
  function parse() {
    const [path, q] = location.hash.replace(/^#\/?/, "").split("?"), [name, arg] = path.split("/");
    return { name: VIEWS[name] ? name : "home", arg: plain(arg || ""), q: new URLSearchParams(q || ""), hash: location.hash || "#home" };
  }
  function go(hash, replace) {
    if (replace) { try { history.replaceState(null, "", hash); } catch (e) {} show(); }
    else if (location.hash === hash) show(); else location.hash = hash;
  }
  function badge() { if (!IDX) return; const n = missed().length, b = $("badge"); b.hidden = !n; b.textContent = n || ""; $("tab-errors").setAttribute("aria-label", "טעויות" + (n ? ", " + many(n, "אחת פתוחה", "פתוחות") : "")); }
  function chrome() {
    const weak = route.name === "practice" && route.q.get("weak") && !route.q.get("lesson"), place = weak ? "errors" : PLACE[route.name];
    root.dataset.view = route.name; root.dataset.place = place;
    for (const t of $("places").querySelectorAll(".tab")) { if (t.id === "tab-" + place) t.setAttribute("aria-current", "page"); else t.removeAttribute("aria-current"); }
    $("places").hidden = false; badge(); drawPicker();
    document.title = NAMES[route.name] + " - לימוד ותרגול";
  }

  /* ---------- the course bar ----------
     It stands outside the screens, so it stays where it is while they change, and the choice is made once for all four places. */
  const PICKS = ["home", "material", "errors", "mock"], picker = $("picker"), lane = picker.firstElementChild, pill = lane.firstElementChild;
  const names = () => [...lane.querySelectorAll(".pk")], held = () => lane.querySelector("[aria-checked=true]");
  function drawPicker() {
    const on = PICKS.includes(route.name) && IDX.courses.length > 1, was = !picker.hidden, cur = pick();
    picker.hidden = !on; root.toggleAttribute("data-pick", on);
    if (!on) return;
    const list = [{ key: "", name: "כל הקורסים", short: "הכול" }, ...IDX.courses.filter(c => takes(c.key)), ...IDX.courses.filter(c => !takes(c.key))], sign = list.map(c => c.key).join(), fresh = lane.dataset.sign !== sign;
    if (fresh) {
      lane.dataset.sign = sign;
      lane.replaceChildren(pill, ...list.map(c => { const t = c.short || c.name; return h("button", { type: "button", class: "pk", role: "radio", "data-c": c.key, "data-t": t, title: c.name === t ? null : c.name }, t); }));
    }
    for (const b of names()) { const is = b.dataset.c === cur; b.setAttribute("aria-checked", String(is)); b.tabIndex = is ? 0 : -1; }
    settle(fresh || !was);
  }
  function settle(jump) {
    const b = held(); if (!b || picker.hidden) return;
    edges(); glide(b.offsetLeft, b.offsetWidth, jump);
    if (!lane.hasAttribute("data-fit")) lane.scrollTo({ left: b.offsetLeft - (lane.clientWidth - b.offsetWidth) / 2, behavior: jump || RM.matches ? "auto" : "smooth" });
  }
  function edges() {
    const room = lane.scrollWidth - lane.clientWidth, gone = Math.abs(lane.scrollLeft), more = room > 6;
    lane.toggleAttribute("data-fit", !more); lane.toggleAttribute("data-r", more && gone > 4); lane.toggleAttribute("data-l", more && gone < room - 4);
  }
  /* the pill moves on a spring that starts from where it is now, with the speed it has now: a second tap in the middle only turns it */
  const at = { x: 0, w: 0, vx: 0, vw: 0, tx: 0, tw: 0, id: 0, t: 0 }, K = (2 * Math.PI / .36) ** 2, C = 2 * .82 * Math.sqrt(K);
  const put = () => { pill.style.transform = "translateX(" + at.x.toFixed(2) + "px)"; pill.style.width = Math.max(0, at.w).toFixed(2) + "px"; };
  function glide(x, w, jump) {
    at.tx = x; at.tw = w;
    if (jump || RM.matches) { cancelAnimationFrame(at.id); Object.assign(at, { x, w, vx: 0, vw: 0, id: 0 }); put(); return; }
    if (!at.id) { at.t = 0; at.id = requestAnimationFrame(swing); }
  }
  function swing(t) {
    const d = Math.min(.032, at.t && t > at.t ? (t - at.t) / 1000 : 1 / 60) / 4; at.t = t;
    for (let i = 0; i < 4; i++) { at.vx += (K * (at.tx - at.x) - C * at.vx) * d; at.x += at.vx * d; at.vw += (K * (at.tw - at.w) - C * at.vw) * d; at.w += at.vw * d; }
    const rest = Math.abs(at.tx - at.x) + Math.abs(at.tw - at.w) < .2 && Math.abs(at.vx) + Math.abs(at.vw) < 4;
    if (rest) Object.assign(at, { x: at.tx, w: at.tw, vx: 0, vw: 0 });
    put(); at.id = rest ? 0 : requestAnimationFrame(swing);
  }
  /* the new screen comes from the side its name stands on */
  let side = 0;
  async function setPick(k) {
    if (k === pick()) { settle(); return; }
    const order = names().map(b => b.dataset.c);
    side = order.indexOf(k) > order.indexOf(pick()) ? -18 : 18; S.pick = k; save();
    if (route.name === "material" || route.name === "mock" || route.arg) try { history.replaceState(null, "", "#" + route.name + (k && route.name === "material" ? "/" + k : "")); } catch (e) {}
    await show(true); window.scrollTo(0, 0);
  }
  lane.addEventListener("click", e => { const b = e.target.closest(".pk"); if (b) setPick(b.dataset.c); });
  lane.addEventListener("keydown", e => {
    const all = names(), i = all.indexOf(e.target), to = { ArrowLeft: i + 1, ArrowDown: i + 1, ArrowRight: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault(); const b = all[(to + all.length) % all.length]; b.focus({ preventScroll: true }); setPick(b.dataset.c);
  });
  lane.addEventListener("scroll", edges, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(() => { if (!at.id) settle(true); }).observe(lane);
  if (document.fonts) document.fonts.ready.then(() => { if (!at.id) settle(true); });
  /* the light on the glass follows the pointer */
  for (const g of [picker, document.querySelector(".bar")]) g.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const r = g.getBoundingClientRect(); g.style.setProperty("--mx", e.clientX - r.left + "px"); g.style.setProperty("--my", e.clientY - r.top + "px"); });

  const VIEWS = { home: viewHome, session: viewSession, material: viewMaterial, learn: viewLearn, read: viewRead, practice: viewPractice, errors: viewErrors, mock: viewMock, exam: viewExam, review: viewReview, ai: viewAi };
  async function show(first) {
    const mine = ++turn;
    clearInterval(timer); timer = 0;
    if (route.hash) scrolls[route.hash] = scrollY;
    if (route.name && route.hash !== location.hash) came = route.name;
    route = parse();
    if ((S.pick || asked || route.name === "home" || route.name === "mock") && route.arg && S.pick !== route.arg && PICKS.includes(route.name) && rowsOf(route.arg).length) { S.pick = route.arg; save(); }   // a link to another course moves the bar with it
    asked = false;
    chrome(); tools.replaceChildren();
    const again = first === "again";                       // the waiting screen stands while it tries once more
    const slow = again ? 0 : setTimeout(() => { if (mine === turn) paint(h("div", { class: "wait", role: "status" }, h("p", {}, "טוענים")), true); }, 180);
    try {
      const node = await VIEWS[route.name](route);
      if (mine !== turn) return;
      clearTimeout(slow);
      if (node) paint(node, first === true);
    } catch (e) {
      if (mine !== turn) return;
      clearTimeout(slow);
      if (e.message === "net") {
        if (!again) paint(waiting(route.name === "material" ? null : h("div", { class: "row" }, link("לחומר", "#material"))));
        await back(); if (mine === turn) show("again");
        return;
      }
      bug(e);
      if (e.message === "door") return viewLock("");
      /* a class or a question that was replaced: straight to the list it is chosen from */
      const to = /^(exam|review)$/.test(route.name) ? "#mock" : /^(learn|read|practice|session)$/.test(route.name) ? "#material" : route.name === "home" ? "" : "#home";
      if (to) go(to, true); else paint(waiting(link("לחומר", "#material")));
    }
  }
  function paint(node, quiet) {
    main.replaceChildren(node);
    const keep = (route.name === "material" || route.name === "errors") && scrolls[route.hash];
    window.scrollTo(0, keep || 0);
    rise(node, side, side ? 0 : 10); side = 0;
    if (node.ready) node.ready();
    if (!quiet) focusTitle(node);
  }
  function focusTitle(e) { const t = e.querySelector("h1"); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
  addEventListener("hashchange", () => { if (Gate.takeLink()) { location.reload(); return; } if (IDX) show(); });
  try { history.scrollRestoration = "manual"; } catch (e) {}
  WIDE.addEventListener("change", () => { if (IDX && ["learn", "exam"].includes(route.name)) show(true); });

  /* ---------- a sheet over the screen ----------
     It adds one history entry, so the back button closes it; every other way out goes through the same entry. */
  let sheetFrom = null, sheetNo = 0;
  function openSheet(title, body, foot) {
    sheetFrom = document.activeElement; sheetNo++;
    sheet.replaceChildren(h("div", { class: "sh" }, h("div", { class: "sh-h" }, h("h2", { id: "sheet-t", tabindex: "-1" }, title), iconBtn("l-x", "סגירה", () => closeSheet())),
      h("div", { class: "sh-b" }, body), foot && h("div", { class: "sh-f" }, foot)));
    try { history.pushState({ sheet: 1 }, "", location.href); } catch (e) {}
    if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", "");
    $("sheet-t").focus();
  }
  function closeSheet(then) {
    if (!sheet.open) { if (then) then(); return; }
    const no = sheetNo;
    if (then) sheet.addEventListener("close", () => setTimeout(then, 0), { once: true });
    try { history.back(); } catch (e) { sheet.close(); }
    setTimeout(() => { if (sheet.open && no === sheetNo) sheet.close(); }, 500);   // only the sheet that was asked to close, not one that opened after it
  }
  addEventListener("popstate", () => { if (sheet.open) sheet.close(); });
  sheet.addEventListener("cancel", e => { e.preventDefault(); closeSheet(); });
  sheet.addEventListener("click", e => { if (e.target === sheet) closeSheet(); });
  sheet.addEventListener("close", () => { if (sheetFrom && sheetFrom.isConnected) sheetFrom.focus({ preventScroll: true }); sheetFrom = null; });
  /* a tap that has to load first: the button says so and a second tap does nothing. Without a network a line under it says that it goes on by itself,
     and it does, unless the student went somewhere else (here() is false: nothing may open over them). most = how long the wish holds, for what must not
     start much later, like the clock of an exam. What was replaced meanwhile is drawn again from the new list */
  async function begin(b, fn, most) {
    if (b.getAttribute("aria-busy") === "true") return;
    b.setAttribute("aria-busy", "true");
    const from = Date.now(), here = () => b.isConnected && (!sheet.open || sheet.contains(b)); let told = null;
    for (;;) {
      try { await fn(here); break; } catch (e) {
        if (e.message !== "net") { bug(e); if (here()) closeSheet(() => show()); break; }
        if (!here()) break;
        if (!told) b.after(told = h("p", { class: "sub lag", role: "status" }, lag()));
        await back(); if (!here() || most && Date.now() - from > most) break;
      }
    }
    if (told) told.remove();
    b.removeAttribute("aria-busy");
  }

  /* ---------- "תצוגה": text size and dark mode, kept on this device ---------- */
  function applyLook() {
    if (S.dark) root.setAttribute("data-theme", "dark"); else root.removeAttribute("data-theme");
    if (S.size) root.setAttribute("data-size", S.size); else root.removeAttribute("data-size");
    document.querySelector('meta[name="theme-color"]').setAttribute("content", getComputedStyle(root).getPropertyValue("--paper").trim());
  }
  $("look").addEventListener("click", () => {
    const pick = (t, i) => { const inp = h("input", { type: "radio", name: "size", class: "sr" }), l = h("label", { class: "opt pickable" + (S.size === i ? " on" : "") }, inp, t); inp.checked = S.size === i;
      inp.addEventListener("change", () => { S.size = i; save(); applyLook(); for (const x of l.parentNode.children) x.classList.toggle("on", x === l); }); return l; };
    const dark = h("input", { type: "checkbox", role: "switch" }); dark.checked = S.dark; dark.addEventListener("change", () => { S.dark = dark.checked; save(); applyLook(); });
    openSheet("תצוגה", h("div", { class: "stack-s" }, h("div", { role: "radiogroup", "aria-labelledby": "size-t", class: "stack-s" }, h("p", { class: "label", id: "size-t" }, "גודל טקסט"), h("div", { class: "seg" }, ["רגיל", "גדול", "גדול מאוד"].map(pick))),
      h("label", { class: "switch" }, "מצב כהה", dark), countRow()), btn("סגירה", () => closeSheet()));
  });
  /* the count of use (use.js): one line that says what it is, and its switch. A build without an address has no use.js and no line */
  function countRow() {
    if (!window.Use) return null;
    const box = h("input", { type: "checkbox", role: "switch" }), note = h("p", { class: "sub" }, "האתר סופר כמה מכשירים משתמשים בו ובמה, בלי שמות.");
    window.Use.wire(box, note);
    return h("div", { class: "stack-s" }, h("label", { class: "switch" }, "ספירה בלי שמות", box), note);
  }

  /* ---------- today ---------- */
  function counts(refs) { const c = [0, 0, 0, 0]; for (const r of refs) c[Math.min(3, box(r))]++; return c; }
  function viewHome() {
    const c = pick() ? course(pick()) : null, rows = chosen();
    const none = h("p", { class: "card pad" }, IDX.lessons.length ? "כל הקורסים כבויים בהגדרות של היום ומחר. בחרו קורס בשורה למעלה." : "עוד אין כאן שיעורים. הם נוספים אחרי שהשיעור מתקיים.");
    const beside = c ? about(c) : soon();
    const e = h("div", { class: "page home" }, cover(c, rows.length), rows.length ? [openNow(), h("div", { class: beside ? "two" : "stack" }, h("div", { class: "main-col" }, c ? classes(c) : shelf(), offers(c)), beside)] : none,
      howTo(), h("p", { class: "note-end" }, UNOFFICIAL, " ", S.poll ? btn("לשנות את התשובה לסקר", askPoll, "plain small") : null));
    if (rows.length) e.ready = pollOnce;
    return e;
  }
  /* The entry answers one question first: what do I do now. The session of the day is the filled button, one class alone is the quiet one.
     A course is still a notebook: a cover, and its classes as tabs along the edge */
  function ring(part, all, what) {
    const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), arc = [0, 1].map(i => { const a = document.createElementNS(NS, "circle"); for (const [k, v] of [["cx", 40], ["cy", 40], ["r", 35], ["pathLength", 100], ["class", i ? "on" : ""]]) a.setAttribute(k, v); return a; });
    s.setAttribute("viewBox", "0 0 80 80"); s.setAttribute("aria-hidden", "true"); s.append(...arc);
    const to = Math.round(100 * part / Math.max(1, all)); arc[1].style.strokeDasharray = to + " 100"; if (!to) arc[1].style.opacity = "0";
    if (to && !RM.matches) arc[1].animate([{ strokeDasharray: "0 100" }, { strokeDasharray: to + " 100" }], { duration: 700, easing: EASE });
    return h("div", { class: "ring" }, h("span", { class: "ring-g" }, s, h("b", { class: "num", dir: "ltr" }, part + "/" + all)), h("span", {}, what));
  }
  /* a class without a transcript has no lesson, also when its recording is on the class page. Said, so nobody looks for it */
  function gaps(c) {
    const have = rowsOf(c.key).map(x => x.n).filter(n => n < 100), out = [];
    for (let i = 1; i < Math.max(0, ...have); i++) if (!have.includes(i)) out.push(i);
    if (!out.length) return null;
    const list = out.length === 1 ? c.unit + " " + out[0] : plural(c.unit) + " " + out.slice(0, -1).join(", ") + " ו-" + out[out.length - 1];
    return h("p", { class: "sub gaps" }, list + (out.length === 1 ? " לא כאן, כי אין לו תמלול." : " לא כאן, כי אין להם תמלול."));
  }
  function cover(c, some) {
    const rows = c ? rowsOf(c.key) : IDX.lessons, did = rows.filter(x => learned(x.id)).length, now = c && nextLesson(), ex = c && examLine(c), next = c && nextLine(c);
    const fact = (icon, text) => text && h("li", {}, ic(icon), h("span", {}, text));
    return h("section", { class: "cover" }, h("div", { class: "cv" },
      h("header", { class: "cv-t" }, h("p", { class: "cv-k" }, c ? c.lecturer : "לימוד ותרגול, האתר של צופן"), h("h1", {}, c ? c.name : "מה לומדים היום?")), some ? sessionNow() : null,
      h("div", { class: "cv-side" }, ring(did, rows.length, "למדתם " + did + " מתוך " + (c ? many(rows.length, c.unit + " אחד", plural(c.unit)) : rows.length + " שיעורים")),
        h("ul", { class: "cv-facts" }, c ? [fact("l-calendar-clock", ex), fact("l-clock", next)] : [fact("l-book-open", many(courses(true).length, "קורס אחד", "קורסים")), fact("l-list-checks", rows.reduce((a, x) => a + x.q.length, 0) + " שאלות עם הסבר לכל תשובה")]))),
      c && h("nav", { class: "tabs", "aria-label": "השיעורים בקורס" }, rows.map(x => h("a", { href: "#learn/" + x.id, class: learned(x.id) ? "did" : x === now ? "now" : null, title: x.label + ": " + x.title, "aria-label": x.label + ": " + x.title + (learned(x.id) ? ", למדתם" : x === now ? ", השיעור הבא שלכם" : "") }, learned(x.id) ? ic("l-check") : x.n > 100 ? ic("l-film") : String(x.n)))), c && gaps(c));
  }
  /* what the course is about, for whoever wants to know */
  function about(c) {
    if (!c.about && !A(c.goals).length && !c.grade) return null;
    return h("section", { class: "about" }, h("h2", { class: "over" }, "על הקורס"), h("div", { class: "card pad stack-s" }, c.about && h("p", { text: c.about }),
      A(c.goals).length ? h("div", { class: "cv-goals" }, h("h3", {}, "מה תדעו בסוף הקורס"), h("ul", {}, c.goals.map(g => h("li", {}, ic("l-check"), h("span", { text: g }))))) : null,
      c.grade && h("p", { class: "sub", text: "הציון: " + c.grade })));
  }
  /* the classes by name, the newest first: that is what was just taught */
  function classes(c) {
    const rows = byDate(c.key).reverse(), some = rows.slice(0, 5);
    return h("section", {}, h("h2", { class: "over" }, "השיעורים"), h("ul", { class: "card rows" }, some.map(x => h("li", {}, h("a", { class: "lrow", href: "#learn/" + x.id }, h("span", { class: "l-main" }, h("span", { class: "sub" }, x.label + ", ", num(Core.dm(x.date, today()))), h("span", { text: x.title })), learned(x.id) ? h("span", { class: "ok-mark" }, ic("l-check"), h("span", { class: "sr" }, "למדתם")) : ic("l-chevron-left", "go")))),
      rows.length > some.length ? h("li", {}, h("a", { class: "lrow strong", href: "#material/" + c.key }, h("span", { class: "l-main" }, "לכל " + rows.length + " ה" + plural(c.unit)), ic("l-chevron-left", "go"))) : null));
  }
  /* all the courses, to start from */
  const shelf = () => h("section", {}, h("h2", { class: "over" }, "באיזה קורס מתחילים?"), h("ul", { class: "shelf" }, shown().map(c => {
    const rows = rowsOf(c.key), did = rows.filter(x => learned(x.id)).length, ex = examLine(c);
    return h("li", {}, h("button", { type: "button", class: "book", on: { click: () => setPick(c.key) } }, ic("l-" + (c.icon || "book-open")), h("span", { class: "tx" }, h("b", {}, c.name), h("span", { class: "sub" }, did ? "למדתם " + did + " מתוך " + rows.length : many(rows.length, c.unit + " אחד", plural(c.unit)), ex ? [", ", c.exam[1] + " ", num(Core.dm(c.exam[0]))] : null), did ? bar(did, rows.length) : null)));
  })));
  /* our PDFs and everything the class made stand in היום ומחר, tab קורסים, on the same course */
  const shared = c => $("out").getAttribute("href").split("?")[0] + "?t=prep" + (c ? "&c=" + c.key : "");
  /* what the site has, said in what you get from it. What the student chose in the poll comes first.
     Explained on the first day here, and one line each from then on: the names stay in sight, the explanations make room */
  function offers(c) {
    const rows = c ? rowsOf(c.key) : chosen(), q = rows.reduce((a, x) => a + x.q.length, 0), to = k => c ? k + "/" + c.key : k, likes = A(O(S.poll).picks);
    const all = [["steps", "l-book-open-text", "ללמוד", many(rows.length, "שיעור אחד", c ? plural(c.unit) : "שיעורים"), "רעיון אחר רעיון, עם דוגמה מהכיתה ושאלה קצרה אחרי כל אחד.", to("#material")],
      ["questions", "l-list-checks", "לתרגל", many(q, "שאלה אחת", "שאלות"), "אחרי כל תשובה רואים למה. מה שטעיתם בו חוזר עד שזוכרים.", c ? "#practice?course=" + c.key : "#practice"],
      ["exam", "l-clipboard-check", "בוחן דמה", c && c.real ? c.real.n + " שאלות, " + c.real.mins + " דקות" : "עם תוצאה בסוף", c && c.real ? "בוחן במבנה שהמרצה תיאר בשיעור, עם תוצאה והסברים בסוף." : "עונים על הכול, ורק בסוף רואים תוצאה והסברים.", to("#mock")],
      ["pdf", "l-file-text", "סיכומי PDF", "סיכום לכל שיעור", "הסיכומים שלנו וגם קבצים מהסטודנטים. נפתח ב\"קורסים\" של היום ומחר.", shared(c)],
      ["ai", "l-message-square-text", "קבצים ל-AI", "AI שמכיר את השיעורים", "קובץ מוכן ל-Claude, ל-Gemini או ל-ChatGPT עם כל מה שנלמד, ומדריך קצר.", "#ai"]];
    all.sort((a, b) => likes.includes(b[0]) - likes.includes(a[0]));
    const first = S.since === today();
    return h("section", {}, h("h2", { class: "over" }, c ? "מה עוד יש בקורס" : "מה עוד יש כאן"), h("ul", { class: "offers" + (first ? "" : " slim") }, all.map(([id, icon, name, count, text, href]) => h("li", {}, h("a", { class: "offer", href }, ic(icon), h("span", { class: "tx" }, h("b", {}, name), h("span", { class: "of-n" }, count), first ? h("span", { class: "sub" }, text) : null, likes.includes(id) ? h("span", { class: "of-like" }, ic("l-check"), "ככה נוח לכם ללמוד") : null), first ? null : ic("l-chevron-left", "go"))))));
  }

  /* ---------- the poll: how is it easiest for you to study ----------
     Never on the first day, and only of who has already finished a class or answered a question here: a new student goes straight in (Ori, 24.12.2026).
     Asked when the site is opened. Closed without an answer, it is asked one more time on another day, and that is all. The answer is anonymous: no name, no course */
  const POLL = "learn-1", WAYS = [["steps", "l-book-open-text", "הסבר קצר, צעד אחר צעד"], ["questions", "l-list-checks", "שאלות, עם הסבר אחרי כל תשובה"], ["listen", "l-headphones", "פודקאסט או סרטון קצר"], ["pdf", "l-file-text", "סיכום כתוב לקרוא או להדפיס"]];
  let polled = false;
  function pollOnce() {
    sendPoll();
    if (polled || S.poll || S.later.length > 1 || S.later.includes(today())) return;
    if (S.since === today() || !(Object.keys(S.q).length || Object.keys(S.l).some(learned))) return;
    polled = true;
    setTimeout(() => { if (route.name === "home" && !sheet.open && !S.poll) { S.later.push(today()); save(); askPoll(); } }, 700);
  }
  function askPoll() {
    const was = O(S.poll), err = h("p", { class: "err", role: "alert" }), text = h("textarea", { rows: "2", maxlength: "200", id: "poll-other", "aria-label": "דרך אחרת, במילים שלכם", placeholder: "כתבו כאן" });
    text.value = was.other || "";
    const way = ([id, icon, name]) => { const inp = h("input", { type: "checkbox", class: "sr", value: id }), l = h("label", { class: "opt pickable way" }, inp, h("span", { class: "mk", "aria-hidden": "true" }, ic(icon)), h("span", { class: "tx" }, name)); inp.checked = id === "other" ? !!was.other : A(was.picks).includes(id); const lit = () => { l.classList.toggle("on", inp.checked); err.textContent = ""; if (id === "other") text.hidden = !inp.checked; }; inp.addEventListener("change", () => { lit(); if (id === "other" && inp.checked) text.focus(); }); lit(); return l; };
    const list = h("div", { class: "opts", role: "group", "aria-labelledby": "sheet-t" }, WAYS.map(way), way(["other", "l-circle-help", "אחר"]), text), on = () => [...list.querySelectorAll("input:checked")].map(i => i.value);
    const done = () => {
      const picks = on(), other = picks.includes("other") ? text.value.trim().slice(0, 200) : "";
      if (!picks.length) { err.textContent = "בחרו לפחות אפשרות אחת, או לא עכשיו."; return; }
      if (picks.includes("other") && !other) { err.textContent = "כתבו במילה או שתיים מה עוזר לכם."; text.focus(); return; }
      S.poll = { picks: picks.filter(x => x !== "other"), other, at: today(), sent: false }; save(); sendPoll();
      closeSheet(() => show(true).then(() => say("תודה. מה שנוח לכם מופיע עכשיו ראשון.")));
    };
    openSheet("איך הכי נוח לכם ללמוד?", h("div", { class: "stack-s poll" }, h("p", {}, "אפשר לבחור כמה. התשובה אנונימית, והיא עוזרת לנו לשפר את האתר."), list, err),
      [btn("שליחה", done, "primary"), S.poll ? btn("סגירה", () => closeSheet()) : btn("לא עכשיו", () => closeSheet())]);
  }
  /* waits on the device until there is somewhere to send it and a connection */
  async function sendPoll() {
    const p = S.poll; if (!p || p.sent || !window.Poll) return;
    try { if (await window.Poll.send({ poll: POLL, picks: p.picks, other: p.other })) { p.sent = true; save(); } } catch (e) {}
  }

  /* what the site does and why, for whoever wants to know. One folded line */
  const HOW = [["קודם עונים, אחר כך קוראים.", "לשלוף תשובה מהזיכרון מלמד יותר מלקרוא שוב."], ["מנחשים לפני השיעור.", "גם ניחוש שגוי עוזר לזכור את התשובה כשמגיעים אליה."],
    ["חוזרים ביום אחר.", "השאלות חוזרות ברווחים לפי תאריך המבחן, ופעם אחרונה בימים שלפניו."], ["מערבבים רעיונות מאותו קורס.", "כך לומדים להבדיל בין דברים שנראים דומים."],
    ["קוראים את ההסבר אחרי כל תשובה.", "ובתרגילי חישוב עוברים קודם על דוגמה פתורה."]];
  const howTo = () => h("div", { class: "card folds how" }, h("details", {}, h("summary", {}, h("span", { class: "c-main" }, "איך כדאי ללמוד כאן"), ic("l-chevron-down", "chev")), h("ul", { class: "rev-b" }, HOW.map(([what, why]) => h("li", {}, h("b", {}, what), " " + why)))));
  /* the same plan every time it is asked for, until something is answered or a session ends: the screen of the day promises what the session gives */
  function plan() { return Core.session(chosen(), S.q, nextLesson(), learned, Date.now(), Core.seeded(today() + ":" + (O(S.days[today()]).s || 0)), EXAMS); }
  const liveRun = key => S.run && S.run.key === key && S.run.was && Date.now() - S.run.at < 36 * 36e5 ? S.run : null;
  /* the session, on the cover: only the parts that have something in them today, then the way in */
  function sessionNow() {
    const c = pick(), open = liveRun("session" + (c ? ":" + c : "")), p = plan(), did = O(S.days[today()]).s > 0, x = p.next, on = x && O(S.l[x.id]).s > 0, left = x ? x.ideas - Math.max(0, (O(S.l[x.id]).s || 0) - 1) : 0;
    const others = new Set(p.rest.map(r => courseOf(r).key)).size === 1 ? " מקורס אחר" : " מקורסים אחרים";
    const steps = [p.due.length ? ["חזרה", many(p.due.length, "שאלה אחת שהגיע זמנה", "שאלות שהגיע זמנן") + (p.last ? ", חזרה אחרונה לפני המבחן" : "")] : null,
      x ? ["חומר חדש", [(c ? "" : (course(x.course).short || course(x.course).name) + ", ") + x.label + ": ", h("span", { text: x.title }), ". ", h("span", { class: "nb" }, many(left, "רעיון אחד", "רעיונות")), p.fresh.length ? [" ", h("span", { class: "nb" }, "ו-" + many(p.fresh.length, "שאלה אחת", "שאלות"))] : null]] : null,
      p.mix.length ? ["ערבוב", many(p.mix.length, "שאלה אחת", "שאלות") + " ב" + courseOf(p.mix[0]).name + (p.rest.length ? ", ועוד " + (p.rest.length === 1 ? "אחת" : p.rest.length) + others : "")] : null].filter(Boolean);
    const way = (href, name, more) => h("a", { class: "btn primary go-on", href }, h("span", {}, h("b", {}, name), h("span", { class: "go-t" }, more)), ic("l-chevron-left"));
    if (!steps.length) return h("div", { class: "cv-now" }, h("p", {}, "למדתם את כל השיעורים שיש כאן, ואין על מה לחזור היום."), way("#mock" + (c ? "/" + c : ""), "לבוחן דמה", "עם תוצאה והסברים בסוף"));
    const where = x && !c ? (course(x.course).short || course(x.course).name) : "";
    return h("div", { class: "cv-now" }, h("h2", {}, "המפגש של היום"), h("ol", { class: "steps" + (steps.length > 1 ? "" : " one") }, steps.map(([name, what], i) => h("li", {}, steps.length > 1 && h("span", { class: "n" }, String(i + 1)), h("div", {}, h("b", {}, name), h("p", {}, what))))),
      did && h("p", { class: "ok-line" }, ic("l-check"), "סיימתם מפגש היום"), way("#session", open ? "להמשיך את המפגש" : did ? "מפגש נוסף" : "להתחיל את המפגש", "בערך " + p.minutes + " דקות"),
      x && (on || steps.length > 1) && h("a", { class: "btn just", href: "#learn/" + x.id }, (on ? "להמשיך את " : "ללמוד רק את ") + (x.n > 100 ? "ההקלטה" : x.label) + (where ? " ב" + where : "")));
  }
  /* open mistakes are counted on their own tab, and what is due is the first part of the session */
  const openNow = () => S.mock ? h("section", {}, h("h2", { class: "over" }, "פתוח כרגע"), h("ul", { class: "card rows" }, h("li", {}, h("a", { class: "lrow", href: "#exam" }, h("span", { class: "l-main" }, "מבחן שהתחלתם"), ic("l-chevron-left", "go"))))) : null;
  function soon() {
    const t = clock().day, list = courses().filter(c => c.exam && c.exam[0] >= t).sort((a, b) => a.exam[0] < b.exam[0] ? -1 : 1);
    return list.length ? h("section", {}, h("h2", { class: "over" }, "מבחנים קרובים"), h("ul", { class: "card rows" }, list.map(c => h("li", {}, h("a", { class: "lrow", href: "#mock/" + c.key }, h("span", { class: "l-main" }, h("span", {}, c.name), h("span", { class: "sub" }, examLine(c))), ic("l-chevron-left", "go")))))) : null;
  }

  /* ---------- the material ---------- */
  const STATES = [["unseen", "לא נראו"], ["missed", "שגויות"], ["learning", "בלמידה"], ["known", "ידועות"]];
  function strip(x) {
    const refs = refsOf(x), c = counts(refs), said = STATES.map((s, i) => c[i] ? c[i] + " " + s[1] : "").filter(Boolean).join(", ");
    return h("div", { class: "strip-w" }, h("div", { class: "strip", role: "img", "aria-label": "השאלות: " + said }, refs.map(r => h("i", { class: STATES[Math.min(3, box(r))][0] }))), h("p", { class: "sub" }, c[0] === refs.length ? many(refs.length, "שאלה אחת", "שאלות") : said));
  }
  /* the end of a round: the strips of the classes it touched, and the cells it changed grow or fall to where they stand now */
  const HEIGHT = [9, 13, 20, 27];
  function gains(was) {
    const lids = [...new Set(Object.keys(was).map(Core.lidOf))].filter(row).slice(0, 5), moved = Object.keys(was).filter(r => box(r) !== was[r]);
    if (!moved.length) return null;
    const up = moved.filter(r => box(r) > was[r] && box(r) > 1).length, now3 = moved.filter(r => box(r) >= 3 && was[r] < 3).length;
    let n = 0;
    const list = h("ul", { class: "gain" }, lids.map(l => { const x = row(l), s = strip(x).firstChild; [...s.children].forEach((c, i) => {
      const r = refsOf(x)[i], a = was[r]; if (a === undefined || a === box(r) || RM.matches) return;
      c.animate([{ transform: "scaleY(" + HEIGHT[Math.min(3, a)] / HEIGHT[Math.min(3, box(r))] + ")", opacity: .35 }, { transform: "none", opacity: 1 }], { duration: 420, delay: 220 + 45 * n++, easing: EASE, fill: "backwards" });
    }); return h("li", {}, h("p", { class: "sub" }, x.label), s); }));
    return h("section", { class: "card pad stack-s" }, h("p", { class: "strong" }, now3 ? many(now3, "שאלה אחת עברה לידועות", "שאלות עברו לידועות") : up ? many(up, "שאלה אחת התקדמה", "שאלות התקדמו") : "כל מה שטעיתם בו יחזור"), list, legend());
  }
  const legend = () => h("p", { class: "legend" }, STATES.map(s => h("span", {}, h("i", { class: s[0], "aria-hidden": "true" }), s[1])));
  function classItem(x, main) {
    const p = O(S.l[x.id]), part = p.s > 0 && !p.done, weak = counts(refsOf(x))[1];
    return h("li", { class: "cls" }, h("a", { class: "cls-t", href: "#learn/" + x.id }, h("span", { class: "sub" }, x.label + ", ", num(Core.dm(x.date, today())), ", " + x.mins + " דקות"), h("span", { class: "l-t", text: x.title })),
      p.done ? h("p", { class: "ok-mark" }, ic("l-check"), "למדתם") : part ? h("div", { class: "prog" }, bar(p.s, x.ideas + 1), h("span", { class: "sub" }, "רעיון " + Math.min(p.s, x.ideas) + " מתוך " + x.ideas)) : null, strip(x),
      h("div", { class: "row" }, link(part ? "להמשיך" : p.done ? "ללמוד שוב" : "ללמוד", "#learn/" + x.id, main ? "primary" : ""), link("לתרגל", "#practice?lesson=" + x.id), weak ? link("נקודות חלשות (" + weak + ")", "#practice?lesson=" + x.id + "&weak=1") : null));
  }
  const courseMeta = c => [nextLine(c), examLine(c)].filter(Boolean).map(l => h("span", { class: "sub" }, l));
  /* one filled button on a screen: the class to learn now */
  function courseBody(c, alone) {
    const now = alone ? inProgress() || nextIn(c.key) : nextLesson();
    return [h("div", { class: "row pad-x" }, link("לתרגל מכל ה" + plural(c.unit), "#practice?course=" + c.key), link("בוחן דמה בקורס", "#mock/" + c.key),
      c.key === "nego" && h("a", { class: "btn", href: "/tzofen/negotiation/", target: "_blank", rel: "noopener" }, "מדריך וסימולציה", ic("l-arrow-up-right", "flip")),
      c.key === "nego" && h("a", { class: "btn", href: "/tzofen/negotiation/?quiz=concepts", target: "_blank", rel: "noopener" }, "בוחן מושגים", ic("l-arrow-up-right", "flip")),
      c.key === "natsec" && h("a", { class: "btn", href: "/tzofen/review-notes/", target: "_blank", rel: "noopener" }, "חזרה על הבוחן", ic("l-arrow-up-right", "flip")),
      c.key === "natsec" && h("a", { class: "btn", href: "/tzofen/review-notes/guide.html", target: "_blank", rel: "noopener" }, "מדריך וסימולציה", ic("l-arrow-up-right", "flip")),
      c.key === "natsec" && h("a", { class: "btn", href: "/tzofen/review-notes/guide.html?quiz=2", target: "_blank", rel: "noopener" }, "בוחן תרגול ב׳", ic("l-arrow-up-right", "flip")),
      c.site && h("a", { class: "btn", href: c.site, target: "_blank", rel: "noopener" }, "לאתר הבוחן", ic("l-arrow-up-right", "flip"))), h("ul", { class: "classes" }, byDate(c.key).reverse().map(x => classItem(x, x === now)))];
  }
  let unfolded = null;   // the courses that are open in the list, so coming back finds the page as it was left
  function viewMaterial(r) {
    const list = shown(), cur = list.find(c => c.key === r.arg);
    if (!list.length) return h("div", { class: "page" }, h("h1", {}, "החומר"), h("p", { class: "card pad" }, "עוד אין כאן שיעורים. הם נוספים אחרי שהשיעור מתקיים."));
    const did = c => { const n = rowsOf(c.key).filter(x => learned(x.id)).length, all = rowsOf(c.key).length; return n ? "למדתם " + n + " מתוך " + all : many(all, c.unit + " אחד", plural(c.unit)); };
    if (pick()) { const c = list[0]; return h("div", { class: "page one" }, h("header", { class: "c-head" }, h("h1", {}, c.name), courseMeta(c), h("span", { class: "sub" }, did(c))), h("div", { class: "course open" }, courseBody(c, true)), legend()); }
    if (!unfolded || (cur && !unfolded.has(cur.key))) unfolded = new Set([(cur || list[0]).key]);   // a course that is asked for opens alone
    return h("div", { class: "page" }, h("h1", {}, "החומר"), legend(), h("div", { class: "stack" }, list.map(c => {
      const d = h("details", { class: "course", open: unfolded.has(c.key) }, h("summary", {}, h("span", { class: "c-main" }, h("span", { class: "c-name" }, c.name), courseMeta(c), h("span", { class: "sub" }, did(c))), ic("l-chevron-down", "chev")), courseBody(c));
      /* the open course is part of the address, so "back" from a class returns to it */
      d.addEventListener("toggle", () => { if (d.isConnected) unfolded[d.open ? "add" : "delete"](c.key); if (d.open && route.name === "material" && route.arg !== c.key) { try { history.replaceState(null, "", "#material/" + c.key); } catch (e) {} route = parse(); } });
      return d;
    })));
  }

  /* ---------- an idea: the same body in the steps, on the one-page view and in the sheet ----------
     figure, short lines, example, the idea to keep, the full explanation behind a button, food for thought. whole = the full paragraphs instead of the short lines,
     asks = a question follows, and a solved example stands right before it */
  const label = (icon, text) => h("p", { class: "label" }, icon && ic(icon), text);
  function ideaBody(x, whole, asks) {
    return [h("div", { class: "pair" + (x.fig ? " both" : "") }, x.fig && figure(x.fig), whole ? texts("div", "p", "prose", x.say, x.words) : texts("ul", "li", "lines", x.lines || [], x.words)),
      x.ex && h("section", { class: "ex" }, label("l-message-square-text", "דוגמה מהשיעור"), h("p", { text: x.ex })), !asks && worked(x.solved), keep("רעיון לזכור", x.why), !whole && fuller(x),
      x.think && h("p", { class: "think" }, h("b", {}, "חומר למחשבה: "), rich(x.think))];
  }
  const worked = steps => steps && h("section", { class: "ex solved" }, label("l-list-ordered", "דוגמה פתורה מהשיעור"), steps.map(t => h("p", { text: t })));
  const keep = (name, text) => h("div", { class: "keep" }, label("", name), h("span", { text }));
  /* a new term stands in heavier letters where it first appears, with its English and its meaning right under that line */
  function texts(tag, item, cls, list, words) {
    const left = (words || []).slice(), box0 = h(tag, { class: cls });
    const term = w => h(item === "li" ? "div" : "p", { class: "term" }, h("b", {}, rich(w[0])), w[1] && w[1] !== w[0] ? h("bdi", { dir: "ltr", lang: "en", class: "en" }, w[1]) : ": ", rich(w[2]));
    for (const t of list) {
      const here = [];
      for (let i = 0; i < left.length; i++) { const at = Core.term(t, left[i][0]) || Core.term(t, left[i][1]); if (at) { here.push({ ...at, w: left[i] }); left.splice(i--, 1); } }
      here.sort((a, b) => a.from - b.from);
      const line = h(item, {}); let done = 0;
      for (const m of here) if (m.from >= done) {          // brackets and a full stop go into the bold with the term, so a line never ends with a lonely bracket
        const from = m.from - /(?:[א-ת]+-)?["(]*$/.exec(t.slice(done, m.from))[0].length, to = m.to + /^[)".,:;?]*/.exec(t.slice(m.to))[0].length;
        line.append(rich(t.slice(done, from)), h("b", {}, rich(t.slice(from, to)))); done = to;
      }
      line.append(rich(t.slice(done)));
      const under = here.map(m => term(m.w));
      if (item === "li") add(box0, [add(line, under)]); else add(box0, [line, under]);
    }
    for (const w of left) add(box0, [item === "li" ? h("li", { class: "term lone" }, term(w).childNodes.length && [...term(w).childNodes]) : term(w)]);
    return box0;
  }
  /* the long explanation opens in place. Open or closed is the student's own habit: the next idea starts the same way */
  function fuller(x) {
    const text = h("div", { class: "prose" }, x.say.map(t => h("p", { text: t }))), b = h("button", { type: "button", class: "btn fuller", "aria-expanded": "false" });
    text.id = "full-" + x.id + (sheet.open ? "-s" : ""); b.setAttribute("aria-controls", text.id);
    const set = on => { b.setAttribute("aria-expanded", String(on)); b.replaceChildren(on ? "להסתיר את ההסבר המלא" : "להסבר המלא", ic("l-chevron-down", "chev")); text.hidden = !on; };
    b.addEventListener("click", () => { S.full = text.hidden; save(); set(S.full); if (S.full) rise(text, 0, -8); });
    set(S.full);
    return h("div", { class: "more-text" }, b, text);
  }
  function figure(f) {
    const li = (x, ...kids) => h("li", { class: x.f ? "main" : null }, kids), items = f.items || [];
    const side = s => h("div", { class: "side-b" + (s.f ? " main" : "") }, h("p", { class: "side-h" }, s.i && ic("l-" + s.i), h("b", { text: s.h })), h("ul", {}, (s.lines || []).map(t => h("li", { text: t }))));
    let el = null;
    if (f.k === "flow") el = h("ol", { class: "flow" }, items.map(x => li(x, h("span", { class: "dot" }, ic("l-" + x.i)), h("span", { class: "tx" }, h("b", { text: x.t }), x.s && h("span", { text: x.s })))));
    else if (f.k === "versus") el = h("div", { class: "vs" }, side(f.a), h("span", { class: "vs-m" }, "מול"), side(f.b));
    else if (f.k === "cards") el = h("ul", { class: "cards" + (f.cols === 3 && items.every(x => !x.t) ? " c3" : "") + (items.length % 2 ? " odd" : "") }, items.map(x => li(x, ic("l-" + x.i), h("b", { text: x.h }), x.en && x.en !== x.h && h("bdi", { dir: "ltr", lang: "en", class: "en" }, x.en), x.t && h("span", { text: x.t }))));
    else if (f.k === "rows") el = h("ul", { class: "frows" }, items.map(x => li(x, ic("l-" + x.i), h("span", { class: "tx" }, h("b", { text: x.h }), x.t && h("span", { text: x.t })))));
    else if (f.k === "timeline") el = h("ol", { class: "time" }, items.map(x => li(x, h("b", { class: "num", text: x.y }), h("span", { text: x.t }))));
    else if (f.k === "note") el = h("div", { class: "fnote" }, ic("l-" + f.i), h("span", { class: "tx" }, h("b", { text: f.h || "" }), f.t && h("span", { text: f.t })));
    return el && h("figure", { class: "fig" }, el, f.note && h("figcaption", { text: f.note }));
  }
  /* options, one tap. Afterwards the chosen one and the right one say what they are, in words. Not after a guess: that waits for the end of the class */
  function ask(q, ord, pick0, on, guess) {
    const boxE = h("div", { class: "opts", role: "group", "aria-label": "תשובות אפשריות" });
    const all = ord.map((oi, i) => {
      const b = h("button", { type: "button", class: "opt" }, h("span", { class: "mk", "aria-hidden": "true" }, LET[i]), h("span", { class: "tx" }, h("span", { text: q.opts[oi] })));
      b.addEventListener("click", () => { if (boxE.dataset.done) return; if (guess) boxE.dataset.done = "1"; else mark(oi); on(oi); });
      boxE.append(b);
      return b;
    });
    function mark(pick) {
      boxE.dataset.done = "1";
      ord.forEach((oi, i) => {
        const b = all[i], right = oi === q.c, mine = oi === pick;
        b.setAttribute("aria-disabled", "true"); b.classList.add(right ? "ok" : mine ? "bad" : "off");
        if (!right && !mine) return;
        b.firstChild.replaceChildren(ic(right ? "l-check" : "l-x"));
        b.lastChild.append(h("b", { class: "said" }, right ? mine ? "נכון, בחרתם בזה" : "התשובה הנכונה" : "בחרתם בזה, לא נכון"));
      });
    }
    if (pick0 != null && pick0 < q.opts.length) mark(pick0);
    return boxE;
  }
  /* what is said after an answer: for a wrong one first why it fails, then the right one and why. The other options wait behind one line */
  function explain(q, ord, pick) {
    const ok = pick === q.c, rest = ord.filter(oi => oi !== q.c && oi !== pick && q.no[oi]);
    return [pick >= 0 ? h("p", { class: "verdict " + (ok ? "ok" : "bad") }, ic(ok ? "l-check" : "l-x"), ok ? "נכון" : "לא נכון") : null, !ok && pick >= 0 && q.no[pick] ? h("p", { class: "fails", text: q.no[pick] }) : null,
      h("p", { class: "why" }, !ok && h("span", { class: "is" }, "התשובה הנכונה: ", rich(q.opts[q.c]), ". "), rich(q.why)),
      rest.length ? h("details", {}, h("summary", {}, rest.length === 1 ? "למה התשובה הנוספת לא נכונה" : "למה התשובות האחרות לא נכונות"), h("dl", {}, rest.map(oi => h("div", {}, h("dt", { text: q.opts[oi] }), h("dd", { text: q.no[oi] }))))) : null];
  }
  const bare = t => t.replace(/^המרצה:\s*/, "");

  /* ---------- learning a class ---------- */
  const icons = list => h("ul", { class: "ilist" }, list.map(([i, t]) => h("li", {}, ic("l-" + i), h("span", { text: t }))));
  const ideaHead = (L, i, tag) => { const x = L.ideas[i]; return h("header", { class: "ihead" }, h("p", { class: "sub" }, (row(L.id) || {}).label + ", רעיון " + (i + 1) + " מתוך " + L.ideas.length, x.at && [", בהקלטה מ-", num(x.at)]), h(tag, { text: x.title })); };
  /* before the class: a few of its own quick questions, one at a time, as a guess. A guess is kept with the class and nowhere else: it is not counted,
     not a mistake, and nothing is said about it here. The button that starts the class is always there, so skipping takes no extra tap */
  function guessing(L, p) {
    const list = Core.guesses(L), unit = course(L.course).unit, card = h("section", { class: "card pad guess" });
    if (!list.length) return null;
    const draw = moved => {
      const i = list.findIndex(x => p.g[x.id] == null), q = i >= 0 && Core.fromCheck(L, list[i]);
      const text = q ? h("p", { class: "q", tabindex: "-1", text: q.story }) : h("p", { tabindex: "-1" }, "הניחושים נשמרו. אותן שאלות יחזרו בסוף ה" + unit + ", עם ההסבר.");
      card.replaceChildren(h("div", { class: "between" }, label("", "לפני שמתחילים, נחשו"), q && h("p", { class: "count" }, (i + 1) + " מתוך " + list.length)),
        ...(q ? [h("p", { class: "sub" }, "בלי ציון, ואפשר לדלג. התשובות מחכות בסוף ה" + unit + "."), text, ask(q, Core.order(q, Core.seeded(q.ref)), null, oi => { p.g[list[i].id] = oi; save(); buzz(8); draw(true); }, true)] : [text]));
      if (moved) { rise(text, RM.matches ? 0 : -18); text.focus({ preventScroll: true }); }
    };
    draw();
    return card;
  }
  /* the same questions at the end: the guess, and behind a tap whether it was right and why */
  function guessed(L) {
    const g = O(O(S.l[L.id]).g), list = Core.guesses(L).filter(x => x.check.opts[g[x.id]] !== undefined);
    return list.length ? h("section", { class: "guessed" }, h("h2", {}, "מה ניחשתם בהתחלה"), h("ul", { class: "recall" }, list.map(x => {
      const q = Core.fromCheck(L, x), pick = g[x.id], out = h("div", { class: "fb", hidden: true, tabindex: "-1" }, explain(q, Core.order(q, Core.seeded(q.ref)), pick));
      const b = btn("לראות תשובה", () => { out.hidden = false; b.remove(); out.focus({ preventScroll: true }); });
      return h("li", {}, h("p", { text: q.story }), h("div", { class: "sub" }, "ניחשתם: ", rich(q.opts[pick])), b, out);
    }))) : null;
  }
  function opening(L, x, guess) {
    return [h("header", {}, h("p", { class: "sub" }, course(L.course).name, h("br"), x.label + ", ", num(Core.dm(L.date, today())), ", " + L.mins + " דקות"), h("h1", { text: L.title })),
      h("section", { class: "card pad ques" }, label("", "השאלה של ה" + course(L.course).unit), h("p", { class: "q-t", text: L.question }), h("p", { class: "sub" }, "מה אתם חושבים?" + (guess ? "" : " נסו לענות לעצמכם לפני שמתחילים."))), guess, h("div", { class: "prose" }, h("p", { text: L.about })),
      h("section", {}, h("h2", {}, "מה יש כאן"), icons(L.topics)), L.exam.length ? h("section", {}, h("h2", {}, "על המבחן והמטלות"), icons(L.exam)) : null, askBtn(L, "wide")];
  }
  function ending(L, tag) {
    return [h("p", { class: "sub", text: L.title }), h(tag || "h1", { class: tag ? "h1" : null }, "חמש שורות לסיום"), h("ol", { class: "five" }, L.end.five.map(t => h("li", {}, h("span", { text: t })))), keep("המשפט לזכור", L.main), guessed(L),
      h("section", {}, h("h2", {}, "נסו לענות לבד"), h("ul", { class: "recall" }, L.end.check.map(([q, a]) => {
        const ans = h("p", { class: "ans", hidden: true, tabindex: "-1", text: a }), b = btn("לראות תשובה", () => { ans.hidden = false; b.remove(); ans.focus({ preventScroll: true }); });
        return h("li", {}, h("p", { text: q }), b, ans);
      }))), tag ? null : askBtn(L, "wide")];
  }
  function ideaStep(L, i, p) {
    const x = L.ideas[i], q = Core.fromCheck(L, x), ord = Core.order(q, Core.seeded(q.ref)), out = h("div", { class: "fb", role: "status" });
    const after = oi => out.replaceChildren(...explain(q, ord, oi).filter(Boolean));
    const b = ask(q, ord, p.c[x.id], oi => { p.c[x.id] = oi; save(); buzz(8); after(oi); reveal(out); });
    if (p.c[x.id] != null) after(p.c[x.id]);
    return [ideaHead(L, i, "h1"), ideaBody(x, false, true), worked(x.solved), h("section", { class: "check" }, label("", "שאלה קצרה"), h("p", { class: "q", text: q.story }), b, out)];
  }
  /* the class as steps: opening, the ideas, the end. On a laptop the list of ideas stands beside the open one, on a phone it is a row of numbers.
     onEnd = what the last button does (practice this class, or the questions of the session) */
  function player(L, { onEnd, endLabel, readAll }) {
    const x0 = row(L.id), p = prog(L.id), last = L.ideas.length + 1, stage = h("div", { class: "step" });
    p.s = Math.min(Math.max(0, p.s), last);
    const names = ["פתיחה", ...L.ideas.map(x => x.title), "חמש שורות לסיום"];
    const wide = WIDE.matches, list = h("ol", { class: wide ? "ideas" : "nums" }, names.map((t, i) => h("li", {}, h("button", { type: "button", "aria-label": wide ? null : i === 0 ? "פתיחה" : i === last ? "סיום" : "רעיון " + i + ": " + t, on: { click: () => set(i, i - p.s) } },
      h("span", { class: "n" }, i === 0 ? ic("l-flag") : i === last ? ic("l-check") : String(i)), wide && h("span", { text: t })))));
    const prev = iconBtn("l-chevron-right", "הקודם", () => set(p.s - 1, -1), "prev"), next = btn("", () => { if (p.s === last) onEnd(next); else set(p.s + 1, 1); }, "primary");
    function set(n, by, from) {
      if (n < 0 || n > last) return;
      p.s = n; p.at = Date.now();
      if (n === last && !p.done) p.done = today();
      save();
      const body = n === 0 ? opening(L, x0, p.done ? null : guessing(L, p)).concat(readAll ? link([ic("l-scroll-text"), "לקרוא הכול ברצף"], "#read/" + L.id, "wide") : null) : n === last ? ending(L) : ideaStep(L, n - 1, p);
      stage.replaceChildren(...body.flat(2).filter(Boolean));
      [...list.children].forEach((li, i) => { const b = li.firstChild; b.className = i < n ? "past" : ""; if (i === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      prev.hidden = !n; next.replaceChildren(n === 0 ? "מתחילים" : n === last ? endLabel : n === last - 1 ? "לסיכום" : "הבא");
      const cur = list.children[n]; if (!wide && list.scrollTo) { const a = list.getBoundingClientRect(), c = cur.getBoundingClientRect(); list.scrollBy({ left: c.left + c.width / 2 - a.left - a.width / 2, behavior: RM.matches || by === undefined ? "auto" : "smooth" }); }
      if (by !== undefined) { window.scrollTo(0, 0); slide(stage, by, from); focusTitle(stage); }
    }
    const el = h("div", { class: "learn" + (wide ? " split" : "") },
      wide ? h("aside", { class: "side" }, h("p", { class: "sub" }, course(L.course).name + ", " + x0.label), h("p", { class: "strong", text: L.title }), readAll && link([ic("l-scroll-text"), "לקרוא הכול ברצף"], "#read/" + L.id), list)
        : h("div", { class: "nums-w" }, list, readAll && h("a", { class: "icon-btn", href: "#read/" + L.id, "aria-label": "לקרוא הכול ברצף", title: "לקרוא הכול ברצף" }, ic("l-scroll-text"))),
      h("div", { class: "col" }, stage, h("footer", { class: "dock" }, prev, next)));
    el.keys = e => { if (e.key === "ArrowLeft") { set(p.s + 1, 1); return true; } if (e.key === "ArrowRight") { set(p.s - 1, -1); return true; } };
    swipe(el, stage, (by, from) => set(p.s + by, by, from), by => p.s + by >= 0 && p.s + by <= last);
    el.ready = () => set(p.s);
    stage.append(h("h1", { class: "sr", text: L.title }));
    return el;
  }
  const backTo = (href, text) => tools.replaceChildren(h("a", { class: "back", href }, text));
  async function viewLearn(r) {
    const L = await lesson(r.arg), p = prog(L.id);
    backTo("#material/" + L.course, "חזרה לחומר");
    if (p.done && (came === "material" || came === "home")) p.s = 0;   // a finished class opens from its first page
    const el = player(L, { onEnd: () => go("#practice?lesson=" + L.id), endLabel: "לתרגל את ה" + course(L.course).unit, readAll: true });
    el.classList.add("page");
    return el;
  }
  /* the new step comes in from the side it belongs to: Hebrew reads right to left, so "next" arrives from the left. from = where a finger let go */
  /* the explanation is never left under the fold: the page moves just enough to show it */
  const reveal = e => e.scrollIntoView({ block: "nearest", behavior: RM.matches ? "auto" : "smooth" });
  function slide(stage, by, from) {
    for (const a of stage.getAnimations ? stage.getAnimations() : []) a.cancel();
    stage.style.transform = "";
    rise(stage, from !== undefined ? -Math.sign(from) * 56 : by > 0 ? -28 : 28);
  }
  /* finger to the right = forward, as in the tabs of the class page. The step follows the finger, resists at both ends, and a drag can be taken back.
     Touches that start at the very edge belong to the phone's own back gesture. */
  function swipe(el, stage, turnBy, can) {
    let g = null;
    const wide = t => { for (; t && t !== el; t = t.parentElement) if (t.scrollWidth > t.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(t).overflowX)) return true; return false; };
    el.addEventListener("touchstart", e => {
      const t = e.touches[0];
      g = e.touches.length === 1 && t.clientX > 24 && t.clientX < innerWidth - 24 && !wide(e.target) ? { x: t.clientX, y: t.clientY, h: [], on: false } : null;
    }, { passive: true });
    el.addEventListener("touchmove", e => {
      if (!g) return;
      const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (!g.on) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; if (Math.abs(dx) < Math.abs(dy) * 1.4) { g = null; return; } g.on = true; g.x = t.clientX; return; }
      g.dx = can(dx > 0 ? 1 : -1) ? dx : Math.sign(dx) * (Math.abs(dx) * 160 * .55) / (160 + .55 * Math.abs(dx));
      if (!RM.matches) { stage.style.transform = "translate3d(" + g.dx + "px,0,0)"; stage.style.opacity = String(1 - Math.min(.6, Math.abs(g.dx) / innerWidth)); }
      g.h.push([e.timeStamp, t.clientX]); if (g.h.length > 6) g.h.shift();
    }, { passive: true });
    const end = cancelled => {
      const s = g; g = null; if (!s || !s.on) return;
      const a = s.h[0], b = s.h[s.h.length - 1], v = a && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0, dx = s.dx || 0;
      const to = dx + v * 180, by = to > 0 ? 1 : -1;
      stage.style.opacity = "";
      if (!cancelled && Math.abs(to) > 84 && Math.sign(to) === Math.sign(dx) && can(by)) { turnBy(by, dx); return; }
      const now = stage.style.transform; stage.style.transform = "";
      if (now && !RM.matches) stage.animate([{ transform: now }, { transform: "none" }], { duration: 320, easing: EASE });
    };
    el.addEventListener("touchend", () => end(false), { passive: true });
    el.addEventListener("touchcancel", () => end(true), { passive: true });
  }

  /* ---------- the whole class on one page ---------- */
  async function viewRead(r) {
    const L = await lesson(r.arg), x0 = row(L.id), p = prog(L.id), at = p.s, secs = L.ideas.map((x, i) => h("article", {}, ideaHead(L, i, "h2"), ideaBody(x, true)));
    backTo("#material/" + L.course, "חזרה לחומר");
    const jump = i => { secs[i].scrollIntoView({ behavior: RM.matches ? "auto" : "smooth", block: "start" }); const t = secs[i].querySelector("h2"); t.tabIndex = -1; t.focus({ preventScroll: true }); };
    const here = () => { let n = 0; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .45) n = i + 1; }); return n; };
    const unit = course(L.course).unit, fin = h("section", { class: "fin" }, ending(L, "h2"), link("לתרגל את ה" + unit, "#practice?lesson=" + L.id, "primary wide"));
    const steps = () => { p.s = here(); save(); go("#learn/" + L.id, true); };
    const el = h("div", { class: "page read split" },
      h("nav", { class: "side toc", "aria-label": "הרעיונות ב" + unit }, h("p", { class: "strong toc-t" }, x0.label), btn([ic("l-list-ordered"), "צעד אחר צעד"], steps), h("ol", { class: "ideas" }, L.ideas.map((x, i) => h("li", {}, h("button", { type: "button", on: { click: () => jump(i) } }, h("span", { class: "n" }, String(i + 1)), h("span", { text: x.title })))))),
      h("div", { class: "col" }, h("div", { class: "step" }, opening(L, x0), secs, fin)));
    /* on a phone the list of ideas comes after the opening, not before the title */
    if (!WIDE.matches) { const step = el.querySelector(".step"); step.insertBefore(el.querySelector(".toc"), secs[0]); }
    el.ready = () => {
      if (at > 0) (secs[at - 1] || fin).scrollIntoView({ block: "start" });
      if (!window.IntersectionObserver) return;
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); p.at = Date.now(); if (!p.done) p.done = today(); save(); } }, { threshold: 0, rootMargin: "0px 0px -20% 0px" });
      io.observe(fin);
    };
    return el;
  }
  async function openIdea(lid, id, here) {
    const L = await lesson(lid), i = Math.max(0, L.ideas.findIndex(x => x.id === id));
    if (!here()) return;
    openSheet(course(L.course).name + ", " + (row(L.id) || {}).label, h("div", { class: "step" }, ideaHead(L, i, "h2"), ideaBody(L.ideas[i])), btn("חזרה", () => closeSheet(), "primary"));
  }
  const ideaBtn = (q, cls) => btn("חזרה להסבר", e => begin(e.currentTarget, here => openIdea(q.lid, q.idea, here)), cls);

  /* ---------- AI ----------
     Two ways. Ask about one class: the class goes to the clipboard with a request, for any AI, nothing to install. Or give the AI the whole guide: a skill for Claude,
     another one for Gemini, files for ChatGPT. The files are locked like the classes and leave the site only from here. */
  const AIS = [["Gemini", "https://gemini.google.com/app"], ["Claude", "https://claude.ai/new"], ["ChatGPT", "https://chatgpt.com/"]];
  const ASKS = [["explain", "l-lightbulb", "להסביר לי", "הסבר פשוט, רעיון אחר רעיון, עם דוגמאות", "תסביר לי את השיעור בעברית פשוטה, רעיון אחר רעיון. אחרי כל רעיון תעצור ותשאל אם הבנתי."],
    ["quiz", "l-list-checks", "לבחון אותי", "שאלה אחת בכל פעם, עם הסבר", "תבחן אותי על השיעור: 8 שאלות אמריקאיות, אחת בכל פעם. תחכה לתשובה שלי, ורק אז תגיד מה נכון ולמה. בסוף תגיד לי על מה כדאי לחזור."],
    ["catch", "l-clock", "פספסתי את השיעור", "השלמה בעשר דקות", "פספסתי את השיעור הזה. תשלים לי אותו בעשר דקות: השאלה של השיעור, הרעיונות לפי הסדר עם הדוגמאות מהכיתה, ובסוף 3 שאלות, אחת בכל פעם."],
    ["talk", "l-message-square-text", "לשאול שאלה משלי", "ה-AI יחכה לשאלה שלכם", "תקרא את השיעור, ותחכה לשאלה שלי."]];
  /* what a figure says, in one line of text */
  const figText = f => (f.k === "versus" ? [f.a, f.b].map(s => [s.h, A(s.lines).join(", ")]) : (f.items || [f]).map(x => [x.y, x.h, x.t, x.s])).map(p => p.filter(Boolean).join(": ")).concat(f.items && f.note || []).join(". ");
  function lessonText(L) {
    const out = ["# " + course(L.course).name + ", " + (row(L.id) || {}).label + ": " + L.title, "השאלה של השיעור: " + L.question, "הרעיון המרכזי: " + L.main];
    if (L.exam.length) out.push("", "על המבחן והמטלות:", ...L.exam.map(x => "- " + x[1]));
    L.ideas.forEach((x, i) => {
      out.push("", "## רעיון " + (i + 1) + ": " + x.title, ...x.say);
      if (x.fig) out.push("תרשים: " + figText(x.fig));
      if (x.ex) out.push("דוגמה: " + x.ex);
      for (const s of x.solved || []) if (!x.say.includes(s)) out.push("דוגמה פתורה: " + s);
      for (const w of x.words || []) out.push("מושג: " + w[0] + (w[1] && w[1] !== w[0] ? " (" + w[1] + ")" : "") + ": " + w[2]);
    });
    return out.join("\n");
  }
  const askText = (L, a) => a[4] + "\n\nכללים: לענות רק לפי השיעור שמצורף כאן. אם משהו לא מופיע בו, להגיד שזה לא מהשיעור. מה שהמרצה אמר קובע. לכתוב בעברית פשוטה.\n\n----- השיעור -----\n" + lessonText(L);
  /* the clipboard needs the tap itself, so the class is loaded before the sheet opens. Older phones have only the second way */
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    const t = h("textarea", { class: "sr", readonly: true, "aria-hidden": "true", tabindex: "-1" }); t.value = text; (sheet.open ? sheet : document.body).append(t);
    t.select(); t.setSelectionRange(0, text.length); let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    t.remove(); return ok;
  }
  function askAI(L) {
    const out = h("div", { class: "stack-s", role: "status" });
    const use = async a => {
      const ok = await copy(askText(L, a));
      if (!ok) { out.replaceChildren(h("p", { class: "err" }, "הדפדפן לא נתן להעתיק. נסו לפתוח את האתר ב-Safari או ב-Chrome.")); return; }
      buzz(8);
      out.replaceChildren(h("p", { class: "ok-mark" }, ic("l-check"), "השיעור הועתק"), h("p", {}, "עכשיו פותחים AI, מדביקים ושולחים:"),
        h("div", { class: "three" }, AIS.map(([n, u]) => h("a", { class: "btn", href: u, target: "_blank", rel: "noopener noreferrer" }, h("bdi", { dir: "ltr" }, n), ic("l-external-link")))));
      reveal(out);
    };
    openSheet("לשאול AI על השיעור", h("div", { class: "stack-s ask-ai" }, h("p", { text: (row(L.id) || {}).label + ": " + L.title }), h("p", { class: "sub" }, "בוחרים מה צריך, והשיעור כולו מועתק עם בקשה מוכנה. עובד בכל AI, גם בחינם."),
      h("div", { class: "stack-s" }, ASKS.map(a => h("button", { type: "button", class: "opt pickable way", on: { click: e => { for (const b of e.currentTarget.parentNode.children) b.classList.toggle("on", b === e.currentTarget); use(a); } } }, h("span", { class: "mk", "aria-hidden": "true" }, ic(a[1])), h("span", { class: "tx" }, h("b", {}, a[2]), h("span", { class: "sub" }, a[3]))))), out),
      btn("סגירה", () => closeSheet()));
  }
  const askBtn = (L, cls) => btn([ic("l-message-square-text"), "לשאול AI על ה" + course(L.course).unit], () => askAI(L), cls);

  const mb = n => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + "KB" : (n / 1e6).toFixed(1) + "MB";
  function kitBtn(f, text, cls, after) {
    const name = h("span", { text }), find = () => IDX.kit && (f.key === "gemini" ? IDX.kit.gemini : IDX.kit.files.find(x => x.key === f.key));
    /* published again while the page was open: the new file, without a word */
    const get = async () => { try { return await Gate.save(IDX.kit, f); } catch (e) { if (e.message === "net") throw e; const ix = await Gate.index(); if (!ix) throw new Error("door"); setIndex(ix); f = find(); if (!f) throw new Error("gone"); return Gate.save(IDX.kit, f); } };
    const b = btn([ic("l-package"), h("span", {}, name, " ", h("bdi", { dir: "ltr", class: "sub" }, mb(f.size)))], () => begin(b, async () => { const r = await get(); name.textContent = r === "tap" ? "לשמירה" : text; if (r === "tap") say("הקובץ מוכן. לחצו שוב לשמירה"); else if (r) { b.classList.add("did"); say(f.name + " נשמר"); if (after) after(); } }), cls);
    return b;
  }
  const steps = list => h("ol", { class: "how-to" }, list.map(t => h("li", {}, h("span", {}, t))));
  const en = t => h("bdi", { dir: "ltr" }, t);
  function promptRow(t) {
    const b = btn([ic("l-clipboard-list"), "להעתיק"], async () => { const ok = await copy(t); b.replaceChildren(ic(ok ? "l-check" : "l-x"), ok ? "הועתק" : "לא הועתק"); say(ok ? "הועתק" : "לא הועתק"); setTimeout(() => b.replaceChildren(ic("l-clipboard-list"), "להעתיק"), 1800); }, "small");
    return h("li", {}, h("p", { text: t }), b);
  }
  const fold = (icon, name, sub, body, open) => h("details", { class: "fold-ai", open: open }, h("summary", {}, ic(icon), h("span", { class: "c-main" }, h("b", {}, name), sub && h("span", { class: "sub" }, sub)), ic("l-chevron-down", "chev")), h("div", { class: "fold-b" }, body));
  const CAN = [["l-target", "איך המרצה בוחן, ומה הכי חשוב ללמוד אצלו"], ["l-calendar-clock", "מה יש להגיש השבוע"], ["l-clock", "השלמה של שיעור שפספסתם, בעשר דקות"], ["l-search-x", "לבדוק אם מקור שה-AI נתן באמת קיים"],
    ["l-file-check", "משוב על טיוטה לפני שמגישים"], ["l-user-round", "לערוך טקסט כך שיישמע כמוכם"], ["l-eye-off", "לנקות תווים נסתרים ופרטים מקבצים ומתמונות"], ["l-mail", "מכתב למרצה: הארכה, היעדרות, ערעור"]];
  const TOOLS = [["לשאול רק על קובץ שצירפתם, או להפוך אותו לפודקאסט", "NotebookLM"], ["לכתוב, לערוך, לבנות קובץ Word או Excel", "Claude"], ["לעבוד עם Gmail, Drive ו-YouTube", "Gemini"], ["שאלה מהירה, שיחה בקול, תמונה", "ChatGPT / Gemini"]];
  const RULES = [["לתת רקע.", "מי אתם, בשביל מה זה, ומה כבר ניסיתם."], ["לצרף את החומר.", "AI שרואה את המצגת עונה לפי המרצה, ולא לפי האינטרנט."], ["להגיד איך התשובה צריכה להיראות.", "טבלה, עד 100 מילים, שלוש אפשרויות."],
    ["לתקן במקום להתחיל מחדש.", "\"קצר יותר\", \"החלק השני לא נכון\"."], ["לבקש שישאל אתכם.", "\"לפני שמתחילים, מה חסר לך?\""]];
  const TRAPS = ["מועדים, מספרים ושמות בודקים מול למדה או מול המסמך.", "כל מאמר מחפשים ב-Google Scholar ופותחים. AI ממציא לפעמים מאמרים שנראים אמיתיים.", "במקום \"אתה בטוח?\" שואלים \"מאיפה זה? תצטט את המשפט מהקובץ\".", "לא מעלים תעודת זהות, סיסמאות, מסמכים רפואיים, או משהו פנימי מהעבודה או מהשירות.", "במטלה עם ציון בודקים מה המרצה מרשה, ומצהירים על שימוש ב-AI כשצריך."];
  const PROMPTS = [["לימודים", ["צירפתי מצגת. תשאל אותי 10 שאלות אמריקאיות עליה, אחת בכל פעם. אחרי כל תשובה תסביר למה.", "הנה ההנחיות של המטלה. תפרק אותן לרשימת משימות עם זמן לכל אחת.", "הנה הטיוטה שלי וההנחיות. מה חסר, מה חלש, ומה כדאי לתקן קודם? אל תכתוב במקומי."]],
    ["עבודה", ["הנה סיכום פגישה שכתבתי מהר. תסדר אותו: החלטות, מי עושה מה, ועד מתי.", "תכתוב מייל קצר ומנומס בנושא הבא, בשלוש גרסאות, מהרשמית לקלילה: "]],
    ["היום-יום", ["תעזור לי להבין את המכתב הזה: מה רוצים ממני, עד מתי, ומה קורה אם לא אעשה כלום.", "אני מתלבט בין שתי אפשרויות. תשאל אותי שלוש שאלות, ואז תמליץ על אחת ותסביר למה."]]];
  function viewAi() {
    const K = IDX.kit, sel = h("select", { id: "ai-lesson", "aria-label": "שיעור" }), list = chosen().length ? chosen() : IDX.lessons;
    for (const c of IDX.courses.filter(c => list.some(x => x.course === c.key))) sel.append(h("optgroup", { label: c.name }, byDate(c.key).reverse().map(x => h("option", { value: x.id }, (c.short || c.name) + ", " + x.label + ": " + x.title))));
    const last = list.slice().sort((a, b) => a.date < b.date ? 1 : -1)[0]; if (last) sel.value = last.id;
    const go1 = btn("לבחור מה לשאול", () => begin(go1, async here => { const L = await lesson(sel.value); if (here()) askAI(L); }), "primary");
    const zip = K && K.files.find(f => f.key === "skill"), files = K ? K.files.filter(f => f.key !== "skill") : [], gen = files.find(f => f.key === "tzofen"), of = files.filter(f => f.key !== "tzofen");
    const old = zip && S.kit && S.kit !== K.mark, had = () => { S.kit = IDX.kit.mark; save(); }, G = K && K.gemini, oldG = G && S.gem && S.gem !== G.file, hadG = () => { S.gem = IDX.kit.gemini.file; save(); };
    const pack = () => h("div", { class: "stack-s" }, gen && kitBtn(gen, "הקובץ הכללי", "wide"), h("p", { class: "sub" }, "ועוד קובץ לכל קורס שרוצים:"), h("div", { class: "row files" }, of.map(f => kitBtn(f, (course(f.key).short || course(f.key).name), "small"))));
    return h("div", { class: "page ai" }, h("header", {}, h("h1", {}, "AI שמכיר את הקורסים שלכם"), h("p", { class: "sub" }, "לשאול על שיעור, להתכונן למבחן, ולהשתמש ב-AI טוב יותר בכלל.")),
      h("section", { class: "card pad stack-s" }, h("h2", {}, "הכי מהיר: לשאול על שיעור"), h("p", {}, "אין מה להתקין. השיעור מועתק עם בקשה מוכנה, ומדביקים אותו בכל AI."), last ? [h("label", { class: "sub", for: "ai-lesson" }, "על איזה שיעור?"), sel, go1] : null),
      K ? h("section", {}, h("h2", { class: "over" }, "לתת ל-AI את כל החומר"), h("p", { class: "sub pad-x" }, "עושים את זה פעם אחת. אחר כך ה-AI מכיר את כל השיעורים, מה כל מרצה אמר על המבחן, ומה יש להגיש. עודכן ב-", num(Core.dm(K.date)), "."),
        old ? h("p", { class: "card pad new-kit" }, ic("l-refresh-cw"), "יש גרסה חדשה של המדריך ל-Claude מאז שהורדתם.") : null,
        oldG ? h("p", { class: "card pad new-kit" }, ic("l-refresh-cw"), "יש גרסה חדשה של המדריך ל-Gemini מאז שהורדתם.") : null,
        h("div", { class: "card folds" },
          K.gem || G ? fold("l-book-open-text", "Gemini", K.gem ? "כפתור אחד, ומתעדכן לבד" : "מדריך שמותקן בחשבון שלכם", K.gem ? [h("p", {}, "פותחים את העוזר של צופן ושואלים. הוא קורא את הקבצים מהדרייב של הכיתה, ולכן תמיד יש לו את הגרסה האחרונה."), h("a", { class: "btn primary", href: K.gem, target: "_blank", rel: "noopener noreferrer" }, "לפתוח את העוזר", ic("l-external-link"))]
            : [steps(["מורידים את הקובץ במחשב. לא פותחים אותו.", ["ב-", en("gemini.google.com"), " לוחצים על ", en("Customize"), ", ושם על ", en("Skills"), "."], ["לוחצים על ", en("Create"), " ואז על ", en("Upload"), ", בוחרים את הקובץ ולוחצים שוב על ", en("Create"), ". זה לוקח בערך חצי דקה."], ["פותחים צ'אט חדש, כותבים @ או /, בוחרים ", en("tzofen-biu"), " ושואלים."]]),
              h("p", { class: "sub" }, "צריך חשבון ", en("Google"), " פרטי, לא של האוניברסיטה. ניסינו בחשבון ", en("Pro"), " באנגלית, ובחשבון אחר זה יכול להיראות אחרת. יצאה שגיאה? שואלים שוב."),
              h("p", { class: "sub" }, "כבר מותקן ויצאה גרסה חדשה? פותחים את ", en("tzofen-biu"), " ב-", en("Skills"), ", לוחצים על ", en("More options"), " ואז על ", en("Replace skill"), "."),
              kitBtn(G, oldG ? "להוריד את הגרסה החדשה" : "להוריד ל-Gemini", "wide", hadG)], true) : null,
          fold("l-puzzle", "Claude", "מדריך שמותקן בחשבון שלכם", [steps(["מורידים את הקובץ במחשב. לא פותחים אותו.", ["גוררים אותו לצ'אט חדש ב-", en("Claude"), ", כותבים \"תתקין לי את הפלאגין הזה\" ושולחים."], ["כשמופיע ", en("Save plugin"), ", לוחצים עליו."], "פותחים צ'אט חדש ושואלים כרגיל."]), h("p", { class: "sub" }, "לא הופיע הכפתור? ב-", en("Claude"), " נכנסים אל ", en("Customize"), ", משם ", en("Skills"), ", לוחצים על + ובוחרים ", en("Upload a skill"), "."), zip && kitBtn(zip, old ? "להוריד את הגרסה החדשה" : "להוריד ל-Claude", "wide", had)]),
          fold("l-message-circle", "ChatGPT", "מצרפים קבצים לשיחה", [steps(["מורידים את הקובץ הכללי ואת הקובץ של הקורס.", "בשיחה חדשה לוחצים על + ומצרפים את שניהם.", "שואלים. כדאי לשמור את השיחה ולחזור אליה."]), pack()])),
        h("div", { class: "card pad stack-s can" }, h("h3", {}, "מה אפשר לבקש ממנו"), h("ul", { class: "ilist" }, CAN.map(([i, t]) => h("li", {}, ic(i), h("span", { text: t })))))) : null,
      h("section", {}, h("h2", { class: "over" }, "איך להוציא מ-AI יותר"), h("div", { class: "card folds" },
        fold("l-layout-grid", "איזה כלי מתאים למה", null, h("ul", { class: "pairs" }, TOOLS.map(([w, t]) => h("li", {}, h("span", { text: w }), h("b", {}, en(t)))))),
        fold("l-list-ordered", "חמישה כללים לבקשה טובה", null, h("ol", { class: "how-to" }, RULES.map(([a, b]) => h("li", {}, h("span", {}, h("b", {}, a), " " + b))))),
        fold("l-triangle-alert", "איך תופסים טעויות", null, h("ul", { class: "rev-b" }, TRAPS.map(t => h("li", { text: t })))),
        fold("l-quote", "משפטים מוכנים להעתקה", "לימודים, עבודה והיום-יום", PROMPTS.map(([n, l]) => h("div", {}, h("h3", {}, n), h("ul", { class: "prompts" }, l.map(promptRow))))))),
      h("p", { class: "note-end" }, "AI יכול לטעות, גם כשהוא נשמע בטוח. ", UNOFFICIAL));
  }

  /* ---------- a run: questions with an answer after each, alone or as part of the session ----------
     S.run = {key, steps:[{p: phase, q:[questions], o: 1 = from other courses} | {p, l: class}], k: step, i: question, a: answer or null, o: order of its options, right, n, miss:[], at} */
  const newRun = (key, steps) => { S.run = { key, steps, was: {}, marks: [], k: 0, i: 0, a: null, o: null, right: 0, n: 0, miss: [], at: Date.now() }; save(); return S.run; };
  async function startRun(r) {
    const refs = r.steps.reduce((a, s) => a.concat(s.q || []), []), got = new Set(await need(refs));
    if (got.size < refs.length) { r.steps = r.steps.map(s => s.q ? { ...s, q: s.q.filter(x => got.has(x)) } : s).filter(s => s.l || s.q.length); r.k = r.i = 0; r.a = r.o = null; }   // a question was replaced meanwhile
  }
  function playRun(host, r, { onStep, onDone }) {
    let keys = null;
    host.keys = e => keys && keys(e);
    const stepOn = () => { r.k++; r.i = 0; r.marks = []; r.a = r.o = null; r.at = Date.now(); save(); draw(1); };
    function draw(move) {
      const s = r.steps[r.k]; keys = null;
      if (!s) { S.run = null; save(); onDone(r); return; }
      onStep(s);
      if (s.l) { lesson(s.l).then(L => { if (S.run !== r) return; const e = player(L, { onEnd: stepOn, endLabel: "לשלב הבא" }); host.replaceChildren(e); e.ready(); keys = e.keys; if (move) { window.scrollTo(0, 0); focusTitle(e); } }).catch(async e => {
        const here = () => S.run === r && host.isConnected;
        if (e.message !== "net") { bug(e); if (here()) stepOn(); return; }     // the class was replaced: the next step
        if (!here()) return;
        host.replaceChildren(waiting()); await back(); if (here()) draw(move);
      }); return; }
      const q = QS[s.q[r.i]], n = s.q.length, end = r.i === n - 1 && r.k === r.steps.length - 1;
      if (!r.o) { r.o = Core.order(q); save(); }
      const fb = h("div", { class: "fb", role: "status" }), more = h("div", { class: "stack-s" }), dock = h("footer", { class: "dock col-d" }), fill = h("i"); fill.style.width = 100 * r.i / n + "%";
      const next = () => { if (r.i === n - 1) return stepOn(); r.i++; r.a = r.o = null; save(); draw(1); };
      const after = pick => {
        const ok = pick === q.c, p = S.q[q.ref];
        fb.replaceChildren(...explain(q, r.o, pick).filter(Boolean), ok ? "" : h("p", { class: "sub" }, "השאלה נכנסה לטעויות.")); more.replaceChildren(keep("רעיון לזכור", bare(q.key)), h("div", {}, ideaBtn(q)));
        paintRound();
        const guess = ok && Core.box(p) > 2 ? btn("ניחשתי", () => { S.q[q.ref] = Core.guessed(S.q[q.ref], Date.now()); save(); guess.replaceWith(h("span", { class: "sub" }, "נרשם. היא תחזור מחר.")); }, "plain") : null;
        dock.replaceChildren(guess ? h("div", { class: "between" }, guess) : "", btn(end ? "לסיכום" : r.i === n - 1 ? "לשלב הבא" : "הבאה", next, "primary"));
      };
      const opts = ask(q, r.o, r.a, pick => {
        const ok = pick === q.c;
        r.a = pick; r.marks[r.i] = ok ? 1 : 0; r.n++; if (ok) r.right++; else r.miss.push(q.ref); r.at = Date.now(); if (r.was[q.ref] === undefined) r.was[q.ref] = box(q.ref); record(q.ref, ok); buzz(ok ? 8 : [10, 40, 10]);
        after(pick); dock.querySelector(".primary").focus({ preventScroll: true }); reveal(fb);
      });
      dock.append(btn("לדלג", next));
      const stage = h("div", { class: "step" }, story(q, s.o), opts, fb, more), round = h("div");
      /* on a laptop the whole round stands at the side: what was right, what was wrong, where we are */
      const paintRound = () => { if (WIDE.matches) round.replaceChildren(h("ol", { class: "map ro" }, s.q.map((_, i) => { const m = r.marks[i]; return h("li", {}, h("span", { class: (m === 1 ? "ok" : m === 0 ? "bad" : "") + (i === r.i ? " now" : ""), "aria-label": "שאלה " + (i + 1) + (m === 1 ? ", נכון" : m === 0 ? ", לא נכון" : ""), role: "img" }, m === 1 ? ic("l-check") : m === 0 ? ic("l-x") : String(i + 1))); }))); };
      paintRound();
      host.replaceChildren(h("div", { class: "quiz" }, h("div", { class: "between meter-w" }, h("div", { class: "meter", role: "progressbar", "aria-label": "התקדמות", "aria-valuemin": "0", "aria-valuemax": n, "aria-valuenow": r.i }, fill), h("p", { class: "count" }, (r.i + 1) + " מתוך " + n), round), stage, dock));
      if (r.a != null) after(r.a);
      keys = e => { const b = /^[1-4]$/.test(e.key) && opts.children[e.key - 1]; if (b) { b.click(); return true; } };
      if (move) { window.scrollTo(0, 0); slide(stage, 1); focusTitle(stage); }
    }
    draw();
  }
  const story = (q, named) => [h("p", { class: "sub qhead" }, ic("l-" + q.icon), h("span", { text: q.topic + ", " + (named ? courseOf(q.ref).name + ", " : "") + (row(q.lid) || {}).label })), h("h1", { class: "q", text: q.story })];
  const missList = refs => refs.length ? h("section", {}, h("h2", { class: "over" }, "כדאי לחזור על"), h("ul", { class: "grid" }, [...new Set(refs)].filter(r => QS[r]).map(r => missCard(QS[r])))) : null;
  const missCard = q => h("li", { class: "card pad stack-s" }, h("p", { class: "strong", text: q.story }), h("p", { class: "right-a" }, ic("l-check"), h("span", {}, h("span", { class: "sr" }, "התשובה הנכונה: "), rich(q.opts[q.c]))), h("p", { class: "sub", text: q.why }), h("div", {}, ideaBtn(q)));
  const score = (r, n) => h("p", { class: "score" }, h("b", {}, String(r)), " מתוך " + n);

  async function viewPractice(rt) {
    const q = rt.q, lid = q.get("lesson"), ck = q.get("course"), weak = q.get("weak"), key = "practice?" + q.toString(), x = lid && row(lid);
    if (lid && !x) throw new Error("gone");
    const back = lid ? ["#material/" + x.course, "חזרה לחומר"] : ck && !weak ? ["#material/" + ck, "חזרה לחומר"] : weak ? ["#errors", "חזרה לטעויות"] : ["#home", "חזרה להיום"];
    backTo(...back);
    const rows = x ? [x] : ck ? rowsOf(ck) : weak ? IDX.lessons : chosen(), pool = rows.reduce((a, y) => a.concat(refsOf(y)), []).filter(r => !weak || box(r) === 1);
    const host = h("div", { class: "page" });
    const start = async fresh => {
      const old = !fresh && liveRun(key), r = old || newRun(key, [{ p: "", q: Core.round(pool.filter(z => !weak || box(z) === 1), S.q, x ? pool.length : 10) }]);
      await startRun(r);
      if (!r.steps.length || !r.steps[0].q.length) { S.run = null; save(); host.replaceChildren(h("h1", {}, weak ? "אין כאן טעויות פתוחות" : "אין כאן שאלות"), h("div", { class: "row" }, link("לחומר", "#material", "primary"))); return; }
      playRun(host, r, { onStep: () => {}, onDone: r2 => {
        host.replaceChildren(h("div", { class: "end stack" }, h("h1", {}, "סיכום התרגול"), score(r2.right, r2.n), h("p", {}, r2.miss.length ? "מה שטעיתם בו מחכה לכם בטעויות, ויחזור גם במפגש הבא." : r2.n ? "כל מה שעניתם נכון." : "דילגתם על כל השאלות."),
          h("div", { class: "row" }, !weak || missed().some(z => pool.includes(z)) ? btn("סבב נוסף", e => begin(e.currentTarget, () => start(true)), "primary") : null, link(back[1], back[0])), gains(r2.was), missList(r2.miss)));
        window.scrollTo(0, 0); focusTitle(host);
      } });
    };
    await start(false);
    return host;
  }

  /* ---------- the session of the day ---------- */
  const PHASES = { review: ["חזרה", "קודם נזכרים במה שכבר למדתם."], fresh: ["חומר חדש", "לומדים שיעור, ועונים מיד על שאלות עליו."], mix: ["ערבוב", "רעיונות שונים מאותו קורס, בלי סדר. צריך לזהות לבד איזה מהם מתאים."] }, REST = "ולסיום, קצת מקורסים אחרים.";
  async function viewSession() {
    backTo("#home", "חזרה להיום");
    const key = "session" + (pick() ? ":" + pick() : "");
    let r = liveRun(key);
    if (!r) {
      const p = plan(), steps = [p.due.length && { p: "review", q: p.due }, p.next && { p: "fresh", l: p.next.id }, p.fresh.length && { p: "fresh", q: p.fresh }, p.mix.length && { p: "mix", q: p.mix }, p.rest.length && { p: "mix", q: p.rest, o: 1 }].filter(Boolean);
      if (!steps.length) return h("div", { class: "page end stack" }, h("h1", {}, "אין מה ללמוד כרגע"), h("p", {}, "למדתם את כל השיעורים ואין שאלות שהגיע זמנן. זה זמן טוב לבוחן דמה."), h("div", { class: "row" }, link("לבוחן דמה", "#mock", "primary"), link("חזרה להיום", "#home")));
      r = newRun(key, steps);
    }
    await startRun(r);
    const names = [...new Set(r.steps.map(s => s.p))], stepper = h("ol", { class: "stepper" }), why = h("p", { class: "sub" }), host = h("div");
    const paintSteps = (p, other) => { const at = p ? names.indexOf(p) : names.length; stepper.replaceChildren(...names.map((n, i) => h("li", { class: i < at ? "past" : i === at ? "now" : "", "aria-current": i === at ? "step" : null }, h("span", { class: "n" }, i < at ? ic("l-check") : String(i + 1)), PHASES[n][0]))); why.textContent = other ? REST : p ? PHASES[p][1] : ""; };
    const el = h("div", { class: "page sess" }, h("header", { class: "sess-h" }, stepper, why), host);
    el.keys = e => host.keys && host.keys(e);
    playRun(host, r, { onStep: s => paintSteps(s.p, s.o), onDone: r2 => {
      dayRec().s++; save(); paintSteps("");
      const t = Core.dayStart(Date.now()) + 26 * 36e5, due = chosen().reduce((a, x) => a + dueOf(x, t).length, 0);
      host.replaceChildren(h("div", { class: "end stack" }, h("h1", {}, "המפגש הושלם"), r2.n ? score(r2.right, r2.n) : null, h("p", {}, due ? "מחר " + many(due, "תחכה לחזרה שאלה אחת", "שאלות יחכו לחזרה") + ". חזרה ביום אחר מועילה יותר מעוד סבב היום." : "אין שאלות שמחכות למחר."),
        h("div", { class: "row" }, link("חזרה להיום", "#home", "primary"), btn("מפגש נוסף", () => show())), gains(r2.was), missList(r2.miss)));
      window.scrollTo(0, 0); focusTitle(host);
    } });
    return el;
  }

  /* ---------- mistakes ---------- */
  async function viewErrors() {
    const k = pick(), refs = missed(k), more = k ? missed().length : 0, page = (...x) => h("div", { class: "page" }, h("h1", {}, "טעויות"), x);
    if (!refs.length && more) return page(h("div", { class: "card pad stack-s" }, h("p", { class: "strong" }, "אין טעויות פתוחות בקורס הזה"), h("p", { class: "sub" }, "בקורסים האחרים: " + many(more, "טעות אחת", "טעויות") + "."), h("div", {}, btn("להציג את כל הקורסים", () => setPick("")))));
    if (!refs.length) return page(h("div", { class: "card pad stack-s" }, h("p", { class: "strong" }, "אין טעויות פתוחות"), h("p", { class: "sub" }, "שאלה נכנסת לכאן כשעונים עליה לא נכון, ויוצאת אחרי תשובה נכונה. היא חוזרת שוב למחרת, כדי לוודא שזכרתם.")));
    await need(refs);
    return page(h("p", { class: "lead" }, many(refs.length, "טעות אחת פתוחה", "טעויות פתוחות") + ". קוראים את ההסבר, ואז עונים שוב בלי לחזור אליו."), h("div", { class: "row" }, link("לענות עליהן שוב", "#practice?weak=1" + (k ? "&course=" + k : ""), "primary")),
      courses(true).map(c => { const mine = refs.filter(r => QS[r] && (row(QS[r].lid) || {}).course === c.key); return mine.length ? h("section", {}, h("h2", { class: "over" }, c.name), h("ul", { class: "grid" }, mine.map(r => missCard(QS[r])))) : null; }));
  }

  /* ---------- before a test ----------
     One place for the days before it: what to do now, what the lecturer said about it, where you stand, the mock, and five lines from every class */
  const daysTo = c => c.exam ? Math.round((Date.parse(c.exam[0]) - Date.parse(clock().day)) / 864e5) : null;
  const jump = id => () => { const e = $(id); e.scrollIntoView({ block: "start", behavior: RM.matches ? "auto" : "smooth" }); e.focus({ preventScroll: true }); };
  function todo(c) {
    const rows = rowsOf(c.key), refs = rows.reduce((a, x) => a.concat(refsOf(x)), []), left = rows.filter(x => !learned(x.id)), wrong = missed(c.key).length, open = refs.filter(r => box(r) < 3).length, last = S.mocks.find(r => r.course === c.key), d = daysTo(c);
    const next = left.includes(inProgress()) ? inProgress() : nextIn(c.key), read5 = Math.max(2, Math.round(rows.length * .7));
    const all = {
      learn: ["להשלים שיעורים", left.length ? "נשארו " + many(left.length, c.unit + " אחד", plural(c.unit)) + ". הבא: " + next.label : "למדתם את כולם", next && "#learn/" + next.id, !left.length],
      fix: ["לתקן טעויות", wrong ? many(wrong, "טעות אחת פתוחה", "טעויות פתוחות") : "אין טעויות פתוחות", wrong ? "#practice?weak=1&course=" + c.key : "", !wrong],
      train: ["לתרגל", open ? many(open, "שאלה אחת", "שאלות") + " שעוד לא יושבות טוב" : "כל השאלות ידועות", "#practice?course=" + c.key, !open],
      mock: ["בוחן דמה", last ? "התוצאה האחרונה: " + last.right + " מתוך " + last.n : "עוד לא עשיתם", jump("mock-t"), false],
      quick: ["חזרה מהירה", "חמש שורות מכל " + c.unit + ", בערך " + read5 + " דקות", jump("quick-t"), false] };
    /* what pays off most changes as the test comes closer */
    const order = d !== null && d >= 0 && d <= 2 ? ["quick", "fix", "mock", "train", "learn"] : d !== null && d >= 0 && d <= 9 ? ["mock", "fix", "learn", "train", "quick"] : ["learn", "fix", "train", "mock", "quick"], now = order.find(k => !all[k][3]);
    return h("section", {}, h("h2", { class: "over" }, "מה לעשות עכשיו"), h("ol", { class: "card rows todo" }, order.map((k, i) => {
      const [name, text, to, ok] = all[k], body = [h("span", { class: "n", "aria-hidden": "true" }, ok ? ic("l-check") : String(i + 1)), h("span", { class: "l-main" }, h("b", {}, name, k === now ? h("span", { class: "tag" }, "להתחיל כאן") : null), h("span", { class: "sub" }, text)), to && ic("l-chevron-left", "go")], cls = "lrow" + (k === now ? " now" : "") + (ok ? " did" : "");
      return h("li", {}, typeof to === "function" ? h("button", { type: "button", class: cls, on: { click: to } }, body) : to ? h("a", { class: cls, href: to }, body) : h("div", { class: cls }, body));
    })));
  }
  /* the lecturer's words, with the class they were said in. Two that do not agree are shown together */
  const said = c => A(c.test).length ? h("section", { class: "told" }, h("h2", { class: "over" }, c.paper ? "מה נאמר על העבודה והציון" : "מה נאמר על המבחן"), h("div", { class: "card pad said" }, h("ul", {}, c.test.map(x => h("li", { class: x.k || null }, ic(x.k === "both" ? "l-scale" : x.k === "changed" ? "l-history" : x.k === "ask" ? "l-circle-help" : "l-message-square-text"), h("div", {}, h("p", { text: x.t }), h("p", { class: "sub" }, x.k === "both" ? "נאמרו שני דברים. " : x.k === "changed" ? "זה התעדכן. " : x.k === "ask" ? "לא ברור, כדאי לשאול. " : "", h("span", { text: x.at })))))), h("p", { class: "sub" }, "ככה נאמר בכיתה. אם המרצה מעדכן אחרת, העדכון קובע."))) : null;
  function stand(c) {
    const weak = x => { const k = counts(refsOf(x)); return (k[1] * 3 + k[0] * 2 + k[2]) / Math.max(1, x.q.length); };
    return h("section", {}, h("h2", { class: "over" }, "איפה אתם עומדים"), h("ul", { class: "card rows" }, rowsOf(c.key).slice().sort((a, b) => weak(b) - weak(a)).map(x => h("li", {}, h("a", { class: "lrow", href: learned(x.id) ? "#practice?lesson=" + x.id : "#learn/" + x.id }, h("span", { class: "l-main" }, h("span", { class: "sub" }, x.label + (learned(x.id) ? "" : ", עוד לא למדתם")), h("span", { text: x.title }), strip(x)), ic("l-chevron-left", "go"))))), legend());
  }
  /* five lines from every class, read when it is opened */
  function quick(c) {
    return h("section", {}, h("h2", { class: "over", id: "quick-t", tabindex: "-1" }, "חזרה מהירה"), h("div", { class: "card folds" }, rowsOf(c.key).map(x => {
      const box0 = h("div", { class: "quick" }), d = h("details", {}, h("summary", {}, h("span", { class: "c-main" }, h("span", { class: "sub" }, x.label), h("span", { text: x.title })), ic("l-chevron-down", "chev")), box0);
      const fill = () => { box0.replaceChildren(h("p", { class: "sub", role: "status" }, "טוענים")); lesson(x.id).then(L => box0.replaceChildren(keep("המשפט לזכור", L.main), h("ul", { class: "rev-b" }, L.end.five.map(t => h("li", { text: t }))), h("div", { class: "row" }, link("לשאלות על ה" + c.unit, "#practice?lesson=" + x.id), link("ל" + c.unit + " המלא", "#read/" + x.id, "plain")))).catch(async e => {
        if (e.message !== "net") { bug(e); d.remove(); return; }
        box0.replaceChildren(h("p", { class: "sub", role: "status" }, lag())); await back(); if (d.isConnected) { if (d.open) fill(); else box0.replaceChildren(); }
      }); };
      d.addEventListener("toggle", () => { if (d.open && !box0.firstChild) fill(); });
      return d;
    })));
  }
  function viewMock(rt) {
    const list = shown(), c = pick() ? course(pick()) : null;
    if (rt.arg) list.sort((a, b) => (b.key === rt.arg) - (a.key === rt.arg));
    const m = S.mock, over = m && m.end && m.end <= Date.now();
    return h("div", { class: "page prep" }, h("h1", {}, c ? (c.paper ? "לקראת העבודה: " : "לפני המבחן: ") + c.name : "לפני מבחן"), h("p", { class: "lead" }, c ? (daysTo(c) === null || daysTo(c) < 0 ? ((c.paper && !/(אין|בלי) מבחן/.test(c.grade || "") ? "אין מבחן בקורס. " : "") + (c.grade ? "הציון: " + c.grade : c.paper ? "" : "עוד אין תאריך מבחן בלוח.")) : examLine(c)) : "בוחרים קורס בשורה למעלה, ורואים מה נאמר על המבחן, על מה כדאי לחזור ואיפה אתם עומדים."),
      m && h("section", { class: "hero open" }, h("p", { class: "hero-k" }, over ? "הזמן נגמר" : "מבחן שהתחלתם"), h("h2", {}, mockName(m)), h("p", { class: "hero-k" }, "עניתם על " + Object.keys(m.a).length + " מתוך " + (m.need || m.items.length) + (m.end && !over ? ". השעון ממשיך לרוץ" : "")),
        h("div", { class: "row" }, link(over ? "לתוצאה" : "להמשיך את המבחן", "#exam", "primary"), btn("לוותר עליו", () => openSheet("לוותר על המבחן?", h("p", {}, "התשובות שעניתם יימחקו."), [btn("לא, להשאיר", () => closeSheet(), "primary"), btn("לוותר עליו", () => closeSheet(() => { S.mock = null; save(); show(); }))])))),
      h("div", { class: "stack-l" + (c && A(c.test).length ? " beside" : "") }, c ? [todo(c), said(c)] : null, h("section", {}, h("h2", { class: "over", id: "mock-t", tabindex: "-1" }, "בוחן דמה"), h("p", { class: "sub over-n" }, "עונים על הכול, והתשובות וההסברים מופיעים רק בסוף."), h("ul", { class: "grid top-a" }, list.map(c => mockTile(c, c.key === rt.arg)))),
      h("section", {}, h("h2", { class: "over" }, "תוצאות"), S.mocks.some(r => !pick() || r.course === pick()) ? h("ul", { class: "card rows" }, S.mocks.map((r, i) => (!pick() || r.course === pick()) && h("li", {}, h("a", { class: "lrow", href: "#review/" + i }, h("span", { class: "l-main" }, h("span", {}, mockName(r)), h("span", { class: "sub" }, num(Core.dm(Core.ymd(new Date(r.date)))), ", " + length(r.ms))), h("b", { class: "num" }, r.right + "/" + r.n), ic("l-chevron-left", "go"))))) : h("p", { class: "sub" }, "עוד לא עשיתם בוחן דמה" + (pick() ? " בקורס הזה." : ".")))),
      c ? [stand(c), quick(c), h("section", {}, h("h2", { class: "over" }, "סיכומים"), h("ul", { class: "card rows" }, h("li", {}, h("a", { class: "lrow", href: shared(c) }, ic("l-file-text"), h("span", { class: "l-main" }, h("b", {}, "סיכומי PDF וסיכומים מהסטודנטים"), h("span", { class: "sub" }, "הכול במקום אחד, בהיום ומחר, בלשונית קורסים")), ic("l-chevron-left", "go")))))] : null);
  }
  const mockName = m => (m.real ? "כמו במבחן, " : "") + course(m.course).name;
  const length = ms => { const m = Math.max(1, Math.round(ms / 6e4)); return many(m, "דקה אחת", "דקות"); };
  function mockTile(c, hot) {
    const n = rowsOf(c.key).reduce((a, x) => a + x.q.length, 0), sizes = [10, 20].filter(k => k < n), r = c.real && n >= c.real.n ? c.real : null;
    const start = (k, real) => e => { const b = e.currentTarget; if (S.mock) { openSheet("יש מבחן פתוח", h("p", {}, "אם תתחילו מבחן חדש, המבחן שהתחלתם יימחק."), [btn("חזרה למבחן הפתוח", () => closeSheet(() => go("#exam")), "primary"), btn("להתחיל חדש", () => closeSheet(() => startMock(c, k, real, b)))]); return; } startMock(c, k, real, b); };
    return h("li", { class: "card pad stack-s" + (hot ? " hot" : "") }, h("h2", {}, c.name), h("p", { class: "sub" }, many(n, "שאלה אחת", "שאלות") + (rowsOf(c.key).length === 1 ? " מ" + c.unit + " אחד" : " מ-" + rowsOf(c.key).length + " " + plural(c.unit)), examLine(c) && [h("br"), examLine(c)]),
      h("div", { class: "row" }, sizes.map(k => btn(k + " שאלות", start(k))), btn(sizes.length ? "הכול (" + n + ")" : many(n, "שאלה אחת", "שאלות"), start(n))),
      r && h("div", { class: "real" }, h("p", { class: "strong" }, "כמו במבחן"), h("p", { class: "sub" }, r.n + " שאלות, עונים על " + r.need + ", " + r.mins + " דקות. זה המבנה שהמרצה תיאר בשיעור. השאלות הן שלנו, ולא שאלות מבחן אמיתיות."), btn("להתחיל את השעון", start(r.n, r), S.mock ? "" : "primary")));
  }
  function startMock(c, n, real, b) {
    begin(b, async here => {
      const refs = Core.spread(rowsOf(c.key).reduce((a, x) => a.concat(refsOf(x)), []), n);
      await need(refs); if (!here()) return;
      S.mock = { course: c.key, real: !!real, need: real ? real.need : 0, start: Date.now(), end: real ? Date.now() + real.mins * 6e4 : 0, items: refs.map(r => ({ r, o: Core.order(QS[r]) })), a: {}, i: 0 };
      save(); go("#exam");
    }, 12e4);
  }
  async function viewExam() {
    const m = S.mock;
    if (!m) { go("#mock", true); return null; }
    await need(m.items.map(x => x.r));
    if (m.items.some(x => !QS[x.r])) { m.items = m.items.filter(x => QS[x.r]); m.a = {}; m.i = 0; }
    if (!m.items.length) { S.mock = null; save(); throw new Error("gone"); }
    const n = m.items.length, lim = m.need || n, wide = WIDE.matches, stage = h("div", { class: "step" }), count = h("p", { class: "count big" }), left = h("p", { class: "clock num", dir: "ltr", role: "timer" }), nAns = () => Object.keys(m.a).length;
    const prev = iconBtn("l-chevron-right", "השאלה הקודמת", () => step(-1), "prev"), next = btn("", () => m.i === n - 1 ? submit() : step(1), "primary"), map = h("ol", { class: "map" });
    const jump = i => { m.i = i; save(); draw(0); };
    const drawMap = () => map.replaceChildren(...m.items.map((x, i) => h("li", {}, h("button", { type: "button", class: (m.a[i] != null ? "has" : "") + (i === m.i ? " now" : ""), "aria-label": "שאלה " + (i + 1) + (m.a[i] != null ? ", עניתם" : ", בלי תשובה"), "aria-current": i === m.i ? "true" : null, on: { click: () => sheet.open ? closeSheet(() => jump(i)) : jump(i) } }, String(i + 1), m.a[i] != null && ic("l-check")))));
    const tally = () => { count.replaceChildren("שאלה " + (m.i + 1) + " מתוך " + n, h("span", { class: "sub" }, "עניתם על " + nAns() + (m.need ? " מתוך " + lim : ""))); drawMap(); };
    function draw(by) {
      const it = m.items[m.i], q = QS[it.r], note = h("p", { class: "after", role: "status" }), clear = btn("לנקות את התשובה", () => { delete m.a[m.i]; save(); draw(); });
      const opts = h("div", { class: "opts", role: "radiogroup", "aria-label": "תשובות אפשריות" }, it.o.map((oi, k) => {
        const inp = h("input", { type: "radio", name: "q" + m.i, class: "sr" }); inp.checked = m.a[m.i] === oi;
        inp.addEventListener("change", () => {
          if (m.a[m.i] == null && nAns() >= lim) { inp.checked = false; note.replaceChildren("כבר עניתם על " + lim + ". כדי לענות גם על זו, נקו תשובה בשאלה אחרת."); return; }
          m.a[m.i] = oi; save(); clear.hidden = false; tally(); lit();
        });
        return h("label", { class: "opt pickable" }, inp, h("span", { class: "mk", "aria-hidden": "true" }, LET[k]), h("span", { class: "tx" }, h("span", { text: q.opts[oi] })));
      }));
      const lit = () => { for (const l of opts.children) l.classList.toggle("on", l.firstChild.checked); };
      clear.hidden = m.a[m.i] == null; lit();
      stage.replaceChildren(h("h1", { class: "q", text: q.story }), opts, note, h("div", {}, clear));
      prev.hidden = !m.i; next.replaceChildren(m.i === n - 1 ? "לסיים ולבדוק" : "הבאה"); tally();
      if (by !== undefined) { window.scrollTo(0, 0); slide(stage, by); focusTitle(stage); }
    }
    const step = by => { if (m.i + by < 0 || m.i + by >= n) return; m.i += by; save(); draw(by); };
    function submit() {
      const miss = lim - nAns();
      if (miss <= 0) return finish();
      openSheet("לסיים עכשיו?", h("p", {}, "נשארו " + many(miss, "שאלה אחת", "שאלות") + " בלי תשובה. הן ייספרו כלא נכונות."), [btn("חזרה לשאלות", () => closeSheet(), "primary"), btn("לסיים ולבדוק", () => closeSheet(() => finish()))]);
    }
    function finish(over) {
      if (S.mock !== m) return;
      const by = {}; let right = 0;
      m.items.forEach((x, i) => { const lid = Core.lidOf(x.r), b = by[lid] = by[lid] || [0, 0]; if (m.a[i] == null && m.need) return; b[1]++; if (m.a[i] === QS[x.r].c) { b[0]++; right++; } if (m.a[i] != null) record(x.r, m.a[i] === QS[x.r].c); });
      S.mocks.unshift({ date: Date.now(), course: m.course, real: m.real, right, n: lim, ms: Math.min(Date.now(), m.end || Infinity) - m.start, by, over: !!over, items: m.items.map((x, i) => ({ ...x, a: m.a[i] == null ? null : m.a[i] })) });
      S.mocks.length = Math.min(10, S.mocks.length); S.mock = null; save(); go("#review/0", true);
    }
    if (m.end) {
      const said = new Set(), tick = () => {
        const s = Math.max(0, Math.ceil((m.end - Date.now()) / 1000)), k = Math.ceil(s / 60);
        left.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); left.classList.toggle("low", s < 600);
        for (const t of [30, 10, 5, 1]) if (k === t && !said.has(t)) { said.add(t); say(t === 1 ? "נשארה דקה" : "נשארו " + t + " דקות"); }
        if (!s) { clearInterval(timer); if (sheet.open) closeSheet(() => finish(true)); else finish(true); }
      };
      if (m.end <= Date.now()) { finish(true); return null; }
      tick(); timer = setInterval(tick, 1000);
    }
    draw();
    const all = btn("כל השאלות", () => openSheet("כל השאלות", map, btn("לסיים ולבדוק", () => closeSheet(submit))));
    const el = h("div", { class: "page exam" + (wide ? " split" : "") }, h("aside", { class: "side" }, h("div", { class: "between" }, count, m.end ? left : null), wide ? [map, btn("לסיים ולבדוק", submit)] : all), h("div", { class: "col" }, stage, h("footer", { class: "dock" }, prev, next)));
    el.keys = e => {
      if (e.target.tagName === "INPUT" && /^Arrow/.test(e.key)) return false;   // arrows inside the options move between the options
      if (e.key === "ArrowLeft") { step(1); return true; } if (e.key === "ArrowRight") { step(-1); return true; }
      const b = /^[1-4]$/.test(e.key) && stage.querySelectorAll("input")[e.key - 1]; if (b) { b.click(); return true; }
    };
    return el;
  }
  async function viewReview(rt) {
    const m = S.mocks[+rt.arg || 0];
    if (!m) { go("#mock", true); return null; }
    backTo("#mock", "כל המבחנים");
    await need(m.items.map(x => x.r).filter(r => row(Core.lidOf(r))));
    const has = m.items.map((x, i) => ({ ...x, q: QS[x.r], i })).filter(x => x.q), bad = has.filter(x => x.a !== x.q.c && x.a != null).length, none = m.n - has.filter(x => x.a != null).length;
    return h("div", { class: "page split review" }, h("aside", { class: "side stack" }, h("h1", {}, mockName(m)), score(m.right, m.n), h("p", { class: "sub" }, num(Core.dm(Core.ymd(new Date(m.date)))), ", " + length(m.ms)),
      m.over && h("p", {}, "הזמן נגמר, ובדקנו את מה שעניתם."), h("p", {}, bad ? many(bad, "שאלה אחת שטעיתם בה נכנסה", "שאלות שטעיתם בהן נכנסו") + " לטעויות." : none >= m.n ? "לא עניתם על אף שאלה." : none > 0 ? "כל מה שעניתם נכון. יש שאלות שנשארו בלי תשובה." : "כל התשובות נכונות."),
      Object.values(m.by).some(b => b[1]) && h("section", {}, h("h2", { class: "over" }, "לפי " + course(m.course).unit), h("ul", { class: "card rows" }, Object.keys(m.by).filter(l => m.by[l][1]).map(l => h("li", {}, h("a", { class: "lrow", href: "#learn/" + l }, h("span", { class: "l-main" }, h("span", {}, (row(l) || { label: l }).label), bar(m.by[l][0], m.by[l][1])), h("b", { class: "num" }, m.by[l][0] + "/" + m.by[l][1])))))),
      h("div", { class: "row" }, link("מבחן חדש", "#mock/" + m.course, "primary"))),
      h("section", { class: "col" }, h("h2", { class: "over" }, "כל השאלות"), h("div", { class: "card folds" }, has.map(x => h("details", {}, h("summary", {}, h("span", { class: "st " + (x.a === x.q.c ? "ok" : x.a == null ? "none" : "bad") }, x.a == null ? "-" : ic(x.a === x.q.c ? "l-check" : "l-x")),
        h("span", { class: "c-main" }, h("span", {}, "שאלה " + (x.i + 1) + ": ", rich(x.q.topic)), h("span", { class: "sub" }, x.a === x.q.c ? "נכון" : x.a == null ? "בלי תשובה" : "לא נכון")), ic("l-chevron-down", "chev")),
        h("div", { class: "rev-b" }, h("p", { class: "q", text: x.q.story }), ask(x.q, x.o, x.a == null ? -1 : x.a, () => {}), h("div", { class: "fb" }, explain(x.q, x.o, x.a == null ? -1 : x.a)), keep("רעיון לזכור", bare(x.q.key)), h("div", {}, ideaBtn(x.q))))))));
  }

  /* ---------- the locked site ---------- */
  function viewLock(msg) {
    root.dataset.view = "lock"; document.title = "לימוד ותרגול"; $("places").hidden = picker.hidden = true; root.removeAttribute("data-pick"); tools.replaceChildren();
    const err = h("p", { class: "err", role: "alert" }, msg || ""), inp = h("textarea", { id: "door", rows: "2", dir: "ltr", autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
    const b = btn("פתיחה", async () => {
      if (b.getAttribute("aria-busy") === "true") return;
      b.setAttribute("aria-busy", "true"); err.textContent = ""; err.classList.remove("lag");
      try { if (await Gate.enter(inp.value)) { const ix = await Gate.index(); if (ix) { setIndex(ix); show(); return; } } err.textContent = "זה לא פותח את האתר. הדביקו את הקישור לדף ששלח אורי בקבוצה."; } catch (e) { err.classList.add("lag"); err.textContent = lag(); const v = inp.value; back().then(() => { if (b.isConnected && inp.value === v) b.click(); }); } finally { b.removeAttribute("aria-busy"); }
    }, "primary");
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); b.click(); } });
    const paste = navigator.clipboard && navigator.clipboard.readText && btn("הדבקה מהלוח", () => { navigator.clipboard.readText().then(t => { inp.value = t || ""; b.click(); }).catch(() => { inp.focus(); err.classList.add("lag"); err.textContent = "לוחצים לחיצה ארוכה בתיבה, ואז הדבקה."; }); });
    paint(h("div", { class: "page lock" }, h("h1", {}, "לימוד ותרגול"), h("p", {}, "האתר פתוח לכיתה. אם פתחתם פעם את היום ומחר מהקישור של הקבוצה, הוא נפתח לבד. אם לא, הדביקו כאן את הקישור, פעם אחת במכשיר הזה."), h("label", { for: "door", class: "strong" }, "הקישור מהקבוצה, או סיסמה"), inp, h("div", { class: "row" }, b, paste), err));
  }

  /* ---------- keyboard, start ---------- */
  document.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || sheet.open || /^(TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const el = main.firstElementChild;
    if (el && el.keys && el.keys(e)) e.preventDefault();
  });
  $("skip").addEventListener("click", e => { e.preventDefault(); main.focus(); });
  addEventListener("storage", e => { if (e.key === Gate.CLASS && !IDX && e.newValue) boot(); });
  let booting = false;
  async function boot() {
    if (booting) return; booting = true;
    for (let told = false; ; told = true) {
      try {
        const ix = await Gate.index();
        if (!ix) { viewLock(""); break; }
        setIndex(ix); await show(true); break;
      } catch (e) { bug(e); if (!told) paint(waiting()); await back(); }
    }
    booting = false;
  }
  Gate.takeLink();
  boot();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
