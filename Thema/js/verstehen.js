let comprehensionLevel=null;
function comprehensionNav(active){
  return `<div class="sprechen-levels">${['A1','A2','B1','B2'].map(l=>`<button class="sprechen-level-btn ${l===active?'active':''}" onclick="setComprehensionLevel('${l}')">${l}</button>`).join('')}</div>`;
}
function getComprehensionData(){
  return comprehensionLevel==='A1' ? DATA.simple : comprehensionLevel==='A2' ? DATA.understandable : comprehensionLevel==='B1' ? DATA.b1 : [];
}

function getVerstehenStoryArt(title='',level='',index=0){
  const pool=VERSTEHEN_STORY_ART[String(level||'').toUpperCase()]||[];
  const i=Number.isInteger(index)?index:0;
  return pool[i]||null;
}
function renderVerstehenStoryArt(title,level,index=0){
  const art=getVerstehenStoryArt(title,level,index);
  if(!art)return '';
  const alt=`Foto zu ${String(title||'der Geschichte')}`;
  const mapClass=String(art[2]||'').toLowerCase().includes('map')?' map-art':'';
  return `<figure class="verstehen-story-art${mapClass}" data-level="${esc(level||'')}" data-story-index="${esc(index)}" aria-label="${esc(alt)}"><img loading="lazy" decoding="async" src="${esc(art[0])}" alt="${esc(alt)}" referrerpolicy="no-referrer" onerror="this.closest('.verstehen-story-art')?.remove()"></figure>`;
}

function renderComprehensionPanel(){
  renderTopics();
  const panel=$('#detail');
  if(!comprehensionLevel){
    panel.innerHTML=`<div class="lesson-guide"><div class="lesson-guide-title">This section contains suitable content for beginners. You can read the texts again and again, rewrite sentences, learn important sentence structures and vocabulary, and see how German is structured.</div></div>`;
    return;
  }
  if(comprehensionLevel==='A1' || comprehensionLevel==='A2' || comprehensionLevel==='B1'){
    panel.innerHTML=`<div class="speaking-placeholder">Wähle links ein Thema, um zu beginnen.</div>`;
  }else{
    panel.innerHTML=`<div class="speaking-placeholder"><strong>${comprehensionLevel}</strong><br>Noch keine Inhalte hinzugefügt.</div>`;
  }
}
function setComprehensionLevel(l){
  comprehensionLevel=l; current=0; lessonBook=-1;
  document.querySelectorAll('.pill[data-level]').forEach(b=>b.classList.toggle('active',b.dataset.level==='comprehension'));
  renderComprehensionPanel();
  window.scrollTo({top:document.querySelector('.detail').offsetTop-80,behavior:'smooth'});
}
function renderCultureNote(title){
  const t=String(title||'').toLowerCase();
  const notes=[];
  if(t.includes('kaufen')||t.includes('supermarkt')) notes.push('In Germany, many shops use the euro, and bottle or can deposits ("Pfand") are common on returnable and many single-use beverage containers.');
  else if(t.includes('schule')) notes.push('German schools commonly use terms such as Klasse, Unterricht and Pause. School routines and timetables vary by state and school type.');
  else if(t.includes('morgen')||t.includes('frühstück')) notes.push('Breakfast habits in Germany vary widely: bread, rolls, cheese, cold cuts and muesli are all common choices.');
  else if(t.includes('park')) notes.push('German parks are often used for walking, jogging, cycling, relaxing and meeting friends, especially on warm days.');
  else if(t.includes('wohnung')||t.includes('schlüssel')) notes.push('In Germany, apartment buildings often have shared entrances and neighbours are expected to be considerate about noise and shared spaces.');
  else if(t.includes('arzt')||t.includes('krank')) notes.push('For many everyday situations in Germany, appointments are common. Learners will often hear words such as Termin, Praxis and Krankmeldung.');
  else if(t.includes('arbeit')||t.includes('job')) notes.push('German workplace language often distinguishes between informal and formal communication, especially with colleagues, customers and supervisors.');
  if(!notes.length) return '';
  return `<div class="section culture-note-section"><div class="section-title">🇩🇪 Cultural Note</div><div class="section-note culture-note-text">${esc(notes[0])}</div></div>`;
}

