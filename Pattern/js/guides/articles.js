function renderArticlesGuide(){
  const sets={
    "Definite":["der / die / das","den / die / das","dem / der / dem","des / der / des"],
    "Indefinite":["ein / eine / ein","einen / eine / ein","einem / einer / einem","eines / einer / eines"],
    "Negative":["kein / keine / kein","keinen / keine / kein","keinem / keiner / keinem","keines / keiner / keines"]
  };
  const a=sets[currentSub];

  return `<div class="topic-grid">
    ${simpleDarkCard(
      currentSub+" article map",
      "",
      `<table class="mini-table">
        <tr><th>Case</th><th>Masculine</th><th>Feminine</th><th>Neuter</th></tr>
        <tr><td>Nom.</td><td>${a[0].split(" / ")[0]}</td><td>${a[0].split(" / ")[1]}</td><td>${a[0].split(" / ")[2]}</td></tr>
        <tr><td>Akk.</td><td>${a[1].split(" / ")[0]}</td><td>${a[1].split(" / ")[1]}</td><td>${a[1].split(" / ")[2]}</td></tr>
        <tr><td>Dat.</td><td>${a[2].split(" / ")[0]}</td><td>${a[2].split(" / ")[1]}</td><td>${a[2].split(" / ")[2]}</td></tr>
        <tr><td>Gen.</td><td>${a[3].split(" / ")[0]}</td><td>${a[3].split(" / ")[1]}</td><td>${a[3].split(" / ")[2]}</td></tr>
      </table>`
    )}
    ${simpleDarkCard(
      "Quick rule",
      "Watch the article",
      "Articles often reveal the case. The clearest pattern is masculine singular: der → den → dem → des. Example: Der Mann sieht den Hund. Ich helfe dem Mann. Das Auto des Mannes. Once the article changes, the noun’s role is easier to identify."
    )}
  </div>`;
}

