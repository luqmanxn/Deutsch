let sprechenLevel=null;
let a2Section='exam';
function sprechenNav(active){
  return `<div class="sprechen-levels" aria-label="Sprechen Niveau">${['A1','A2','B1','B2'].map(l=>`<button type="button" class="sprechen-level-btn ${l===active?'active':''}" onclick="setSprechenLevel('${l}')">${l}</button>`).join('')}</div>`;
}
function a2Nav(active){
  const items=[
    ['exam','📋 EXAM STRUCTURE'],
    ['teil1','🗣️ TEIL 1'],
    ['teil2','🗣️ TEIL 2'],
    ['teil3','🗣️ TEIL 3'],
    ['more','📚 WEITERE TEIL-3-SITUATIONEN']
  ];
  return `<div class="a2-nav-grid">${items.map(([k,t])=>`<button class="a2-nav-card ${k===active?'active':''}" onclick="setA2Section('${k}')">${t}</button>`).join('')}</div>`;
}
function getA2SectionHtml(k){
  const root=document.createElement('div');
  root.innerHTML=A2_SPEAKING_HTML;
  const sections=[...root.querySelectorAll('.speaking-section')];
  const idx={exam:0,teil1:1,teil2:2,teil3:3,more:4}[k];
  return sections[idx] ? sections[idx].outerHTML : '<div class="empty">Noch keine Inhalte verfügbar.</div>';
}
function renderA2Panel(){
  const panel=$('#detail');
  panel.innerHTML=getA2SectionHtml(a2Section);
  renderTopics();
  focusDetail();
}
function setA2Section(k){ a2Section=k; current=0; renderA2Panel(); }

let recorderStream=null;
let speechRecognition=null;
let speechRecognitionRunning=false;
let mediaRecorder=null;
let recorderChunks=[];
let currentRecordingUrl=null;
function toggleSpeechRecognition(){
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  const btn=document.getElementById('sprechenRecognitionBtn');
  const out=document.getElementById('sprechenTranscript');
  if(!Recognition){ if(out) out.textContent='Speech recognition is not supported in this browser. Try Chrome or Edge.'; return; }
  if(speechRecognitionRunning){ speechRecognition?.stop(); return; }
  speechRecognition=new Recognition();
  speechRecognition.lang='de-DE'; speechRecognition.interimResults=true; speechRecognition.continuous=false;
  let finalText='';
  speechRecognition.onstart=()=>{speechRecognitionRunning=true;if(btn)btn.textContent='■ Stop Speech Check';if(out)out.textContent='Listening… speak naturally in German.';};
  speechRecognition.onresult=(event)=>{let interim='';for(let i=event.resultIndex;i<event.results.length;i++){const text=event.results[i][0]?.transcript||'';if(event.results[i].isFinal)finalText+=text+' ';else interim+=text;}if(out)out.textContent=(finalText+interim).trim()||'Listening…';};
  speechRecognition.onerror=(event)=>{speechRecognitionRunning=false;if(btn)btn.textContent='🎤 Start Speech Check';if(out)out.textContent=event.error==='not-allowed'?'Microphone access was denied.':`Speech recognition error: ${event.error}.`;};
  speechRecognition.onend=()=>{speechRecognitionRunning=false;if(btn)btn.textContent='🎤 Start Speech Check';if(out && finalText.trim())out.textContent=finalText.trim();};
  try{speechRecognition.start();}catch(err){speechRecognitionRunning=false;if(btn)btn.textContent='🎤 Start Speech Check';if(out)out.textContent='Speech recognition could not be started.';}
}

