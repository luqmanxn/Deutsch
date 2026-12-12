/* ==========================================================================
   app.js — navigation, topic rendering, categories and audio playback.
   All data modules load before this file. Loaded last in index.html:
   app.js -> practice-match.js -> audio.js -> search.js.
   ========================================================================== */

function renderCinemaStyleRows(rows, host, title, intro='') {
    const normalized = rows || [];
    let html = `<h2>${headingEmoji(title)} ${escapeHtml(title)}</h2>`;
    if (intro) html += `<div class="story"><p>${escapeHtml(intro)}</p></div>`;
    html += `<div class="cinema-table-wrap"><table class="cinema-table"><thead><tr><th>Word</th><th>Meaning</th><th>Example sentence</th><th aria-label="Audio"></th></tr></thead><tbody>`;
    normalized.forEach((r, index) => {
        const word = r[0] || '';
        const meaning = r[1] || '';
        const sentence = r[2] || '';
        const translation = r[3] || '';
        html += `<tr><td><strong>${escapeHtml(word)}</strong></td><td>${escapeHtml(meaning)}</td><td>${escapeHtml(sentence)}<span class="cinema-translation"> ${escapeHtml(translation)}</span></td><td><button class="cinema-speaker" type="button" title="Say the word, then the sentence" data-word="${escapeHtml(word)}" data-sentence="${escapeHtml(sentence)}"><span aria-hidden="true">🔊</span></button></td></tr>`;
    });
    html += '</tbody></table></div>';
    host.innerHTML = html;
    host.querySelectorAll('.cinema-speaker').forEach(btn => btn.addEventListener('click', () => speakSequence(btn.dataset.word, btn.dataset.sentence)));
}

function renderComparisonCinema(host) {
    const rows = [
        ['so ... wie','as ... as',"Der Balkon ist so breit wie unser Küchenfenster.","The balcony is as wide as our kitchen window."],
        ['genauso ... wie','just as ... as',"Dein Linseneintopf schmeckt genauso gut wie der meiner Mutter.","Your lentil stew tastes just as good as my mother's."],
        ['nicht so ... wie','not as ... as',"Mit dem Bus bin ich nicht so schnell wie mit dem Fahrrad.","I am not as fast by bus as I am by bike."],
        ['fast so ... wie','almost as ... as',"Unser neues Sofa ist fast so bequem wie dein altes.","Our new sofa is almost as comfortable as your old one."],
        ['halb so ... wie','half as ... as',"Das Gästezimmer ist halb so groß wie das Wohnzimmer.","The guest room is half as big as the living room."],
        ['mehr ... als','more ... than',"Für Lebensmittel gebe ich mehr Geld aus als für Kleidung.","I spend more money on food than on clothes."],
        ['weniger ... als','less ... than',"Die kleine Wohnung braucht weniger Heizung als unser altes Haus.","The small flat needs less heating than our old house."],
        ['je ... desto','the ... the ...',"Je früher wir buchen, desto günstiger werden die Zugtickets für unseren Urlaub.","The earlier we book, the cheaper the train tickets for our holiday will be."]
    ];
    renderCinemaStyleRows(rows, host, 'Comparisons', 'Common German comparison patterns with practical example sentences.');
}

function renderCrimeDramaAdjectives(host) {
    const rows = (IMPORTED_VOCAB.adjectives || []).map(r => [r[0], r[1], r[2], r[3]]);
    renderCinemaStyleRows(rows, host, 'Crime & Drama', 'Adjectives for crime, mystery, tension and drama.');
}
function renderCrimeDramaNouns(host) {
    const rows = []
        .concat(IMPORTED_VOCAB.nouns || [])
        .concat(IMPORTED_VOCAB.nounOpposites || [])
        .map(r => [r[0], r[1], r[2], r[3]]);
    renderCinemaStyleRows(rows, host, 'Crime & Drama', 'Nouns for crime, mystery, tension and drama.');
}


