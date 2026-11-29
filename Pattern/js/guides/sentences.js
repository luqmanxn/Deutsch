function renderSentenceGuide(){
  const data={
    "Main Clause":{
      title:"MAIN CLAUSE · VERB POSITION 2",
      rule:"The finite verb stays in position 2. The subject does not have to be first.",
      rows:[["Ich","lerne","heute Deutsch."],["Heute","lerne","ich Deutsch."],["In Berlin","wohnt","meine Schwester."]]
    },
    "Verb Bracket":{
      title:"VERB BRACKET",
      rule:"When a sentence has a separable verb, modal verb or perfect tense, the verb parts frame the middle of the sentence.",
      rows:[["Ich","habe","gestern viel gearbeitet."],["Ich","muss","heute lange arbeiten."],["Ich","rufe","dich später an."]]
    },
    "Questions":{
      title:"QUESTIONS",
      rule:"Yes/no questions usually put the finite verb first. W-questions put the question word first, then the finite verb.",
      rows:[["Kommst","du morgen?","yes/no"],["Wann","kommst du?","W-question"],["Warum","lernst du Deutsch?","W-question"]]
    },
    "Subordinate Clauses":{
      title:"SUBORDINATE CLAUSES",
      rule:"Words such as weil, dass, obwohl, wenn and nachdem send the finite verb to the end of the subordinate clause.",
      rows:[["weil ich","Deutsch","lerne"],["obwohl er","sehr müde","ist"],["dass wir","morgen","kommen"]]
    },
    "Infinitive Clauses":{
      title:"INFINITIVE CLAUSES",
      rule:"Common patterns include zu + infinitive and um ... zu for purpose.",
      rows:[["Ich versuche,","Deutsch","zu lernen."],["Ich lerne,","um die Prüfung","zu bestehen."],["Sie ging, ohne","ein Wort","zu sagen."]] 
    }
  };
  const d=data[currentSub]||data["Main Clause"];
  return `<section class="grammar-shell"><h2 class="grammar-title">${d.title}</h2><div class="grammar-subtitle">${esc(d.rule)}</div><article class="grammar-box full"><div class="grammar-box-head">Satzmuster</div><table class="grammar-table"><thead><tr><th>Teil 1</th><th>Verb</th><th>Rest</th></tr></thead><tbody>${d.rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></article>${simpleDarkCard("Quick rule","Build the sentence around the finite verb",currentSub==="Subordinate Clauses"?"Main clause → verb position 2. Subordinate clause → finite verb at the end.":currentSub==="Questions"?"Yes/no → verb first. W-question → question word first, then verb.":"Find the finite verb first, then check where the second verb part belongs.")}</section>`;
}

function renderNegationGuide(){
  const data={
    "nicht vs kein":[["kein + noun","Ich habe kein Auto."],["nicht + verb / adjective / sentence","Ich komme nicht. / Das ist nicht teuer."],["kein ... mehr","Ich habe kein Geld mehr."],["nicht mehr","Ich wohne nicht mehr dort."]],
    "Negation Words":[["nie","I never / never"],["niemand","nobody"],["nichts","nothing"],["noch nicht","not yet"],["nirgendwo","nowhere"]],
    "Position of nicht":[["Adjective","Das ist nicht gut."],["Verb phrase","Ich kann heute nicht kommen."],["Place / detail","Ich wohne nicht in Berlin."],["Whole idea","Ich habe es nicht gemacht."]],
    "Common Mistakes":[["❌ Ich habe nicht Auto.","✓ Ich habe kein Auto."],["❌ Ich bin kein müde.","✓ Ich bin nicht müde."],["❌ Ich habe nicht mehr kein Geld.","✓ Ich habe kein Geld mehr."]]
  };
  const rows=data[currentSub]||data["nicht vs kein"];
  return `<section class="grammar-shell"><h2 class="grammar-title">${esc(currentSub.toUpperCase())}</h2><div class="grammar-subtitle">Negation changes depending on what you are denying.</div><article class="grammar-box full"><div class="grammar-box-head">Reference</div><table class="grammar-table"><thead><tr><th>Pattern</th><th>Example / correction</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("")}</tbody></table></article>${simpleDarkCard("Quick rule","kein = no / not a + noun","Use kein with nouns without a definite article. Use nicht for verbs, adjectives, adverbs, places and whole statements.")}</section>`;
}