function openSprechenRecorder(){
  sprechenLevel=null;
  current=0;
  renderTopics();
  renderSpeakingRecorder();
  focusDetail();
  window.scrollTo({top:document.querySelector('.detail').offsetTop-80,behavior:'smooth'});
}
function renderSpeakingRecorder(){
  const panel=$('#detail');
  panel.innerHTML=`<div class="sprechen-recorder"><div class="sprechen-recorder-card">
    <div class="sprechen-recorder-top"><div><div class="sprechen-recorder-kicker">🗣️ Sprechen</div><h2 class="sprechen-recorder-title">Speak</h2><p class="sprechen-recorder-sub">Record your voice, listen to it, and save your recordings directly in this browser.</p></div></div>
    <div class="sprechen-recorder-controls"><button id="sprechenRecordBtn" class="sprechen-record-btn" type="button" onclick="toggleSprechenRecording()"><span class="record-dot">●</span> Say something</button><button class="sprechen-secondary-btn" type="button" onclick="clearCurrentSprechenRecording()">↺ Reset</button></div>
    <div id="sprechenRecorderStatus" class="sprechen-recorder-status">Ready for your first recording.</div>
    <div id="sprechenAudioWrap" class="sprechen-audio-wrap" hidden></div>
    <div id="sprechenSavedSection" class="sprechen-saved-section" hidden><div class="section-title">💾 Saved Recordings</div><div id="sprechenSavedList" class="sprechen-saved-list"></div></div>
    <div class="sprechen-recorder-help">Note: Your browser will ask for microphone permission the first time you start. Recordings stay on this device until your browser data is cleared.</div>
  </div></div>`;
  loadSavedSprechenRecordings();
}
function setRecorderStatus(text){ const el=document.getElementById('sprechenRecorderStatus'); if(el)el.textContent=text; }
async function toggleSprechenRecording(){
  if(mediaRecorder?.state==='recording'){ stopSprechenRecording(); return; }
  if(!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==='undefined'){ setRecorderStatus('This browser does not support microphone recording.'); return; }
  try{
    recorderStream=await navigator.mediaDevices.getUserMedia({audio:true});
    const preferred=['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));
    mediaRecorder=new MediaRecorder(recorderStream,preferred?{mimeType:preferred}:undefined);
    recorderChunks=[];
    mediaRecorder.ondataavailable=e=>{ if(e.data?.size) recorderChunks.push(e.data); };
    mediaRecorder.onstop=()=>{
      recorderStream?.getTracks().forEach(t=>t.stop()); recorderStream=null;
      const type=preferred||'audio/webm';
      const blob=new Blob(recorderChunks,{type});
      const stamp=new Date();
      const name=`Deutsch-Sprechen-${stamp.toISOString().slice(0,16).replace('T','_').replace(':','-')}`;
      showCurrentSprechenRecording(blob,name,type);
    };
    mediaRecorder.start();
    const btn=document.getElementById('sprechenRecordBtn'); if(btn){btn.classList.add('recording');btn.innerHTML='<span class="record-dot">■</span> Stop';}
    setRecorderStatus('Recording in progress … Speak in German now.');
  }catch(err){ setRecorderStatus('Microphone access was denied or is unavailable.'); }
}
function stopSprechenRecording(){
  if(mediaRecorder && mediaRecorder.state!=='inactive') mediaRecorder.stop();
  const btn=document.getElementById('sprechenRecordBtn'); if(btn){btn.classList.remove('recording');btn.innerHTML='<span class="record-dot">●</span> Say something';}
  setRecorderStatus('Processing recording …');
}
function showCurrentSprechenRecording(blob,name,type){
  if(currentRecordingUrl)URL.revokeObjectURL(currentRecordingUrl);
  currentRecordingUrl=URL.createObjectURL(blob);
  const wrap=document.getElementById('sprechenAudioWrap'); if(!wrap)return;
  const size=Math.max(1,Math.round(blob.size/1024));
  wrap.hidden=false;
  const ext=type.includes('ogg')?'ogg':'webm';
  const safeName=esc(name);
  wrap.innerHTML=`<audio id="sprechenCurrentAudio" src="${currentRecordingUrl}"></audio><button type="button" class="sprechen-audio-play" id="sprechenCurrentPlay" aria-label="Play recording" title="Play recording" onclick="toggleCurrentSprechenPlayback()">▶</button><div class="sprechen-audio-info"><div class="sprechen-audio-name">${safeName}</div><div class="sprechen-audio-meta">${size} KB · ${ext.toUpperCase()} audio</div></div><div class="sprechen-audio-actions"><button class="sprechen-secondary-btn" type="button" onclick='saveCurrentSprechenRecording(${JSON.stringify(name)},${JSON.stringify(type)})'>💾 Save</button><button class="sprechen-secondary-btn" type="button" onclick='downloadCurrentSprechenRecording()'>↧ Download</button></div>`;
  const audio=document.getElementById('sprechenCurrentAudio');
  if(audio){audio.addEventListener('ended',()=>{const b=document.getElementById('sprechenCurrentPlay');if(b){b.textContent='▶';b.setAttribute('aria-label','Play recording')}})}
  setRecorderStatus('Recording complete. Press play to listen, or save/download it.');
}

function toggleCurrentSprechenPlayback(){
  const audio=document.getElementById('sprechenCurrentAudio');
  const btn=document.getElementById('sprechenCurrentPlay');
  if(!audio||!btn)return;
  if(audio.paused){ audio.play(); btn.textContent='Ⅱ'; btn.setAttribute('aria-label','Pause recording'); btn.title='Pause recording'; }
  else { audio.pause(); btn.textContent='▶'; btn.setAttribute('aria-label','Play recording'); btn.title='Play recording'; }
}

function downloadCurrentSprechenRecording(){
  const audio=document.getElementById('sprechenCurrentAudio');
  if(!audio || !currentRecordingUrl){setRecorderStatus('No recording is available to download.');return;}
  const type=(mediaRecorder?.mimeType || recorderChunks[0]?.type || 'audio/webm');
  const ext=type.includes('ogg')?'ogg':'webm';
  const stamp=new Date().toISOString().slice(0,16).replace('T','_').replace(/:/g,'-');
  const blob=new Blob(recorderChunks,{type});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=`Deutsch-Sprechen-${stamp}.${ext}`;
  a.rel='noopener';
  a.style.display='none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function clearCurrentSprechenRecording(){
  if(mediaRecorder?.state==='recording')stopSprechenRecording();
  recorderChunks=[];
  if(currentRecordingUrl){URL.revokeObjectURL(currentRecordingUrl);currentRecordingUrl=null;}
  const wrap=document.getElementById('sprechenAudioWrap'); if(wrap){wrap.hidden=true;wrap.innerHTML='';}
  setRecorderStatus('Ready for your next recording.');
}
function openSpeakingDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(SPEAKING_DB,1);
    req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(SPEAKING_STORE))db.createObjectStore(SPEAKING_STORE,{keyPath:'id',autoIncrement:true});};
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
}
async function saveCurrentSprechenRecording(name,type){
  if(!currentRecordingUrl || !recorderChunks.length){setRecorderStatus('No recording is available to save.');return;}
  try{
    const blob=new Blob(recorderChunks,{type});
    const db=await openSpeakingDB();
    await new Promise((resolve,reject)=>{const tx=db.transaction(SPEAKING_STORE,'readwrite');tx.objectStore(SPEAKING_STORE).add({name,type,blob,createdAt:Date.now()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
    db.close();
    setRecorderStatus('Recording saved.');
    await loadSavedSprechenRecordings();
  }catch(err){setRecorderStatus('The recording could not be saved.');}
}
async function getSavedSprechenRecordings(){
  const db=await openSpeakingDB();
  return await new Promise((resolve,reject)=>{const tx=db.transaction(SPEAKING_STORE,'readonly');const req=tx.objectStore(SPEAKING_STORE).getAll();req.onsuccess=()=>{db.close();resolve(req.result.sort((a,b)=>b.createdAt-a.createdAt));};req.onerror=()=>{db.close();reject(req.error);};});
}
async function loadSavedSprechenRecordings(){
  const list=document.getElementById('sprechenSavedList');
  const section=document.getElementById('sprechenSavedSection');
  if(!list || !section) return;
  try{
    const rows=await getSavedSprechenRecordings();
    if(!rows.length){
      list.innerHTML='';
      section.hidden=true;
      return;
    }
    section.hidden=false;
    list.innerHTML=rows.map(r=>`<div class="sprechen-saved-item"><div><div class="sprechen-saved-name">${esc(r.name)}</div><div class="sprechen-saved-meta">${new Date(r.createdAt).toLocaleString('de-DE')}</div></div><div class="sprechen-saved-actions"><button class="sprechen-icon-btn" title="Listen" aria-label="Listen" onclick="playSavedSprechen(${r.id})">▶</button><button class="sprechen-icon-btn" title="Download" aria-label="Download" onclick="downloadSavedSprechen(${r.id})">↧</button><button class="sprechen-icon-btn" title="Delete" aria-label="Delete" onclick="deleteSavedSprechen(${r.id})">×</button></div></div>`).join('');
  }catch(err){
    section.hidden=false;
    list.innerHTML='<div class="speaking-placeholder">Saved recordings could not be loaded.</div>';
  }
}
async function getSavedSprechen(id){
  const db=await openSpeakingDB(); return await new Promise((resolve,reject)=>{const tx=db.transaction(SPEAKING_STORE,'readonly');const req=tx.objectStore(SPEAKING_STORE).get(id);req.onsuccess=()=>{db.close();resolve(req.result)};req.onerror=()=>{db.close();reject(req.error)};});
}
async function playSavedSprechen(id){const r=await getSavedSprechen(id);if(!r)return;const url=URL.createObjectURL(r.blob);const audio=new Audio(url);audio.onended=()=>URL.revokeObjectURL(url);audio.play();}
async function downloadSavedSprechen(id){const r=await getSavedSprechen(id);if(!r)return;const url=URL.createObjectURL(r.blob);const ext=(r.type||'').includes('ogg')?'ogg':'webm';const a=document.createElement('a');a.href=url;a.download=`${r.name}.${ext}`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
async function deleteSavedSprechen(id){const db=await openSpeakingDB();await new Promise((resolve,reject)=>{const tx=db.transaction(SPEAKING_STORE,'readwrite');tx.objectStore(SPEAKING_STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close();loadSavedSprechenRecordings();}

async function translateDialogueSentence(text){
  try{return await translateTextReliable(text,dialogueTranslationCache,'dialogue');}
  catch(err){console.warn('Dialogue sentence translation failed:',err);return ''; }
}

function renderDialogueCell(text,term,en,role='A'){
  const source=String(text||'');
  const needle=String(term||'');
  const sentence=source.replace(/\s+/g,' ').trim();
  const idx=source.indexOf(needle);
  const translationHtml=`<div class="dialogue-translation" data-german="${esc(sentence)}" aria-live="polite"></div>`;
  if(idx<0 || !needle) return `${esc(source)}${translationHtml}`;
  const before=source.slice(0,idx), after=source.slice(idx+needle.length);
  return `${esc(before)}<span class="term-link" onclick='event.stopPropagation();speakWithRole(${JSON.stringify(needle)},${JSON.stringify(role)})' aria-label="${esc(en)}">${esc(needle)}<span class="term-tip">${esc(en)}</span></span>${esc(after)}${translationHtml}`;
}

async function toggleDialogueTranslations(table){
  if(!table) return;
  const open=table.classList.toggle('show-translations');
  table.querySelectorAll('.dialogue-translate-btn').forEach(btn=>{
    btn.textContent=open?'DE':'EN';
    btn.setAttribute('aria-label',open?'Hide translations':'Show translations');
    btn.title=open?'Hide translations':'Translation';
  });
  if(!open) return;
  const targets=[...table.querySelectorAll('.dialogue-translation[data-german]')];
  await Promise.all(targets.map(async el=>{
    if(el.dataset.loaded==='1') return;
    if(el.dataset.loading==='1') return;
    el.dataset.loading='1';
    el.textContent='…';
    const translated=await translateDialogueSentence(el.dataset.german||'');
    el.textContent=translated||'English translation unavailable.';
    el.dataset.loaded='1';
    el.dataset.loading='0';
  }));
}

function renderDialogueTopic(i){
  const t=DIALOGUE_DATA[i];
  if(!t) return '<div class="empty">Noch keine Dialoge.</div>';
  const pairs=[];
  for(let j=0;j<t.rows.length;j+=2){ pairs.push([t.rows[j], t.rows[j+1] || ['', '', '', '']]); }
  const medicalNote=(i===14||i===15)?'<div class="section-note">Hinweis: Dieser Dialog ist ein Sprachlernbeispiel, keine medizinische Beratung.</div>':'';
  return `<h2 class="dialogue-heading" tabindex="0" role="button" onclick='speakDialogue(${i})' onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();speakDialogue(${i});}">${esc(t.title)}</h2>${medicalNote}<div class="table-wrap"><table class="data-table dialogue-table"><thead><tr><th>${esc((DIALOGUE_SPEAKERS[i]&&DIALOGUE_SPEAKERS[i][0])||'Gesprächspartner')} 🇩🇪<button type="button" class="dialogue-translate-btn" onclick="event.stopPropagation();toggleDialogueTranslations(this.closest('.dialogue-table'))" aria-label="Show translations" title="Translation">EN</button></th><th>${esc((DIALOGUE_SPEAKERS[i]&&DIALOGUE_SPEAKERS[i][1])||'Gesprächspartner')} 🇩🇪<button type="button" class="dialogue-translate-btn" onclick="event.stopPropagation();toggleDialogueTranslations(this.closest('.dialogue-table'))" aria-label="Show translations" title="Translation">EN</button></th></tr></thead><tbody>${pairs.map(pair=>`<tr><td>${renderDialogueCell(pair[0][0],pair[0][1],pair[0][2],'A')}</td><td>${renderDialogueCell(pair[1][0],pair[1][1],pair[1][2],'B')}</td></tr>`).join('')}</tbody></table></div>`;
}

function renderSpeakingPanel(){
  const panel=$('#detail');
  if(!sprechenLevel){ renderSpeakingRecorder(); return; }
  if(sprechenLevel==='A1'){
    panel.innerHTML=`<div class="speaking-placeholder">Wähle links eine Situation, um zu beginnen.</div>`;
  }else if(sprechenLevel==='A2'){
    panel.innerHTML=`<div class="speaking-placeholder">Wähle links einen Bereich, um zu beginnen.</div>`;
  }else{
    panel.innerHTML=`<div class="speaking-placeholder"><strong>${sprechenLevel}</strong><br>Noch keine Inhalte hinzugefügt.</div>`;
  }
}
function setSprechenLevel(l){
  if(mediaRecorder?.state==='recording')stopSprechenRecording();
  sprechenLevel=l; current=0;
  if(l==='A2') a2Section='exam';
  renderTopics();
  renderSpeakingPanel();
}
function openSpeakingA1(i){
  current=i;
  renderTopics();
  const detailEl=$('#detail');
  detailEl.innerHTML=renderDialogueTopic(i);
  focusDetail();
  window.scrollTo({top:document.querySelector('.detail').offsetTop-80,behavior:'smooth'});
}

