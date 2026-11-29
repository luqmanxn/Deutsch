function renderPrepositionsExtendedGuide(){
  const data={
    "Fixed Dative":[["mit","mit dem Bus"],["bei","bei meiner Freundin"],["nach","nach Berlin"],["von","von meinem Bruder"],["zu","zu meiner Arbeit"],["seit","seit einem Jahr"]],
    "Fixed Accusative":[["durch","durch den Park"],["für","für meinen Freund"],["gegen","gegen den Wind"],["ohne","ohne einen Plan"],["um","um den Tisch"],["entlang","die Straße entlang"]],
    "Temporal":[["am","am Montag"],["im","im Januar"],["um","um acht Uhr"],["seit","seit zwei Jahren"],["ab","ab morgen"],["bis","bis Freitag"]],
    "Prepositional Verbs":[["warten auf + Akk.","Ich warte auf den Bus."],["denken an + Akk.","Ich denke an meine Familie."],["sprechen über + Akk.","Wir sprechen über das Problem."],["helfen bei + Dat.","Sie hilft mir bei der Arbeit."],["abhängen von + Dat.","Das hängt vom Wetter ab."]],
    "da-/wo- Compounds":[["womit? → damit","Womit schreibst du? – Damit."],["worauf? → darauf","Worauf wartest du? – Darauf."],["woran? → daran","Woran denkst du? – Daran."],["wofür? → dafür","Wofür ist das? – Dafür."]]
  };
  const rows=data[currentSub]||data["Fixed Dative"];
  return `<section class="grammar-shell"><h2 class="grammar-title">${esc(currentSub.toUpperCase())}</h2><div class="grammar-subtitle">Prepositions create a fixed relationship between words. Learn the preposition together with its case and a natural example.</div><article class="grammar-box full"><div class="grammar-box-head">Examples</div><table class="grammar-table"><thead><tr><th>Pattern</th><th>Example</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("")}</tbody></table></article>${simpleDarkCard("Quick rule","Learn the whole chunk",currentSub==="Prepositional Verbs"?"Do not learn only warten. Learn warten auf + Akkusativ and one example sentence.":currentSub==="da-/wo- Compounds"?"Use wo- for a question and da- for the answer when the object is a thing: Worauf? – Darauf.":"The safest habit is to memorize preposition + case + example together.")}</section>`;
}

function renderPrepGuide(){
  const cards={
    "Dative":["mit · nach · aus · zu · von · bei","Ich fahre <b>mit dem Bus</b>.","These prepositions always take the dative."],
    "Accusative":["für · durch · gegen · ohne · um","Das Geschenk ist <b>für meinen Bruder</b>.","These prepositions always take the accusative."],
    "Two-way":["in · an · auf · über · unter · vor · hinter · neben · zwischen","Wo? → Dative · Wohin? → Accusative","Location uses dative; movement toward a place uses accusative."]
  };
  const c=cards[currentSub];
  const venn=`
    <section class="grammar-box prep-diagram-box">
      <div class="grammar-box-head">Wechselpräpositionen</div>
      <div class="prep-venn">
        <svg class="venn-svg" viewBox="0 0 560 340" role="img" aria-label="Two-way German prepositions: accusative for direction and dative for location">
          <defs>
            <filter id="vennSoftShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#000" flood-opacity=".18"/>
            </filter>
          </defs>

          <!-- Two clean overlapping circles. -->
          <circle class="venn-outer venn-outer-left" cx="205" cy="150" r="118"/>
          <circle class="venn-outer venn-outer-right" cx="355" cy="150" r="118"/>

          <!-- Middle circle: shared Wechselpräpositionen. -->
          <circle class="venn-center" cx="280" cy="150" r="67" filter="url(#vennSoftShadow)"/>

          <g class="venn-text">
            <text x="150" y="104" text-anchor="middle" class="venn-head">AKKUSATIV</text>
            <text x="150" y="123" text-anchor="middle" class="venn-sub">WOHIN? · Bewegung</text>
            <text x="150" y="153" text-anchor="middle" class="venn-list-text">
              <tspan x="150" dy="0">in · an · auf</tspan>
              <tspan x="150" dy="21">über · unter</tspan>
              <tspan x="150" dy="21">vor · hinter</tspan>
              <tspan x="150" dy="21">neben · zwischen</tspan>
            </text>

            <text x="410" y="104" text-anchor="middle" class="venn-head">DATIV</text>
            <text x="410" y="123" text-anchor="middle" class="venn-sub">WO? · Ort / Position</text>
            <text x="410" y="153" text-anchor="middle" class="venn-list-text">
              <tspan x="410" dy="0">in · an · auf</tspan>
              <tspan x="410" dy="21">über · unter</tspan>
              <tspan x="410" dy="21">vor · hinter</tspan>
              <tspan x="410" dy="21">neben · zwischen</tspan>
            </text>

            <text x="280" y="128" text-anchor="middle" class="venn-center-head">WECHSEL-</text>
            <text x="280" y="145" text-anchor="middle" class="venn-center-head">PRÄPOSITIONEN</text>
            <text x="280" y="170" text-anchor="middle" class="venn-center-list">
              <tspan x="280" dy="0">an · auf · in</tspan>
              <tspan x="280" dy="18">neben · hinter · über</tspan>
              <tspan x="280" dy="18">unter · vor · zwischen</tspan>
            </text>
          </g>
        </svg>
        <div class="venn-note"><b>Bewegung / Richtung → Akkusativ</b> · <b>Ort / Position → Dativ</b></div>
      </div>
    </section>`;

  return `
    <div class="topic-grid">
      ${simpleDarkCard(c[0],c[1],c[2])}
      ${simpleDarkCard("Quick rule","Ask Wo? or Wohin? first","For Wechselpräpositionen: Wo? = location → Dativ (Ich bin in der Schule). Wohin? = movement toward a place → Akkusativ (Ich gehe in die Schule)." )}
    </div>
    ${currentSub==="Two-way" ? venn : `<div class="venn-mini-key">
      ${simpleDarkCard("WECHSELPRÄPOSITIONEN","Wo? → Dativ","Wohin? → Akkusativ")}
      ${simpleDarkCard("MERKE","Ort = Dativ","Richtung = Akkusativ")}
    </div>`}
  `;
}
