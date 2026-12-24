/* before the first paint: what the student chose here, "מצב כהה" and "גודל טקסט". Light is the default for everyone, also when the phone is dark. */
(function () {
  var root = document.documentElement, s = {}, m = document.querySelector('meta[name="theme-color"]');
  try { s = JSON.parse(localStorage.getItem("tzofen-study-v1")) || {}; } catch (e) {}
  /* An iPhone closes a home screen app in the background and then opens it again on its last page, so the icon of היום ומחר led here (Ori, 24.12.2026).
     The icon always opens היום ומחר. Every link from there carries ?from=, which app.js takes off the address, so a load without it, or one that is not a
     tap on a link, is the phone and not the student. An exam whose clock is running stays open: everything else is kept and can go on from the first screen.
     Only in the iPhone app (navigator.standalone): a link to a class that opens in a browser stays where it leads. */
  var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  var tapped = /[?&]from=/.test(location.search) && !(nav && /^(reload|back_forward)$/.test(nav.type));
  var exam = /^#\/?exam/.test(location.hash) && s.mock && s.mock.end > Date.now();
  if (navigator.standalone === true && !tapped && !exam && !/[#&]d=/.test(location.hash) && navigator.onLine !== false && /\/tzofen\/[^/]+\/(index\.html)?$/.test(location.pathname)) {
    window.TZ_HOME = true; root.style.visibility = "hidden"; root.style.background = "#1B1F27";   // the colour the app starts in, not a flash of this page
    location.replace("../"); return;
  }
  if (s.dark === true) { root.setAttribute("data-theme", "dark"); if (m) m.setAttribute("content", "#201f1c"); }
  if (s.size === 1 || s.size === 2) root.setAttribute("data-size", s.size);
})();