function renderConnectorGuide(){
  const data={
    "Cause":[["weil","..., weil ich müde bin."],["da","Da ich müde bin, bleibe ich zu Hause."],["denn","Ich bleibe zu Hause, denn ich bin müde."]],
    "Contrast":[["aber","Ich bin müde, aber ich lerne."],["obwohl","Obwohl ich müde bin, lerne ich."],["trotzdem","Ich bin müde. Trotzdem lerne ich."]],
    "Condition":[["wenn","Wenn ich Zeit habe, lerne ich."],["falls","Falls es regnet, bleiben wir zu Hause."]],
    "Purpose":[["damit","Ich lerne, damit ich die Prüfung bestehe."],["um ... zu","Ich lerne, um die Prüfung zu bestehen."]],
    "Time":[["bevor","Bevor ich schlafe, lese ich."],["nachdem","Nachdem ich gegessen habe, gehe ich spazieren."],["während","Während ich lerne, hört er Musik."],["seitdem","Seitdem ich hier wohne, spreche ich mehr Deutsch."]]
  };
  const rows=data[currentSub]||data["Cause"];
  return `<section class="grammar-shell"><h2 class="grammar-title">${esc(currentSub.toUpperCase())} CONNECTORS</h2><div class="grammar-subtitle">Learn connectors together with the word order they create.</div><article class="grammar-box full"><div class="grammar-box-head">Connector + sentence pattern</div><table class="grammar-table"><thead><tr><th>Connector</th><th>Example</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("")}</tbody></table></article>${simpleDarkCard("Fast distinction","weil · denn · deshalb","weil → subordinate clause, verb at the end. denn → normal main-clause order. deshalb → adverbial connector, verb remains in position 2.")}</section>`;
}

function renderRelativeGuide(){
  const data={
    "Relative Pronouns":[["Nom.","der / die / das / die","Der Mann, der dort steht, ..."],["Akk.","den / die / das / die","Der Mann, den ich sehe, ..."],["Dat.","dem / der / dem / denen","Der Mann, dem ich helfe, ..."],["Gen.","dessen / deren","Die Frau, deren Auto ..."]],
    "Relative Clause Word Order":[["Main clause","Das ist der Mann"],["Relative clause","der dort arbeitet."],["Combined","Das ist der Mann, der dort arbeitet."]],
    "was / wo":[["was","Das ist alles, was ich weiß."],["wo","Das ist die Stadt, wo ich geboren bin."],["wo + preposition","Das ist das Haus, in dem ich wohne."]]
  };
  const rows=data[currentSub]||data["Relative Pronouns"];
  return `<section class="grammar-shell"><h2 class="grammar-title">${esc(currentSub.toUpperCase())}</h2><div class="grammar-subtitle">The antecedent gives the gender; the relative clause determines the case.</div><article class="grammar-box full"><div class="grammar-box-head">Reference</div><table class="grammar-table"><thead><tr><th>Role</th><th>Form</th><th>Example</th></tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></article>${simpleDarkCard("Key rule","Gender from the noun · case from the clause","In der Mann, den ich sehe, Mann is masculine, but den is accusative because it is the object of sehe.")}</section>`;
}

function renderWordOrderGuide(){
  const cards={
    "Main Clause":["Verb in position 2","Heute <b>lerne</b> ich Deutsch.","Subject can move, but the finite verb stays second."],
    "Question":["Verb early","<b>Lernst</b> du heute Deutsch?","Yes/no questions put the finite verb first."],
    "Subordinate Clause":["Verb at the end","…, weil ich Deutsch <b>lerne</b>.","Words like weil, obwohl and dass send the finite verb to the end."]
  };
  const c=cards[currentSub];

  return `<div class="topic-grid">
    ${simpleDarkCard(c[0],c[1],c[2])}
    ${simpleDarkCard(
      "Quick rule",
      currentSub==="Subordinate Clause"?"Signal word → verb goes to the end":(currentSub==="Question"?"Yes/no question → finite verb first":"Main clause → finite verb second"),
      currentSub==="Subordinate Clause"?"Example: Ich bleibe zu Hause, weil ich müde bin. The conjunction weil sends the finite verb bin to the end.":(currentSub==="Question"?"Example: Kommst du morgen? The finite verb kommst comes first.":"Example: Heute lerne ich Deutsch. Even when Heute comes first, lerne stays in position 2.")
    )}
  </div>`;
}

