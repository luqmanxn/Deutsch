let schribenLevel=null;
let schribenSection='exam';
let schribenExam=0;
let schribenEditorVisible=true;
function schribenInstruction(){
  if(schribenLevel==='B1'){
    return `<div class="schreiben-guide"><h3>B1 Schreiben</h3><p><strong>Time:</strong> 60 minutes</p><p><strong>Total points:</strong> 100</p><p><strong>Three Parts:</strong></p><p><strong>Teil 1:</strong> Write an informal email (du-form, ~80 words) – (40 points)</p><p><strong>Teil 2:</strong> Write a forum post (opinion, ~80 words) – (40 points)</p><p><strong>Teil 3:</strong> Write a formal email (Sie-form, ~40 words) – (20 points)</p></div>`;
  }
  if(schribenLevel==='B2') return `<div class="schreiben-guide"><h3>B2 Schreiben</h3><p><strong>Time:</strong> 75 minutes</p><p><strong>Total points:</strong> 100</p><p><strong>Two Parts:</strong></p><p><strong>Teil 1:</strong> Write a forum post (opinion on a social topic, neutral register, no greeting/closing, ~150 words) – (60 points)</p><p><strong>Teil 2:</strong> Write a formal/semi-formal message (complaint, enquiry, or request in a professional context, Sie-form, ~100 words) – (40 points)</p></div>`;
  if(schribenLevel==='A2'){
    return `<div class="schreiben-guide"><h3>A2 Schreiben</h3><p><strong>Time:</strong> 30 minutes</p><p><strong>Total points:</strong> 15</p><p><strong>Two Parts:</strong></p><p><strong>Teil 1:</strong> Write an SMS or note (informal, du-form) – (5 points)</p><p><strong>Teil 2:</strong> Write a semi-formal email/letter (Sie-form) – (10 points)</p></div>`;
  }
  return `<div class="schreiben-guide"><h3>A1 Schreiben</h3><p><strong>Time:</strong> 20 minutes</p><p><strong>Total points:</strong> 15</p><p><strong>Two Parts:</strong></p><p><strong>Teil 1:</strong> Fill in a form</p><p><strong>Teil 2:</strong> Write a short message or note</p></div>`;
}
function renderSchribenExamList(){
  const exams=schribenLevel==='A1'?SCHRIBEN_A1_EXAMS:schribenLevel==='A2'?SCHRIBEN_A2_EXAMS:schribenLevel==='B1'?SCHRIBEN_B1_EXAMS:schribenLevel==='B2'?SCHRIBEN_B2_EXAMS:[];
  const instructionButton=(schribenLevel==='A1'||schribenLevel==='A2'||schribenLevel==='B1')
    ? `<button type="button" class="topic-btn ${schribenSection==='instruction'?'active':''}" onclick="setSchribenSection('instruction')">Instructions</button>`
    : '';
  const names=SCHRIBEN_NAV_NAMES[schribenLevel]||[];
  const examButtons=exams.map((e,i)=>`<button class="topic-btn ${schribenSection==='exam'&&schribenExam===i?'active':''}" onclick="openSchribenExam(${i})">${esc(names[i]||e.title||('Exam '+(i+1)))}</button>`).join('');
  $('#topicButtons').innerHTML=`<div class="schreiben-levels schreiben-levels-side" aria-label="Schreiben Niveau">${['A1','A2','B1','B2'].map(l=>`<button type="button" class="sprechen-level-btn ${l===schribenLevel?'active':''}" onclick="setSchribenLevel('${l}')">${l}</button>`).join('')}</div>${instructionButton}${examButtons || `<div class="speaking-placeholder">${schribenLevel||'Schreiben'}<br>Noch keine Inhalte hinzugefügt.</div>`}`;
}

function renderSchribenGermanText(text, seen, terms){
  const source=String(text||'');
  const entries=Object.entries(terms||{}).filter(([term])=>term && !seen.has(term.toLocaleLowerCase())).sort((a,b)=>b[0].length-a[0].length);
  const termPattern=entries.map(([term])=>escapeRegExp(term)).join('|');
  const re=termPattern
    ? new RegExp('(^|[^\\p{L}\\p{N}])('+termPattern+')(?=$|[^\\p{L}\\p{N}])|([\\p{L}\\p{N}]+)','giu')
    : /([\\p{L}\\p{N}]+)/gu;
  let out='',last=0,m;
  while((m=re.exec(source))){
    const start=m.index;
    out+=esc(source.slice(last,start));
    const token=m[2]||m[3]||'';
    if(!token){ out+=esc(m[0]); last=re.lastIndex; continue; }
    if(m[1]) out+=esc(m[1]);
    const matched=entries.find(([term])=>term.toLocaleLowerCase()===token.toLocaleLowerCase());
    if(matched){
      const safe=JSON.stringify(token), en=esc(matched[1]);
      out+=`<span class="term-link" tabindex="0" role="button" onclick='event.stopPropagation();speak(${safe})' onkeydown='if(event.key==="Enter"||event.key===" "){event.preventDefault();event.stopPropagation();speak(${safe})}' aria-label="${en}">${esc(token)}<span class="term-tip">${en}</span></span>`;
      seen.add(matched[0].toLocaleLowerCase());
    }else{
      const safe=JSON.stringify(token);
      out+=`<span class="schreiben-word-sound" onclick='event.stopPropagation();speak(${safe})' aria-label="${esc(token)}">${esc(token)}</span>`;
    }
    last=start+m[0].length;
  }
  out+=esc(source.slice(last));
  return out;
}

