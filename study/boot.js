/* before the first paint: what the student chose here, "מצב כהה" and "גודל טקסט". Light is the default for everyone, also when the phone is dark. */
(function () {
  var root = document.documentElement, s = {}, m = document.querySelector('meta[name="theme-color"]');
  try { s = JSON.parse(localStorage.getItem("tzofen-study-v1")) || {}; } catch (e) {}
  if (s.dark === true) { root.setAttribute("data-theme", "dark"); if (m) m.setAttribute("content", "#201f1c"); }
  if (s.size === 1 || s.size === 2) root.setAttribute("data-size", s.size);
})();
