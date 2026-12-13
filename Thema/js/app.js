// =========================
// Learning content data
// =========================

async function toggleSchribenTranslation(btn){
  const part=btn?.closest('.schreiben-exam-part');
  if(!part)return;
  const open=part.classList.contains('translation-open');
  const target=part.querySelector('.schreiben-translation');
  const rows=[...part.querySelectorAll('[data-schreiben-german]')];
  if(open){
    part.classList.remove('translation-open');
    btn.classList.remove('rotating');
    rows.forEach((el)=>{
      if(el.dataset.schreibenGermanHtml!=null) el.innerHTML=el.dataset.schreibenGermanHtml;
    });
    if(target){target.classList.remove('show','loading','error');target.textContent='';}
    return;
  }
  part.classList.add('translation-open');
  btn.classList.add('rotating');
  if(!target)return;
  target.classList.remove('show','error');
  target.classList.add('loading');
  rows.forEach((el)=>{
    if(el.dataset.schreibenGermanHtml==null) el.dataset.schreibenGermanHtml=el.innerHTML;
  });
  try{
    for(const el of rows){
      const source=el.getAttribute('data-schreiben-german')||'';
      let translated='';
      let lastErr=null;
      for(let attempt=0;attempt<3 && !translated;attempt++){
        try{
          translated=await translateSchribenText(source);
        }catch(err){
          lastErr=err;
          if(attempt<2) await new Promise(resolve=>setTimeout(resolve,450*(attempt+1)));
        }
      }
      if(!translated) throw (lastErr || new Error('English translation unavailable'));
      el.textContent=translated;
    }
    target.classList.remove('loading');
  }catch(err){
    rows.forEach((el)=>{
      if(el.dataset.schreibenGermanHtml!=null) el.innerHTML=el.dataset.schreibenGermanHtml;
    });
    part.classList.remove('translation-open');
    btn.classList.remove('rotating');
    target.classList.remove('show','loading');
    target.textContent='';
    console.warn('Schreiben translation failed:',err);
  }
}

function toggleMobileTopics(open){
  const shell=document.querySelector('.topic-shell');
  if(!shell) return;
  shell.classList.toggle('mobile-topics-collapsed',!open);
}

/* The content card is not a direct child of the page on every layout, so its
   offsetTop can point inside its own container; measure the real position. */
function detailScrollTop(){
  const d=document.querySelector('.detail');
  if(!d) return 0;
  const top=Math.round(d.getBoundingClientRect().top + window.scrollY);
  // On a phone the navigation is fixed and the Themen button sits directly
  // above the content: scroll past both, so the button is not left buried
  // under the bar where it cannot be tapped.
  let reserve=80;
  if(window.matchMedia&&window.matchMedia('(max-width:900px)').matches){
    const nav=document.querySelector('#site-nav')||document.querySelector('nav');
    const pill=document.querySelector('.mobile-topic-pill');
    const navH=nav?nav.getBoundingClientRect().height:0;
    const pillH=pill&&pill.getClientRects().length?pill.getBoundingClientRect().height+12:0;
    reserve=Math.max(80,Math.round(navH+8+pillH));
  }
  return Math.max(0, top-reserve);
}