function renderCinemaCategory(){
    topicLabel.textContent = 'Cinema · Subtopics';
    topicButtonsContainer.innerHTML = '';

    const groups = [];
    const seen = new Set();

    CINEMA_DATA.forEach(item => {
        const key = item.category + '|' + item.sub;
        if (!seen.has(key)) {
            seen.add(key);
            groups.push({category:item.category, sub:item.sub});
        }
    });

    groups.forEach((group, index) => {
        const btn = document.createElement('button');
        btn.className = 'topic-btn';
        if(index === 0) btn.classList.add('active');
        const CINEMA_SUBTITLES = {
            'Krimi & Spannung':'Crime & Suspense',
            'Krimi & Konflikt':'Crime & Conflict',
            'Emotionen & Beziehungen':'Emotions & Relationships',
            'Beziehungen & Gefühle':'Relationships & Feelings',
            'Emotionen & Charakter':'Emotions & Character',
            'Spannung & Risiko':'Tension & Risk',
            'Handlung & Bewegung':'Action & Movement',
            'Kommunikation & Entscheidungen':'Communication & Decisions',
            'Alltag & Leistung':'Everyday Life & Performance',
            'Alltag, Arbeit & Freizeit':'Everyday Life, Work & Leisure',
            'Gesellschaft & Geschichte':'Society & History',
            'Konnektoren & Signalwörter':'Connectors & Signal Words'
        };
        btn.textContent = CINEMA_SUBTITLES[group.sub] || group.sub;
        btn.dataset.topic = group.sub;
        btn.dataset.topicKey = group.category + '|' + group.sub;

        btn.addEventListener('click', () => {
            topicButtonsContainer.querySelectorAll('.topic-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderCinemaTopic(group.category, group.sub);
        });

        topicButtonsContainer.appendChild(btn);
    });

    if(groups.length) renderCinemaTopic(groups[0].category, groups[0].sub);
    else detailContainer.innerHTML = '<div class="empty">Keine Themen verfügbar.</div>';
}

function renderCinemaTopic(category, sub){
    const rows = CINEMA_DATA.filter(item => item.category === category && item.sub === sub);

    let html = `<h2>${headingEmoji(sub)} ${escapeHtml(sub)}</h2>`;
    html += `<div class="story"><p>Wortschatz aus Kino &amp; Serien.</p></div>`;
    html += `<div class="cinema-table-wrap"><table class="cinema-table"><thead><tr>
        <th>Word</th><th>Meaning</th><th>Example sentence</th><th aria-label="Audio"></th>
    </tr></thead><tbody>`;

    rows.forEach((r, index) => {
        const opposite = r.opposite ? `<span class="cinema-opposite">↔ ${escapeHtml(r.opposite)}</span>` : '';
        html += `<tr>
            <td><strong>${escapeHtml(r.german)}</strong>${opposite}</td>
            <td>${escapeHtml(r.english)}</td>
            <td>${escapeHtml(r.sentence)}<span class="cinema-translation"> ${escapeHtml(r.translation)}</span></td>
            <td><button class="cinema-speaker" type="button" title="Say the word, then the sentence"
                data-word="${escapeHtml(r.german)}"
                data-sentence="${escapeHtml(r.sentence)}"><span aria-hidden="true">🔊</span></button></td>
        </tr>`;
    });

    html += '</tbody></table></div>';
    detailContainer.innerHTML = html;

    detailContainer.querySelectorAll('.cinema-speaker').forEach(btn => {
        btn.addEventListener('click', () => speakSequence(btn.dataset.word, btn.dataset.sentence));
    });
}


/* Imported vocabulary bank: merged without replacing existing page content. */

function renderBankTable(rows, columns = ['Word','Meaning','Example sentence','Translation']) {
    if (!rows || !rows.length) return '<div class="empty">Alle Wörter dieses Bereichs sind bereits vorhanden.</div>';
    return `<div class="bank-table-wrap"><table class="bank-table"><thead><tr>${columns.map(c=>`<th>${escapeHtml(c)}</th>`).join('')}</tr></thead><tbody>${
        rows.map(r=>{
            const cells = r.map((cell,i)=>{
                const value=escapeHtml(cell);
                return i===3 ? `<td>${value}</td>` : `<td>${value}</td>`;
            }).join('');
            return `<tr>${cells}</tr>`;
        }).join('')
    }</tbody></table></div>`;
}

function renderBankTopic(title, note, rows, host=document.getElementById('detail')) {
    host.innerHTML = `<h2>${escapeHtml(title)}</h2><p class="bank-note">${escapeHtml(note)}</p>${renderBankTable(rows)}`;
}

function addImportedTopics() {
    VOCAB_DATA.nouns.topics.push({
        title: 'Crime & Drama',
        html: `<div class="crime-drama-nouns"></div>`
    });
    VOCAB_DATA.adjectives.topics.push({
        title: 'Crime & Drama',
        html: `<div class="crime-drama-adjectives"></div>`
    });
    VOCAB_DATA.other = {
        label: 'Other',
        topics: [
            {title:'Adverbs & Other Words',html:`<div class="other-cinema-host" data-other-key="other" data-other-title="Adverbs & Other Words"></div>`},
            {title:'Pronouns, Conjunctions & Connectors',html:`<div class="other-cinema-host" data-other-key="connectors" data-other-title="Pronouns, Conjunctions & Connectors"></div>`},
            {title:'Question Words',html:`
                <h2>Question Words</h2>
                <div class="question-reference-wrap">
                    <table class="question-reference-table">
                        <thead><tr><th>Deutsch</th><th>English</th><th>Beispielsatz</th><th></th></tr></thead>
                        <tbody>
                            ${[
                              ['WAS?','WHAT?',"Was fehlt noch für die Suppe?","What else do we need for the soup?"],['WO?','WHERE?',"Wo liegt mein blauer Schal?","Where is my blue scarf?"],['WANN?','WHEN?',"Wann kommt der nächste Bus?","When does the next bus arrive?"],['WARUM?','WHY?',"Warum ist die Küche so kalt?","Why is the kitchen so cold?"],['WER?','WHO?',"Wer holt heute die Kinder ab?","Who is picking up the children today?"],['WIE?','HOW?',"Wie öffne ich diese Flasche?","How do I open this bottle?"],['WIE VIEL?','HOW MUCH?',"Wie viel Zucker brauchst du?","How much sugar do you need?"],['WIE VIELE?','HOW MANY?',"Wie viele Gäste kommen morgen?","How many guests are coming tomorrow?"],['WOHER?','WHERE FROM?',"Woher hast du diese Tasche?","Where did you get this bag?"],['WOHIN?','WHERE TO?',"Wohin fahren wir am Samstag?","Where are we going on Saturday?"],['WELCHE?','WHICH?',"Welche Jacke nimmst du mit?","Which jacket are you taking with you?"],['WEM?','TO WHOM?',"Wem gehört das rote Fahrrad?","Who does the red bicycle belong to?"],['WOFÜR?','FOR WHAT?',"Wofür brauchst du drei Koffer?","What do you need three suitcases for?"],['WORÜBER?','ABOUT WHAT?',"Worüber lacht ihr denn so?","What are you laughing so much about?"],['WESSEN?','WHOSE?',"Wessen Handy klingelt da ständig?","Whose phone keeps ringing over there?"]
                            ].map(r=>`<tr><td class="question-word-de">${r[0]}</td><td class="question-word-en">${r[1]}</td><td class="question-example-cell"><div class="question-example-de">${r[2]}</div><div class="question-example-en">${r[3]}</div></td><td><button class="cinema-speaker" type="button" data-sentence="${escapeHtml(r[2])}" aria-label="Listen"><span aria-hidden="true">🔊</span></button></td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
                <p class="other-guide-footnote">*Welcher / Welche / Welches? = Which</p>`},
            {title:'Combined W-Questions',html:`
                <h2>Combined W-Questions</h2>
                <div class="question-reference-wrap">
                    <table class="question-reference-table">
                        <thead><tr><th>Preposition</th><th>Question</th><th>Beispielsatz</th><th></th></tr></thead>
                        <tbody>
                            ${[
                              ['an','woran',"Woran denkst du gerade?","What are you thinking about right now?"],['auf','worauf',"Worauf wartest du?","What are you waiting for?"],['aus','woraus',"Woraus besteht der Ring? Aus Silber?","What is the ring made of? Silver?"],['bei','wobei',"Wobei kann ich dir helfen?","What can I help you with?"],['durch','wodurch',"Wodurch ersetzt du den Zucker, durch Honig?","What are you replacing the sugar with, honey?"],['für','wofür',"Wofür sparst du? Für ein Fahrrad?","What are you saving for? A bicycle?"],['gegen','wogegen',"Gegen Husten hilft Tee. Wogegen hilft Honig?","Tea helps with a cough. What does honey help with?"],['in','worin',"Worin unterscheiden sich die Zimmer in diesem Hotel?","How do the rooms in this hotel differ?"],['mit','womit',"Womit bezahlst du, mit Karte oder bar?","How are you paying, by card or in cash?"],['nach','wonach',"Wonach riecht es hier?","What does it smell like in here?"],['über','worüber',"Worüber ärgerst du dich? Über die Rechnung?","What are you annoyed about? The bill?"],['um','worum',"Worum geht es beim Treffen?","What is the meeting about?"],['unter','worunter',"Worunter leiden die Tiere?","What do the animals suffer from?"],['von','wovon',"Wovon handelt das Buch?","What is the book about?"],['vor','wovor',"Wovor hat Mia Angst?","What is Mia afraid of?"],['zu','wozu',"Wozu soll ich zu dir kommen?","What should I come to your place for?"],['mit','mit wem',"Mit wem teilst du die Wohnung?","Who do you share the apartment with?"],['für','für wen',"Für wen backst du den Kuchen?","Who are you baking the cake for?"],['von','von wem',"Von wem hast du die Blumen?","Who gave you the flowers?"],['zu','zu wem',"Zu wem fährt Oma morgen?","Who is Grandma going to visit tomorrow?"],['bei','bei wem',"Bei wem lassen wir den Schlüssel?","Who are we leaving the key with?"],['an','an wen / an wem',"An wen geht das Paket? An wem liegt die Verspätung?","Who is the package for? Who is responsible for the delay?"],['über','über wen',"Über wen schreibt die Zeitung heute?","Who is the newspaper writing about today?"]
                            ].map(r=>`<tr><td>${r[0]}</td><td class="question-word-de">${r[1]}</td><td class="question-example-cell"><div class="question-example-de">${r[2]}</div><div class="question-example-en">${r[3]}</div></td><td><button class="cinema-speaker" type="button" data-sentence="${escapeHtml(r[2])}" aria-label="Listen"><span aria-hidden="true">🔊</span></button></td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
                <div class="question-structure-wrap"><table class="question-reference-table question-structure-table"><thead><tr><th>Type</th><th>Structure</th></tr></thead><tbody><tr><td>Things</td><td>wo(r)- + preposition</td></tr><tr><td>People</td><td>preposition + wen/wem</td></tr></tbody></table></div>`},
            {title:'Direction Questions',html:"\n                <h2>Direction Questions</h2>\n                <div class=\"question-direction-grid\">\n                    <div class=\"other-guide-card\"><div class=\"other-guide-card-title\">WOHIN?</div><div class=\"other-guide-card-sub\">Ich gehe...</div><div class=\"other-guide-table-wrap\"><table class=\"other-guide-table other-guide-mini\"><tbody><tr><td>zu (Dat)</td></tr><tr><td>nach (Dat)</td></tr><tr><td>auf (Akk)</td></tr><tr><td>in (Akk)</td></tr><tr><td>an (Akk)</td></tr></tbody></table></div><div class=\"question-card-example\"><div>Wohin soll ich den Tisch stellen?</div><div class=\"question-card-translation\">Where should I put the table?</div></div></div>\n                    <div class=\"other-guide-card\"><div class=\"other-guide-card-title\">WO?</div><div class=\"other-guide-card-sub\">Ich bin / bleibe...</div><div class=\"other-guide-table-wrap\"><table class=\"other-guide-table other-guide-mini\"><tbody><tr><td>bei (Dat)</td></tr><tr><td>auf (Dat)</td></tr><tr><td>in (Dat)</td></tr><tr><td>an (Dat)</td></tr></tbody></table></div><div class=\"question-card-example\"><div>Wo steht Ihr Auto?</div><div class=\"question-card-translation\">Where is your car parked?</div></div></div>\n                    <div class=\"other-guide-card\"><div class=\"other-guide-card-title\">WOHER?</div><div class=\"other-guide-card-sub\">Ich komme...</div><div class=\"other-guide-table-wrap\"><table class=\"other-guide-table other-guide-mini\"><tbody><tr><td>aus (Dat)</td></tr><tr><td>von (Dat)</td></tr></tbody></table></div><div class=\"question-card-example\"><div>Woher kommt dieser Bus?</div><div class=\"question-card-translation\">Where is this bus coming from?</div></div></div>\n                </div>"}        ]
    };
}

function mergeImportedEndings() {
    Object.entries(IMPORTED_VOCAB.endings).forEach(([key, rows]) => {
        if (!rows.length || !ENDINGS_DATA[key]) return;
        const existing = new Set(ENDINGS_DATA[key].rows.map(r => String(r[1]).toLowerCase()));
        rows.forEach(r => {
            const derived = String(r[1]).toLowerCase();
            if (!existing.has(derived)) {
                ENDINGS_DATA[key].rows.push(r);
                existing.add(derived);
            }
        });
    });
}


/* Goethe A1/A2 thematic vocabulary: merged from the supplied study-guide text.
   Entries are grouped by the page's existing part-of-speech categories and
   displayed with the same table renderer used by Similar/Cinema. */

function renderGoetheCategoryTable(topicName, rows, note='') {
    renderCinemaStyleRows(rows, detailContainer, topicName, note);
}

function addGoetheA1A2Topics() {
    const labels = {nouns:'Nouns', verbs:'Verbs', adjectives:'Adjectives', other:'Other'};

    Object.entries(GOETHE_A1A2).forEach(([category, topicMap]) => {
        if (!VOCAB_DATA[category]) VOCAB_DATA[category] = {label: labels[category], topics: []};
        if (!Array.isArray(VOCAB_DATA[category].topics)) VOCAB_DATA[category].topics = [];

        Object.entries(topicMap).forEach(([topicName, rows]) => {
            VOCAB_DATA[category].topics.push({
                title: topicName,
                html: `<div class="goethe-a1a2-host" data-category="${category}" data-topic="${escapeHtml(topicName)}"></div>`
            });
        });
    });
}

function wireGoetheHost(host) {
    const topicName = host.dataset.topic || '';
    const category = host.dataset.category || '';
    const rows = GOETHE_A1A2[category] && GOETHE_A1A2[category][topicName];
    if (!rows) return;
    renderGoetheCategoryTable(topicName, rows, '');
}


function wireOtherCinemaHost(host) {
    const key = host.dataset.otherKey || '';
    const title = host.dataset.otherTitle || 'Other';
    const rows = (IMPORTED_VOCAB[key] || []).map(r => [r[0], r[1], r[2], r[3]]);
    renderCinemaStyleRows(rows, host, title, 'Useful words, connectors and expressions for everyday German.');
}

function patchGoetheHostRendering() {
    const original = renderTopicContent;
    renderTopicContent = function(topic) {
        detailContainer.innerHTML = topic.html;
            const basicNounHost=detailContainer.querySelector('.basic-noun-host'); if(basicNounHost){const t=basicNounHost.dataset.title; if(BASIC_NOUN_ROWS[t]) renderSharedVocabularyTable(t,'Core nouns with a natural example sentence and English translation.',BASIC_NOUN_ROWS[t],detailContainer);}
            const pronounHost=detailContainer.querySelector('.pronoun-noun-host'); if(pronounHost){renderSharedVocabularyTable('Pronouns & Connectors','Useful pronouns and connectors grouped under Nouns.',IMPORTED_VOCAB.connectors||[],detailContainer);}
            const host = detailContainer.querySelector('.goethe-a1a2-host');
            if (host) wireGoetheHost(host);
            const otherCinemaHost = detailContainer.querySelector('.other-cinema-host');
            if (otherCinemaHost) wireOtherCinemaHost(otherCinemaHost);

            const endingHost = detailContainer.querySelector('.ending-topic');
            if (endingHost) renderEndingTopic(endingHost.dataset.ending, endingHost);
            const similarHost = detailContainer.querySelector('.similar-topic');
            if (similarHost) renderSimilarTopic(similarHost.dataset.type, similarHost.dataset.category, similarHost);
            const crimeNounHost = detailContainer.querySelector('.crime-drama-nouns');
            if (crimeNounHost) renderCrimeDramaNouns(crimeNounHost);
            const crimeHost = detailContainer.querySelector('.crime-drama-adjectives');
            if (crimeHost) renderCrimeDramaAdjectives(crimeHost);
            const comparisonHost = detailContainer.querySelector('.comparison-cinema-host');
            if (comparisonHost) renderComparisonCinema(comparisonHost);
            const gesamtHost = detailContainer.querySelector('.gesamt-host');
            if (gesamtHost) renderGesamtHosts(gesamtHost);

    };
}

addImportedTopics();

/* One "Gesamt" topic in Verbs, Adjectives and Other, holding the 100 must-know
   A1–B1 words of that group (js/data/gesamt-*.js). Rows keep the site's
   [word, meaning, German sentence, English translation] shape. */
function addGesamtTopics(){
    const groups = window.GESAMT_A1B1 || {};
    const targets = [
        ['verbs', VOCAB_DATA.verbs?.topics, 'Verben'],
        ['adjectives', VOCAB_DATA.adjectives?.topics, 'Adjektive'],
        ['adverbs', VOCAB_DATA.other?.topics, 'Adverbien']
    ];
    targets.forEach(([key, list, label]) => {
        if (!Array.isArray(list) || !Array.isArray(groups[key]) || !groups[key].length) return;
        if (list.some(topic => topic.title === 'Gesamt')) return;
        list.unshift({
            title: 'Gesamt',
            html: `<div class="gesamt-host" data-gesamt="${key}" data-gesamt-label="${label}"></div>`
        });
    });
}
addGesamtTopics();
mergeImportedEndings();
addGoetheA1A2Topics();
patchGoetheHostRendering();

const pills = document.querySelectorAll('.pill');
const topicLabel = document.getElementById('topicLabel');
const topicButtonsContainer = document.getElementById('topicButtons');
const detailContainer = document.getElementById('detail');
const themeToggle = document.getElementById('themeToggle');

let currentCategory = 'other'; // Default matches the HTML active pill

function init() {
    setupPills();
    setupPillDock();
    setupThemeToggle();
    loadCategory(currentCategory);

    // Up to 900px (phones, large phones, tablets in either orientation) the
    // topic list is a sheet that opens from the "Themen" pill: starting it
    // closed gives the vocabulary the full screen instead of a scroll box above
    // it. Choosing a topic closes it again, and so does rotating the device or
    // crossing the breakpoint.
    const stackedQuery = window.matchMedia('(max-width: 900px)');
    let width = window.innerWidth;

    // Collapse the list in the stacked layout, restore the sidebar above it.
    const applyStacked = () => {
        toggleMobileTopics(!stackedQuery.matches);
        width = window.innerWidth;
    };
    applyStacked();

    document.addEventListener('click', (event) => {
        if (stackedQuery.matches && event.target.closest && event.target.closest('.topic-btn')) {
            toggleMobileTopics(false);
        }
    });

    // The media query change fires after the new layout is in place, so rotation
    // and breakpoint crossing always collapse the list again (a plain resize
    // event can still report the old width).
    if (stackedQuery.addEventListener) {
        stackedQuery.addEventListener('change', applyStacked);
    } else if (stackedQuery.addListener) {
        stackedQuery.addListener(applyStacked);
    }

    // A width change inside the same band (e.g. rotating a large phone) also
    // re-collapses; resizes that leave the width alone (address bar) do not.
    window.addEventListener('resize', () => {
        if (window.innerWidth === width) return;
        applyStacked();
    });
    window.addEventListener('orientationchange', () => setTimeout(applyStacked, 250));
}

function setupPills() {
    pills.forEach(pill => {
        pill.addEventListener('click', (e) => {
            pills.forEach(p => p.classList.remove('active'));
            e.currentTarget.classList.add('active');

            const category = e.currentTarget.getAttribute('data-category');
            if (!category) return;
            currentCategory = category;
            loadCategory(category);
        });
    });
}


/* Category strip: hovering a pill slides its neighbours aside. The motion is
   horizontal only, like the level pills on ios.html — nothing lifts, grows or
   changes size. Movement runs on devices with a real pointer; touch keeps
   plain taps. */
function setupPillDock() {
    const strip = document.getElementById('categoryPills');
    if (!strip || !window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const PUSH = [0, 6, 3, 1]; // px each neighbour slides away, by distance

    const reset = () => strip.querySelectorAll('.pill').forEach(pill => {
        pill.style.removeProperty('--dock-x');
    });

    strip.querySelectorAll('.pill').forEach(pill => {
        pill.addEventListener('pointerenter', () => {
            const pills = Array.from(strip.querySelectorAll('.pill'));
            const hovered = pills.indexOf(pill);
            pills.forEach((other, index) => {
                const distance = Math.abs(index - hovered);
                const push = PUSH[Math.min(distance, PUSH.length - 1)];
                other.style.setProperty('--dock-x', distance ? (index < hovered ? -push : push) + 'px' : '0px');
            });
        });
    });

    strip.addEventListener('pointerleave', reset);
}

// Keep the full Adverbs & Other Words content available in Verbs without removing it from Other.
const _advOtherTopic = (VOCAB_DATA.other?.topics || []).find(t => t.title === 'Adverbs & Other Words');
if (_advOtherTopic && !VOCAB_DATA.verbs.topics.some(t => t.title === 'Adverbs & Other Words')) {
    VOCAB_DATA.verbs.topics.push({..._advOtherTopic});
}
function headingEmoji(title){
    const key=String(title||'').trim();
    const t=key.toLowerCase();
    if(!window.__headingEmojiAssignments) window.__headingEmojiAssignments=new Map();
    if(!window.__headingEmojiUsed) window.__headingEmojiUsed=new Set();
    if(window.__headingEmojiAssignments.has(key)) return window.__headingEmojiAssignments.get(key);

    // Give each distinct content heading its own relevant emoji; never repeat an emoji for a different heading.
    const specific=[
      [/family|people|relationships/,'👨‍👩‍👧‍👦'],
      [/food|drink/,'🍽️'],
      [/places|city|public life|travel|transport/,'🏙️'],
      [/crime|suspense|mystery|drama|krimi|conflict|spannung/,'🕵️'],
      [/emotion|feeling|character|personality/,'🎭'],
      [/action|movement|risk/,'🏃'],
      [/communication|decision|question/,'💬'],
      [/everyday|work|leisure|performance/,'☀️'],
      [/society|history/,'🏛️'],
      [/connector|signal/,'🔗'],
      [/comparison/,'⚖️'],
      [/school|education|learn|study/,'🎓'],
      [/partizip|perfekt/,'🧾'],
      [/verb|prefix/,'🔤'],
      [/ending|word family/,'🧩'],
      [/compound|komposita|compound words/,'🧱'],
      [/similar|recognisable|spelling/,'🔎'],
      [/adjective|adjektiv/,'✨'],
      [/adverb/,'⏱️'],
      [/pronoun|conjunction/,'🧭']
    ];
    const pool=['📖','🗣️','🧠','📝','🌍','💡','🎯','🧳','🏠','💼','🎨','🎵','🍎','☕','🚆','🛒','🧑‍🤝‍🧑','❤️','⭐','🛠️','🧪','📌','🗺️','🎬','🌱','🔔','🧩','🪄'];

    let preferred=null;
    for(const [re,emoji] of specific){
      if(re.test(t) && !window.__headingEmojiUsed.has(emoji)){ preferred=emoji; break; }
    }
    if(!preferred){
      let sum=0; for(const ch of key) sum+=ch.codePointAt(0);
      for(let i=0;i<pool.length;i++){
        const emoji=pool[(sum+i)%pool.length];
        if(!window.__headingEmojiUsed.has(emoji)){ preferred=emoji; break; }
      }
    }
    if(!preferred) preferred='•';
    window.__headingEmojiAssignments.set(key,preferred);
    window.__headingEmojiUsed.add(preferred);
    return preferred;
}

/* "Gesamt": the 100-word lists, rendered in the shared four-column table. */
function renderGesamtHosts(host){
    host = host || detailContainer.querySelector('.gesamt-host');
    if (!host) return;
    const key = host.dataset.gesamt || '';
    const label = host.dataset.gesamtLabel || '';
    const rows = ((window.GESAMT_A1B1 || {})[key] || []);
    if (!rows.length) { host.innerHTML = '<div class="empty">Keine Wörter verfügbar.</div>'; return; }
    renderSharedVocabularyTable(
        label ? `Gesamt · ${label}` : 'Gesamt',
        'Die 100 wichtigsten Wörter (A1–B1) mit Bedeutung, Beispielsatz und englischer Übersetzung.',
        rows,
        host
    );
    /* A fixed icon per group: the automatic one differs between visits. */
    const icon = ({verbs:'🔤', adjectives:'✨', adverbs:'⏱️'})[key] || '📚';
    const heading = host.querySelector('h2');
    if (heading) heading.textContent = label ? `${icon} Gesamt · ${label}` : `${icon} Gesamt`;
}

function renderSharedVocabularyTable(title,note,rows,host){host=host||detailContainer;let h=`<h2 class="similar-topic-title">${headingEmoji(title)} ${escapeHtml(title)}</h2><p class="similar-topic-note">${escapeHtml(note)}</p><div class="similar-table-wrap"><table class="similar-table"><thead><tr><th>Word</th><th>Meaning</th><th>Example sentence</th><th aria-label="Audio"></th></tr></thead><tbody>`;rows.forEach(r=>h+=`<tr><td><strong>${escapeHtml(r[0])}</strong></td><td>${escapeHtml(r[1])}</td><td>${escapeHtml(r[2])}<span class="similar-example-translation"> ${escapeHtml(r[3])}</span></td><td><button class="similar-speaker" type="button" title="Say the word, then the sentence" data-word="${escapeHtml(r[0])}" data-sentence="${escapeHtml(r[2])}"><span aria-hidden="true">🔊</span></button></td></tr>`);h+='</tbody></table></div>';host.innerHTML=h;host.querySelectorAll('.similar-speaker').forEach(b=>b.addEventListener('click',()=>speakSequence(b.dataset.word,b.dataset.sentence)));}
function patchVocabularyNavigation(){
    const other=VOCAB_DATA.other?.topics||[];
    const adv=other.find(t=>t.title==='Adverbs & Other Words');
    if(adv && !VOCAB_DATA.verbs.topics.some(t=>t.title==='Adverbs & Other Words')) VOCAB_DATA.verbs.topics.push({...adv});
    const pron=other.find(t=>t.title==='Pronouns, Conjunctions & Connectors');
    if(pron && !VOCAB_DATA.nouns.topics.some(t=>t.title==='Pronouns & Connectors')) VOCAB_DATA.nouns.topics.push({title:'Pronouns & Connectors',html:'<div class="pronoun-noun-host"></div>'});
    VOCAB_DATA.nouns.topics=(VOCAB_DATA.nouns.topics||[]).map(t=>{
        // Only the basic-noun topics get this host. A loose "Food & Drink" match
        // used to hijack the Goethe topic of that name and hide its full list.
        const key=BASIC_NOUN_ROWS[t.title]?t.title:null;
        return key?{...t,html:`<div class="basic-noun-host" data-title="${key}"></div>`}:t;
    });
}
patchVocabularyNavigation();


function parseVerbRowsFromTopic(topicHtml) {
    const wrap = document.createElement('div');
    wrap.innerHTML = topicHtml || '';
    return Array.from(wrap.querySelectorAll('.verb-rowbox')).map((row, index) => {
        const forms = row.querySelector('.verb-forms')?.innerText?.trim() || '';
        const meaning = row.querySelector('.verb-meaning')?.innerText?.trim() || '';
        const german = row.querySelector('.verb-example-de')?.innerText?.trim() || '';
        const english = (row.querySelector('.verb-example-en')?.innerText || '').replace(/^\s*/,'').trim();
        const number = row.querySelector('.verb-number')?.innerText?.trim() || String(index+1).padStart(3,'0');
        return [forms, meaning, german, english, number];
    });
}

function renderVerbTopic(topic, host) {
    const rows = parseVerbRowsFromTopic(topic.html);
    const sourceWrap = document.createElement('div');
    sourceWrap.innerHTML = topic.html || '';
    const sourceRows = Array.from(sourceWrap.querySelectorAll('.verb-rowbox'));

    /* The lesson data carries its own heading (which states the rule, e.g.
       "Inseparable Prefixes + -ieren — no ge-") and an explanatory intro.
       Both belong to the lesson, so keep them above the table. */
    const ownHeading = sourceWrap.querySelector('h2');
    const headingHtml = ownHeading ? ownHeading.innerHTML : escapeHtml(topic.title);
    const introHtml = Array.from(sourceWrap.querySelectorAll('.verb-patterns-intro'))
        .map(p => `<p class="verb-patterns-intro">${p.innerHTML}</p>`)
        .join('');

    let html = `<h2>${headingHtml}</h2>${introHtml}`;
    html += `<div class="cinema-table-wrap verb-table-container"><table class="cinema-table verb-cinema-table"><thead><tr><th>Verb forms</th><th>Meaning</th><th>Example sentence</th><th aria-label="Audio"></th></tr></thead><tbody>`;
    rows.forEach((r, index) => {
        const forms = r[0], meaning = r[1], sentence = r[2], translation = r[3];
        const sourceRow = sourceRows[index];
        const formsHtml = sourceRow?.querySelector('.verb-forms')?.innerHTML || escapeHtml(forms);
        const meaningHtml = sourceRow?.querySelector('.verb-meaning')?.innerHTML || escapeHtml(meaning);
        const spokenForm = forms.replace(/\s*\/\s*/g, ' / ').split(' / ')[0].trim();
        html += `<tr><td><div class="verb-forms">${formsHtml}</div></td><td>${meaningHtml}</td><td>${escapeHtml(sentence)}<span class="cinema-translation"> ${escapeHtml(translation)}</span></td><td><button class="cinema-speaker" type="button" title="Say the verb form, then the sentence" data-word="${escapeHtml(spokenForm)}" data-sentence="${escapeHtml(sentence)}"><span aria-hidden="true">🔊</span></button></td></tr>`;
    });
    html += '</tbody></table></div>';
    host.innerHTML = html;
    host.querySelectorAll('.cinema-speaker').forEach(btn => btn.addEventListener('click', () => speakSequence(btn.dataset.word, btn.dataset.sentence)));
}

/* A verb topic is either a prefix/participle pattern list (renderVerbTopic)
   or a host element that another renderer fills (Goethe thematic lists,
   Adverbs & Other Words). Only pattern lists carry .verb-rowbox markup. */
function isVerbPatternTopic(topic) {
    return String(topic?.html || '').indexOf('verb-rowbox') !== -1;
}

function renderVerbsCategory() {
    topicLabel.textContent = 'Verbs · Subtopics';
    topicButtonsContainer.innerHTML = '';
    const topics = VOCAB_DATA.verbs?.topics || VERB_PATTERN_TOPICS;
    topics.forEach((topic, index) => {
        const btn = document.createElement('button');
        btn.className = 'topic-btn';
        if (index === 0) btn.classList.add('active');
        btn.textContent = topicButtonLabel(topic.title, 'verbs');
        btn.addEventListener('click', () => {
            topicButtonsContainer.querySelectorAll('.topic-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if (isVerbPatternTopic(topic)) {
                renderVerbTopic(topic, detailContainer);
            } else {
                renderTopicContent(topic);
            }
        });
        topicButtonsContainer.appendChild(btn);
    });
    if (topics.length) {
        const first = topics[0];
        if (isVerbPatternTopic(first)) renderVerbTopic(first, detailContainer);
        else renderTopicContent(first);
    }
}

function topicButtonLabel(title, categoryKey) {
    if (categoryKey === 'adjectives' || categoryKey === 'other' || categoryKey === 'similar') return title;
    const t = String(title).toLowerCase();
    const rules = [
        [/crime|drama|mystery|suspense|conflict/, '🎬'],
        [/food|drink|eat|meal|restaurant|shop|shopping/, '🍽️'],
        [/home|room|furniture|daily|routine|house|accommodation/, '🏠'],
        [/school|learn|education|class|study/, '📚'],
        [/family|people|friend|occupation|person/, '👥'],
        [/money|service|market|store|business/, '🛍️'],
        [/transport|travel|countries|direction|place|document/, '✈️'],
        [/free time|hobby|entertainment|celebration|party|leisure/, '🎯'],
        [/communication|technology|writing|speaking|phrase|connector/, '💬'],
        [/weather|nature|season/, '🌦️'],
        [/health|body|medical/, '🏥'],
        [/verb|participle|perfect|prefix|strong|weak|separable|inseparable|modal/, '⚙️'],
        [/grammar|sentence|case|negation|preposition/, '📝'],
        [/time|date|month|measurement|number/, '⏰']
    ];
    for (const [rx, emoji] of rules) if (rx.test(t)) return `${emoji} ${title}`;
    return title;
}

function loadCategory(categoryKey) {
    if (categoryKey === 'endings') { renderEndingsCategory(); return; }
    if (categoryKey === 'komposita') { renderKompositaCategory(); return; }
    if (categoryKey === 'similar') { renderSimilarCategory(); return; }
    if (categoryKey === 'cinema') { renderCinemaCategory(); return; }
    if (categoryKey === 'verbs') { renderVerbsCategory(); return; }

    const data = VOCAB_DATA[categoryKey];
    if (!data) {
        topicLabel.textContent = 'Vocabulary · Subtopics';
        topicButtonsContainer.innerHTML = '';
        detailContainer.innerHTML = '<div class="empty">Keine Themen verfügbar.</div>';
        return;
    }

    const navLabels = {nouns:'Nouns', adjectives:'Adjectives', other:'Other', endings:'Word Endings', similar:'Similar Words'};
    topicLabel.textContent = (navLabels[categoryKey] || data.label || 'Vocabulary') + ' · Subtopics';
    topicButtonsContainer.innerHTML = '';

    data.topics.forEach((topic, index) => {
        const btn = document.createElement('button');
        btn.className = 'topic-btn';
        if (index === 0) btn.classList.add('active');
        btn.textContent = topic.title;
        btn.dataset.topic = topic.title;

        btn.addEventListener('click', () => {
            topicButtonsContainer.querySelectorAll('.topic-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderTopicContent(topic);
        });

        topicButtonsContainer.appendChild(btn);
    });

    if (data.topics.length > 0) {
        renderTopicContent(data.topics[0]);
    } else {
        detailContainer.innerHTML = '<div class="empty">Keine Themen verfügbar.</div>';
    }
}

function renderEndingsCategory() {
    topicLabel.textContent = 'Endings · Word Families';
    topicButtonsContainer.innerHTML = '';
    const groups = Object.keys(ENDINGS_DATA);
    groups.forEach((key,index) => {
        const btn=document.createElement('button');
        btn.className='topic-btn';
        if(index===0) btn.classList.add('active');
        btn.textContent=key;
        btn.dataset.topic=key;
        btn.addEventListener('click',()=>{
            topicButtonsContainer.querySelectorAll('.topic-btn').forEach(b=>b.classList.remove('active'));
            btn.classList.add('active');
            renderEndingTopic(key, detailContainer);
        });
        topicButtonsContainer.appendChild(btn);
    });
    if(groups.length) renderEndingTopic(groups[0], detailContainer);
}


function renderKompositaTopic(key,host){
    host=host||detailContainer;
    const rows=KOMPOSITA_DATA[key]||[];
    const formatCompoundWord=(word,components)=>{
        const parts=String(components||'').split(/\s*\+\s*/).map(x=>x.trim()).filter(Boolean);
        const root=parts[parts.length-1]||'';
        if(!root) return escapeHtml(word);
        const safeWord=escapeHtml(word);
        const escapedRoot=escapeHtml(root);
        const idx=safeWord.toLowerCase().lastIndexOf(escapedRoot.toLowerCase());
        if(idx<0 || idx+escapedRoot.length!==safeWord.length) return safeWord;
        return `${safeWord.slice(0,idx).replace(/\s+$/,'')}<strong class="komposita-root">${safeWord.slice(idx)}</strong>`;
    };
    let h=`<h2 class="komposita-title">${escapeHtml(key)}</h2><p class="komposita-note">Start from the end: the last word determines the gender and the core meaning.</p><div class="komposita-table-wrap"><table class="komposita-table komposita-words-table"><thead><tr><th>Compound word</th><th>Meaning</th><th>Example sentence</th><th aria-label="Audio"></th></tr></thead><tbody>`;
    rows.forEach(r=>{const translation=KOMPOSITA_TRANSLATIONS[r[3]]||"";h+=`<tr><td>${formatCompoundWord(r[0],r[1])}</td><td>${escapeHtml(r[2])}</td><td><span class="komposita-example-de">${escapeHtml(r[3])}</span>${translation?`<span class="komposita-example-en"> ${escapeHtml(translation)}</span>`:""}</td><td><button class="komposita-speaker" type="button" title="Say the word, then the sentence" data-word="${escapeHtml(r[0])}" data-sentence="${escapeHtml(r[3])}"><span aria-hidden="true">🔊</span></button></td></tr>`});
    h+='</tbody></table></div>';
    host.innerHTML=h;
    host.querySelectorAll('.komposita-speaker').forEach(b=>b.addEventListener('click',()=>speakSequence(b.dataset.word,b.dataset.sentence)));
}
function renderKompositaBuild(host){host=host||detailContainer;host.innerHTML=`<h2 class="komposita-title">How Compound Words Are Built</h2><p class="komposita-note">The last word determines the gender and the core meaning.</p><div class="komposita-table-wrap"><table class="komposita-table komposita-build-table"><thead><tr><th>Type</th><th>Example</th><th>Components</th><th>Meaning / final word</th></tr></thead><tbody><tr><td><strong>Noun + Noun</strong></td><td>die Kaffeetasse</td><td>Kaffee + Tasse</td><td>die Tasse</td></tr><tr><td><strong>Verb Stem + Noun</strong></td><td>der Schreibtisch</td><td>schreiben + Tisch</td><td>der Tisch</td></tr><tr><td><strong>Adjective + Noun</strong></td><td>das Hochhaus</td><td>hoch + Haus</td><td>das Haus</td></tr><tr><td><strong>Adverb + Noun</strong></td><td>der Nichtraucher</td><td>nicht + Raucher</td><td>der Raucher</td></tr><tr><td><strong>Preposition + Noun</strong></td><td>der Vorname</td><td>vor + Name</td><td>der Name</td></tr></tbody></table></div><p class="komposita-note komposita-rule"><strong>Gender Rule:</strong> der Haustürschlüssel (der Schlüssel) · die Waschmaschine (die Maschine) · das Schlafzimmer (das Zimmer)</p>`;}
function renderKompositaLearning(host){host=host||detailContainer;host.innerHTML=`<h2 class="komposita-title">Learning Strategy</h2><p class="komposita-note">Use these steps when you meet a long German compound word.</p><div class="komposita-table-wrap"><table class="komposita-table komposita-build-table"><thead><tr><th>Step</th><th>What to do</th><th>Why it helps</th><th>Reminder</th></tr></thead><tbody><tr><td><strong>1</strong></td><td>Start from the end</td><td>The last word tells you what the thing is.</td><td>Find the final noun.</td></tr><tr><td><strong>2</strong></td><td>Look for linking sounds</td><td>Notice -s-, -en-, -n- and -er- between parts.</td><td>Parts do not always join directly.</td></tr><tr><td><strong>3</strong></td><td>Break it down</td><td>Split an unfamiliar word into familiar parts.</td><td>Meaning becomes easier to guess.</td></tr><tr><td><strong>4</strong></td><td>Practice daily</td><td>Try creating your own compound words.</td><td>Active practice builds recognition.</td></tr></tbody></table></div><p class="komposita-note komposita-success"><strong>Viel Erfolg beim Lernen!</strong> 🎓</p>`;}
function renderKompositaCategory(){topicLabel.textContent='Komposita · Categories';topicButtonsContainer.innerHTML='';const groups=Object.keys(KOMPOSITA_DATA);groups.forEach((key,index)=>{const b=document.createElement('button');b.className='topic-btn';if(index===0)b.classList.add('active');b.textContent=key;b.addEventListener('click',()=>{topicButtonsContainer.querySelectorAll('.topic-btn').forEach(x=>x.classList.remove('active'));b.classList.add('active');renderKompositaTopic(key,detailContainer);});topicButtonsContainer.appendChild(b);});[['How Compound Words Are Built',renderKompositaBuild],['Learning Strategy',renderKompositaLearning]].forEach(([title,fn])=>{const b=document.createElement('button');b.className='topic-btn';b.textContent=title;b.addEventListener('click',()=>{topicButtonsContainer.querySelectorAll('.topic-btn').forEach(x=>x.classList.remove('active'));b.classList.add('active');fn(detailContainer);});topicButtonsContainer.appendChild(b);});if(groups.length)renderKompositaTopic(groups[0],detailContainer);}
function renderSimilarCategory() {
    topicLabel.textContent = 'Similar · Subtopics';
    topicButtonsContainer.innerHTML = '';
    const groups = [];
    const seen = new Set();
    SIMILAR_DATA.forEach(item => {
        const key = item.type + '|' + item.category;
        if (!seen.has(key)) {
            seen.add(key);
            groups.push({type:item.type, category:item.category});
        }
    });
    groups.forEach((group,index)=>{
        const btn=document.createElement('button');
        btn.className='topic-btn';
        if(index===0) btn.classList.add('active');
        const similarLabelMap = {
            'Noun|Exact same spelling': 'Nouns · Exact',
            'Noun|Recognisable': 'Nouns · Recognisable',
            'Noun|Similar spelling, although the English words are not that easy to recognize': 'Nouns · Similar',
            'Adjective|31 — Exact same spelling': 'Adjectives · Exact',
            'Adjective|Recognisable': 'Adjectives · Recognisable',
            'Adjective|68 — Mostly similar spelling & -isch adjectives': 'Adjectives · Similar'
        };
        btn.textContent = similarLabelMap[group.type + '|' + group.category] || ((group.type === 'Noun' ? 'Nouns' : 'Adjectives') + ' · Similar');
        btn.addEventListener('click',()=>{
            topicButtonsContainer.querySelectorAll('.topic-btn').forEach(b=>b.classList.remove('active'));
            btn.classList.add('active');
            renderSimilarTopic(group.type, group.category, detailContainer);
        });
        topicButtonsContainer.appendChild(btn);
    });
    if(groups.length) renderSimilarTopic(groups[0].type,groups[0].category, detailContainer);
}
function renderTopicContent(topic) {
    detailContainer.style.opacity = '0.5';
    
    setTimeout(() => {
        detailContainer.innerHTML = topic.html;
        const endingHost = detailContainer.querySelector('.ending-topic');
        if (endingHost) {
            renderEndingTopic(endingHost.dataset.ending, endingHost);
        }
        const similarHost = detailContainer.querySelector('.similar-topic');
        if (similarHost) {
            renderSimilarTopic(similarHost.dataset.type, similarHost.dataset.category, similarHost);
        }
        const crimeNounHost = detailContainer.querySelector('.crime-drama-nouns');
        if (crimeNounHost) {
            renderCrimeDramaNouns(crimeNounHost);
        }
        const crimeHost = detailContainer.querySelector('.crime-drama-adjectives');
        if (crimeHost) {
            renderCrimeDramaAdjectives(crimeHost);
        }
        const comparisonHost = detailContainer.querySelector('.comparison-cinema-host');
        if (comparisonHost) {
            renderComparisonCinema(comparisonHost);
        }
        const gesamtHost = detailContainer.querySelector('.gesamt-host');
        if (gesamtHost) {
            renderGesamtHosts(gesamtHost);
        }

        // Nouns: keep a single relevant category emoji on the content heading.
        if (currentCategory === 'nouns') {
            const nounHeading = detailContainer.querySelector('h1, h2, h3');
            if (nounHeading) {
                const current = nounHeading.textContent.trim();
                const clean = current.replace(/^[^\p{L}\p{N}]+/u, '').trim();
                nounHeading.textContent = `${headingEmoji(clean)} ${clean}`;
            }
        }
        
        if(window.innerWidth < 900) {
            detailContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        
        detailContainer.style.opacity = '1';
    }, 150);
}

function renderSimilarTopic(type, category, host) {
    host = host || detailContainer;
    const rows = SIMILAR_DATA.filter(item => item.type === type && item.category === category);
    const typeLabel = type === 'Noun' ? 'Nouns' : 'Adjectives';
    const similarHeadingMap = {
        'Noun|Exact same spelling': 'Nouns · Exact',
        'Noun|Recognisable': 'Nouns · Recognisable'
    };
    const similarHeading = similarHeadingMap[type + '|' + category] || (typeLabel + ' · ' + category);
    host.innerHTML = `
        <h2 class="similar-topic-title">${escapeHtml(similarHeading)}</h2>
        <p class="similar-topic-note">German word → English meaning → natural example sentence.</p>
        <div class="similar-table-wrap">
            <table class="similar-table">
                <thead>
                    <tr>
                        <th>Word</th>
                        <th>Meaning</th>
                        <th>Example sentence</th>
                        <th aria-label="Audio"></th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map((r) => `
                        <tr>
                            <td><strong>${escapeHtml(r.german)}</strong></td>
                            <td>${escapeHtml(r.english)}</td>
                            <td>
                                ${escapeHtml(r.sentence)}
                                <span class="similar-example-translation">${escapeHtml(r.explanation || '')}</span>
                            </td>
                            <td>
                                <button class="similar-speaker" type="button"
                                    title="Say the word, then the sentence"
                                    data-word="${escapeHtml(r.german)}"
                                    data-sentence="${escapeHtml(r.sentence)}"><span aria-hidden="true">🔊</span></button>
                            </td>
                        </tr>`).join('')}
                </tbody>
            </table>
        </div>
    `;
    host.querySelectorAll('.similar-speaker').forEach(btn => {
        btn.addEventListener('click', () => speakSequence(btn.dataset.word, btn.dataset.sentence));
    });
}

function renderEndingWord(word, key) {
    const safeWord = escapeHtml(word);
    const lower = word.toLowerCase();
    let suffixes = [];
    const k = String(key).toUpperCase();
    if (k === 'HEIT / KEIT') suffixes = ['heit','keit'];
    else if (k === 'UNG') suffixes = ['ung'];
    else if (k === 'LICH') suffixes = ['lich'];
    else if (k === 'ISCH') suffixes = ['isch'];
    else if (k === 'IEREN') suffixes = ['ieren'];
    else if (k === 'SCHAFT') suffixes = ['schaft'];
    else if (k === 'TION') suffixes = ['tion'];
    else if (k === 'CHEN') suffixes = ['chen'];
    const match = suffixes.map(x => ({x, i: lower.lastIndexOf(x)})).filter(o => o.i > 0).sort((a,b) => b.i-a.i)[0];
    if (!match) return safeWord;
    const i = match.i;
    return escapeHtml(word.slice(0,i)) + '<strong>' + escapeHtml(word.slice(i)) + '</strong>';
}

function renderEndingTopic(key, host) {
    const set = ENDINGS_DATA[key];
    if (!set) {
        host.innerHTML = '<div class="empty">Keine Daten für diese Endung.</div>';
        return;
    }

    const rows = set.rows;
    let html = `<h2 class="ending-title">${escapeHtml(key)}</h2>`;
    html += `<p class="ending-note">${escapeHtml(set.note)}</p>`;
    html += `<div class="ending-table-wrap"><table class="ending-table"><thead><tr><th>Word</th><th>Meaning</th><th>Example sentence</th><th aria-label="Audio"></th></tr></thead><tbody>`;

    rows.forEach((r) => {
        html += `<tr>
            <td>${renderEndingWord(r[1], key)}<span class="ending-root">${escapeHtml(r[0])}</span></td>
            <td><span class="ending-en">${escapeHtml(r[2])}</span></td>
            <td>${escapeHtml(r[3])}<span class="ending-translation">${escapeHtml(r[4])}</span></td>
            <td><button class="ending-speaker" type="button" title="Say the word, then the sentence" data-word="${escapeHtml(r[1]).replace(/&quot;/g, '&quot;')}" data-sentence="${escapeHtml(r[3]).replace(/&quot;/g, '&quot;')}"><span aria-hidden="true">🔊</span></button></td>
        </tr>`;
    });

    html += '</tbody></table></div>';
    host.innerHTML = html;

    host.querySelectorAll('.ending-speaker').forEach(btn => {
        btn.addEventListener('click', () => speakSequence(btn.dataset.word, btn.dataset.sentence));
    });
}

let speechTimer = null;
let speechGeneration = 0;
function playGerman(word, sentence = '') {
    const generation = ++speechGeneration;
    clearTimeout(speechTimer);
    if (!('speechSynthesis' in window)) {
        document.getElementById('speechStatus').textContent = 'Audio is unavailable in this browser.';
        return;
    }
    speechSynthesis.cancel();
    document.getElementById('speechStatus').textContent = '';
    const voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('de'));
    const utterance = text => {
        const u = new SpeechSynthesisUtterance(String(text));
        u.lang = 'de-DE';
        u.rate = .85;
        if (voice) u.voice = voice;
        u.onerror = event => {
            if (generation === speechGeneration && !['canceled', 'interrupted'].includes(event.error)) {
                document.getElementById('speechStatus').textContent = 'Audio could not play. Please check your browser’s speech settings.';
            }
        };
        return u;
    };
    const first = utterance(word || sentence);
    if (word && sentence) first.onend = () => {
        if (generation !== speechGeneration) return;
        speechTimer = setTimeout(() => {
            if (generation === speechGeneration) speechSynthesis.speak(utterance(sentence));
        }, 250);
    };
    speechSynthesis.speak(first);
}
function speakSequence(word, sentence) {
    playGerman(word, sentence);
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]));
}

function setupThemeToggle() {
    // Storage can be unavailable in private, sandboxed, or local-file contexts.
    let savedTheme = null;
    try {
        savedTheme = window.localStorage.getItem('theme');
    } catch (_) {
        // Theme switching still works for this visit; only persistence is unavailable.
    }

    if (savedTheme === 'light') {
        document.body.classList.add('light');
        themeToggle.textContent = '☾ Dunkel';
    }

    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light');
        const isLight = document.body.classList.contains('light');
        themeToggle.textContent = isLight ? '☾ Dunkel' : '☀︎ Hell';
        try {
            window.localStorage.setItem('theme', isLight ? 'light' : 'dark');
        } catch (_) {
            // Do not break the toggle when the browser blocks persistent storage.
        }
    });
}

