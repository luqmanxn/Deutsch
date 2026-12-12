// Embedded verbatim so the Example tab remains self-contained and visually exact.


function renderMain(){
  const wrap = document.getElementById("categoryPills");
  wrap.innerHTML = Object.keys(TOPICS).map(topic => `
    <button
      class="pill ${topic===currentTopic ? "active" : ""}"
      type="button"
      onclick='selectTopic(${JSON.stringify(topic)})'>
      ${esc(topic)}
    </button>
  `).join("");
}

function selectTopic(topic){
  currentTopic = topic;
  currentSub = TOPICS[topic].subs[0];
  if (typeof search !== "undefined" && search) search.value = "";
  renderAll();
  document.getElementById("detail").classList.remove("content-enter");
  void document.getElementById("detail").offsetWidth;
  document.getElementById("detail").classList.add("content-enter");
}

function renderSubs(){
  const wrap = document.getElementById("patternTopics");
  wrap.innerHTML = TOPICS[currentTopic].subs.map(sub => `
    <button
      class="topic-btn ${sub===currentSub ? "active" : ""}"
      type="button"
      onclick='currentSub=${JSON.stringify(sub)};renderAll();'>
      ${esc(sub)}
    </button>
  `).join("");
}

function renderAll(){
  renderMain();
  renderSubs();
  document.getElementById("patternLabel").textContent = currentTopic + " · Unterthemen";
  if(currentTopic === "Cases" && currentSub !== "Cheat Sheet") {
    const caseData = ({
      "Nominative":"The subject: who or what does the action?",
      "Accusative":"The direct object: who or what is directly affected?",
      "Dative":"The indirect object: who receives or benefits from something?",
      "Genitive":"Shows possession or a close relationship: whose?"
    })[currentSub];
    document.getElementById("modeNote").textContent = caseData || TOPICS[currentTopic].note;
    document.getElementById("listTitle").textContent = currentSub + " Case";
  } else {
    document.getElementById("modeNote").textContent = TOPICS[currentTopic].note;
    document.getElementById("listTitle").textContent = currentTopic;
  }
  document.getElementById("content").innerHTML = TOPICS[currentTopic].render();

  const detail=document.getElementById("detail");
  detail.classList.remove("content-enter");
  void detail.offsetWidth;
  requestAnimationFrame(()=>detail.classList.add("content-enter"));
}

/* Theme */