function renderTopics(){
  document.querySelector('.topic-shell')?.classList.toggle('welcome-only', level==='welcome');
  if(level==='welcome'){
    renderWelcome();
    return;
  }
  if(level==='instructions'){
    renderInstructions();
    return;
  }
  if(level==='vokabular'){
    renderVokabular();
    return;
  }
  if(level==='magazin'){if(window.Magazin)Magazin.renderList();return;}
  if(level==='comprehension'){
    $('#topicLabel').textContent=comprehensionLevel ? 'Verstehen · '+comprehensionLevel : 'Verstehen';
    const list=getComprehensionData();
    $('#topicButtons').innerHTML=comprehensionNav(comprehensionLevel)+(comprehensionLevel ? (list.length?list.map((t,i)=>{const baseTitle=(comprehensionLevel==='B1'&&B1_NAV_TITLES[i])?B1_NAV_TITLES[i]:normalizeTopicTitle(t.title,true);const title=comprehensionLevel==='A2'?baseTitle.replace(/^(\S+\s+)0?\d+\s*[·.)-]\s*/,'$1'):baseTitle;return `<button class="topic-btn ${i===current?'active':''}" onclick="openComprehensionTopic(${i})">${esc(title)}</button>`}).join(''):`<div class="speaking-placeholder">${comprehensionLevel}<br>Noch keine Inhalte hinzugefügt.</div>`) : '<div class="speaking-placeholder">Wähle eine Stufe.</div>');
    return;
  }
  if(level==='sprechen'){
    $('#topicLabel').textContent=sprechenLevel ? 'Sprechen · '+sprechenLevel : 'Sprechen';
    if(sprechenLevel==='A1') {
      $('#topicButtons').innerHTML=sprechenNav('A1') + DIALOGUE_DATA.map((t,i)=>`<button class="topic-btn ${i===current?'active':''}" onclick="openSpeakingA1(${i})">${esc(t.title)}</button>`).join('');
    } else if(sprechenLevel==='A2') {
      $('#topicButtons').innerHTML=sprechenNav('A2') + a2Nav(a2Section);
    } else if(sprechenLevel==='B1' || sprechenLevel==='B2') {
      $('#topicButtons').innerHTML=sprechenNav(sprechenLevel) + `<div class="speaking-placeholder">${sprechenLevel}<br>Noch keine Inhalte hinzugefügt.</div>`;
    } else {
      $('#topicButtons').innerHTML=sprechenNav(null) + '<div class="speaking-placeholder">Wähle eine Stufe.</div>';
    }
    return;
  }
  if(level==='lesen'){
    if(lessonBook<0){
      $('#topicLabel').textContent='Lesen · Bücher';
      const books=[
        ['☕ Café in Berlin',0],
        ['🧳 Ferien in Frankfurt',1],
        ['📜 48 Gesetze',2],
        ['👑 Der Fürst',3],
        ['💰 Rich Dad Poor Dad',4],
        ['🧠 Ego ist der Feind',5],
        ['📖 Plötzlich in Palermo',6],
        ['🕵️ Mord am Morgen',7],
        ['🎭 Elvis in Köln',8],
        ['🐺 Der Rote Wolf · A2',9]
      ];
      $('#topicButtons').innerHTML=books.map(([title,i])=>`<button class="topic-btn" onclick="openLessonBook(${i})">${esc(title)}</button>`).join('');
      return;
    }
    const book=lessonBookData(lessonBook);
    $('#topicLabel').textContent=book ? book.title : 'Lesen';
    const data=book?.data||[];
    $('#topicButtons').innerHTML=`<button class="topic-btn" onclick="showLessonBooks()">← Bücher</button>` + (data.length ? data.map((t,i)=>{let title=(book.type==='laws'||book.type==='prince'||book.type==='richdad'||book.type==='ego'||book.type==='mord')?t.title:(i>=1&&i<=10?cafeDisplayTitle(t.title):t.title); if(book.type==='mord') title=mordDisplayTitle(title); if(book.type==='richdad'||book.type==='ego') title=decorateBookSectionTitle(lessonBook,i,title); title=normalizeTopicTitle(title,true); return `<button class="topic-btn ${i===current?'active':''}" onclick="openTopic(${i})">${esc(title)}</button>`}).join('') : '<div class="empty">Noch kein Inhalt.</div>');
    return;
  }
  if(level==='comprehension'){openComprehensionTopic(i);window.scrollTo({top:detailScrollTop(),behavior:'smooth'});return;}if(level==='frankfurt'){
    $('#topicLabel').textContent='Ferien in Frankfurt';
    $('#topicButtons').innerHTML=FRANKFURT_DATA.map((t,i)=>`<button class="topic-btn ${i===current?'active':''}" onclick="openTopic(${i})">${esc(normalizeTopicTitle(i>=1&&i<=10?cafeDisplayTitle(t.title):t.title,true))}</button>`).join('');
    return;
  }
  if(level==='cafe'){
    $('#topicLabel').textContent='Café in Berlin · Kapitel';
    $('#topicButtons').innerHTML=CAFE_DATA.map((t,i)=>`<button class="topic-btn ${i===current?'active':''}" onclick="openTopic(${i})">${esc(normalizeTopicTitle(cafeDisplayTitle(t.title),true))}</button>`).join('');
    return;
  }
    const list=DATA[level]||[];
  $('#topicLabel').textContent=levelMeta[level];
  $('#topicButtons').innerHTML=list.length?list.map((t,i)=>{const title=normalizeTopicTitle(t.title,true);return `<button class="topic-btn ${i===current?'active':''}" onclick="openTopic(${i})">${esc(title)}</button>`}).join(''):`<div class="empty">Noch keine Themen verfügbar.</div>`;
}

