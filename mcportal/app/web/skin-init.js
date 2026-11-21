"use strict";
// Skins (M20): runs in <head> before the page paints, so the chosen look never flashes.
// The choice belongs to this device (every child picks their own); the server stores nothing.
(function () {
  var s = null;
  try { s = localStorage.getItem("portal-skin"); } catch (e) { /* private mode: default skin */ }
  document.documentElement.dataset.skin = s === "mocha" ? "mocha" : "wiese";
})();
