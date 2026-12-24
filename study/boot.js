/* before the first paint: what the student chose here, "מצב כהה" and "גודל טקסט". Light is the default for everyone, also when the phone is dark. */
(function () {
  var root = document.documentElement, s = {}, m = document.querySelector('meta[name="theme-color"]');
  function read(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  s = read("tzofen-study-v1");
  /* The icon of היום ומחר on an iPhone always opens היום ומחר (Ori, 24.12.2026), and the phone has two ways to bring this page back instead:
     1. It closed the app, and loads its last page again. Every link from היום ומחר carries ?from=, which app.js takes off the address, and stands behind
        a page that was open before it. A load without both, or one that is not a tap on a link, is the phone and not the student.
     2. It kept the app in memory, and shows the page as it was, with no load at all: resume() below.
     What stays: an exam whose clock is running. After a short trip also a class, a practice, an exam, the AI page, an open sheet, and a trip that this
     page itself sent the student on (Gemini, a file that is saved). Everything that was learned is kept and can go on from the first screen.
     Only in the iPhone app: a link to a class that opens in a browser stays where it leads. */
  var app = navigator.standalone === true || (/iPhone|iPad|iPod/.test(navigator.userAgent) && !!window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  var under = /\/tzofen\/[^/]+\/(index\.html)?$/.test(location.pathname), SHORT = 30 * 60e3;
  function clock() { var x = read("tzofen-study-v1").mock; return /^#\/?exam/.test(location.hash) && !!x && x.end > Date.now(); }
  function home(stuck) {
    var t = "dusk"; try { t = localStorage.getItem("tz-theme") || t; } catch (e) {}
    if (t === "auto") t = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    root.style.visibility = "hidden"; root.style.background = { paper: "#ECE8DF", light: "#F2F2F7", dark: "#000000" }[t] || "#1B1F27";   // the colour of the page that comes
    setTimeout(stuck, 9000); location.replace("../");                                                                                     // no network after all: this page, and not an empty one
  }
  if (app && under) {
    var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null, stay = false;
    try { stay = sessionStorage.getItem("tz-stay") === "1"; sessionStorage.removeItem("tz-stay"); } catch (e) {}
    var tapped = /[?&]from=/.test(location.search) && history.length > 1 && !(nav && /^(reload|back_forward)$/.test(nav.type));
    if (!stay && !tapped && !clock() && !/[#&]d=/.test(location.hash) && navigator.onLine !== false) {
      window.TZ_HOME = true; home(function () { try { sessionStorage.setItem("tz-stay", "1"); } catch (e) { return; } location.reload(); }); return;
    }
    var gone = 0, beat = Date.now(), back = 0, wait = 0;
    var resume = function (since) {
      var v = root.dataset.view, away = Date.now() - since, out = window.TZ_OUT || 0, over = /^(home|material|errors|mock)$/.test(v);
      window.TZ_OUT = 0;                                                                                                                  // one tap, one trip
      if (Date.now() - back < 800 || !v || v === "lock" || clock() || navigator.onLine === false) return;
      if (away < SHORT && (!over || document.querySelector("dialog[open]") || (out && since - out < 120e3))) return;
      home(function () { root.style.visibility = root.style.background = ""; });
    };
    document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a"); window.TZ_OUT = a && (a.target === "_blank" || a.hasAttribute("download")) ? Date.now() : 0; }, true);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { gone = Date.now(); return; }
      var since = gone; gone = 0; beat = Date.now(); clearTimeout(wait); if (since) wait = setTimeout(resume, 60, since);
    });
    addEventListener("pageshow", function (e) { if (e.persisted) back = beat = Date.now(); });                    // a swipe back from היום ומחר to here is the student
    setInterval(function () { var t = Date.now(), last = beat; beat = t; if (!document.hidden && !gone && t - last > 6000) resume(last); }, 1000);   // the phone slept and did not say so
  }
  if (s.dark === true) { root.setAttribute("data-theme", "dark"); if (m) m.setAttribute("content", "#201f1c"); }
  if (s.size === 1 || s.size === 2) root.setAttribute("data-size", s.size);
})();