function openTopic(i){current=i;if(level==='instructions'){renderInstructions();return;}if(level==='vokabular'){ openVocabTopic(i); return; }
if(level==='lesen'){
  if(lessonBook<0){showLessonBooks();return;}
  const book=lessonBookData(lessonBook);
  renderTopics();
  const detailEl=$('#detail');const topicsEl=$('.topic-list');
  {const rendered=book.type==='cafe'?renderCafeTopic(i):book.type==='frankfurt'?renderFrankfurtTopic(i):book.type==='elvis'?renderElvisTopic(i):book.type==='rotewolf'?renderRoteWolfTopic(i):renderNewBookTopic(lessonBook,i);detailEl.innerHTML=(rendered.includes('lesson-reader-shell')?rendered:wrapExistingLessonTranslation(lessonBook,i,rendered));}
  void detailEl.offsetWidth; void topicsEl.offsetWidth;window.scrollTo({top:detailScrollTop(),behavior:'smooth'});return;
}
if(level==='frankfurt'){renderTopics();const detailEl=$('#detail');const topicsEl=$('.topic-list');detailEl.innerHTML=renderFrankfurtTopic(i);void detailEl.offsetWidth; void topicsEl.offsetWidth;window.scrollTo({top:detailScrollTop(),behavior:'smooth'});return;}if(level==='sprechen'){renderSpeakingPanel();window.scrollTo({top:detailScrollTop(),behavior:'smooth'});return;}if(level==='cafe'){renderTopics();const detailEl=$('#detail');const topicsEl=$('.topic-list');detailEl.innerHTML=renderCafeTopic(i);void detailEl.offsetWidth; void topicsEl.offsetWidth;window.scrollTo({top:detailScrollTop(),behavior:'smooth'});return;}const t=(DATA[level]||[])[i];const detailEl=$('#detail');const topicsEl=$('.topic-list');renderTopics();if(!t){detailEl.innerHTML='<div class="empty">Noch keine Themen verfügbar.</div>';}else{const fullStory=t.story.join(' ');const highlightPlan=buildHighlightPlan(t.story,t.vocab,level==='simple'?20:10,level==='simple'?(SIMPLE_EXTRA_HIGHLIGHTS[i]||[]):[]);const highlightState={used:new Set(),count:0,limit:level==='simple'?18:10};detailEl.innerHTML=`<h2 class="story-heading" onclick='speak(${JSON.stringify(fullStory)})' title="Gesamten Text anhören">${esc(normalizeTopicTitle(t.title,true))}</h2><div class="story">${t.story.map(p=>`<p>${renderHighlightedText(p,highlightPlan,highlightState)}</p>`).join('')}</div><div class="section translation-section"><div class="section-title">🌍 Übersetzung</div>${renderTable(t.translation,'translation')}</div><div class="section vocab-section"><div class="section-title">📚 Wortschatz</div>${renderVocab(t.vocab)}</div>${t.grammar?`<div class="section"><div class="section-title">🧠 Grammatik</div><div class="section-note"><strong>${esc(t.grammar.title)}</strong><br>${esc(t.grammar.text)}<br><br>${t.grammar.examples.map(x=>'• '+esc(x)).join('<br>')}</div></div>`:''}${renderCultureNote(t.title)}<div class="section retelling-section"><div class="section-title">🗣️ Nacherzählung</div>${renderTable(t.speaking,'speak')}</div>${t.listening?`<div class="section"><div class="section-title">🎧 Hörverstehen</div>${renderListening(t.listening)}</div>`:''}`;}focusDetail();window.scrollTo({top:detailScrollTop(),behavior:'smooth'});}

// Switch between Simple, Understandable, Dialoge, Café in Berlin, and Ferien in Frankfurt.
function setLevel(l){level=l;current=0;lessonBook=-1;document.querySelectorAll('.pill[data-level]').forEach(b=>b.classList.toggle('active',b.dataset.level===l));if(l==='welcome'){renderWelcome();return;}if(l==='comprehension'){comprehensionLevel=null;renderComprehensionPanel();window.scrollTo({top:detailScrollTop(),behavior:'smooth'});return;}if(l==='sprechen'){document.querySelector('.topic-shell')?.classList.remove('welcome-only');sprechenLevel=null;renderTopics();renderSpeakingRecorder();window.scrollTo({top:detailScrollTop(),behavior:'smooth'});return;}if(l==='schreiben'){document.querySelector('.topic-shell')?.classList.remove('welcome-only');schreibenLevel=null;schreibenSection='exam';schreibenExam=0;schreibenEditorVisible=true;renderSchriben();window.scrollTo({top:detailScrollTop(),behavior:'smooth'});return;}if(l==='instructions'){instructionSection='how';renderInstructions();return;}if(l==='magazin'){document.querySelector('.topic-shell')?.classList.remove('welcome-only');if(window.Magazin)Magazin.open();return;}renderTopics();if(l==='lesen'||l==='mord'){if(l==='lesen'){showLessonBooks();}else{document.querySelector('.detail').innerHTML='<div class="empty">Noch kein Inhalt.</div>';}return;}openTopic(0)}

