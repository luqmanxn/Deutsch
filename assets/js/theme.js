/* ==========================================================================
   theme.js — one light/dark mode for the whole platform.

   The button lives inside the shared navigation (injected by nav.js) and is
   icon-only. This file is loaded last, after the page scripts, so it:
     1. replaces the button with a clone — this drops the per-page click
        handlers that each page used to attach to its own #themeToggle;
     2. draws the current icon (sun in dark mode, moon in light mode);
     3. writes every legacy storage key the page scripts read, so all pages
        start in the same mode.

   Theme state is the body.light class, which every page already styles.
   ========================================================================== */
(function () {
  'use strict';

  /* One canonical key, plus the legacy keys the page scripts still read. */
  var CANONICAL = 'site-theme';
  var KEYS = [CANONICAL, 'theme', 'thema-theme', 'germanPatternTheme'];

  var SUN =
    '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="4.2"></circle>' +
      '<path d="M12 2.2v2.3M12 19.5v2.3M2.2 12h2.3M19.5 12h2.3' +
        'M5 5l1.6 1.6M17.4 17.4L19 19M19 5l-1.6 1.6M6.6 17.4L5 19"></path>' +
    '</svg>';

  var MOON =
    '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M20.5 14.4A8.6 8.6 0 0 1 9.6 3.5a8.6 8.6 0 1 0 10.9 10.9Z"></path>' +
    '</svg>';

  function isLight() {
    return document.body.classList.contains('light');
  }

  function save() {
    var value = isLight() ? 'light' : 'dark';
    for (var i = 0; i < KEYS.length; i++) {
      try { localStorage.setItem(KEYS[i], value); } catch (e) { /* private mode */ }
    }
  }

  /* The stored mode, read from the canonical key first and then from the
     legacy keys, so every page opens in the mode the visitor last chose. */
  function stored() {
    for (var i = 0; i < KEYS.length; i++) {
      var value = null;
      try { value = localStorage.getItem(KEYS[i]); } catch (e) { /* private mode */ }
      if (value === 'light' || value === 'dark') return value;
    }
    return null;
  }

  function init() {
    var current = document.getElementById('themeToggle');
    if (!current) return;

    /* Replacing the node removes listeners attached by the page scripts. */
    var button = current.cloneNode(false);
    button.className = 'theme-toggle nav-toggle';
    button.type = 'button';
    current.parentNode.replaceChild(button, current);

    function paint() {
      var light = isLight();
      button.innerHTML = light ? MOON : SUN;
      button.setAttribute('aria-pressed', light ? 'true' : 'false');
      button.setAttribute('aria-label', light ? 'Dunkles Design aktivieren' : 'Helles Design aktivieren');
      button.setAttribute('title', light ? 'Dunkles Design' : 'Helles Design');

      /* mobile browser chrome / status bar follows the page mode */
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', light ? '#f4f6f9' : '#08090c');
    }

    /* Capture on the document, before any page handler can run, and stop the
       event: pages still bind their own click handlers to the toggle, and two
       handlers flipping the class cancel each other out. */
    document.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== document) {
        if (target.classList && target.classList.contains('nav-toggle')) {
          event.preventDefault();
          event.stopPropagation();
          document.body.classList.toggle('light', !isLight());
          save();
          paint();
          return;
        }
        target = target.parentNode;
      }
    }, true);

    /* Adopt the saved mode (a page script may have applied its own legacy
       key), then align every key and the icon with it. */
    var saved = stored();
    if (saved) document.body.classList.toggle('light', saved === 'light');
    save();
    paint();

    /* A page script may change the mode on its own later; keep the icon and
       the stored keys in step with whatever the body actually says. */
    if (window.MutationObserver) {
      new MutationObserver(function () { save(); paint(); })
        .observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
