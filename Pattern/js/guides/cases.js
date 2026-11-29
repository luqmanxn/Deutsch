function renderCasesGuide(){
  // Each case gets its own focused sheet: case role + related tables + five examples.
  // The tables below reuse the same values shown in the general grammar cheat sheets,
  // but only the selected case row is shown so the learner sees exactly what matters.
  const cases={
    "Nominative":{
      q:"Wer? / Was?",
      role:"Subject",
      explain:"The subject is the person, animal, or thing that does the action or is being described. Ask Wer? for people and Was? for things.",
      quick:"Look for who or what is doing the action: Der Mann liest. → Wer liest? Der Mann.",
      article:["der","die","das","die"],
      pronouns:["ich","du","er / sie / es","wir","ihr","sie / Sie"],
      adjective:[
        ["Type 1 · definite","der -e","das -e","die -e","die -en"],
        ["Type 2 · indefinite","ein -er","ein -es","eine -e","keine -en"],
        ["Type 3 · no article","-er","-es","-e","-e"]
      ],
      examples:[
        ["Der Mann kommt.","Who is coming? → der Mann"],
        ["Was ist das? – Das Buch.","What is that? → das Buch"],
        ["Der Hund bellt.","Who is barking? → der Hund"],
        ["der gute Mann","definite article + adjective ending"],
        ["ein alter Mann","indefinite article + adjective ending"]
      ]
    },
    "Accusative":{
      q:"Wen? / Was?",
      role:"Direct object",
      explain:"The direct object is the person or thing directly affected by the action. Ask Wen? for people and Was? for things.",
      quick:"Find what the action directly hits: Ich sehe den Mann. → Wen sehe ich? Den Mann.",
      article:["den","die","das","die"],
      pronouns:["mich","dich","ihn / sie / es","uns","euch","sie / Sie"],
      adjective:[
        ["Type 1 · definite","den -en","das -e","die -e","die -en"],
        ["Type 2 · indefinite","einen -en","ein -es","eine -e","keine -en"],
        ["Type 3 · no article","-en","-es","-e","-e"]
      ],
      examples:[
        ["Ich sehe den Mann.","Whom do I see? → den Mann"],
        ["Wen siehst du? – Ich sehe ihn.","Question: Wen? → ihn"],
        ["Was kaufst du? – Den Apfel.","Question: Was? → den Apfel"],
        ["den alten Mann","definite article + adjective ending"],
        ["einen alten Mann","indefinite article + adjective ending"]
      ]
    },
    "Dative":{
      q:"Wem?",
      role:"Indirect object",
      explain:"The dative often marks the person who receives, gets, hears, or benefits from something. Ask Wem? and often think “to/for whom?”.",
      quick:"Find the receiver: Ich gebe dem Hund einen Knochen. → Wem gebe ich einen Knochen? Dem Hund.",
      article:["dem","der","dem","den + -n"],
      pronouns:["mir","dir","ihm / ihr / ihm","uns","euch","ihnen / Ihnen"],
      adjective:[
        ["Type 1 · definite","dem -en","dem -en","der -en","den -en"],
        ["Type 2 · indefinite","einem -en","einem -en","einer -en","keinen -en"],
        ["Type 3 · no article","-em","-em","-er","-en"]
      ],
      examples:[
        ["Ich helfe dem Mann.","To whom do I help? → dem Mann"],
        ["Ich gebe dem Hund einen Knochen.","To whom do I give it? → dem Hund"],
        ["Wem gibst du das? – Ihm.","Question: Wem? → ihm"],
        ["mit dem alten Mann","dative + adjective ending"],
        ["mit meinem alten Vater","possessive + dative adjective ending"]
      ]
    },
    "Genitive":{
      q:"Wessen?",
      role:"Possession / relationship",
      explain:"The genitive shows possession or a close relationship between nouns. Ask Wessen? to find who or what something belongs to.",
      quick:"Look for the owner or relationship: das Auto des Mannes → Whose car? des Mannes.",
      article:["des","der","des","der"],
      pronouns:["meiner","deiner","seiner / ihrer / seiner","unser","euer","ihrer / Ihrer"],
      adjective:[
        ["Type 1 · definite","des -en","des -en","der -en","der -en"],
        ["Type 2 · indefinite","eines -en","eines -en","einer -en","keiner -en"],
        ["Type 3 · no article","-en","-en","-er","-er"]
      ],
      examples:[
        ["Das Auto des Mannes.","Whose car? → des Mannes"],
        ["Wessen Buch ist das? – Des Lehrers Buch.","Question: Wessen? → des Lehrers"],
        ["Das Spielzeug des Hundes ist neu.","Whose toy? → des Hundes"],
        ["des kleinen Kindes","genitive + adjective ending"],
        ["des guten Mannes","genitive + adjective ending"]
      ]
    }
  };

  if(currentSub!=="Cheat Sheet"){
    const c=cases[currentSub];
    const searchable=`${currentSub} ${c.q} ${c.role} ${c.article.join(" ")} ${c.pronouns.join(" ")} ${c.examples.flat().join(" ")}`;
    if(!matchesSearch(searchable))return emptyState();

    const articleTable=`<table class="case-focus-table"><thead><tr><th>Maskulin</th><th>Feminin</th><th>Neutral</th><th>Plural</th></tr></thead><tbody><tr>${c.article.map(x=>`<td>${esc(x)}</td>`).join("")}</tr></tbody></table>`;
    const pronounTable=`<table class="case-focus-table"><thead><tr><th>ich</th><th>du</th><th>er / sie / es</th><th>wir</th><th>ihr</th><th>sie / Sie</th></tr></thead><tbody><tr>${c.pronouns.map(x=>`<td>${esc(x)}</td>`).join("")}</tr></tbody></table>`;
    const adjectiveTable=`<table class="case-focus-table adjective-case-table"><thead><tr><th>Type</th><th>Maskulin</th><th>Neutral</th><th>Feminin</th><th>Plural</th></tr></thead><tbody>${c.adjective.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

    return `<section class="grammar-shell case-focus">
      <h2 class="grammar-title">${esc(currentSub.toUpperCase())} CASE</h2>
      <div class="grammar-subtitle"><b>${esc(c.q)}</b> · ${esc(c.role)} — ${esc(c.explain)}</div>
      <div class="case-help">
        <div class="case-help-title">Quick rule</div>
        <div class="case-help-text">${esc(c.quick)}</div>
      </div>

      <div class="case-focus-grid">
        <article class="grammar-box">
          <div class="grammar-box-head">Artikel · ${esc(currentSub)}</div>
          ${articleTable}
        </article>
        <article class="grammar-box">
          <div class="grammar-box-head">Pronomen · ${esc(currentSub)}</div>
          ${pronounTable}
        </article>
      </div>

      <article class="grammar-box case-ending-box">
        <div class="grammar-box-head">Adjektivendungen · ${esc(currentSub)}</div>
        ${adjectiveTable}
      </article>

      <article class="grammar-box case-example-box">
        <div class="grammar-box-head">EXAMPLE · 5 Beispiele</div>
        <ol class="case-example-list">${c.examples.map(([de,en],i)=>`<li><span class="case-example-number">${i+1}</span><div><strong>${esc(de)}</strong><div>${esc(en)}</div></div></li>`).join("")}</ol>
      </article>
    </section>`;
  }

  return `
  <section class="cases-sheet">
    <div class="cases-sheet-head">
      <h2 class="cases-sheet-title">GERMAN CASES</h2>
      <div class="cases-sheet-subtitle">DER • DIE • DAS • DEN</div>
    </div>

    <div class="cases-sheet-grid">
      <article class="case-block">
        <div class="case-block-head">Die vier Fälle</div>
        <table class="case-table">
          <thead><tr><th>Fall</th><th>Frage</th><th>Verwendung</th></tr></thead>
          <tbody>
            <tr><td>Nominativ</td><td>Wer oder was?</td><td>Wer/was performs the action or is described?</td></tr>
            <tr><td>Akkusativ</td><td>Wen oder was?</td><td>Who/what is directly affected by the action?</td></tr>
            <tr><td>Dativ</td><td>Wem?</td><td>Who receives or benefits from something?</td></tr>
            <tr><td>Genitiv</td><td>Wessen?</td><td>Who/what owns or is related to something?</td></tr>
          </tbody>
        </table>
      </article>

      <article class="case-block">
        <div class="case-block-head">Artikel im Überblick</div>
        <table class="case-table">
          <thead><tr><th>Fall</th><th>Maskulin</th><th>Feminin</th><th>Neutral</th><th>Plural</th></tr></thead>
          <tbody>
            <tr><td>Nominativ</td><td>der</td><td>die</td><td>das</td><td>die</td></tr>
            <tr><td>Akkusativ</td><td>den</td><td>die</td><td>das</td><td>die</td></tr>
            <tr><td>Dativ</td><td>dem</td><td>der</td><td>dem</td><td>den +n</td></tr>
            <tr><td>Genitiv</td><td>des</td><td>der</td><td>des</td><td>der</td></tr>
          </tbody>
        </table>
      </article>

      <article class="case-block">
        <div class="case-block-head">Pronomen im Überblick</div>
        <table class="case-table">
          <thead><tr><th>Fall</th><th>ich</th><th>du</th><th>er/sie/es</th><th>wir</th><th>ihr</th><th>sie/Sie</th></tr></thead>
          <tbody>
            <tr><td>Nominativ</td><td>ich</td><td>du</td><td>er/sie/es</td><td>wir</td><td>ihr</td><td>sie/Sie</td></tr>
            <tr><td>Akkusativ</td><td>mich</td><td>dich</td><td>ihn/sie/es</td><td>uns</td><td>euch</td><td>sie/Sie</td></tr>
            <tr><td>Dativ</td><td>mir</td><td>dir</td><td>ihm/ihr/ihm</td><td>uns</td><td>euch</td><td>ihnen/Ihnen</td></tr>
            <tr><td>Genitiv</td><td>meiner</td><td>deiner</td><td>seiner/ihrer/ seiner</td><td>unser</td><td>euer</td><td>ihrer/Ihrer</td></tr>
          </tbody>
        </table>
      </article>

      <article class="case-block">
        <div class="case-block-head">Präpositionen + Fälle</div>
        <div class="case-copy">
          <p><strong>Akkusativ (Bewegung / Richtung)</strong><br>durch, für, gegen, ohne, um, bis, entlang, über, unter, vor, zwischen</p>
          <p><strong>Dativ (Ort / Position)</strong><br>aus, bei, mit, nach, seit, von, zu, außer, gegenüber, hinter, in, neben, auf, an</p>
          <p><strong>Wechselpräpositionen</strong><br>an, auf, hinter, in, neben, über, unter, vor, zwischen</p>
          <p>Akkusativ = Bewegung (Wohin?)<br>Dativ = Ort (Wo?)</p>
        </div>
      </article>

      <article class="case-block">
        <div class="case-block-head">W-Beispiele</div>
        <table class="case-table">
          <thead><tr><th>Frage</th><th>Fall</th><th>Beispiel</th></tr></thead>
          <tbody>
            <tr><td>Wer?</td><td>Nominativ</td><td>Wer kommt? – Der Mann.</td></tr>
            <tr><td>Was?</td><td>Nominativ</td><td>Was ist das? – Das Buch.</td></tr>
            <tr><td>Wen?</td><td>Akkusativ</td><td>Wen siehst du? – Ich sehe ihn.</td></tr>
            <tr><td>Was?</td><td>Akkusativ</td><td>Was kaufst du? – Den Apfel.</td></tr>
            <tr><td>Wem?</td><td>Dativ</td><td>Wem gibst du das? – Ihm.</td></tr>
            <tr><td>Wo?</td><td>Dativ</td><td>Wo bist du? – In der Schule.</td></tr>
            <tr><td>Wessen?</td><td>Genitiv</td><td>Wessen Buch ist das? – Des Lehrers Buch.</td></tr>
          </tbody>
        </table>
      </article>

      <article class="case-block">
        <div class="case-block-head">Beispiele in Sätzen</div>
        <ul class="case-sentence-list">
          <li>• <b>Nominativ:</b> Der Hund bellt.<br>&nbsp;&nbsp;(Wer bellt?)</li>
          <li>• <b>Akkusativ:</b> Ich sehe den Hund.<br>&nbsp;&nbsp;(Wen sehe ich?)</li>
          <li>• <b>Dativ:</b> Ich gebe dem Hund einen Knochen.<br>&nbsp;&nbsp;(Wem gebe ich?)</li>
          <li>• <b>Genitiv:</b> Das Spielzeug des Hundes ist neu.<br>&nbsp;&nbsp;(Wessen Spielzeug?)</li>
        </ul>
      </article>
    </div>

    <div class="case-sheet-bottom">
      <article class="case-block">
        <div class="case-block-head">Adjektivendungen nach bestimmtem Artikel</div>
        <table class="case-table">
          <thead><tr><th>Fall</th><th>Maskulin</th><th>Feminin</th><th>Neutral</th><th>Plural</th></tr></thead>
          <tbody>
            <tr><td>Nominativ</td><td>der gute Mann</td><td>die gute Frau</td><td>das gute Kind</td><td>die guten Kinder</td></tr>
            <tr><td>Akkusativ</td><td>den guten Mann</td><td>die gute Frau</td><td>das gute Kind</td><td>die guten Kinder</td></tr>
            <tr><td>Dativ</td><td>dem guten Mann</td><td>der guten Frau</td><td>dem guten Kind</td><td>den guten Kindern</td></tr>
            <tr><td>Genitiv</td><td>des guten Mannes</td><td>der guten Frau</td><td>des guten Kindes</td><td>der guten Kinder</td></tr>
          </tbody>
        </table>
      </article>

      <article class="case-block">
        <div class="case-block-head">Nützliche Tipps</div>
        <div class="case-copy">
          <ul class="case-bullets">
            <li>Artikel zeigen den Fall.</li>
            <li>Frage nach dem Fall.</li>
            <li>Präpositionen helfen dir.</li>
            <li>Übung macht den Meister!</li>
          </ul>
        </div>
      </article>
    </div>

    <div class="case-memory">
      <div class="case-memory-icon">💡</div>
      <div><strong>Quick rule:</strong><span>The four cases, articles, pronouns, prepositions, and adjective endings in one place.</span></div>
    </div>
  </section>`;
}
function renderGrammarCheat(){
  const q=search.value.trim().toLowerCase();
  if(q && !TOPICS[currentTopic].searchable.some(x=>x.toLowerCase().includes(q)))return emptyState();

  const definite=[
    ["Nom","der","das","die","die"],
    ["Akk","den","das","die","die"],
    ["Dat","dem","dem","der","den"],
    ["Gen","des","des","der","der"]
  ];
  const indefinite=[
    ["Nom","ein","ein","eine"],
    ["Akk","einen","ein","eine"],
    ["Dat","einem","einem","einer"],
    ["Gen","eines","eines","einer"]
  ];
  const relative=[
    ["Nom","der","das","die","die"],
    ["Akk","den","das","die","die"],
    ["Dat","dem","dem","der","denen"],
    ["Gen","dessen","dessen","deren","deren"]
  ];
  const personal=[
    ["Nom","ich","du","er","sie","es","wir","ihr","Sie"],
    ["Akk","mich","dich","ihn","sie","es","uns","euch","Sie"],
    ["Dat","mir","dir","ihm","ihr","ihm","uns","euch","Ihnen"],
    ["Gen","meiner","deiner","seiner","ihrer","seiner","unser","euer","Ihrer"]
  ];
  const reflexive=[
    ["Akk","mich","dich","sich","uns","euch"],
    ["Dat","mir","dir","sich","uns","euch"]
  ];
  const possessive=[
    ["Nom masc/neut","mein","dein","sein","ihr","sein","unser","euer","Ihr"],
    ["Nom fem/pl","meine","deine","seine","ihre","seine","unsere","eure","Ihre"],
    ["Akk masc","meinen","deinen","seinen","ihren","seinen","unseren","euren","Ihren"],
    ["Akk neut","mein","dein","sein","ihr","sein","unser","euer","Ihr"],
    ["Akk fem/pl","meine","deine","seine","ihre","seine","unsere","eure","Ihre"],
    ["Dat masc/neut","meinem","deinem","seinem","ihrem","seinem","unserem","eurem","Ihrem"],
    ["Dat fem","meiner","deiner","seiner","ihrer","seiner","unserer","eurer","Ihrer"],
    ["Dat pl","meinen","deinen","seinen","ihren","seinen","unseren","euren","Ihren"],
    ["Gen masc/neut","meines","deines","seines","ihres","seines","unseres","eures","Ihres"],
    ["Gen fem/pl","meiner","deiner","seiner","ihrer","seiner","unserer","eurer","Ihrer"]
  ];
  const aux=[
    ["ich","werde","wurde","habe","hatte","bin","war"],
    ["du","wirst","wurdest","hast","hattest","bist","warst"],
    ["er","wird","wurde","hat","hatte","ist","war"],
    ["wir/sie","werden","wurden","haben","hatten","sind","waren"],
    ["ihr","werdet","wurdet","habt","hattet","seid","wart"]
  ];
  const modal=[
    ["ich/er","will","soll","muss","kann","darf"],
    ["du","willst","sollst","musst","kannst","darfst"],
    ["wir/sie/Sie","wollen","sollen","müssen","können","dürfen"],
    ["ihr","wollt","sollt","müsst","könnt","dürft"]
  ];

  const table=(headers,rows)=>`<table class="grammar-table"><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

  if(currentSub==="Pronouns"){
    const personalCompact = [
      ["ich","mich","mir","meiner"],
      ["du","dich","dir","deiner"],
      ["er","ihn","ihm","seiner"],
      ["sie","sie","ihr","ihrer"],
      ["es","es","ihm","seiner"],
      ["wir","uns","uns","unser"],
      ["ihr","euch","euch","euer"],
      ["sie / Sie","sie / Sie","ihnen / Ihnen","ihrer / Ihrer"]
    ];

    const reflexiveCompact = [
      ["ich","mich","mir"],
      ["du","dich","dir"],
      ["er / sie / es","sich","sich"],
      ["wir","uns","uns"],
      ["ihr","euch","euch"],
      ["sie / Sie","sich","sich"]
    ];

    const possessiveCompact = [
      ["ich","mein / meine","meinen","meinem","meiner"],
      ["du","dein / deine","deinen","deinem","deiner"],
      ["er","sein / seine","seinen","seinem","seiner"],
      ["sie","ihr / ihre","ihren","ihrem","ihrer"],
      ["es","sein / seine","seinen","seinem","seiner"],
      ["wir","unser / unsere","unseren","unserem","unserer"],
      ["ihr","euer / eure","euren","eurem","eurer"],
      ["Sie / sie","Ihr / ihre","Ihren / ihre","Ihrem / ihrem","Ihrer / ihrer"]
    ];

    return `<section class="grammar-cheat pronouns-page">
      <div class="grammar-cheat-head">
        <h2 class="grammar-cheat-title">Pronomen</h2>
        <p class="pronouns-intro">Personal-, Reflexiv-, Possessiv- und Relativpronomen kompakt nach Fall.</p>
      </div>

      <article class="grammar-box pronoun-wide">
        <div class="grammar-box-head">Personalpronomen</div>
        ${table(
          ["","Nominativ","Akkusativ","Dativ","Genitiv"],
          personalCompact.map(r=>[r[0],r[0],r[1],r[2],r[3]])
        )}
      </article>

      <div class="pronoun-grid">
        <article class="grammar-box">
          <div class="grammar-box-head">Reflexivpronomen</div>
          ${table(["","Akkusativ","Dativ"],reflexiveCompact)}
        </article>

        <article class="grammar-box">
          <div class="grammar-box-head">Relativpronomen</div>
          ${table(
            ["Fall","Masc.","Neut.","Fem.","Plural"],
            relative
          )}
        </article>
      </div>

      <article class="grammar-box pronoun-wide">
        <div class="grammar-box-head">Possessivpronomen · Grundformen</div>
        ${table(
          ["Person","Nominativ","Akkusativ masc.","Dativ","Genitiv"],
          possessiveCompact
        )}
      </article>
    </section>`;
  }

  if(currentSub==="Prepositions"){
    return `<section class="grammar-cheat">
      <div class="grammar-cheat-head"><h2 class="grammar-cheat-title">GRAMMAR · PREPOSITIONS</h2></div>
      <div class="grammar-box">
        <div class="grammar-box-head">AKKUSATIV · DATIV · WECHSELPRÄPOSITIONEN</div>
        <div class="prep-venn">
          <div class="venn-circle left">
            <div class="venn-title">AKKUSATIV<br><span>WOHIN?</span></div>
            bis<br>durch<br>für<br>ohne<br>gegen<br>um
          </div>
          <div class="venn-circle right">
            <div class="venn-title">DATIV<br><span>WO?</span></div>
            ab<br>außer<br>zu<br>nach<br>gegenüber<br>bei<br>von<br>aus<br>mit<br>seit
          </div>
          <div class="venn-overlap"><b>Wechsel-<br>präpositionen</b><br>an · auf · in<br>neben · hinter<br>über · unter<br>vor · zwischen</div>
          <div class="venn-note">Bewegung / Richtung → Akkusativ &nbsp; • &nbsp; Ort / Position → Dativ</div>
        </div>
        <div class="grammar-box-copy common-endings">
          <h4>Common Endings</h4>
          <ul>
            <li><b>Masculine:</b> -ant, -ast, -ich, -ig, -ling, -or, -us.</li>
            <li><b>Feminine:</b> -e, -a, -anz, -enz, -ei, -ie, -heit, -keit, -ik, -sion, -tion, -sis, -tät, -ung, -ur, -schaft.</li>
            <li><b>Neuter:</b> -chen, -lein, -erl, -icht, -il, -it, -ma, -ment, -nis, -sal, -tel, -tum, -um.</li>
          </ul>
        </div>
      </div>
    </section>`;
  }

  if(currentSub==="Verb Forms"){
    return `<section class="grammar-cheat">
      <div class="grammar-cheat-head"><h2 class="grammar-cheat-title">GRAMMAR · VERB FORMS</h2></div>
      <div class="aux-grid">
        <article class="grammar-box">${'<div class="grammar-box-head">werden · haben · sein</div>'+table(["","werden present","werden past","haben present","haben past","sein present","sein past"],aux)}</article>
        <article class="grammar-box">${'<div class="grammar-box-head">Modalverben</div>'+table(["","wollen","sollen","müssen","können","dürfen"],modal)}</article>
      </div>
    </section>`;
  }

  return `<section class="grammar-cheat">
    <div class="grammar-cheat-head"><h2 class="grammar-cheat-title">GERMAN GRAMMAR</h2></div>
    <div class="grammar-cheat-grid">
      <article class="grammar-box">${'<div class="grammar-box-head">bestimmte Artikel</div>'+table(["","Masc","Neu","fem","pl"],definite)}</article>
      <article class="grammar-box">${'<div class="grammar-box-head">unbestimmte Artikel</div>'+table(["","Masc","Neu","fem"],indefinite)}</article>
      <article class="grammar-box">${'<div class="grammar-box-head">Relativpronomen</div>'+table(["","Masc","Neu","fem","pl"],relative)}</article>
      <article class="grammar-box wide">${'<div class="grammar-box-head">Personalpronomen</div>'+table(["Fall","ich","du","er","sie","es","wir","ihr","Sie"],personal)}</article>
      <article class="grammar-box">${'<div class="grammar-box-head">Reflexivpronomen</div>'+table(["Fall","ich","du","er/sie/es","wir","ihr"],reflexive)}</article>
      <article class="grammar-box full">${'<div class="grammar-box-head">Possessivpronomen</div>'+table(["","ich","du","er","sie","es","wir","ihr","Sie/sie"],possessive)}</article>
    </div>
  </section>`;
}