function installUniversalWordSpeech(){
  const detail=document.getElementById('detail');
  if(!detail || detail.dataset.universalWordSpeech==='1') return;
  detail.dataset.universalWordSpeech='1';
  const excluded='button,a,input,textarea,select,option,[contenteditable="true"],video,audio,summary,.term-link,.speakable,.speaker,.schreiben-translate-btn,.sound-word,.story-heading,.cafe-chapter-heading,.dialogue-heading,.speaking-section-title,.section-title,.thema-main-heading,.thema-heading,.thema-subheading,.mz-head,.mz-pull,.speaking-section p,.speaking-section li,.speaking-section td,.speaking-section th';
  function textPoint(event){
    try{
      if(document.caretPositionFromPoint){
        const p=document.caretPositionFromPoint(event.clientX,event.clientY);
        if(p && p.offsetNode?.nodeType===Node.TEXT_NODE) return {node:p.offsetNode,offset:p.offset};
      }
      if(document.caretRangeFromPoint){
        const r=document.caretRangeFromPoint(event.clientX,event.clientY);
        if(r && r.startContainer?.nodeType===Node.TEXT_NODE) return {node:r.startContainer,offset:r.startOffset};
      }
    }catch(_e){}
    return null;
  }
  // The plain word at a screen position (null when that spot is not a speakable plain word).
  function plainWordAt(x,y,target){
    if(!target || target.closest(excluded)) return null;
    if(target.closest('h1,h2,h3,h4,h5,h6')) return null;
    // Plain words react (hover colour + speech on click) only where German text is meant to be heard:
    // the reading text of the books and the lines of dialogue / speaking tables (not names, English or translations).
    if(!target.closest('.cafe-reading,.lesson-reader,.mz-text,.dialogue-table td,.speaking-table td')) return null;
    if(target.closest('.dialogue-translation,.speaking-english,.lesson-translation,.listening-en,.qa-en,.term-tip,th,.lesson-en-view')) return null;
    const hit=textPoint({clientX:x,clientY:y});
    if(!hit) return null;
    const text=hit.node.nodeValue||'';
    let at=Math.max(0,Math.min(hit.offset,text.length));
    if(at===text.length && at>0) at--;
    const charRe=/[\p{L}\p{M}\p{N}ÄÖÜäöüß'’_-]/u;
    if(!charRe.test(text[at])){
      if(at>0 && charRe.test(text[at-1])) at--;
      else return null;
    }
    let left=at,right=at+1;
    while(left>0 && charRe.test(text[left-1])) left--;
    while(right<text.length && charRe.test(text[right])) right++;
    const raw=text.slice(left,right);
    const word=raw.replace(/^['’_-]+|['’_-]+$/g,'').trim();
    if(!word) return null;
    const lead=raw.length-raw.replace(/^['’_-]+/,'').length;
    return {node:hit.node,start:left+lead,end:left+lead+word.length,word};
  }
  window.ttsPlainWordAt=plainWordAt;
  detail.addEventListener('click',event=>{
    const target=event.target instanceof Element ? event.target : null;
    const w=plainWordAt(event.clientX,event.clientY,target);
    if(!w) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    TTSReader.flashText(w.node,w.start,w.end);
    speak(w.word);
  },true);
}
installUniversalWordSpeech();

installThemaHeadingSpeech();
document.querySelectorAll('.pill[data-level]').forEach(b=>b.addEventListener('click',()=>{if(!b.disabled)setLevel(b.dataset.level);}));
window.addEventListener('beforeunload',()=>{if(recorderStream)recorderStream.getTracks().forEach(t=>t.stop());});
document.querySelectorAll('.pill[data-level]').forEach(b=>b.classList.remove('active'));renderWelcome();


// Universal pronunciation is installed once above.
