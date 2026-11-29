function renderGrammarHub(){
  if(currentSub==="Prepositions"){
    const cards = {
      "Dative":["mit · nach · aus · zu · von · bei","Ich fahre <b>mit dem Bus</b>.","These prepositions always take the dative."],
      "Accusative":["für · durch · gegen · ohne · um","Das Geschenk ist <b>für meinen Bruder</b>.","These prepositions always take the accusative."],
      "Two-way":["in · an · auf · über · unter · vor · hinter · neben · zwischen","Wo? → Dative · Wohin? → Accusative","Location uses dative; movement toward a place uses accusative."]
    };
    return `
      <div class="grammar-hub-grid">
        ${Object.entries(cards).map(([title,c])=>`
          <article class="topic-card">
            <h3>${esc(title)}</h3>
            <div class="grammar-focus">${c[0]}</div>
            <div class="grammar-example">${c[1]}</div>
            <p>${c[2]}</p>
          </article>
        `).join("")}
      </div>
    `;
  }

  if(currentSub==="Word Order"){
    const cards = {
      "Main Clause":["Verb in position 2","Heute <b>lerne</b> ich Deutsch.","Subject can move, but the finite verb stays second."],
      "Question":["Verb early","<b>Lernst</b> du heute Deutsch?","Yes/no questions put the finite verb first."],
      "Subordinate Clause":["Verb at the end","…, weil ich Deutsch <b>lerne</b>.","Words like weil, obwohl and dass send the finite verb to the end."]
    };
    return `
      <div class="grammar-hub-grid">
        ${Object.entries(cards).map(([title,c])=>`
          <article class="topic-card">
            <h3>${esc(title)}</h3>
            <div class="grammar-focus">${c[0]}</div>
            <div class="grammar-example">${c[1]}</div>
            <p>${c[2]}</p>
          </article>
        `).join("")}
      </div>
    `;
  }

  return renderGrammarCheat();
}


