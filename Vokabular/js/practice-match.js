/* Match the words — retrieval practice with spaced repetition.

   The exercise follows the same loop a language teacher uses:
     1. retrieve   the learner picks the German word, then its English meaning
     2. feedback   a wrong answer is corrected at once, a second miss reveals it
     3. grade      every answer moves the word along a 0–5 strength ladder
     4. repeat     weak and due words come back first in the next round
   Progress is stored per category, so mastery survives reloads. */
(function () {
  const ROUND_SIZE = 6;
  const STORE_KEY = 'vokabular_match_memory_v5';
  const LEGACY_KEY = 'deutsch_vocab_practice_memory_v4';
  const SECURE_LEVEL = 4;                       // 4–5 = "sicher" (mastered)
  const DUE_AFTER = [0, 0, 3600e3, 864e5, 3 * 864e5, 7 * 864e5]; // ms per level

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  const norm = v => clean(v).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9äöüß]+/gi, ' ').replace(/\s+/g, ' ').trim();

  /* ---------- vocabulary bank -------------------------------------------- */
  /* The bank is read from the lesson markup the page already renders, so the
     exercise always practises exactly what the category shows. */

  /* Cards must test meaning, not recognition of a shared word: "mit – mit wem"
     or "der Volleyball – volleyball" give the answer away. */
  const ARTICLES = new Set(['der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'eines', 'the', 'a', 'an']);
  function contentWords(value) {
    return norm(value).split(' ').filter(t => t.length > 2 && !ARTICLES.has(t));
  }
  function givesAnswerAway(de, en) {
    const a = new Set(contentWords(de));
    return contentWords(en).some(t => a.has(t));
  }

  function addPair(list, de, en, sentence = '', translation = '') {
    de = clean(de); en = clean(en); sentence = clean(sentence); translation = clean(translation);
    if (!de || !en || de.length > 120 || en.length > 180) return;
    if ((en.match(/,/g) || []).length >= 2) return;   // lists ("Monday, Tuesday, …") are not meanings
    if (givesAnswerAway(de, en)) return;
    if (/^(word|meaning|example|compound word|infinitiv|partizip ii|perfekt|verb forms|example sentence|audio)$/i.test(de)) return;
    if (/\+|wo\(r\)|→/.test(de) || /\+|wo\(r\)|→/.test(en)) return;
    list.push({de, en, sentence, translation, key: (de + '|' + en).toLowerCase()});
  }
  function addRows(list, rows) {
    (rows || []).forEach(r => {
      if (Array.isArray(r)) addPair(list, r[0], r[1], r[2], r[3]);
      else if (r && typeof r === 'object') addPair(list, r.german, r.english, r.sentence, r.translation || r.explanation || '');
    });
  }
  /* Reference tables (Preposition | Question, Type | Structure …) describe
     grammar, not meaning, so they never feed the exercise. */
  const GLOSS_HEAD = /^(word|deutsch|german|ausdruck|phrase|verb|noun|adjective|adverb|wort)\b/i;
  function isGlossTable(table) {
    const head = table.querySelector('thead tr');
    if (!head) return true;
    const cells = [...head.children].map(c => clean(c.textContent));
    if (cells.length < 2) return true;
    return GLOSS_HEAD.test(cells[0]) && /^(meaning|english|bedeutung|translation|übersetzung)/i.test(cells[1]);
  }

  function addHtml(list, html) {
    if (!html) return;
    const w = document.createElement('div');
    w.innerHTML = html;
    w.querySelectorAll('table').forEach(table => {
      if (!isGlossTable(table)) return;
      table.querySelectorAll('tbody tr').forEach(tr => {
        const td = tr.querySelectorAll('td');
        if (td.length < 2) return;
        const parts = (td[2]?.innerText || '').split(/\n+/).map(clean).filter(Boolean);
        addPair(list, td[0]?.innerText, td[1]?.innerText, parts[0] || '', parts.slice(1).join(' '));
      });
    });
    w.querySelectorAll('.vocab-item').forEach(x => addPair(list, x.querySelector('.vocab-de')?.innerText, x.querySelector('.vocab-en')?.innerText));
    w.querySelectorAll('.comparison-item').forEach(x => addPair(list, x.querySelector('strong')?.innerText, x.querySelector('span')?.innerText));
    w.querySelectorAll('.verb-rowbox').forEach(x => addPair(list, x.querySelector('.verb-forms .verb-form')?.innerText, x.querySelector('.verb-meaning')?.innerText, x.querySelector('.verb-example-de')?.innerText, x.querySelector('.verb-example-en')?.innerText));
  }
  function dedupe(a) {
    const seen = new Set();
    return a.filter(x => seen.has(x.key) ? false : (seen.add(x.key), true));
  }
  function collectNormal(category) {
    const list = [];
    const topics = VOCAB_DATA?.[category]?.topics || [];
    topics.forEach(t => {
      addHtml(list, t.html);
      const w = document.createElement('div');
      w.innerHTML = t.html || '';
      w.querySelectorAll('.goethe-a1a2-host').forEach(h => addRows(list, GOETHE_A1A2?.[category]?.[h.dataset.topic]));
      w.querySelectorAll('.basic-noun-host').forEach(h => addRows(list, BASIC_NOUN_ROWS?.[h.dataset.title]));
      w.querySelectorAll('.other-cinema-host').forEach(h => addRows(list, IMPORTED_VOCAB?.[h.dataset.otherKey]));
      if (w.querySelector('.pronoun-noun-host,.source-pronoun-host')) addRows(list, SOURCE_PRONOUN_CONNECTOR_ROWS);
      if (w.querySelector('.source-adverb-host')) addRows(list, SOURCE_ADVERB_OTHER_ROWS);
    });
    if (category === 'nouns') {
      addRows(list, SOURCE_PRONOUN_CONNECTOR_ROWS);
      addRows(list, IMPORTED_VOCAB?.connectors);
      Object.values(BASIC_NOUN_ROWS || {}).forEach(r => addRows(list, r));
      Object.values(GOETHE_A1A2?.nouns || {}).forEach(r => addRows(list, r));
    }
    if (category === 'adjectives') Object.values(GOETHE_A1A2?.adjectives || {}).forEach(r => addRows(list, r));
    if (category === 'other') {
      addRows(list, SOURCE_ADVERB_OTHER_ROWS);
      Object.values(GOETHE_A1A2?.other || {}).forEach(r => addRows(list, r));
    }
    if (category === 'verbs') {
      Object.values(GOETHE_A1A2?.verbs || {}).forEach(r => addRows(list, r));
      (VERB_PATTERN_TOPICS || []).forEach(t => addHtml(list, t.html));
    }
    return list;
  }

  const B1_EN_FIXES = {
    'das EG, OG, UG': 'ground floor / upper floor / basement',
    'der Lkw, -s': 'truck',
    'der Pkw, -s': 'passenger car',
    'vgl.': 'compare / see',
    'die Band': 'band',
    'der Hamburger': 'hamburger',
    'der Türke': 'Turkish man',
    'die Türkin': 'Turkish woman',
    '1 cm = ein Zentimeter': 'centimeter',
    'der/die/das erste': 'first',
    'die Bewerbung': 'application / job application',
    'die Hausfrau/der Hausmann': 'housewife / househusband',
    'der Hinweis': 'hint / notice',
    'die See die Nord-/Ostsee': 'sea / North Sea / Baltic Sea',
    'raus/raus-': 'out / out-',
    'lange': 'for a long time',
    'Lange': 'long / for a long time',
    'der Tote': 'dead person / deceased person',
    'das/der (Schlag-)Obers (A)': 'whipped cream',
    'der/das (Schlag-)Obers (A)': 'whipped cream',
    'das/der Zvieri/Znüni': 'snack',
    'das/der Zvieri/Znüni, -s': 'snack',
    'das/der Zvieri/Znüni, -s (CH)': 'snack',
    'die Band, -s': 'band',
    'der/das Comic': 'comic book / comic',
    'der User': 'user',
    'die Datei': 'file',
    'das Menü': 'menu',
    'die Straßenbahn': 'tram / streetcar',
    'das Tram': 'tram',
    'der Reis': 'rice',
    'die Speisekarte': 'menu'
  };
  const b1Topics = () => (B1_DATA?.topics || []);
  function b1Meaning(row) {
    return clean(row?.en || B1_EN_FIXES[clean(row?.de || '')] || '');
  }
  function b1Bank(category) {
    const key = String(category).startsWith('b1:') ? String(category).slice(3) : ((b1Topics()[0] || {}).key || '');
    const topic = b1Topics().find(t => t.key === key);
    const list = [];
    (topic?.rows || []).forEach(r => {
      const de = clean(r.de), en = b1Meaning(r);
      if (!de || !en) return;
      list.push({de, en, sentence: clean(r.sentence), translation: clean(r.translation), key: (de + '|' + en).toLowerCase()});
    });
    return dedupe(list).filter(x => x.en.length <= MAX_GLOSS);
  }
  const BANK_CACHE = new Map();
  function bank(category) {
    if (BANK_CACHE.has(category)) return BANK_CACHE.get(category);
    if (String(category).startsWith('b1:')) {
      const b1 = b1Bank(category);
      BANK_CACHE.set(category, b1);
      return b1;
    }
    const list = [];
    if (category === 'similar') addRows(list, SIMILAR_DATA || []);
    else if (category === 'cinema') addRows(list, CINEMA_DATA || []);
    else if (category === 'komposita') Object.values(KOMPOSITA_DATA || {}).flat().forEach(r => addPair(list, r?.[0], r?.[2], r?.[3], KOMPOSITA_TRANSLATIONS?.[r?.[3]] || ''));
    else if (category === 'endings') Object.values(ENDINGS_DATA || {}).forEach(s => (s?.rows || []).forEach(r => addPair(list, r?.[1], r?.[2], r?.[3], r?.[4])));
    else list.push(...collectNormal(category));
    const result = dedupe(list).filter(x => clean(x.de) && clean(x.en) && clean(x.en).length <= MAX_GLOSS);
    BANK_CACHE.set(category, result);
    return result;
  }

  /* A dictionary gloss longer than this cannot be scanned on a card, so those
     entries stay in the tables and are left out of the matching rounds. */
  const MAX_GLOSS = 46;

  /* A pair whose two sides read the same (die Band – band) is not a test of
     meaning, so it is never used as a card. */
  const isTrivial = x => norm(x.de) === norm(x.en);

  /* ---------- memory (spaced repetition) ---------------------------------- */

  let store = readStore();
  function readStore() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (_) { return {}; }
  }
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (_) { /* private mode */ }
  }
  function memory(category) {
    if (!store[category]) {
      store[category] = {words: {}, recent: [], rounds: 0};
      /* Carry the old "missed" counts over so a returning learner keeps their
         weak words instead of starting from zero. */
      try {
        const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || '{}')?.[category]?.missed || {};
        Object.keys(legacy).forEach(k => { store[category].words[k] = {l: 0, ok: 0, bad: legacy[k] || 1, t: 0}; });
      } catch (_) { }
      saveStore();
    }
    return store[category];
  }
  function recordOf(mem, key) {
    return mem.words[key] || (mem.words[key] = {l: 0, ok: 0, bad: 0, t: 0});
  }
  function isDue(rec, now) {
    return !rec.t || now - rec.t >= DUE_AFTER[Math.min(rec.l, 5)];
  }

  /* Selection: missed and shaky words first, then words never seen, then the
     ones whose review interval has come round. Words from the last two rounds
     are held back so a session keeps moving. */
  /* A word that has already been asked in this category does not come back
     until every other word of the category has had its turn. The cycle is kept
     per category for the visit, and only restarts when the pool is empty. */
  const askedThisCycle = new Map();

  function pickPairs(category, keys) {
    const rows = bank(category).filter(x => !isTrivial(x));
    if (keys && keys.length) {
      const wanted = keys.map(k => rows.find(x => x.key === k)).filter(Boolean);
      if (wanted.length) return wanted.slice(0, ROUND_SIZE);
    }
    const mem = memory(category);
    const now = Date.now();
    let asked = askedThisCycle.get(category);
    if (!asked) { asked = new Set(); askedThisCycle.set(category, asked); }
    let pool = rows.filter(x => !asked.has(x.key));
    if (!pool.length) {                 /* every word had a turn: start again */
      asked.clear();
      pool = rows.slice();
    }
    const recent = new Set((mem.recent || []).slice(-ROUND_SIZE * 2));
    const scored = pool.map(x => {
      const rec = mem.words[x.key];
      let score;
      if (!rec || (!rec.ok && !rec.bad)) score = 62 + Math.random() * 10;
      else if (rec.l < 2) score = 100 + Math.min(rec.bad, 8) * 4 + Math.random() * 8;
      else if (isDue(rec, now)) score = 46 - rec.l * 5 + Math.random() * 6;
      else score = 8 - rec.l + Math.random() * 2;
      if (recent.has(x.key)) score -= 70;
      return {x, score};
    }).sort((a, b) => b.score - a.score);

    const pick = [], usedDe = new Set(), usedEn = new Set();
    for (const {x} of scored) {
      if (pick.length >= ROUND_SIZE) break;
      const de = norm(x.de), en = norm(x.en);
      if (usedDe.has(de) || usedEn.has(en)) continue;
      pick.push(x); usedDe.add(de); usedEn.add(en);
    }
    pick.forEach(x => asked.add(x.key));
    return pick;
  }

  /* A word solved only after hints does not climb the ladder — the wrong
     clicks already pulled it back. */
  function grade(category, pair, correct, assisted) {
    const mem = memory(category);
    const rec = recordOf(mem, pair.key);
    rec.t = Date.now();
    if (correct) {
      rec.ok = (rec.ok || 0) + 1;
      if (!assisted) rec.l = Math.min(5, (rec.l || 0) + 1);
    } else {
      rec.bad = (rec.bad || 0) + 1;
      rec.l = Math.max(0, (rec.l || 0) - 1);
    }
    saveStore();
  }

  function mastery(category) {
    const rows = bank(category).filter(x => !isTrivial(x));
    const mem = memory(category);
    let secure = 0, started = 0;
    rows.forEach(x => {
      const rec = mem.words[x.key];
      if (!rec || (!rec.ok && !rec.bad)) return;
      started++;
      if ((rec.l || 0) >= SECURE_LEVEL) secure++;
    });
    return {total: rows.length, started, secure, pct: rows.length ? Math.round(secure / rows.length * 100) : 0};
  }

  /* ---------- round state -------------------------------------------------- */

  let round = null;
  let soundOn = false;   // off by default; the speaker button turns it on
  const speak = text => { if (soundOn) playGerman(text); };

  function startRound(category, opts) {
    const pairs = pickPairs(category, opts?.keys);
    const prevRoundNo = round ? (round.no || 1) : 0;
    const roundNo = opts?.roundNo != null ? opts.roundNo : prevRoundNo + 1;
    const order = pairs.map((p, i) => ({...p, id: i}));
    round = {
      category,
      no: roundNo,
      leftIsGerman: !(roundNo % 2 === 0),
      order,
      matched: new Set(),
      selected: null,
      misses: new Map(),        // id -> wrong english clicks
      firstTry: new Set(),      // ids solved without a wrong click
      busy: false,
      started: Date.now(),
      de: shuffle(order),
      en: shuffle(order)
    };
    if (round.leftIsGerman) { round.left = round.de; round.right = round.en; }
    else { round.left = round.en; round.right = round.de; }
    if (opts?.title) round.title = opts.title;
    /* Remember what was shown so the next round can avoid it. */
    const mem = memory(category);
    mem.recent = [...(mem.recent || []), ...order.map(o => o.key)].slice(-ROUND_SIZE * 2);
    mem.rounds = (mem.rounds || 0) + 1;
    saveStore();
    paint();
  }

  function shuffle(a) {
    const x = a.slice();
    for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
    return x;
  }

  function contextLabel(category) {
    if (String(category).startsWith('b1:')) return 'B1 · ' + (b1Topics().find(t => t.key === String(category).slice(3))?.title || 'Goethe');
    const map = {nouns: 'Nouns', verbs: 'Verbs', adjectives: 'Adjectives', other: 'Other', komposita: 'Komposita', endings: 'Word Endings', similar: 'Similar Words', cinema: 'Cinema'};
    return map[category] || 'Vocabulary';
  }

  /* ---------- markup ------------------------------------------------------- */

  function cardMarkup(x, side) {
    const text = side === 'de' ? x.de : x.en;
    return `<button type="button" class="mw-card" data-side="${side}" data-id="${x.id}" aria-pressed="false">
      <span class="mw-card-text">${esc(text)}</span>
      <span class="mw-card-tick" aria-hidden="true">✓</span>
    </button>`;
  }

  function paint() {
    const {category, order, left, right, leftIsGerman} = round;
    const m = mastery(category);
    detailContainer.innerHTML = `
<div class="mw" data-category="${esc(category)}">
  <header class="mw-head">
    <div class="mw-intro">
      <p class="mw-kicker">Practice · ${esc(contextLabel(category))}</p>
      <h2 class="mw-title">Match the words</h2>
      <p class="mw-note">${round.title ? 'Wiederholung — dieselben Wörter, neuer Versuch.' : (leftIsGerman ? 'Deutsches Wort wählen, dann die englische Bedeutung.' : 'Englisches Wort wählen, dann die deutsche Bedeutung.')}</p>
    </div>
    <button type="button" class="mw-sound" id="mwSound" aria-pressed="false" aria-label="Aussprache ein- oder ausschalten" title="Aussprache"></button>
    <p class="mw-score" aria-live="polite">
      <span class="mw-score-figure"><span class="mw-score-value" id="mwScore">0</span><span class="mw-score-total">/${order.length}</span></span>
      <span class="mw-score-label">Treffer</span>
    </p>
  </header>

  <div class="mw-track">
    <div class="mw-meter" id="mwMeter" role="img" aria-label="0 von ${order.length} Paaren"><i></i></div>
    <p class="mw-track-text" id="mwTrackText">0 von ${order.length}</p>
    <p class="mw-mastery" title="Sichere Wörter dieser Kategorie"><b>${m.secure}/${m.total}</b> <span>sicher</span></p>
  </div>

  <div class="mw-board" id="mwBoard">
    <section class="mw-col" aria-label="${leftIsGerman ? 'Deutsch' : 'English'}">
      <div class="mw-cards" data-side="left">${left.map(x => cardMarkup(x, leftIsGerman ? 'de' : 'en')).join('')}</div>
    </section>
    <section class="mw-col" aria-label="${leftIsGerman ? 'English' : 'Deutsch'}">
      <div class="mw-cards" data-side="right">${right.map(x => cardMarkup(x, leftIsGerman ? 'en' : 'de')).join('')}</div>
    </section>
  </div>

  <div class="mw-bar" id="mwBar">
    <p class="mw-msg" id="mwMsg" role="status" aria-live="polite" aria-atomic="true">${leftIsGerman ? 'Wähle ein deutsches Wort.' : 'Wähle ein englisches Wort.'}</p>
    <div class="mw-actions">
      <button type="button" class="mw-ghost" id="mwList">Wörter ansehen</button>
      <button type="button" class="mw-primary" id="mwNext">Neue Runde</button>
    </div>
  </div>
</div>`;
    wire();
  }

  function wire() {
    const root = detailContainer.querySelector('.mw');
    if (!root) return;
    root.addEventListener('click', event => {
      if (event.target.closest('#mwSound')) {
        soundOn = !soundOn;
        const b = event.target.closest('#mwSound');
        b.setAttribute('aria-pressed', String(soundOn));
        if (!soundOn && window.speechSynthesis) window.speechSynthesis.cancel();
        return;
      }
      const card = event.target.closest('.mw-card');
      if (card) { onCard(card); return; }
      if (event.target.closest('#mwNext')) { startRound(round.category); return; }
      if (event.target.closest('#mwRetry')) { startRound(round.category, {keys: [...needsWork], title: 'Fehler wiederholen'}); return; }
      if (event.target.closest('#mwList')) { paintReference(); return; }
      if (event.target.closest('#mwBack')) { backToRound(); return; }
    });
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && round?.selected !== null) { event.preventDefault(); clearSelection(); return; }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const card = event.target.closest('.mw-card');
      if (!card) return;
      const list = [...card.parentElement.querySelectorAll('.mw-card:not([disabled])')];
      const i = list.indexOf(card);
      const next = list[i + (event.key === 'ArrowDown' ? 1 : -1)];
      if (next) { event.preventDefault(); next.focus(); }
    });
  }

  /* ---------- interaction -------------------------------------------------- */

  function card(selector) { return detailContainer.querySelector(selector); }
  function cardsOf(side) { return [...detailContainer.querySelectorAll(`.mw-card[data-side="${side}"]`)]; }
  function msg(text, tone) {
    const el = document.getElementById('mwMsg');
    if (!el) return;
    el.textContent = text;
    el.dataset.tone = tone || '';
  }

  function onCard(btn) {
    const s = round;
    if (!s || s.busy || btn.disabled) return;
    const side = btn.dataset.side, id = Number(btn.dataset.id);
    if (s.matched.has(id)) return;

    if (side === (s.leftIsGerman ? 'de' : 'en')) {
      if (s.selected === id) { clearSelection(); return; }
      cardsOf(s.leftIsGerman ? 'de' : 'en').forEach(b => { b.classList.remove('is-selected'); b.setAttribute('aria-pressed', 'false'); });
      btn.classList.add('is-selected');
      btn.setAttribute('aria-pressed', 'true');
      s.selected = id;
      const pair = s.order[id];
      if (s.leftIsGerman) speak(pair.de);
      msg(s.leftIsGerman ? 'Und jetzt die englische Bedeutung.' : 'Und jetzt die deutsche Bedeutung.', 'hint');
      return;
    }

    if (s.selected === null) {
      shake(btn);
      msg(s.leftIsGerman ? 'Zuerst ein deutsches Wort wählen.' : 'Zuerst ein englisches Wort wählen.', 'warn');
      const first = cardsOf(s.leftIsGerman ? 'de' : 'en')[0];
      if (first) first.focus({preventScroll: true});
      return;
    }

    const pair = s.order[s.selected];
    if (!pair) return;
    if (pair.id === id) matched(pair, btn);
    else missed(pair, btn);
  }

  function matched(pair, targetBtn) {
    const s = round;
    const firstBtn = card(`.mw-card[data-side="${s.leftIsGerman ? 'de' : 'en'}"][data-id="${pair.id}"]`);
    const misses = s.misses.get(pair.id) || 0;
    grade(s.category, pair, true, misses > 0);
    if (misses === 0) s.firstTry.add(pair.id);
    s.matched.add(pair.id);
    s.selected = null;
    [firstBtn, targetBtn].forEach(b => {
      if (!b) return;
      b.classList.remove('is-selected', 'is-hint');
      b.classList.add('is-matched');
      b.setAttribute('aria-pressed', 'false');
      b.disabled = true;
    });
    updateProgress();
    if (s.matched.size === s.order.length) {
      s.busy = true;
      msg('Runde geschafft.', 'good');
      setTimeout(finishRound, 420);
      return;
    }
    const rest = s.order.length - s.matched.size;
    msg(`Richtig — noch ${rest} Paar${rest === 1 ? '' : 'e'}.`, 'good');
  }

  function missed(pair, targetBtn) {
    const s = round;
    const count = (s.misses.get(pair.id) || 0) + 1;
    s.misses.set(pair.id, count);
    grade(s.category, pair, false);
    shake(targetBtn);
    if (count >= 2) {
      const right = card(`.mw-card[data-side="${s.leftIsGerman ? 'en' : 'de'}"][data-id="${pair.id}"]`);
      if (right) {
        right.classList.add('is-hint');
        setTimeout(() => right.classList.remove('is-hint'), 2200);
      }
      msg(s.leftIsGerman ? 'Fast. Die richtige Bedeutung ist markiert.' : 'Fast. Das richtige deutsche Wort ist markiert.', 'warn');
    } else {
      msg('Nicht diese Bedeutung — probier eine andere.', 'warn');
    }
  }

  function shake(btn) {
    btn.classList.remove('is-wrong');
    void btn.offsetWidth;
    btn.classList.add('is-wrong');
    setTimeout(() => btn.classList.remove('is-wrong'), 420);
  }

  function clearSelection() {
    round.selected = null;
    cardsOf(round.leftIsGerman ? 'de' : 'en').forEach(b => { b.classList.remove('is-selected'); b.setAttribute('aria-pressed', 'false'); });
    msg(round.leftIsGerman ? 'Wähle ein deutsches Wort.' : 'Wähle ein englisches Wort.', '');
  }

  function updateProgress() {
    const s = round;
    const score = document.getElementById('mwScore');
    if (score) score.textContent = String(s.matched.size);
    const meter = document.getElementById('mwMeter');
    if (meter) {
      meter.firstElementChild.style.width = (s.matched.size / s.order.length * 100) + '%';
      meter.setAttribute('aria-label', `${s.matched.size} von ${s.order.length} Paaren`);
    }
    const trackText = document.getElementById('mwTrackText');
    if (trackText) trackText.textContent = `${s.matched.size} von ${s.order.length}`;
  }

  /* ---------- round summary ------------------------------------------------ */

  let needsWork = [];

  function finishRound() {
    const s = round;
    const total = s.order.length;
    const firstTry = s.firstTry.size;
    const pct = total ? Math.round(firstTry / total * 100) : 0;
    needsWork = s.order.filter(x => !s.firstTry.has(x.id)).map(x => x.key);
    const m = mastery(s.category);

    detailContainer.innerHTML = `
<div class="mw mw-finish">
  <header class="mw-head">
    <div class="mw-intro">
      <p class="mw-kicker">Practice · ${esc(contextLabel(s.category))}</p>
      <h2 class="mw-title">Runde abgeschlossen</h2>
      <p class="mw-note">${total} Paare · ${needsWork.length ? `${needsWork.length} ${needsWork.length === 1 ? 'braucht' : 'brauchen'} noch eine Wiederholung` : 'alles auf Anhieb richtig'}</p>
    </div>
    <p class="mw-score is-final">
      <span class="mw-score-figure"><span class="mw-score-value">${pct}</span><small class="mw-score-unit">%</small></span>
      <span class="mw-score-label">${firstTry} / ${total} auf Anhieb</span>
    </p>
  </header>

  <div class="mw-track">
    <div class="mw-meter" role="img" aria-label="${firstTry} von ${total} auf Anhieb"><i style="width:${pct}%"></i></div>
    <p class="mw-track-text">${firstTry} von ${total} auf Anhieb</p>
    <p class="mw-mastery" title="Sichere Wörter dieser Kategorie"><b>${m.secure}/${m.total}</b> <span>sicher</span></p>
  </div>

  <ul class="mw-review">
    ${s.order.map(x => {
      const ok = s.firstTry.has(x.id);
      return `<li class="mw-review-row">
        <span class="mw-review-mark ${ok ? 'is-ok' : 'is-work'}" aria-hidden="true">${ok ? '✓' : '↻'}</span>
        <span class="mw-review-words"><strong>${esc(x.de)}</strong><span>${esc(x.en)}</span></span>
        <button type="button" class="mw-audio" data-word="${esc(x.de)}" aria-label="Aussprache: ${esc(x.de)}"><span aria-hidden="true">🔊</span></button>
      </li>`;
    }).join('')}
  </ul>

  <div class="mw-bar">
    <p class="mw-msg" id="mwMsg" role="status" aria-live="polite">${needsWork.length ? 'Die schwachen Wörter kommen in der nächsten Runde zuerst.' : 'Weiter mit neuen Wörtern.'}</p>
    <div class="mw-actions">
      ${needsWork.length ? '<button type="button" class="mw-primary" id="mwRetry">Fehler wiederholen</button>' : ''}
      <button type="button" class="${needsWork.length ? 'mw-secondary' : 'mw-primary'}" id="mwNext">Neue Runde</button>
      <button type="button" class="mw-ghost" id="mwList">Wörter ansehen</button>
    </div>
  </div>
</div>`;
    wire();
    detailContainer.querySelectorAll('.mw-audio').forEach(btn =>
      btn.addEventListener('click', () => speak(btn.dataset.word)));
  }

  /* ---------- reference list ----------------------------------------------- */

  function paintReference() {
    const s = round;
    const rows = (s?.order || []).map(x => `
      <li class="mw-ref-row">
        <div class="mw-ref-words"><strong>${esc(x.de)}</strong><span>${esc(x.en)}</span></div>
        <button type="button" class="mw-audio" data-word="${esc(x.de)}" aria-label="Aussprache: ${esc(x.de)}">🔊</button>
        ${x.sentence ? `<p class="mw-ref-example">${esc(x.sentence)}${x.translation ? `<span>${esc(x.translation)}</span>` : ''}</p>` : ''}
      </li>`).join('');
    detailContainer.innerHTML = `
<div class="mw mw-reference">
  <header class="mw-head">
    <div class="mw-intro">
      <p class="mw-kicker">Wortliste · ${esc(contextLabel(s?.category || currentCategory))}</p>
      <h2 class="mw-title">Diese Runde</h2>
      <p class="mw-note">Genau die Wörter, die du gerade geübt hast.</p>
    </div>
    <button type="button" class="mw-ghost" id="mwBack">← Zurück</button>
  </header>
  <ul class="mw-ref">${rows}</ul>
</div>`;
    detailContainer.querySelectorAll('.mw-audio').forEach(btn =>
      btn.addEventListener('click', () => speak(btn.dataset.word)));
    detailContainer.querySelector('#mwBack')?.addEventListener('click', backToRound);
  }

  function backToRound() {
    paint();
    if (round && round.matched.size === round.order.length) finishRound();
    else restoreBoard();
  }

  /* Returning from the list keeps the solved cards solved. */
  function restoreBoard() {
    if (!round) return;
    round.matched.forEach(id => {
      ['de', 'en'].forEach(side => {
        const btn = card(`.mw-card[data-side="${side}"][data-id="${id}"]`);
        if (btn) { btn.classList.add('is-matched'); btn.disabled = true; }
      });
    });
    updateProgress();
    msg(round.matched.size === round.order.length ? 'Runde geschafft.' : 'Weiter geht’s.', round.matched.size === round.order.length ? 'good' : '');
  }

  /* ---------- B1 navigation (Wortlisten) ----------------------------------- */

  function renderB1Content(key) {
    const topic = b1Topics().find(t => t.key === key);
    if (!topic) { detailContainer.innerHTML = '<div class="empty">Keine B1-Inhalte verfügbar.</div>'; return; }
    const rows = topic.rows || [];
    const html = rows.length ? rows.map((r, i) => {
      const de = clean(r.de), en = b1Meaning(r), sentence = clean(r.sentence), translation = clean(r.translation);
      return `<tr><td><span class="b1-word speakable" data-word="${esc(de)}">${esc(de)}</span></td><td>${en ? esc(en) : '<span class="b1-muted">Meaning not mapped yet</span>'}</td><td>${sentence ? `<span class="b1-sentence">${esc(sentence)}</span><span class="b1-translation" data-b1-translation-index="${i}">${translation ? esc(translation) : '<span class="b1-muted">—</span>'}</span>` : '<span class="b1-muted">—</span>'}</td><td><button type="button" class="b1-audio" data-word="${esc(de)}" data-sentence="${esc(sentence)}" aria-label="Audio">🔊</button></td></tr>`;
    }).join('') : '<tr><td colspan="4"><span class="b1-muted">Keine Einträge verfügbar.</span></td></tr>';
    detailContainer.innerHTML = `<div class="b1-content b1-swap"><h2 class="b1-content-title">${esc(topic.title)}</h2><p class="b1-content-note">Goethe-Zertifikat B1 · ${topic.kind === 'alpha' ? 'Alphabetischer Wortschatz' : 'Wortgruppen'} · ${rows.length} Wörter</p><div class="similar-table-wrap b1-table-wrap"><table class="similar-table b1-table"><thead><tr><th>Word</th><th>Meaning</th><th>Example sentence</th><th aria-label="Audio"></th></tr></thead><tbody>${html}</tbody></table></div></div>`;
    detailContainer.querySelectorAll('.b1-word').forEach(el => el.addEventListener('click', () => speak(el.dataset.word)));
    detailContainer.querySelectorAll('.b1-audio').forEach(btn => btn.addEventListener('click', () => playGerman(btn.dataset.word, btn.dataset.sentence)));
  }

  function renderB1Nav() {
    topicLabel.textContent = 'B1 · Goethe-Zertifikat Wortliste';
    topicButtonsContainer.innerHTML = '';
    const first = b1Topics()[0];
    const practice = document.createElement('button');
    practice.type = 'button';
    practice.className = 'topic-btn mw-entry';
    practice.dataset.topic = 'Practice';
    practice.textContent = 'Practice · Match the words';
    practice.addEventListener('click', () => {
      topicButtonsContainer.querySelectorAll('.topic-btn').forEach(x => x.classList.remove('active'));
      practice.classList.add('active');
      const target = String(currentCategory).startsWith('b1:') ? currentCategory : (first ? 'b1:' + first.key : 'b1');
      currentCategory = target;
      openPractice(target);
    });
    topicButtonsContainer.appendChild(practice);

    b1Topics().forEach((t, i) => {
      const b = document.createElement('button');
      b.className = 'topic-btn';
      if (i === 0) b.classList.add('active');
      b.textContent = t.title;
      b.dataset.topic = t.title;
      b.dataset.topicKey = t.key;
      b.addEventListener('click', () => {
        topicButtonsContainer.querySelectorAll('.topic-btn').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        currentCategory = 'b1:' + t.key;
        renderB1Content(t.key);
      });
      topicButtonsContainer.appendChild(b);
    });
  }

  /* ---------- entry points ------------------------------------------------- */

  function openPractice(category) { needsWork = []; startRound(category, {roundNo: 1}); }

  function practiceEntry(category) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'topic-btn mw-entry';
    btn.dataset.topic = 'Practice';
    btn.textContent = 'Practice · Match the words';
    btn.addEventListener('click', () => {
      topicButtonsContainer.querySelectorAll('.topic-btn').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      currentCategory = category;
      openPractice(category);
    });
    return btn;
  }

  const base = loadCategory;
  loadCategory = function (category) {
    if (category === 'b1') {
      renderB1Nav();
      const first = b1Topics()[0];
      currentCategory = first ? ('b1:' + first.key) : 'b1';
      if (first) topicButtonsContainer.querySelector('.topic-btn[data-topic-key]')?.click();
      return;
    }
    base(category);
    if (topicButtonsContainer.firstChild) topicButtonsContainer.insertBefore(practiceEntry(category), topicButtonsContainer.firstChild);
  };
})();