/* Additional B2-specific terms: more than 20 useful, non-repeating highlights per part where the wording appears. */
function renderSchribenEditor(){
  return `<div class="schreiben-page"><div class="schreiben-editor-toolbar"><div class="schreiben-editor-label">Dein Text</div><div class="schreiben-toolbar-actions"><button type="button" class="schreiben-download" title="Als deutsch.txt herunterladen" aria-label="Als deutsch.txt herunterladen" onclick="downloadSchribenText()">↧</button></div></div><div class="schreiben-editor-wrap"><textarea id="schreibenEditor" class="schreiben-editor" placeholder="Hier schreiben ..." oninput="updateSchribenWordCount()"></textarea><div id="schreibenWordCount" class="schreiben-word-count">0 Wörter</div></div><div class="schreiben-chars" aria-label="Sonderzeichen">${['ä','ö','ü','Ä','Ö','Ü','ß'].map(ch=>`<button type="button" class="schreiben-char" onclick='insertSchribenChar(${JSON.stringify(ch)})'>${ch}</button>`).join('')}</div><div class="schreiben-feedback"><button type="button" class="schreiben-feedback-btn" onclick="runSchreibenFeedback()">Check My Text</button><div id="schreibenFeedback" class="schreiben-feedback-result" aria-live="polite">Basic writing feedback will appear here.</div></div></div>`;
}
function downloadSchribenText(){
  const editor=document.getElementById('schreibenEditor');
  const text=editor ? editor.value : '';
  const data='\ufeff'+text;
  const a=document.createElement('a');
  a.download='deutsch.txt';
  a.style.display='none';
  a.href='data:text/plain;charset=utf-8,'+encodeURIComponent(data);
  document.body.appendChild(a);
  a.click();
  a.remove();
}
function runSchreibenFeedback(){
  const editor=document.getElementById('schreibenEditor');
  const out=document.getElementById('schreibenFeedback');
  if(!editor||!out)return;
  const text=editor.value.trim();
  if(!text){out.textContent='Write a little German first, then run the check.';return;}
  const sentences=text.split(/[.!?]+/).map(x=>x.trim()).filter(Boolean);
  const words=text.split(/\s+/).filter(Boolean);
  const repeated=words.map(w=>w.toLocaleLowerCase().replace(/[^\p{L}\-']/gu,'')).filter(Boolean).reduce((acc,w,i,a)=>{if(i&&w===a[i-1])acc.add(w);return acc},new Set());
  const tips=[];
  if(words.length<20)tips.push('Your text is very short. Add a little more detail if the task asks for a longer response.');
  if(!/[.!?]$/.test(text))tips.push('Add punctuation at the end of your text.');
  if(sentences.some(x=>x[0] && x[0]!==x[0].toLocaleUpperCase()))tips.push('Check sentence starts: German sentences normally begin with a capital letter.');
  if(repeated.size)tips.push(`Check repeated words: ${[...repeated].slice(0,3).join(', ')}.`);
  if(sentences.length<2 && words.length>12)tips.push('Consider splitting the text into shorter sentences to make it easier to read.');
  if(!tips.length)tips.push('Looks good at a basic level. Now check the task requirements, word choice, articles, cases and verb position carefully.');
  out.innerHTML=`<strong>${words.length} words · ${sentences.length} sentence${sentences.length===1?'':'s'}</strong><br>${tips.map(t=>'• '+esc(t)).join('<br>')}`;
}

function saveSchribenTranslationCache(){try{localStorage.setItem(SCHRIBEN_TRANSLATION_CACHE_KEY,JSON.stringify(SCHRIBEN_TRANSLATION_CACHE));}catch(e){}}
async function translateSchribenText(text){
  try{return await translateTextReliable(text,{has:(k)=>!!SCHRIBEN_TRANSLATION_CACHE[k],get:(k)=>SCHRIBEN_TRANSLATION_CACHE[k],set:(k,v)=>{SCHRIBEN_TRANSLATION_CACHE[k]=v; saveSchribenTranslationCache();}},'schreiben');}
  catch(err){console.warn('Schreiben translation failed:',err);throw err;}
}

function renderSchribenContent(){
  renderSchribenExamList();
  if(schribenEditorVisible){
    $('#detail').innerHTML=renderSchribenEditor();
    updateSchribenWordCount();
    return;
  }
  if(!schribenLevel){
    $('#detail').innerHTML=`<div class="speaking-placeholder">Wähle A1, A2, B1 oder B2.</div>`;
    return;
  }
  let content='';
  if((schribenLevel==='A1'||schribenLevel==='A2'||schribenLevel==='B1'||schribenLevel==='B2') && schribenSection==='instruction'){
    content=schribenInstruction();
  } else if((schribenLevel==='A1'||schribenLevel==='A2'||schribenLevel==='B1'||schribenLevel==='B2') && schribenSection==='exam'){
    const examData=schribenLevel==='A1'?SCHRIBEN_A1_EXAMS:schribenLevel==='A2'?SCHRIBEN_A2_EXAMS:schribenLevel==='B1'?SCHRIBEN_B1_EXAMS:SCHRIBEN_B2_EXAMS;
    const ex=examData[schribenExam];
    if(ex){
      const baseTermMap=SCHRIBEN_TERMS[schribenLevel]||{};
      content=`<div class="schreiben-page"><div class="schreiben-exam-grid">${ex.parts.map((p,i)=>{const task=(p.body[0]||'').replace(/^Task:\s*/,'').replace(/^Aufgabe:\s*/,'').replace(/\s*(?:About|approx\.?|mindestens|mind\.)[^.]*?(?:words|Wörter)\.?\s*$/i,'').replace(/\s*Write\s+\d+[–-]\d+\s+words\.?\s*$/i,'').replace(/\s*Schreiben Sie mindestens \d+ Wörter\.?\s*$/i,'').trim(); const germanParts=p.body.slice(1); const seenTerms=new Set(); const termMap=schribenLevel==='B2'?Object.assign({},baseTermMap,SCHRIBEN_B2_EXTRA_TERMS,SCHRIBEN_B2_PART_TERMS[`${schribenExam+1}-${i+1}`]||{}):baseTermMap; const fullGerman=germanParts.join('\n\n'); return `<section class="schreiben-exam-part"><button type="button" class="schreiben-translate-btn" aria-label="English translation" title="English translation" onclick="toggleSchribenTranslation(this)">↻</button><div class="schreiben-exam-head"><h3 onclick='speak(${JSON.stringify(fullGerman)})' title="Text anhören">${esc(task)}</h3><span class="schreiben-teil">Teil ${i+1}</span></div>${germanParts.map(x=>`<p data-schreiben-german="${esc(x)}">${renderSchribenGermanText(x,seenTerms,termMap)}</p>`).join('')}<div class="schreiben-translation" aria-live="polite"></div></section>`}).join('')}</div></div>`;
    } else {
      content=`<div class="schreiben-page"><div class="speaking-placeholder">Für ${schribenLevel} sind noch keine Aufgaben hinzugefügt.</div></div>`;
    }
  } else {
    content=`<div class="schreiben-page"><div class="schreiben-level-note">${schribenLevel} · Schreiben</div><div class="speaking-placeholder">Für ${schribenLevel} sind noch keine Aufgaben hinzugefügt.</div></div>`;
  }
  $('#detail').innerHTML=content;
  focusDetail();
}
function setSchribenSection(k){
  schribenEditorVisible=false;
  schribenSection=k; if(k!=='exam') schribenExam=-1; renderSchribenContent();
}
function openSchribenExam(i){
  schribenEditorVisible=false;
  schribenSection='exam'; schribenExam=i; renderSchribenContent(); window.scrollTo({top:document.querySelector('.detail').offsetTop-80,behavior:'smooth'});
}
function renderSchriben(){
  $('#topicLabel').textContent=schribenLevel ? `Schreiben · ${schribenLevel}` : 'Schreiben';
  renderSchribenContent();
}

function setSchribenLevel(l){
  schribenEditorVisible=false;
  schribenLevel=l;
  // Choosing a level should always open its Instructions first.
  schribenSection='instruction';
  schribenExam=-1;
  renderSchribenContent();
}

function updateSchribenWordCount(){
  const editor=document.getElementById('schreibenEditor');
  const counter=document.getElementById('schreibenWordCount');
  if(!editor||!counter)return;
  const words=editor.value.trim()?editor.value.trim().split(/\s+/).filter(Boolean).length:0;
  counter.textContent=words===1?'1 Wort':`${words} Wörter`;
}

function insertSchribenChar(ch){
  const el=document.getElementById('schreibenEditor');
  if(!el)return;
  const start=el.selectionStart ?? el.value.length;
  const end=el.selectionEnd ?? el.value.length;
  el.value=el.value.slice(0,start)+ch+el.value.slice(end);
  el.focus();
  const pos=start+ch.length;
  el.setSelectionRange(pos,pos);
}

