/* ==========================================================================
   Magazin — the IELTS Magazine, inside Thema as a fifth pill.

   Same seven desks, same behaviour: opening the section costs no model call;
   a desk is written only when it is chosen; today's edition is cached for 24
   hours and served from the server (then this browser) in milliseconds.

   The markup and the class names are the IELTS Magazine's, so
   Thema/css/09-magazin.css gives it the identical look: serif display
   headline, drop cap, letterspaced kicker, wire list and word badge.

   The text itself is written by server.py — the model call must not happen in
   the browser, and the keys must never reach it.
   ========================================================================== */
(function () {
  'use strict';

  var STORE = 'dz-magazin-v1';
  var TIMEOUT_MS = 300000;              /* the server stops itself at 240s */
  var LIFE_MS = 24 * 60 * 60 * 1000;

  /* On GitHub Pages there is no Python, so Thema/index.html names the Magazine
     server in <meta name="magazine-api">. Anywhere server.py serves the page
     itself, the requests stay same-origin. */
  var STATIC_HOST = /(^|\.)github\.io$/i.test(location.hostname);
  var API = (function () {
    if (!STATIC_HOST) return '';
    var meta = document.querySelector('meta[name="magazine-api"]');
    var base = meta ? String(meta.getAttribute('content') || '').trim() : '';
    if (!base) return '';
    return (/^https?:\/\//i.test(base) ? base : 'https://' + base).replace(/\/+$/, '');
  })();

  /* Die vier aktuellen Ressorts lesen nur Drähte der letzten 72 Stunden; die
     drei Forschungsressorts dürfen ältere Arbeiten nutzen und datieren sie. */
  var DESKS = [
    { id: 'philosophie', name: 'Philosophie', kind: 'Forschung', blurb: 'Ein Gedanke, zu Ende gedacht, aus den ältesten Fragen.' },
    { id: 'psychologie', name: 'Psychologie', kind: 'Forschung', blurb: 'Ein Befund, und was er über uns sagt.' },
    { id: 'stoizismus', name: 'Stoizismus', kind: 'Forschung', blurb: 'Ein alter Grundsatz, heute geprüft.' },
    { id: 'finanzen', name: 'Finanzen', kind: 'Aktuell', blurb: 'Die Märkte von heute, mit den Zahlen.' },
    { id: 'geopolitik', name: 'Geopolitik', kind: 'Aktuell', blurb: 'Die Welt heute, und wie die Teile zusammenpassen.' },
    { id: 'technik', name: 'Technik', kind: 'Aktuell', blurb: 'Die Veränderung dieser Woche, und wer sie bezahlt.' },
    { id: 'cyber', name: 'Cyber', kind: 'Aktuell', blurb: 'Die Gefahr von heute, und wer wirklich betroffen ist.' }
  ];

  var byId = {};
  var jobs = {};
  DESKS.forEach(function (desk) {
    byId[desk.id] = desk;
    jobs[desk.id] = { state: 'idle', promise: null, piece: null, error: null };
  });

  var current = DESKS[0].id;
  var config = null;
  var configPromise = null;

  /* ---------- small helpers ---------- */

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function dayLabel() {
    try {
      return new Intl.DateTimeFormat('de-DE', {
        weekday: 'long', day: 'numeric', month: 'long'
      }).format(new Date());
    } catch (error) {
      return new Date().toLocaleDateString('de-DE');
    }
  }

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (error) { return null; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {}
  }

  function mirrorKey(desk) {
    return STORE + ':' + desk;
  }

  function stillFresh(piece) {
    var at = Number(piece && piece.at);
    if (!at) return false;
    var age = Date.now() - at * 1000;
    return age > -600000 && age < LIFE_MS;
  }

  function localPiece(desk) {
    var piece = read(mirrorKey(desk));
    if (!piece || !piece.body || !piece.body.length) return null;
    if (!stillFresh(piece)) {
      try { localStorage.removeItem(mirrorKey(desk)); } catch (error) {}
      return null;
    }
    return piece;
  }

  function spendText(count) {
    if (!count) return 'kein Schlüssel';
    return count === 1 ? '1 Schlüssel' : count + ' Schlüssel';
  }

  function isOpen() {
    var pill = document.querySelector('.pill[data-level="magazin"]');
    return !!pill && pill.classList.contains('active');
  }

  /* ---------- sidebar + page ---------- */

  function renderList() {
    var label = document.getElementById('topicLabel');
    if (label) label.textContent = 'Magazin · Ressorts';

    var box = document.getElementById('topicButtons');
    if (!box) return;
    box.innerHTML = DESKS.map(function (desk) {
      return '<button class="topic-btn' + (desk.id === current ? ' active' : '') +
        '" type="button" data-desk="' + desk.id + '">' + esc(desk.name) + '</button>';
    }).join('');
    paintDots();
  }

  function paintDots() {
    var box = document.getElementById('topicButtons');
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('.topic-btn[data-desk]'), function (button) {
      var job = jobs[button.getAttribute('data-desk')];
      var state = !job ? 'idle' : job.state === 'ready' ? 'ready'
        : job.state === 'loading' ? 'busy'
        : job.state === 'error' ? 'error' : 'idle';
      button.setAttribute('data-mz', state);
    });
  }

  function page(desk) {
    return '<h2 class="mz-title">' + esc(desk.name) + '</h2>' +
      '<p class="lead mz-lead">' + esc(desk.blurb) + '</p>' +
      '<div class="mz" data-topic="' + desk.id + '">' +
        '<div class="mz-bar">' +
          '<span class="mz-day">' + dayLabel() + ' <em class="mz-key-line"></em></span>' +
          '<span class="mz-tools">' +
            '<button class="mz-new" type="button">Jetzt schreiben</button>' +
          '</span>' +
        '</div>' +
        '<div class="mz-status" role="status" aria-live="polite"></div>' +
        '<div class="mz-body"></div>' +
      '</div>';
  }

  /* ---------- the piece ---------- */

  function safeUrl(url) {
    return /^https?:\/\//i.test(String(url || '')) ? esc(url) : '';
  }

  function articleHtml(piece) {
    var pull = piece.pull ? '<p class="mz-pull">' + esc(piece.pull) + '</p>' : '';
    var body = (piece.body || []).map(function (paragraph, index) {
      var out = '<p class="mz-para">' + esc(paragraph) + '</p>';
      return index === 1 ? out + pull : out;
    }).join('');

    /* A quiet wire list, the way a magazine ends a page. */
    var sources = (piece.sources || []).map(function (item) {
      var href = safeUrl(item.url);
      var label = href
        ? '<a href="' + href + '" target="_blank" rel="noopener">' + esc(item.title) + '</a>'
        : esc(item.title);
      var meta = [item.source, item.published].filter(Boolean).map(esc).join(' · ');
      return '<li>' + label + (meta ? '<span class="mz-meta">' + meta + '</span>' : '') + '</li>';
    }).join('');

    var head = sources ? '<div class="mz-src"><h4>Für diesen Text gelesen</h4><ul>' + sources + '</ul></div>' : '';

    var note = piece.note ? '<p class="mz-note">' + esc(piece.note) + '</p>' : '';

    /* Das echte Leitbild der Hauptquelle, direkt unter dem Vorspann. Es ist
       nie ein generiertes Bild und nie ein festes Bild: jede Ausgabe zeigt
       das Titelbild ihrer eigenen Quelle, mit Quellenangabe darunter. */
    /* The alt text describes the picture itself (the source's own caption, or
       a plain credit when the source gives none). The visible caption stays a
       credit, the way a newspaper prints "Foto: dpa": the headline is never
       repeated under a photo it does not explain. */
    var altText = piece.image && (piece.image.alt || '').trim()
      ? piece.image.alt.trim()
      : 'Titelbild' + (piece.image && piece.image.source
          ? ' von ' + piece.image.source : '');
    var credit = piece.image && piece.image.source
      ? 'Foto: ' + piece.image.source
      : '';
    var image = piece.image && safeUrl(piece.image.url)
      ? '<figure class="mz-art">' +
          '<img src="' + safeUrl(piece.image.url) + '" alt="' + esc(altText) +
          '" loading="lazy" referrerpolicy="no-referrer"' +
          ' onerror="this.closest(\'figure\').remove()">' +
          (credit ? '<figcaption><span class="mz-art-src">' +
            esc(credit) + '</span></figcaption>' : '') +
          '</figure>'
      : '';

    /* The count, the level, the model and the key stay in the page for checks;
       the reader never sees them. */
    var data = '<div class="mz-data" hidden' +
      ' data-words="' + Number(piece.words || 0) + '"' +
      ' data-level="A2–B1"' +
      ' data-cached="' + (piece.cached ? '1' : '0') + '"' +
      (piece.model ? ' data-model="' + esc(piece.model) + '"' : '') +
      (piece.key ? ' data-key="' + esc(piece.key) + '"' : '') +
      (piece.source_words ? ' data-source-words="' + Number(piece.source_words) + '"' : '') +
      '></div>';

    var desk = byId[piece.topic];
    return '<article class="mz-article" lang="de">' +
      '<p class="mz-kicker">' +
      esc(desk ? desk.name : '') + (desk ? ' · ' + esc(desk.kind) : '') +
      ' · ' + dayLabel() + '</p>' +
      /* The headline is the play button for the whole article, exactly as a
         story heading is in Verstehen: click it, the body is read aloud and
         the spoken word is highlighted. Click a word in the body to hear it. */
      '<h3 class="mz-head" role="button" tabindex="0" title="Ganzen Text anhören">' +
        esc(piece.headline) + '</h3>' +
      (piece.dek ? '<p class="mz-dek">' + esc(piece.dek) + '</p>' : '') +
      image +
      '<div class="mz-text">' + body + '</div>' +
      note + head + data + '</article>';
  }

  /* ---------- drawing ---------- */

  function paintRoot(root) {
    if (!root) return;
    var topic = root.getAttribute('data-topic');
    var job = jobs[topic];
    var status = root.querySelector('.mz-status');
    var body = root.querySelector('.mz-body');
    var button = root.querySelector('.mz-new');
    var line = root.querySelector('.mz-key-line');
    if (!job || !status || !body) return;

    if (line) line.textContent = '· ' + spendText(config && config.usable);
    root.classList.toggle('is-busy', job.state === 'loading');

    if (button) {
      button.disabled = job.state === 'loading';
      button.textContent = job.state === 'loading' ? 'Schreibt'
        : job.state === 'ready' ? 'Neu schreiben' : 'Jetzt schreiben';
    }

    if (job.state === 'ready' && job.piece) {
      status.className = 'mz-status';
      status.innerHTML = '';
      body.innerHTML = articleHtml(job.piece);
      return;
    }

    if (job.state === 'loading') {
      status.className = 'mz-status is-loading';
      status.innerHTML = '<span class="mz-dot" aria-hidden="true"></span>' +
        'Liest fünf Artikel und schreibt auf A2. Eine Minute, vielleicht zwei.';
      return;
    }

    if (job.state === 'error' && job.error) {
      status.className = 'mz-status is-error';
      status.innerHTML = '<b>Der Text kam nicht.</b> ' + esc(job.error.text) +
        ' <button class="mz-retry" type="button">Noch einmal</button>';
      return;
    }

    status.className = 'mz-status is-queue';
    status.innerHTML = 'Noch nichts geschrieben. Drücke <b>Jetzt schreiben</b>: ' +
      'das Magazin liest zuerst die Quellen des Tages.';
  }

  function draw() {
    var detail = document.getElementById('detail');
    if (!detail) return;
    var desk = byId[current];
    detail.setAttribute('data-magazin', '1');
    detail.innerHTML = page(desk);
    paintRoot(detail.querySelector('.mz'));
  }

  /* ---------- asking the server ---------- */

  function loadConfig() {
    if (configPromise) return configPromise;
    configPromise = fetch(API + '/api/config', { headers: { Accept: 'application/json' } })
      .then(function (response) { return response.json(); })
      .then(function (data) {
        if (data && Array.isArray(data.keys)) config = data;
        return config;
      })
      .catch(function () { return null; });
    return configPromise;
  }

  /* Today's saved edition, if there is one. A disk read on our own server: it
     never calls a model. */
  function peek(desk) {
    return fetch(API + '/api/magazine?topic=' + encodeURIComponent(desk),
                 { headers: { Accept: 'application/json' } })
      .then(function (response) { return response.json(); })
      .then(function (data) {
        if (!data || !data.piece) return null;
        write(mirrorKey(desk), data.piece);
        return data.piece;
      })
      .catch(function () { return null; });
  }

  function ensure(desk, force) {
    var job = jobs[desk];
    if (job.state === 'loading' && job.promise) return job.promise;

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
    job.state = 'loading';
    job.error = null;
    job.controller = controller;
    if (desk === current && isOpen()) draw();
    paintDots();

    job.promise = fetch(API + '/api/magazine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ topic: desk, force: !!force }),
      signal: controller.signal
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok) {
          var failure = new Error(data.error || ('Der Server antwortete mit ' +
            response.status + '.'));
          failure.code = data.code || 'error';
          throw failure;
        }
        return data;
      });
    }).then(function (piece) {
      write(mirrorKey(desk), piece);
      job.state = 'ready';
      job.piece = piece;
      job.error = null;
      if (desk === current && isOpen()) draw();
      paintDots();
      return piece;
    }).catch(function (error) {
      job.error = (error && error.name === 'AbortError')
        ? { code: 'timeout', text: 'Es hat länger als fünf Minuten gedauert, deshalb wurde es gestoppt.' }
        : { code: (error && error.code) || 'error',
            text: (error && error.message) || 'Etwas ist schiefgegangen.' };
      job.state = 'error';
      if (desk === current && isOpen()) draw();
      paintDots();
      return null;
    }).then(function (value) {
      clearTimeout(timer);
      job.promise = null;
      return value;
    });

    return job.promise;
  }

  /* ---------- choosing a desk ---------- */

  function select(desk, autoWrite) {
    if (!byId[desk]) return;
    current = desk;
    var job = jobs[desk];
    renderList();
    draw();

    if (job.state === 'ready' || job.state === 'loading' || job.state === 'error') return;

    /* This browser's copy is drawn immediately, if it is under 24 hours old... */
    var local = localPiece(desk);
    if (local) {
      job.state = 'ready';
      job.piece = local;
      draw();
      paintDots();
    }

    /* ...and the server is asked anyway: it holds the edition every device sees. */
    peek(desk).then(function (piece) {
      if (current !== desk || !isOpen()) return;
      if (piece) {
        job.state = 'ready';
        job.piece = piece;
        draw();
        paintDots();
        return;                        /* the shared 24-hour edition: no model call */
      }
      if (job.state === 'ready') return;  /* server has nothing newer; keep this copy */
      if (autoWrite) {
        ensure(desk, false);
        return;
      }
      draw();
    });
  }

  /* ---------- entry points used by Thema ---------- */

  function open() {
    var detail = document.getElementById('detail');
    if (!detail) return;
    renderList();
    draw();

    if (config) {
      select(current, false);
      return;
    }

    var status = detail.querySelector('.mz-status');
    if (status) {
      status.className = 'mz-status is-loading';
      status.innerHTML = '<span class="mz-dot" aria-hidden="true"></span>Prüfe den Schreibtisch.';
    }

    loadConfig().then(function (data) {
      if (!isOpen()) return;
      if (!data) {
        jobs[current].state = 'error';
        var text = 'Der Magazin-Server läuft nicht. Starte ihn mit python server.py und ' +
          'lade die Seite neu.';
        if (API) {
          text = 'Der Magazin-Server unter ' + API + ' hat nicht geantwortet. Vielleicht ' +
            'wacht er gerade auf; lade die Seite in einer Minute neu.';
        } else if (STATIC_HOST) {
          text = 'Diese Adresse ist ein statischer Host ohne Magazin-Server. Trage die ' +
            'Adresse des Servers in <meta name="magazine-api"> in Thema/index.html ein.';
        }
        jobs[current].error = { code: 'no-server', text: text };
        draw();
        paintDots();
        return;
      }
      select(current, false);
    });
  }

  /* ---------- wiring ---------- */

  document.addEventListener('click', function (event) {
    var deskButton = event.target.closest('#topicButtons .topic-btn[data-desk]');
    if (deskButton && isOpen()) {
      select(deskButton.getAttribute('data-desk'), true);
      return;
    }

    if (!isOpen()) return;

    if (event.target.closest('.mz-new')) {
      if (jobs[current].state === 'loading') return;
      ensure(current, !!jobs[current].piece);
      return;
    }

    if (event.target.closest('.mz-retry')) {
      if (jobs[current].state === 'loading') return;
      ensure(current, true);
    }
  });

  /* The Magazine's own heading size must not leak onto the other levels. This
     runs in the capture phase, before app.js switches the pill, so the scoping
     attribute is gone by the time the next level renders. */
  document.addEventListener('click', function (event) {
    var pill = event.target.closest('.pill[data-level]');
    if (!pill || pill.getAttribute('data-level') === 'magazin') return;
    var box = document.getElementById('detail');
    if (box) box.removeAttribute('data-magazin');
  }, true);

  /* Belt and braces: any other render of #detail also clears it. */
  var detail = document.getElementById('detail');
  if (detail && window.MutationObserver) {
    new MutationObserver(function () {
      if (!isOpen() && detail.hasAttribute('data-magazin')) {
        detail.removeAttribute('data-magazin');
      }
    }).observe(detail, { childList: true });
  }

  window.Magazin = { open: open, renderList: renderList, select: select };
})();
