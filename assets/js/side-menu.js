/* ==========================================================================
   side-menu.js — the shared IELTS menu behaviour for every page.

   Desktop (above 880px): the sidebar is always open and the toggle is hidden,
   exactly as in IELTS.

   Phone / small tablet (880px and below): the round toggle in the card head
   opens and closes the list. The list slides down inside the card — it is the
   sidebar itself, in place, at the same geometry, not a sheet appearing from
   nowhere.

   Pages only supply `.main > .topic-shell > aside.topic-list` (or
   `.pattern-list`) with a label and their button container; the head, the
   toggle and the sliding body are built here when they are missing, so Thema,
   Vokabular and Pattern all end up with the same menu.
   ========================================================================== */
(function () {
  'use strict';

  var MQ = window.matchMedia ? window.matchMedia('(max-width:880px)') : { matches: false };
  var DURATION = 360;

  var shell = document.querySelector('.main > .topic-shell') || document.querySelector('.topic-shell');
  if (!shell) return;

  var side = null;
  var children = shell.children;
  for (var i = 0; i < children.length; i++) {
    var el = children[i];
    if (el.tagName === 'ASIDE' && /(^|\s)(topic-list|pattern-list)(\s|$)/.test(el.className)) {
      side = el;
      break;
    }
  }
  if (!side) return;

  /* Remove the old phone sheet controls: the head toggle replaces them. */
  Array.prototype.slice.call(side.querySelectorAll('.mobile-topic-close')).forEach(function (node) {
    node.remove();
  });
  Array.prototype.slice.call(shell.children).forEach(function (node) {
    if (node.classList && node.classList.contains('mobile-topic-pill')) node.remove();
  });

  /* ---------- build the head (label + toggle) when the page has none ---------- */

  var head = side.querySelector(':scope > .side-head');
  if (!head) {
    var label = side.querySelector('.side-label, .topic-label, .pattern-label');
    if (!label) {
      label = document.createElement('div');
      label.className = 'side-label';
      side.insertBefore(label, side.firstChild);
    }
    label.classList.add('side-label');

    head = document.createElement('div');
    head.className = 'side-head';

    var toggleButton = document.createElement('button');
    toggleButton.className = 'side-toggle';
    toggleButton.type = 'button';
    toggleButton.setAttribute('aria-expanded', 'true');
    toggleButton.textContent = '\u00d7';

    head.appendChild(label);
    head.appendChild(toggleButton);
    side.insertBefore(head, side.firstChild);
  }

  /* ---------- wrap the list in the sliding body ---------- */

  var body = side.querySelector(':scope > .side-body');
  if (!body) {
    body = document.createElement('div');
    body.className = 'side-body';
    Array.prototype.slice.call(side.children).forEach(function (node) {
      if (node !== head) body.appendChild(node);
    });
    side.appendChild(body);
  }
  if (!body.id) body.id = 'sideBody';

  var toggle = head.querySelector('.side-toggle');
  if (!toggle) return;
  if (!toggle.id) toggle.id = 'sideToggle';
  toggle.setAttribute('aria-controls', body.id);

  /* ---------- state ---------- */

  var timer = null;
  var lastInteraction = 0;   /* a breakpoint change must not undo a fresh tap */

  function paint(open) {
    side.classList.toggle('menu-closed', !open);
    shell.classList.toggle('mobile-topics-collapsed', !open);
    body.classList.toggle('is-open', open);
    toggle.textContent = open ? '\u00d7' : '\u2630';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Themen schließen' : 'Themen öffnen');
    toggle.setAttribute('title', open ? 'Themen schließen' : 'Themen öffnen');
  }

  function withoutTransition(work) {
    var previous = body.style.transition;
    body.style.transition = 'none';
    work();
    void body.offsetHeight;
    body.style.transition = previous;
  }

  function open(animate) {
    paint(true);
    clearTimeout(timer);

    if (!MQ.matches) {                       /* the stacked layout is not in use */
      body.style.height = '';
      body.style.opacity = '';
      return;
    }

    if (!animate) {
      body.style.height = 'auto';
      body.style.opacity = '1';
      return;
    }

    var target = body.scrollHeight;
    withoutTransition(function () { body.style.height = '0px'; });
    requestAnimationFrame(function () {
      body.style.height = target + 'px';
      body.style.opacity = '1';
      timer = setTimeout(function () {
        body.style.height = 'auto';          /* nothing is clipped afterwards */
      }, DURATION);
    });
  }

  function close(animate) {
    paint(false);
    clearTimeout(timer);

    if (!MQ.matches) {
      body.style.height = '';
      body.style.opacity = '';
      return;
    }

    if (!animate) {
      body.style.height = '0px';
      body.style.opacity = '0';
      return;
    }

    var start = body.getBoundingClientRect().height;
    withoutTransition(function () { body.style.height = start + 'px'; });
    requestAnimationFrame(function () {
      body.style.height = '0px';
      body.style.opacity = '0';
    });
  }

  function isOpen() {
    return !side.classList.contains('menu-closed');
  }

  toggle.addEventListener('click', function () {
    lastInteraction = Date.now();
    if (isOpen()) close(true);
    else open(true);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && MQ.matches && isOpen()) close(true);
  });

  /* The moment the slide ends the height becomes auto again, so a list that
     grows later (a new level, a longer chapter) is never clipped. */
  body.addEventListener('transitionend', function (event) {
    if (event.propertyName === 'height' && MQ.matches && isOpen()) {
      body.style.height = 'auto';
    }
  });

  /* Crossing the breakpoint re-applies the right state, after the layout is in
     place, so a rotation never leaves the list half open. */
  function apply() {
    if (MQ.matches) close(false);
    else open(false);
  }

  function onBreakpointChange() {
    if (Date.now() - lastInteraction < 700) return;
    apply();
  }

  if (MQ.addEventListener) MQ.addEventListener('change', onBreakpointChange);
  else if (MQ.addListener) MQ.addListener(onBreakpointChange);

  /* Other screens (Lesen, for example) open the menu for the reader on a phone. */
  window.SideMenu = {
    open: function () { open(true); },
    close: function () { close(true); },
    isOpen: isOpen
  };

  /* Pages that used the old sheet still call this (Vokabular collapses the list
     on a phone and restores it above the breakpoint): route it to this menu. */
  window.toggleMobileTopics = function (shouldOpen) {
    if (shouldOpen) open(true);
    else close(true);
  };

  apply();
})();