function renderListening(rows){
  if(!rows?.length) return '';
  return `<div class="listening-cards">${rows.map((r,i)=>{const term=String(r[0]||'');const en=String(r[1]||'');const transcript=String(r[2]||'');const id=`listen-${i}-${Math.random().toString(36).slice(2,7)}`;return `<div class="listening-card"><div class="listening-card-top"><div><div class="listening-term">${esc(term)}</div><div class="listening-en">${esc(en)}</div></div><button type="button" class="listening-play" aria-label="Play listening example" title="Play example" onclick='speak(${JSON.stringify(transcript)})'>▶</button></div><button type="button" class="transcript-toggle" aria-expanded="false" aria-controls="${id}" onclick="toggleTranscript('${id}',this)">Show transcript</button><div id="${id}" class="listening-transcript" hidden>${esc(transcript)}</div></div>`;}).join('')}</div>`;
}
function toggleTranscript(id,btn){const el=document.getElementById(id);if(!el)return;const open=el.hidden;el.hidden=!open;btn.setAttribute('aria-expanded',String(open));btn.textContent=open?'Hide transcript':'Show transcript';}

function renderInstructions(){
  const panel=$('#detail');
  panel.innerHTML=INSTRUCTIONS[instructionSection]||INSTRUCTIONS.how;
  $('#topicLabel').textContent='Instructions';
  const items=[['how','How to use this page'],['quality','Quality'],['tricks','Tricks']];
  $('#topicButtons').innerHTML=items.map(([k,t])=>`<button class="topic-btn ${instructionSection===k?'active':''}" onclick="setInstructionSection('${k}')">${t}</button>`).join('');
}
function setInstructionSection(k){
  instructionSection=k;
  renderInstructions();
}

function renderVokabular(){
  const vocab=[];
  const seen=new Set();
  (DATA.simple||[]).concat(DATA.understandable||[]).forEach(t=>(t.vocab||[]).forEach(r=>{
    const k=String(r[0]||'').toLocaleLowerCase();
    if(k&&!seen.has(k)){seen.add(k);vocab.push(r);}
  }));
  $('#topicLabel').textContent='Vokabular';
  $('#topicButtons').innerHTML=vocab.length?vocab.map((r,i)=>`<button class="topic-btn ${i===current?'active':''}" onclick="openVocabTopic(${i})">${esc(r[0])}</button>`).join(''):'<div class="empty">Noch kein Wortschatz.</div>';
}
function openVocabTopic(i){
  current=i;
  const vocab=[]; const seen=new Set();
  (DATA.simple||[]).concat(DATA.understandable||[]).forEach(t=>(t.vocab||[]).forEach(r=>{const k=String(r[0]||'').toLocaleLowerCase();if(k&&!seen.has(k)){seen.add(k);vocab.push(r);}}));
  const r=vocab[i];
  renderVokabular();
  $('#detail').innerHTML=r?`<h2 class="story-heading" data-speak-self="1" onclick='speak(${JSON.stringify(r[0])})'>${esc(r[0])}</h2><div class="section"><div class="section-title">🇬🇧 English</div><div class="section-note">${esc(r[1]||'')}</div></div>`:'<div class="empty">Wort nicht gefunden.</div>';
  window.scrollTo({top:document.querySelector('.detail').offsetTop-80,behavior:'smooth'});
}

function renderWelcome(){
  document.querySelector('.topic-shell')?.classList.remove('mobile-topics-collapsed');
  $('#topicLabel').textContent='Heute';
  $('#topicButtons').innerHTML='<div class="empty">Wähle oben einen Bereich.</div>';
  document.querySelector('.topic-shell')?.classList.add('welcome-only');
  $('#detail').innerHTML=`<div class="instruction-page welcome-main">
      <h2>Was möchtest du heute lernen?</h2>
      <div class="welcome-instructions">
        <div><strong>Schreiben:</strong> Übe das Schreiben und bereite dich auf deine Deutschprüfung vor.</div>
        <div><strong>Lesen:</strong> Lies ein Buch und höre gleichzeitig das passende Audio.</div>
        <div><strong>Sprechen:</strong> Übe das Sprechen und führe Gespräche auf Deutsch.</div>
        <div><strong>Verstehen:</strong> Verstehe, wie die deutsche Sprache funktioniert.</div>
      </div>
  </div>`;
}

