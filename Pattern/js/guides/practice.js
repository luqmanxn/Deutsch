function renderPracticeGuide(){
  const items={
    "Cases":{
      q:"Ich helfe ___ Mann.",opts:["der","den","dem","des"],answer:"dem",why:"helfen takes a dative object → dem Mann."},
    "Word Order":{
      q:"Heute ___ ich Deutsch.",opts:["lerne","ich lerne","lerne ich","gelernt"],answer:"lerne",why:"In a main clause the finite verb stays in position 2."},
    "Prepositions":{
      q:"Ich fahre mit ___ Bus.",opts:["der","den","dem","des"],answer:"dem",why:"mit requires the dative."},
    "Negation":{
      q:"Ich habe ___ Auto.",opts:["nicht","kein","keinen","keinem"],answer:"kein",why:"The noun Auto is neuter and has no definite article here → kein Auto."}
  };
  const key=Object.keys(items).find(k=>currentSub.includes(k))||"Cases";
  const item=items[key];
  return `<section class="grammar-shell"><h2 class="grammar-title">QUICK PRACTICE · ${esc(key.toUpperCase())}</h2><div class="grammar-subtitle">Choose the form that completes the pattern. The explanation appears after your choice.</div><div class="cafe-exercises" style="margin-top:0"><div class="cafe-exercise-card"><div class="cafe-exercise-question">${esc(item.q)}</div>${item.opts.map(opt=>`<button type="button" class="cafe-exercise-option" onclick='this.parentElement.querySelectorAll(".cafe-exercise-option").forEach(b=>b.disabled=true);this.classList.add(${JSON.stringify(opt===item.answer?"correct":"wrong")});this.parentElement.querySelector(".cafe-exercise-feedback").textContent=${JSON.stringify((opt===item.answer?"✓ Correct. ":"✗ Not quite. ")+item.why)}'>${esc(opt)}</button>`).join("")}<div class="cafe-exercise-feedback"></div></div></div></section>`;
}

