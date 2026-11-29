function renderPronounsGuide(){
  const groups={
    "Demonstrative":[["der / die / das","that one / the one"],["dieser / diese / dieses","this one"],["jener / jene / jenes","that one / that one over there"]],
    "Indefinite":[["jemand","someone"],["niemand","no one"],["etwas","something"],["nichts","nothing"],["man","one / people in general"]],
    "Relative":[["der / die / das","who / which"],["den / die / das","accusative relative pronouns"],["dem / der / dem","dative relative pronouns"],["dessen / deren","whose"]]
  };
  const g=groups[currentSub]||groups["Demonstrative"];
  return `<section class="grammar-shell"><h2 class="grammar-title">${esc(currentSub.toUpperCase())} PRONOUNS</h2><div class="grammar-subtitle">Pronouns replace or point to nouns; the case depends on their role in the sentence.</div><article class="grammar-box full"><div class="grammar-box-head">Reference</div><table class="grammar-table"><thead><tr><th>German</th><th>Use</th></tr></thead><tbody>${g.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("")}</tbody></table></article>${simpleDarkCard("Learner rule","Case comes from the pronoun's role","Example: Das ist der Mann, den ich sehe. The noun Mann is masculine, but den is accusative because the relative pronoun is the object of sehe.")}</section>`;
}

