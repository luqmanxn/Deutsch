function renderVerbsGuide(){
  const tenses = {
    "Präsens":{
      trick:"Verb stays in the present. Use the normal present ending; the sentence context tells you whether it means now or a regular action.",
      formula:"Stamm + Personalendung",
      examples:[
        "Ich lerne jeden Abend Deutsch.",
        "Heute arbeitet Anna im Büro.",
        "Wir wohnen seit zwei Jahren hier.",
        "Der Zug fährt um acht Uhr.",
        "Ich komme morgen zu dir."
      ]
    },
    "Präteritum":{
      trick:"Use the simple past especially for written German and very common verbs such as sein, haben and modal verbs.",
      formula:"Präteritum form of the finite verb",
      examples:[
        "Gestern war ich sehr müde.",
        "Er hatte keine Zeit.",
        "Wir gingen nach Hause.",
        "Sie musste lange arbeiten.",
        "Als Kind spielte ich oft im Garten."
      ]
    },
    "Perfekt":{
      trick:"Use haben or sein in the present + Partizip II. This is the most common past tense in everyday speech.",
      formula:"haben/sein + Partizip II",
      examples:[
        "Ich habe gestern Deutsch gelernt.",
        "Anna hat einen Kuchen gebacken.",
        "Wir sind nach Berlin gefahren.",
        "Er hat seine Hausaufgaben gemacht.",
        "Sie ist früh aufgestanden."
      ]
    },
    "Plusquamperfekt":{
      trick:"Think 'past before past': use the Präteritum of haben or sein + Partizip II.",
      formula:"hatte/war + Partizip II",
      examples:[
        "Ich hatte schon gegessen, bevor er kam.",
        "Sie war bereits gegangen, als ich anrief.",
        "Wir hatten den Film schon gesehen.",
        "Er hatte seine Arbeit beendet.",
        "Nachdem sie aufgestanden war, machte sie Kaffee."
      ]
    },
    "Futur I":{
      trick:"Use werden + infinitive. It expresses future actions or a guess about the present.",
      formula:"werden + Infinitiv",
      examples:[
        "Ich werde morgen Deutsch lernen.",
        "Wir werden am Wochenende reisen.",
        "Sie wird später anrufen.",
        "Er wird bald eine neue Wohnung finden.",
        "Das wird sicher ein guter Tag."
      ]
    },
    "Futur II":{
      trick:"Use werden + Partizip II + haben/sein. It describes an action that will be finished by a future point.",
      formula:"werden + Partizip II + haben/sein",
      examples:[
        "Ich werde die Aufgabe bis morgen beendet haben.",
        "Sie wird bis acht Uhr angekommen sein.",
        "Wir werden das Buch bis Freitag gelesen haben.",
        "Er wird die Prüfung bestanden haben.",
        "Bis nächstes Jahr werde ich Deutsch viel besser gelernt haben."
      ]
    }
  };

  const t = tenses[currentSub] || tenses["Präsens"];

  return `
    <section class="verb-tense-page">
      <div class="tense-hero">
        <h3>${esc(currentSub)}</h3>
        <p class="tense-trick"><strong>Trick:</strong> ${t.trick}</p>
        <div class="tense-formula"><span>Pattern</span><b>${t.formula}</b></div>
      </div>

      <div class="tense-examples">
        <div class="tense-examples-head">
          <span>5 Beispiele</span>
          <span>${esc(currentSub)}</span>
        </div>
        ${t.examples.map((sentence,i)=>`
          <div class="tense-example">
            <span class="tense-number">${String(i+1).padStart(2,"0")}</span>
            <span>${sentence}</span>
          </div>
        `).join("")}
      </div>
    </section>
  `;
}

