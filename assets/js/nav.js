/* ==========================================================================
   nav.js — the single navigation component used by every page.

   Usage (place where the nav should render, in the body):
     <script src="../assets/js/nav.js" data-base="../" data-section="thema"></script>

   data-base     relative prefix from the current page to the project root
                 ("./" at the root, "../" inside a section folder).
   data-section  home | thema | vokabular | pattern — marks the active link.

   The markup mirrors the home page navigation exactly, so every page shares
   one implementation, one stylesheet (assets/css/nav.css) and one behaviour.
   ========================================================================== */
(function () {
  'use strict';

  var script = document.currentScript;
  if (!script) return;

  var base = script.getAttribute('data-base');
  if (base === null) {
    // Fallback: derive the project root from this script's own URL.
    var src = script.src || '';
    var marker = src.lastIndexOf('assets/js/nav.js');
    base = marker === -1 ? './' : src.slice(0, marker) || './';
  }

  var section = (script.getAttribute('data-section') || '').toLowerCase();
  if (!section) {
    var parts = window.location.pathname.split('/').filter(Boolean);
    var last = (parts[parts.length - 1] || '').toLowerCase();
    section = last === 'thema' || last === 'vokabular' || last === 'pattern' ? last : 'home';
  }

  var links = [
    { id: 'home', label: 'Home', href: base },
    { id: 'thema', label: 'Thema', href: base + 'Thema/' },
    { id: 'vokabular', label: 'Vokabular', href: base + 'Vokabular/' },
    { id: 'pattern', label: 'Pattern', href: base + 'Pattern/' }
  ];

  var navLinks = links.map(function (link) {
    var active = link.id === section;
    return '<a href="' + link.href + '"' +
      (active ? ' class="active" aria-current="page"' : '') +
      '>' + link.label + '</a>';
  }).join('');

  var html =
    '<nav id="site-nav" aria-label="Main navigation">' +
      '<a class="logo" href="' + base + '" aria-label="lerne Meinungen">' +
        '<span class="logo-main">Meinungen</span>' +
        '<span class="logo-sub">zu lieben</span>' +
      '</a>' +
      '<div class="nav-links">' + navLinks + '</div>' +
      '<button id="themeToggle" class="theme-toggle nav-toggle" type="button"' +
        ' aria-label="Seitenmodus wechseln" title="Seitenmodus wechseln"></button>' +
    '</nav>';

  script.insertAdjacentHTML('beforebegin', html);
})();
