/* The part without a page: dates, shuffling, the boxes, picking a round, a session and an exam, unpacking, text runs.
   Everything here is pure and runs under node (tests/core.test.mjs). */
const Core = (() => {
  "use strict";
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  function addDays(iso, n) { const [y, m, d] = iso.split("-").map(Number); return ymd(new Date(y, m - 1, d + n)); }
  function daysBetween(a, b) { return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5); }
  /* day and month; a class from another study year also says the year */
  /* the study year begins in October: a date from before it is said with its year */
  const yearStart = now => (+now.slice(0, 4) - (now.slice(5, 7) < "10")) + "-10-01";
  const dm = (iso, now) => iso.slice(8, 10) + "." + iso.slice(5, 7) + (now && (iso < yearStart(now) || Math.abs(daysBetween(iso, now)) > 300) ? "." + iso.slice(0, 4) : "");
  function shuffle(list, rnd) {
    const a = list.slice(), r = rnd || Math.random;
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* the same text always gives the same order: a quick check keeps its options in place every time the page is opened */
  function seeded(text) {
    let n = 2166136261;
    for (const c of text) n = Math.imul(n ^ c.codePointAt(0), 16777619);
    return () => { n = Math.imul(n ^ n >>> 15, 2246822519) + 374761393 | 0; return ((n ^ n >>> 13) >>> 0) / 4294967296; };
  }

  /* ---- raw deflate (RFC 1951): older iPhones have no DecompressionStream, so there is one path for every phone ---- */
  const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LEX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DIS = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DEX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function inflate(src) {
    let out = new Uint8Array(src.length * 4 + 64), n = 0, pos = 0, hold = 0, have = 0;
    const bits = k => {
      while (have < k) { if (pos >= src.length) throw new Error("inflate: short"); hold |= src[pos++] << have; have += 8; }
      const v = hold & ((1 << k) - 1); hold >>>= k; have -= k; return v;
    };
    const room = k => { if (n + k > out.length) { const o = new Uint8Array(Math.max(out.length * 2, n + k)); o.set(out); out = o; } };
    const tree = lens => {
      const count = new Uint16Array(16), at = new Uint16Array(16), sym = new Uint16Array(lens.length);
      for (const l of lens) count[l]++;
      count[0] = 0;
      for (let i = 1; i < 16; i++) at[i] = at[i - 1] + count[i - 1];
      lens.forEach((l, s) => { if (l) sym[at[l]++] = s; });
      return { count, sym };
    };
    const read = t => {
      let code = 0, first = 0, index = 0;
      for (let l = 1; l < 16; l++) {
        code |= bits(1);
        const c = t.count[l];
        if (code - c < first) return t.sym[index + code - first];
        index += c; first = (first + c) << 1; code <<= 1;
      }
      throw new Error("inflate: code");
    };
    const fixedL = tree([...Array(288).keys()].map(i => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)), fixedD = tree(Array(30).fill(5));
    for (let last = 0; !last;) {
      last = bits(1);
      const type = bits(2);
      if (type === 0) {
        hold = have = 0;
        const len = src[pos] | src[pos + 1] << 8; pos += 4;
        if (pos + len > src.length) throw new Error("inflate: stored");
        room(len); out.set(src.subarray(pos, pos + len), n); n += len; pos += len;
        continue;
      }
      if (type === 3) throw new Error("inflate: type");
      let L = fixedL, D = fixedD;
      if (type === 2) {
        const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = Array(19).fill(0), lens = [];
        for (let i = 0; i < nc; i++) cl[ORD[i]] = bits(3);
        const C = tree(cl);
        while (lens.length < nl + nd) {
          const s = read(C);
          if (s < 16) { lens.push(s); continue; }
          const v = s === 16 ? lens[lens.length - 1] : 0;
          for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r > 0; r--) lens.push(v);
        }
        L = tree(lens.slice(0, nl)); D = tree(lens.slice(nl, nl + nd));
      }
      for (;;) {
        const s = read(L);
        if (s === 256) break;
        room(258);
        if (s < 256) { out[n++] = s; continue; }
        const len = LEN[s - 257] + bits(LEX[s - 257]), ds = read(D), back = DIS[ds] + bits(DEX[ds]);
        if (back > n) throw new Error("inflate: distance");
        for (let i = 0; i < len; i++, n++) out[n] = out[n - back];
      }
    }
    return out.slice(0, n);
  }

  /* ---- a Hebrew line is cut into runs: English terms, formulas and number ranges keep their own left-to-right order ----
     Commas end a run on purpose: in a Hebrew list of English terms the first one stays first. */
  const ATOM = "[A-Za-z0-9(\\u221a][A-Za-z0-9()%.^'\\u221a]*", OP = "[=\\u2261\\u2260\\u2248<>\\u2264\\u2265+*\\u00d7\\u00f7/^&_\\u2212-]";
  const CAND = new RegExp(ATOM + "(?:(?:\\s*" + OP + "\\s*|\\s+)" + ATOM + ")*[+%]*", "g");
  const MATHS = /[=≡≠≈<>≤≥+*×÷^]/;
  function trimRun(t) {
    let a = 0, b = t.length;
    for (;;) {
      const s = t.slice(a, b), open = s.split("(").length, close = s.split(")").length;
      if (/[.'\s]$/.test(s)) b--;
      else if (open > close && s[0] === "(") a++;
      else if (close > open && s[s.length - 1] === ")") b--;
      else if (/^\([^()]*\)$/.test(s)) { a++; b--; }       // brackets around the whole run belong to the Hebrew sentence
      else return [a, b];
    }
  }
  function runs(text) {
    const s = String(text == null ? "" : text), out = [];
    let done = 0;
    const plain = to => { if (to > done) out.push({ t: s.slice(done, to), k: "" }); };
    const push = (from, t, k) => { plain(from); out.push({ t, k }); done = from + t.length; };
    const take = (from, raw) => {
      const [a, b] = trimRun(raw), t = raw.slice(a, b), at = from + a;
      if (!t) return;
      const maths = MATHS.test(t) && /\d|=/.test(t), latin = /[A-Za-z]/.test(t);
      /* "1967 NATO": a number before a word belongs to the Hebrew sentence. "BATNA - Best": a spaced hyphen is a dash, not a minus */
      if (!maths) {
        const num = /^\d[\d.%]*\s+(?=\S)/.exec(t), dash = /\s+-\s+/.exec(t);
        if (dash) { take(at, t.slice(0, dash.index)); take(at + dash.index + dash[0].length, t.slice(dash.index + dash[0].length)); return; }
        if (num) { take(at + num[0].length, t.slice(num[0].length)); return; }
      }
      if (latin && !maths) push(at, t, "en");
      else if (maths || /\d\s*[-\/:]\s*\d/.test(t)) push(at, t, "ltr");
      else if (/^\d/.test(t) && /(^|[\s(=])-$/.test(s.slice(0, at)) && at - 1 >= done) push(at - 1, "-" + t, "ltr");   // a negative number, but not the 5 after a Hebrew prefix and a hyphen
    };
    CAND.lastIndex = 0;
    for (let m; (m = CAND.exec(s));) take(m.index, m[0]);
    plain(s.length);
    return out;
  }

  /* ---- questions: one shape for a class question and a quick check ----
     no[i] is the reason option i is wrong (null for the right one). The lesson keeps the reasons in order without the right option. */
  const reasons = (n, c, list) => Array.from({ length: n }, (_, i) => i === c ? null : list[i < c ? i : i - 1] || "");
  function fromQuiz(L, q) {
    return { ref: L.id + ":" + q.id, icon: q.icon, topic: q.topic, story: q.story, opts: q.opts, c: q.c, key: q.key, why: q.why,
      no: reasons(q.opts.length, q.c, q.wrong), lid: L.id, idea: q.idea };
  }
  function fromCheck(L, x) {
    return { ref: L.id + ":" + x.id, story: x.check.q, opts: x.check.opts, c: x.check.c, why: x.check.why, no: reasons(x.check.opts.length, x.check.c, x.check.no) };
  }
  /* the questions that open a class as a guess: two or three of its own quick checks, one from each part of the class, on the idea its questions
     return to most. A question that only someone who was there can understand waits for its idea, and a class with fewer than two others opens without them */
  const INSIDE = /המרצה|בשיעור|בכיתה|הדוגמ|בדוגמ|הוצג|הקורס|בקורס|בסמסטר|תרגיל|מתרגל|מטלה|טופס|המאמר/;
  function guesses(L) {
    const from = L.ideas.filter(x => !INSIDE.test(x.check.q.replace("לפי המרצה", ""))), n = from.length < 2 ? 0 : L.ideas.length > 7 && from.length > 2 ? 3 : 2;
    const asked = x => L.quiz.filter(q => q.idea === x.id).length, cut = i => Math.floor(from.length * i / n);
    return Array.from({ length: n }, (_, i) => from.slice(cut(i), cut(i + 1))).filter(part => part.length).map(part => part.reduce((a, b) => asked(b) > asked(a) ? b : a));
  }
  /* an attempt keeps its own order of options: order[place on screen] = place in the lesson */
  const order = (q, rnd) => shuffle([...q.opts.keys()], rnd);
  const lidOf = ref => ref.slice(0, ref.lastIndexOf(":"));

  /* ---- the boxes of the National Security trainer (Leitner) ----
     0 not seen, 1 missed, 2 learning, 3 and 4 known. A miss goes to 1; a right answer goes up one, a first right answer goes to 2.
     Back after: missed today, learning tomorrow, then 3 and 6 days. */
  const GAP = [0, 0, 1, 3, 6], LAST = 3;
  const box = p => p && p.b >= 1 && p.b <= 4 ? p.b : 0;
  const grade = (p, ok, now) => ({ b: ok ? (box(p) === 0 ? 2 : Math.min(4, box(p) + 1)) : 1, r: (p && p.r || 0) + (ok ? 1 : 0), w: (p && p.w || 0) + (ok ? 0 : 1), t: now });
  const guessed = (p, now) => ({ ...p, b: Math.min(box(p), 2), t: now });
  const dayStart = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const dayAfter = (t, n) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
  /* With an exam ahead the gap of what is known follows the time left at the last answer: about 30 percent of a week, about 7 percent of a year,
     in between by the logarithm. Box 3 waits half of it, box 4 all of it. What is known and was answered right in the last days before the exam is done,
     so every other question comes back once in those days, the weak and the old first (session), and nothing is put off past the exam.
     The saved progress keeps its shape: the gap is worked out from it each time. */
  const share = left => .3 - .225 * Math.min(1, Math.max(0, Math.log(left / 7) / Math.log(365 / 7)));
  function gap(p, exam) {
    const b = box(p), left = exam ? daysBetween(ymd(new Date(p.t)), exam) : 0;
    if (b < 3 || left <= 0) return GAP[b];
    return left <= LAST ? left + 1 : Math.min(left - 1, Math.max(2, Math.round(left * share(left) / (b === 3 ? 2 : 1))));
  }
  const ahead = (exam, now) => exam && exam >= ymd(new Date(now)) ? exam : "";      // an exam that has passed changes nothing any more
  const lastDays = (exam, now) => !!ahead(exam, now) && daysBetween(ymd(new Date(now)), exam) <= LAST;
  const isDue = (p, now, exam) => box(p) > 0 && now >= dayAfter(p.t, gap(p, ahead(exam, now)));
  const byNeed = prog => (a, b) => box(prog[a]) - box(prog[b]) || (prog[a] ? prog[a].t : 0) - (prog[b] ? prog[b].t : 0);
  /* a round: what was missed, then what was never seen, then the lowest boxes with the oldest answers */
  function round(refs, prog, n, rnd) {
    const g = [[], [], []];
    for (const r of shuffle(refs, rnd)) g[box(prog[r]) === 1 ? 0 : box(prog[r]) === 0 ? 1 : 2].push(r);
    return g[0].concat(g[1], g[2].sort(byNeed(prog))).slice(0, n);
  }
  /* one question from every class before any class gives a second one */
  function spread(refs, n, rnd) {
    const by = {};
    for (const r of shuffle(refs, rnd)) (by[lidOf(r)] = by[lidOf(r)] || []).push(r);
    const lanes = shuffle(Object.values(by), rnd), out = [];
    for (let i = 0; out.length < Math.min(n, refs.length); i++) for (const l of lanes) if (l[i] && out.length < n) out.push(l[i]);
    return shuffle(out, rnd);
  }

  /* ---- the session of the day: review, new material, a mix. rows = the classes of the chosen courses, next = the class to learn now,
     exams = {course: date}. The mix is ideas of one course together; other courses come only after it, two questions at most ---- */
  function session(rows, prog, next, learned, now, rnd, exams) {
    const all = rows.reduce((a, x) => a.concat(x.q.map(q => x.id + ":" + q)), []), taken = new Set();
    const take = l => { l.forEach(r => taken.add(r)); return l; };
    const of = {}; for (const x of rows) of[x.id] = x.course;
    const exam = r => (exams || {})[of[lidOf(r)]], ends = r => lastDays(exam(r), now);
    const due = take(all.filter(r => isDue(prog[r], now, exam(r))).sort((a, b) => ends(b) - ends(a) || byNeed(prog)(a, b)).slice(0, 12));
    const fresh = next ? take(next.q.map(q => next.id + ":" + q).filter(r => !box(prog[r]) && !taken.has(r)).slice(0, 6)) : [];
    const open = new Set(rows.filter(x => learned(x.id) || x.q.some(q => box(prog[x.id + ":" + q]))).map(x => x.id));
    const by = {}; for (const r of all) if (!taken.has(r) && open.has(lidOf(r)) && box(prog[r]) !== 1) (by[of[lidOf(r)]] = by[of[lidOf(r)]] || []).push(r);
    const some = (pool, n) => {       // half never seen, half the oldest of what is known, and the rest from whatever is left
      const unseen = spread(pool.filter(r => !box(prog[r])), pool.length, rnd), older = pool.filter(r => box(prog[r]) >= 2).sort((a, b) => prog[a].t - prog[b].t), k = n / 2;
      return shuffle(unseen.slice(0, k).concat(older.slice(0, k), unseen.slice(k), older.slice(k)).slice(0, n), rnd);
    };
    /* the course of the new class, unless another one has more to mix */
    const size = k => Math.min(4, by[k].length), first = shuffle(Object.keys(by), rnd).sort((a, b) => size(b) - size(a) || (next ? (b === next.course) - (a === next.course) : 0))[0];
    const others = Object.keys(by).filter(k => k !== first).reduce((a, k) => a.concat(by[k]), []);
    const mix = first === undefined ? [] : some(by[first], others.length ? 4 : 6), rest = some(others, Math.min(2, mix.length));
    const ideas = next ? next.ideas : 0, questions = due.length + fresh.length + mix.length + rest.length;
    return { due, last: due.filter(ends).length, next: next || null, fresh, mix, rest, minutes: Math.max(5, Math.round((ideas + questions * .75) / 5) * 5) };
  }

  /* ---- where a term stands in a line: "גישה מדינתית" is also "הגישה המדינתית". Letters may come before a word, and up to two after a long last word ---- */
  function term(line, name) {
    if (!name) return null;
    const words = name.trim().split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), end = words[words.length - 1].length > 3 ? "[א-ת]{0,2}" : "";
    const m = new RegExp("(^|[^א-ת\\w])([א-ת]{0,3}" + words.join("[\\s-]+ה?") + end + ")(?![א-ת\\w])").exec(line);
    return m && { from: m.index + m[1].length, to: m.index + m[0].length };
  }

  /* ---- when a course meets next, from its class dates [[date, start]...], and what comes first: a class or an exam ---- */
  const nextClass = (dates, day, hm) => (dates || []).find(d => d[0] + d[1] > day + hm) || null;
  function nearest(course, dates, day, hm) {
    const c = nextClass(dates, day, hm), e = course.exam && course.exam[0] >= day ? course.exam[0] : "";
    return [c && c[0] + c[1], e].filter(Boolean).sort()[0] || "9999";
  }
  /* the student's own courses, as saved by the settings of the class page */
  function takes(st, course) {
    if (!st) return true;
    if (course === "biblio") return st.biblio !== "none";
    return !(st.off || []).includes(course);
  }

  /* ---- one file out of a ZIP, by its name: bytes. Only what our own ZIP has: no ZIP64, no password, stored or deflated ---- */
  function unzip(z) {
    const v = new DataView(z.buffer, z.byteOffset, z.byteLength), dec = new TextDecoder(), at = {};
    let e = z.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("unzip: end");
    for (let i = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); i; i--) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error("unzip: list");
      const n = v.getUint16(p + 28, true);
      at[dec.decode(z.subarray(p + 46, p + 46 + n))] = { how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), from: v.getUint32(p + 42, true) };
      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return name => {
      const f = Object.prototype.hasOwnProperty.call(at, name) && at[name]; if (!f) throw new Error("unzip: no " + name);
      const s = f.from + 30 + v.getUint16(f.from + 26, true) + v.getUint16(f.from + 28, true), raw = z.subarray(s, s + f.size);
      return f.how ? inflate(raw) : raw;
    };
  }

  return { ymd, addDays, daysBetween, dm, shuffle, seeded, inflate, unzip, runs, fromQuiz, fromCheck, guesses, order, lidOf, box, grade, guessed, dayStart, gap, isDue, round, spread, session, nextClass, nearest, takes, term };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Core;
