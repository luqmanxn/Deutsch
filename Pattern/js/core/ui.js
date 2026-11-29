function esc(s){
  return String(s).replace(/[&<>'"]/g,c=>({
    "&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;","\"":"&quot;"
  }[c]));
}

function frame({title="THE RULE",text="",children="",theme="blue"}){
  return `<div class="inner-card ${theme}">
    <div class="inner-title">${esc(title)}</div>
    <div class="inner-emphasis">${text}</div>
    ${children}
  </div>`;
}

function simpleDarkCard(title,lead,body){
  return `<article class="topic-card">
    <h3>${esc(title)}</h3>
    ${lead?`<p style="font-size:15px;font-weight:800;color:var(--text);margin-bottom:8px">${lead}</p>`:""}
    <p>${body}</p>
  </article>`;
}

function emptyState(){
  return `<div class="empty">No matching grammar note found. Try “case”, “adjective”, “dative”, “verb”, or “word order”.</div>`;
}