/* Source-synced Pronouns & Connectors / Adverbs & Other Words */

function installSourceVocabularyCopies() {
    const nounTopics = VOCAB_DATA.nouns?.topics || [];
    const pronounTopic = nounTopics.find(t => t.title === 'Pronouns & Connectors');
    if (pronounTopic) pronounTopic.html = '<div class="source-pronoun-host"></div>';

    const verbTopics = VOCAB_DATA.verbs?.topics || [];
    const adverbTopic = verbTopics.find(t => t.title === 'Adverbs & Other Words');
    if (adverbTopic) adverbTopic.html = '<div class="source-adverb-host"></div>';
}

function renderSourceVocabularyHosts() {
    const ph = detailContainer.querySelector('.source-pronoun-host');
    if (ph) renderSharedVocabularyTable('Pronomen & Konnektoren', 'English meanings, example sentences, and English translations.', SOURCE_PRONOUN_CONNECTOR_ROWS, ph);
    const ah = detailContainer.querySelector('.source-adverb-host');
    if (ah) renderSharedVocabularyTable('Adverbien & Andere Wörter', 'English meanings, example sentences, and English translations.', SOURCE_ADVERB_OTHER_ROWS, ah);
}

const _origRenderTopicContentFinal = renderTopicContent;
renderTopicContent = function(topic) {
    _origRenderTopicContentFinal(topic);
    renderSourceVocabularyHosts();
};

installSourceVocabularyCopies();

function toggleMobileTopics(open){
    const shell=document.querySelector('.topic-shell');
    if(!shell) return;
    shell.classList.toggle('mobile-topics-collapsed', !open);
    document.querySelector('.mobile-topic-pill')?.setAttribute('aria-expanded',String(open));
}

document.addEventListener('DOMContentLoaded', init);
