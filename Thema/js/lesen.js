function getBookKnownLevelTerms(){
  const known=new Set();
  const add=(value)=>{ if(value==null) return; const t=String(value).trim().toLocaleLowerCase(); if(t) known.add(t); };
  try{ (DATA.simple||[]).forEach(t=>(t.vocab||[]).forEach(v=>add(v&&v[0]))); }catch(e){}
  try{ (DATA.understandable||[]).forEach(t=>(t.vocab||[]).forEach(v=>add(v&&v[0]))); }catch(e){}
  try{ Object.values(SCHRIBEN_TERMS||{}).forEach(map=>Object.keys(map||{}).forEach(add)); }catch(e){}
  return known;
}

function bookTermIsKnownLevel(term,known){
  const raw=String(term||'').trim().toLocaleLowerCase();
  if(!raw) return true;
  if(known.has(raw)) return true;
  const singular=raw.replace(/(?:e|en|er|es|s)$/,'');
  if(singular && singular!==raw && known.has(singular)) return true;
  return false;
}

function collectBookHighlightTerms(text, vocab=[], additionalMap=null, maxItems=20){
  const source=String(text||'').replace(/\*\*/g,'');
  const known=getBookKnownLevelTerms();
  const candidates=[];
  const seen=new Set();
  const add=(term,en,priority=0)=>{
    const t=String(term||'').trim();
    const meaning=String(en||'').trim();
    if(!t || !meaning || meaning.length<2 || seen.has(t.toLocaleLowerCase())) return;
    if(bookTermIsKnownLevel(t,known)) return;
    const re=new RegExp('(^|[^\\p{L}])'+escapeRegExp(t)+'(?=$|[^\\p{L}])','iu');
    if(!re.test(source)) return;
    seen.add(t.toLocaleLowerCase());
    candidates.push({term:t,en:meaning,priority});
  };

  // Preserve deliberate bold terms first; these are already marked by the book.
  const boldRe=/\*\*([\s\S]+?)\*\*/g;
  let bm;
  while((bm=boldRe.exec(String(text||'')))){
    const raw=bm[1].trim();
    const en=resolveTermTranslation(raw,vocab);
    if(en) add(raw,en,100);
  }

  (Array.isArray(vocab)?vocab:[]).forEach(row=>add(row&&row[0],row&&row[1],80));

  if(additionalMap){
    if(additionalMap instanceof Map){ additionalMap.forEach((en,de)=>add(de,en,60)); }
    else Object.entries(additionalMap||{}).forEach(([de,en])=>add(de,en,60));
  }

  try{ (EXTRA_BOOK_VOCAB||[]).forEach(row=>add(row&&row[0],row&&row[1],40)); }catch(e){}

  // Prefer the most useful, longer phrases/terms while preserving priority.
  candidates.sort((a,b)=>b.priority-a.priority || String(b.term).length-String(a.term).length);
  return candidates.slice(0,maxItems);
}

function renderBookInline(text,vocab=[],additionalMap=null,maxItems=20){
  const src=String(text||'');
  const terms=collectBookHighlightTerms(src,vocab,additionalMap,maxItems);
  if(!terms.length) return esc(src.replace(/\*\*/g,''));
  return renderTermHighlights(src.replace(/\*\*/g,''),terms);
}

function renderTermHighlights(text, terms){
  const plain=String(text||'');
  const choices=(terms||[]).filter(x=>x && x.term && x.en).slice().sort((a,b)=>b.term.length-a.term.length);
  if(!choices.length) return esc(plain);
  const re=new RegExp('(^|[^\\p{L}])('+choices.map(x=>escapeRegExp(x.term)).join('|')+')(?=$|[^\\p{L}])','giu');
  let out='',last=0,m;
  while((m=re.exec(plain))){
    const raw=m[2];
    const hit=choices.find(x=>x.term.toLocaleLowerCase()===raw.toLocaleLowerCase());
    if(!hit) continue;
    const start=m.index+(m[1]?m[1].length:0);
    out+=esc(plain.slice(last,start));
    const safeRaw=JSON.stringify(raw);
    const safeEn=esc(hit.en);
    out+=`<span class="term-link" tabindex="0" role="button" onclick='event.stopPropagation();speak(${safeRaw})' onkeydown='if(event.key==="Enter"||event.key===" "){event.preventDefault();event.stopPropagation();speak(${safeRaw})}' aria-label="${safeEn}">${esc(raw)}<span class="term-tip">${safeEn}</span></span>`;
    last=start+raw.length;
  }
  out+=esc(plain.slice(last));
  return out;
}


function getA2B1B2ReadingTranslations(){
  const map=new Map();
  const add=(de,en)=>{
    const d=String(de||'').trim(), e=String(en||'').trim();
    if(!d || !e || e.length<2) return;
    if(/^(translation not available|english translation|important word|wichtiger wortschatz)$/i.test(e)) return;
    map.set(d.toLocaleLowerCase(),e);
  };
  // A2 vocabulary only (not A1): this is the learner's baseline for new reading vocabulary.
  try{
    (DATA.understandable||[]).forEach(t=>(t.vocab||[]).forEach(v=>add(v&&v[0],v&&v[1])));
  }catch(e){}
  // B1/B2 vocabulary used across the learning platform.
  try{
    Object.entries(SCHRIBEN_TERMS?.B1||{}).forEach(([de,en])=>add(de,en));
    Object.entries(SCHRIBEN_TERMS?.B2||{}).forEach(([de,en])=>add(de,en));
  }catch(e){}
  return map;
}

let MORD_READING_PLAN = null;

function buildMordReadingPlan(){
  if(MORD_READING_PLAN) return MORD_READING_PLAN;
  const sources = getA2B1B2ReadingTranslations();
  const all = new Map();
  sources.forEach((en,de)=>all.set(de.toLocaleLowerCase(),{term:de,en}));

  // The book's own vocabulary is also useful for an A2 reader.
  try{
    (MORD_BOOK_DATA||[]).forEach(item=>{
      const content=String(item?.content||'');
      const rowRe=/^\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/gm;
      let m;
      while((m=rowRe.exec(content))){
        const de=m[1].trim(), en=m[2].trim();
        if(/^(german|--------)$/i.test(de)) continue;
        if(!de || !en) continue;
        all.set(de.toLocaleLowerCase(),{term:de,en});
      }
    });
  }catch(e){}

  const ignored=/^(der|die|das|den|dem|des|ein|eine|einer|einem|einen|eines|ich|du|er|sie|es|wir|ihr|mich|dich|sich|uns|euch|und|oder|aber|doch|denn|weil|wenn|dass|als|ob|auch|nur|noch|schon|so|sehr|zu|von|mit|bei|nach|aus|für|gegen|ohne|über|unter|vor|hinter|neben|zwischen|durch|um|auf|an|in|ist|sind|war|waren|sein|haben|hat|hatte|werden|wird|wurde|kann|konnte|muss|musste|soll|sollte|will|wollte|man|wer|was|wie|wo|wann|warum)$/i;
  const candidates=[...all.values()].filter(x=>x.term.length>=3 && !ignored.test(x.term) && !/[|\n]/.test(x.term));

  const variantsFor = term => {
    const raw=String(term).trim();
    const vs=new Set([raw]);
    if(/^[\p{L}ÄÖÜäöüß-]+$/u.test(raw)){
      const lower=raw.toLocaleLowerCase();
      if(lower.endsWith('en')){
        vs.add(lower.replace(/en$/,'te')); vs.add(lower.replace(/en$/,'ten')); vs.add(lower.replace(/en$/,'t')); vs.add(lower.replace(/en$/,'e'));
      }
      if(lower.endsWith('e')){ vs.add(lower+'n'); vs.add(lower+'r'); vs.add(lower.replace(/e$/,'en')); }
      if(lower.endsWith('er')){ vs.add(lower+'e'); vs.add(lower+'n'); }
    }
    return [...vs].filter(Boolean);
  };

  const plan=new Map();
  const book=MORD_BOOK_DATA||[];
  book.forEach((item,index)=>{
    const title=String(item?.title||'');
    if(/answer key|about the author|acknowledg/i.test(title)) return;
    let text=cleanBookMarkup(String(item?.content||''));
    text=text.replace(/\*\*(\d+)\.([\s\S]*?)\*\*/g,'').replace(/\*\*Vocabulary:\*\*[\s\S]*?(?=\n---|$)/i,'').replace(/\n## Übung[\s\S]*$/i,'');
    const local=[];
    candidates.forEach(c=>{
      if(plan.has(c.term.toLocaleLowerCase())) return;
      let best=-1;
      for(const v of variantsFor(c.term)){
        const re=new RegExp('(^|[^\p{L}])'+escapeRegExp(v)+'(?=$|[^\p{L}])','iu');
        const m=re.exec(text);
        if(m){
          const pos=m.index+(m[1]?m[1].length:0);
          if(best<0 || pos<best) best=pos;
        }
      }
      if(best>=0) local.push({key:c.term.toLocaleLowerCase(),term:c.term,en:c.en,pos:best});
    });
    local.sort((a,b)=>a.pos-b.pos || b.term.length-a.term.length);
    local.forEach(x=>plan.set(x.key,{...x,chapter:index}));
  });
  MORD_READING_PLAN=plan;
  return plan;
}

function mordTermIsLexical(term){
  const t=String(term||'').trim().toLocaleLowerCase();
  if(!t || t.length<3) return false;
  if(MORD_NON_VOCAB.has(t)) return false;
  // Do not underline isolated grammar/function fragments.
  if(/^[-–—.,!?;:]+$/.test(t)) return false;
  return true;
}

function mordTermVariants(term){
  const raw=String(term||'').trim();
  const out=[raw];
  // Add common readable inflected forms so base-form vocabulary still highlights in stories.
  if(/^[A-Za-zÄÖÜäöüß-]+$/.test(raw) && raw.includes(' ' )===false){
    const lower=raw.toLocaleLowerCase();
    if(lower.length>=4){
      if(/en$/.test(lower)) out.push(lower.replace(/en$/,'e'), lower.replace(/en$/,'t'), lower.replace(/en$/,'ten'), lower.replace(/en$/,'te'));
      if(/n$/.test(lower)) out.push(lower+'s');
      if(/e$/.test(lower)) out.push(lower+'n', lower+'r', lower.replace(/e$/,'en'));
      if(/er$/.test(lower)) out.push(lower+'e', lower+'n');
    }
  }
  return [...new Set(out.filter(Boolean))];
}

function renderMordBookContent(markdown,vocab=[],chapterIndex=null){
  const cleaned=cleanBookMarkup(markdown);
  const plan=buildMordReadingPlan();
  const chapterTerms=[];
  plan.forEach(x=>{
    if(chapterIndex===null || x.chapter===chapterIndex) chapterTerms.push(x);
  });

  const variantsFor = term => {
    const raw=String(term).trim();
    const vs=new Set([raw]);
    if(/^[\p{L}ÄÖÜäöüß-]+$/u.test(raw)){
      const lower=raw.toLocaleLowerCase();
      if(lower.endsWith('en')){
        vs.add(lower.replace(/en$/,'te')); vs.add(lower.replace(/en$/,'ten')); vs.add(lower.replace(/en$/,'t')); vs.add(lower.replace(/en$/,'e'));
      }
      if(lower.endsWith('e')){ vs.add(lower+'n'); vs.add(lower+'r'); vs.add(lower.replace(/e$/,'en')); }
      if(lower.endsWith('er')){ vs.add(lower+'e'); vs.add(lower+'n'); }
    }
    return [...vs];
  };

  const usable=[];
  chapterTerms.forEach(c=>variantsFor(c.term).forEach(v=>usable.push({base:c.term,en:c.en,term:v})));
  usable.sort((a,b)=>b.term.length-a.term.length);

  const renderText=(text,clickContext=null)=>{
    const plain=String(text||'').replace(/\*\*/g,'');
    if(!usable.length) return esc(plain);
    const re=new RegExp('(^|[^\p{L}])('+usable.map(x=>escapeRegExp(x.term)).join('|')+')(?=$|[^\p{L}])','giu');
    let out='',last=0,m;
    const emitted=new Set();
    while((m=re.exec(plain))){
      const raw=m[2];
      const hit=usable.find(x=>x.term.toLocaleLowerCase()===raw.toLocaleLowerCase());
      if(!hit) continue;
      const key=hit.base.toLocaleLowerCase();
      if(emitted.has(key)) continue;
      const start=m.index+(m[1]?m[1].length:0);
      out+=esc(plain.slice(last,start));
      const safeRaw=JSON.stringify(raw), safeEn=esc(hit.en);
      out+=`<span class="term-link" tabindex="0" role="button" onclick='event.stopPropagation();speak(${JSON.stringify(raw)})' onkeydown='if(event.key==="Enter"||event.key===" " ){event.preventDefault();event.stopPropagation();speak(${JSON.stringify(raw)})}' aria-label="${safeEn}">${esc(raw)}<span class="term-tip">${safeEn}</span></span>`;
      last=start+raw.length;
      emitted.add(key);
    }
    out+=esc(plain.slice(last));
    return out;
  };

  return cleaned.split(/\n\s*\n/).map(block=>{
    const text=block.trim(); if(!text) return '';
    if(/^###\s+/.test(text)){const heading=text.replace(/^###\s+/,'').trim(); return `<h3 class="cafe-subheading">${renderText(heading,heading)}</h3>`;}
    if(/^##\s+/.test(text)){const heading=text.replace(/^##\s+/,'').trim(); return `<h3 class="cafe-subheading">${renderText(heading,heading)}</h3>`;}
    if(/^#\s+/.test(text)){const heading=text.replace(/^#\s+/,'').trim(); return `<h2 class="cafe-subheading">${renderText(heading,heading)}</h2>`;}
    return `<p>${renderText(text).replace(/\n/g,'<br>')}</p>`;
  }).join('');
}


function cafeDisplayTitle(title){return String(title).replace(/^(.+?)\s+Chapter\s+\d+:\s*/,'$1 ');}
function mordDisplayTitle(title){return String(title).replace(/^([\p{Extended_Pictographic}\uFE0F\u200D\s]*?)Chapter\s+\d+:\s*/u,'$1').replace(/^\s+/,'').trim();}
function parseCafeExercise(content, chapterIndex){
  const m=content.split(/\n## Übung\s*\n/i);
  if(m.length!==2) return {main:content,exercise:[]};
  const main=m[0], ex=m[1];
  const blocks=[];
  const re=/\*\*(\d+)\.\s*([^*]+)\*\*\s*\n([\s\S]*?)(?=\n\s*\*\*\d+\.\s|$)/g;
  let q;
  while((q=re.exec(ex))){
    const num=Number(q[1]);
    const question=q[2].trim();
    const options=[];
    const optRe=/(?:^|\n)\s*([abc])\)\s*([^\n]+?)(?=\n\s*[abc]\)\s|$)/g;
    let o;
    while((o=optRe.exec(q[3]))) options.push({letter:o[1],text:o[2].trim()});
    blocks.push({num,question,options,answer:(CAFE_ANSWERS[chapterIndex]||[])[num-1]||null});
  }
  return {main,exercise:blocks};
}
function renderCafeExercise(blocks){
  if(!blocks.length) return '';
  const id='exercise-'+Math.random().toString(36).slice(2,9);
  return `<div class="section exercise-section"><button class="exercise-toggle" type="button" aria-expanded="false" aria-controls="${id}" onclick="toggleExercise('${id}',this)"><span>✍️ Übung</span><span class="exercise-chevron" aria-hidden="true">＋</span></button><div id="${id}" class="cafe-exercises" hidden style="display:none">${blocks.map(b=>`<div class="cafe-exercise-card"><div class="cafe-exercise-question">${b.num}. ${esc(b.question)}</div>${b.options.map(o=>`<button class="cafe-exercise-option" type="button" data-answer="${esc(o.letter)}" data-correct="${esc(b.answer||'')}" onclick="checkCafeAnswer(this)">${esc(o.letter)}) ${esc(o.text)}</button>`).join('')}<div class="cafe-exercise-feedback" aria-live="polite"></div></div>`).join('')}</div></div>`;
}
function toggleExercise(id,btn){
  const el=document.getElementById(id);
  if(!el) return;
  const open=el.hidden || el.style.display==='none';
  el.hidden=!open;
  el.style.display=open?'grid':'none';
  btn.setAttribute('aria-expanded',String(open));
  const icon=btn.querySelector('.exercise-chevron');
  if(icon) icon.textContent=open?'−':'＋';
}
function checkCafeAnswer(btn){
  const card=btn.closest('.cafe-exercise-card');
  if(!card) return;
  const correct=card.querySelector('[data-correct]')?.dataset.correct||'';
  const chosen=btn.dataset.answer;
  const feedback=card.querySelector('.cafe-exercise-feedback');
  const correctBtn=card.querySelector(`[data-answer="${correct}"]`);
  card.querySelectorAll('.cafe-exercise-option').forEach(b=>{b.classList.remove('correct','wrong');});
  if(chosen===correct){btn.classList.add('correct');if(feedback)feedback.innerHTML='✓ Correct. The answer matches the exercise key.';}
  else{btn.classList.add('wrong');const answerText=correctBtn?.textContent?.trim()||correct.toUpperCase();if(feedback)feedback.innerHTML=`✗ Not quite. The correct answer is <strong>${esc(answerText)}</strong>. Read the question again and look for the matching detail in the text.`;}
}
function cafeRichText(text){
  const used=new Set();
  return text.split(/(\*\*[^*]+\*\*)/g).map(part=>{
    if(part.startsWith('**') && part.endsWith('**')){
      const raw=part.slice(2,-2); const key=raw.toLocaleLowerCase();
      if(used.has(key)) return esc(raw); used.add(key);
      const en=resolveTermTranslation(raw);
      if(!en) return esc(raw);
      return `<span class="term-link" onclick='event.stopPropagation();speak(${JSON.stringify(raw)})' aria-label="${esc(en)}">${esc(raw)}<span class="term-tip">${esc(en)}</span></span>`;
    }
    return esc(part);
  }).join('').replace(/\n/g,'<br>');
}
function renderCafeContent(markdown,isChapter){
  let source=cleanBookMarkup(markdown||'');
  if(isChapter) source=source.replace(/^#\s+[^\n]*\n*/,'');
  const blocks=source.split(/\n\s*\n/);
  return blocks.map(block=>{
    const text=block.trim();
    if(!text) return '';
    if(/^###\s+/.test(text)) return `<h3 class="cafe-subheading">${cafeRichText(text.replace(/^###\s+/,''))}</h3>`;
    if(/^##\s+/.test(text)) return `<h3 class="cafe-subheading">${cafeRichText(text.replace(/^##\s+/,''))}</h3>`;
    if(/^#\s+/.test(text)) return `<h2 class="cafe-subheading">${cafeRichText(text.replace(/^#\s+/,''))}</h2>`;
    if(/^\d+\.\s+/.test(text)){
      const lines=text.split('\n').map(line=>line.trim()).filter(Boolean);
      return `<div class="cafe-reading-list">${lines.map(line=>`<div>${cafeRichText(line)}</div>`).join('')}</div>`;
    }
    return `<p>${cafeRichText(text).replace(/\n/g,'<br>')}</p>`;
  }).join('');
}
function renderCafeChapterArt(i,title=''){
  if(!Number.isInteger(i) || i<1 || i>10) return '';
  const art=CAFE_CHAPTER_ART[i-1];
  if(!art) return '';
  const alt=`Foto zu ${String(title||'dem Kapitel')}`;
  const primary=esc(art[0]), fallback=esc(art[1]);
  return `<figure class="cafe-chapter-art" aria-label="${esc(alt)}"><img loading="lazy" decoding="async" src="${primary}" alt="${esc(alt)}" referrerpolicy="no-referrer" onerror="const f=this.dataset.landscapeFallback;if(f&&f!==this.src){this.src=f}else{this.closest('.cafe-chapter-art')?.remove()}"></figure>`;
}

function renderCafeTopic(i){
  const t=CAFE_DATA[i];
  if(!t) return '<div class="empty">Noch kein Kapitel.</div>';
  const isChapter=i>=1 && i<=10;
  const parsed=isChapter?parseCafeExercise(t.content,i):{main:t.content,exercise:[]};
  const chapterText=parsed.main.replace(/\*\*/g,'').replace(/^#\s+[^\n]*\n*/,'').replace(/\n+/g,' ');
  return `${level==='lesen'?'<button class="back" onclick="showLessonBooks()">← Bücher</button>':''}<h2 class="cafe-chapter-heading" onclick='speak(${JSON.stringify(chapterText)})' title="Kapitel anhören">${esc(normalizeTopicTitle(cafeDisplayTitle(t.title),true))}</h2>${renderCafeChapterArt(i,t.title)}<div class="cafe-reading">${renderCafeContent(parsed.main,isChapter)}</div>${renderCafeExercise(parsed.exercise)}`;
}


// =========================
// Dialogue practice content
// =========================
function renderFrankfurtChapterText(text, pairs, state){
  const source=String(text||'');
  const map=new Map();
  (Array.isArray(pairs)?pairs:[]).forEach(row=>{ if(row&&row[0]&&row[1]) map.set(String(row[0]),String(row[1])); });
  return renderBookInline(source,[],map,20).replace(/\n/g,'<br>');
}
function renderFrankfurtContent(markdown, pairs){
  const state={used:new Set(),count:0};
  const blocks=cleanBookMarkup(markdown||'').split(/\n\s*\n/);
  return blocks.map(block=>{
    const text=block.trim(); if(!text) return '';
    if(/^##\s+/.test(text)) return `<h3 class="cafe-subheading">${esc(text.replace(/^##\s+/,'').replace(/\*\*/g,''))}</h3>`;
    if(/^#\s+/.test(text)) return `<h2 class="cafe-subheading">${esc(text.replace(/^#\s+/,'').replace(/\*\*/g,''))}</h2>`;
    if(/^\d+\.\s+/.test(text)){
      const lines=text.split('\n').map(line=>line.trim()).filter(Boolean);
      return `<div class="cafe-reading-list">${lines.map(line=>`<div>${renderFrankfurtChapterText(line,pairs,state)}</div>`).join('')}</div>`;
    }
    return `<p>${renderFrankfurtChapterText(text,pairs,state).replace(/\n/g,'<br>')}</p>`;
  }).join('');
}
function parseBookExercise(content, answers){
  const m=String(content||'').split(/\n## Übung\s*\n/i);
  if(m.length!==2) return {main:content,exercise:[]};
  const main=m[0], ex=m[1], blocks=[];
  const re=/\*\*(\d+)\.\s*([^*]+)\*\*\s*\n([\s\S]*?)(?=\n\s*\*\*\d+\.\s|$)/g;
  let q;
  while((q=re.exec(ex))){
    const num=Number(q[1]), question=q[2].trim(), options=[];
    const optRe=/(?:^|\n)\s*([abc])\)\s*([^\n]+?)(?=\n\s*[abc]\)\s|$)/g;
    let o; while((o=optRe.exec(q[3]))) options.push({letter:o[1],text:o[2].trim()});
    blocks.push({num,question,options,answer:(answers[num-1]||null)});
  }
  return {main,exercise:blocks};
}
function renderFrankfurtTopic(i){
  const t=FRANKFURT_DATA[i];
  if(!t) return '<div class="empty">Noch kein Kapitel.</div>';
  const isChapter=i>=1 && i<=10;
  const parsed=isChapter?parseBookExercise(t.content,FRANKFURT_ANSWERS[i]||[]):{main:t.content,exercise:[]};
  const chapterText=parsed.main.replace(/\*\*/g,'').replace(/^#\s+[^\n]*\n*/,'').replace(/\n+/g,' ');
  const label=normalizeTopicTitle(isChapter?cafeDisplayTitle(t.title):t.title,true);
  return `${level==='lesen'?'<button class="back" onclick="showLessonBooks()">← Bücher</button>':''}<h2 class="cafe-chapter-heading" onclick='speak(${JSON.stringify(chapterText)})' title="Text anhören">${esc(label)}</h2><div class="cafe-reading">${renderFrankfurtContent(parsed.main,isChapter?(FRANKFURT_HIGHLIGHTS[i-1]||[]):[])}</div>${renderCafeExercise(parsed.exercise)}`;
}

let lessonBook=-1;

/* On a phone the book list lives in the Themen sheet, so show it there
   instead of pointing at a list that is closed. */
function openPhoneTopics(){
  const shell=document.querySelector('.topic-shell');
  if(!shell) return;
  shell.classList.remove('welcome-only');
  if(window.matchMedia('(max-width:900px)').matches && typeof toggleMobileTopics==='function'){
    setTimeout(()=>toggleMobileTopics(true),30);
  }
}

/* Phones: the chapter list sits behind the Themen button, and that button is
   covered by the fixed navigation once a chapter is scrolled. Repeat the
   chapters as a horizontal capsule row at the top of every chapter, so any
   chapter is always one tap away. */
function lessonChapterNav(){
  if(!window.matchMedia('(max-width:700px)').matches) return '';
  const list=document.querySelector('#topicButtons');
  if(!list) return '';
  const items=[...list.querySelectorAll('.topic-btn')].filter(b=>!/B\u00fccher/.test(b.textContent));
  if(items.length<2) return '';
  return '<div class="chapter-strip">'+items.map(b=>{
    const onclick=b.getAttribute('onclick')||'';
    const active=b.classList.contains('active')?' active':'';
    return `<button type="button" class="chapter-chip${active}" onclick="${onclick}">${esc(b.textContent.trim())}</button>`;
  }).join('')+'</div>';
}

/* keep the chapter you are reading visible in that row */
function centerActiveChapterChip(){
  const strip=document.querySelector('.detail > .chapter-strip');
  if(!strip) return;
  const chip=strip.querySelector('.chapter-chip.active');
  if(!chip) return;
  const sr=strip.getBoundingClientRect(),cr=chip.getBoundingClientRect();
  // a title longer than the row starts at the left edge, otherwise centre it
  strip.scrollLeft += Math.round(cr.left-sr.left-(cr.width>sr.width?4:(sr.width-cr.width)/2));
}

function showLessonBooks(){
  lessonBook=-1;
  renderTopics();
  $('#detail').innerHTML=`<div class="lesson-guide"><div class="lesson-guide-title">Click on a book to read.</div><div class="lesson-vocab-note" style="margin:8px 0 0"></div></div>`;
  openPhoneTopics();
}

function decorateBookSectionTitle(bookIndex,i,title){
  const emoji = bookIndex===4 ? RICH_DAD_EMOJIS[i] : bookIndex===5 ? EGO_ENEMY_EMOJIS[i] : '';
  return emoji ? `${emoji} ${title}` : title;
}

function lessonBookData(i){
  if(i===0) return {title:'☕ Café in Berlin',data:CAFE_DATA,type:'cafe'};
  if(i===1) return {title:'🧳 Ferien in Frankfurt',data:FRANKFURT_DATA,type:'frankfurt'};
  if(i===2) return {title:'📜 48 Gesetze',data:LAWS_DATA,type:'laws'};
  if(i===3) return {title:'👑 Der Fürst',data:PRINCE_DATA,type:'prince'};
  if(i===4) return {title:'💰 Rich Dad Poor Dad',data:RICH_DAD_DATA,type:'richdad'};
  if(i===5) return {title:'🧠 Ego ist der Feind',data:EGO_ENEMY_DATA,type:'ego'};
  if(i===6) return {title:'📖 Plötzlich in Palermo',data:DINO_BOOK_DATA,type:'dino'};
  if(i===7) return {title:'🕵️ Mord am Morgen',data:MORD_BOOK_DATA,type:'mord'};
  if(i===8) return {title:'🎭 Elvis in Köln',data:ELVIS_DATA,type:'elvis'};
  if(i===9) return {title:'🐺 Der Rote Wolf · A2',data:ROTE_WOLF_DATA,type:'rotewolf'};
  return null;
}

function openLessonBook(i){
  lessonBook=i;
  current=0;
  renderTopics();
  openTopic(0);
}

function normalizeTopicTitle(title, moveEmojiToStart=false){
  if(!moveEmojiToStart) return title;
  const text=String(title).trim();
  const emojiRegex=/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
  const matches=[...text.matchAll(emojiRegex)];
  if(!matches.length) return text;
  const emoji=matches[0][0];
  const clean=text.replace(emojiRegex,'').replace(/\s+/g,' ').trim();
  return `${emoji} ${clean}`.trim();
}



function renderThemaSpeakablePlain(text){
  const source=String(text??'');
  if(!source) return '';
  const tokens=source.split(/(\s+|[.,!?;:()\"„“‚‘…—–-]+)/g);
  return tokens.map(token=>{
    if(!token || /^\s+$/.test(token) || /^[.,!?;:()\"„“‚‘…—–-]+$/.test(token)) return esc(token);
    return `<span class="sound-word" onclick='event.stopPropagation();speak(${JSON.stringify(token)})'>${esc(token)}</span>`;
  }).join('');
}
function renderThemaInline(text,highlightPlan,highlightState){
  const source=String(text||'');
  const parts=source.split(/(\*\*[^*]+\*\*)/g);
  return parts.map(part=>{
    if(part.startsWith('**')&&part.endsWith('**')) return `<strong>${renderThemaSpeakablePlain(part.slice(2,-2))}</strong>`;
    return renderHighlightedText(part,highlightPlan,highlightState);
  }).join('');
}
function renderThemaTable(rows){
  if(!rows?.length) return '';
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${rows[0].map((h)=>`<th>${renderThemaSpeakablePlain(h)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r=>`<tr>${r.map(c=>`<td>${renderThemaInline(c,[],{used:new Set(),count:0,limit:0})}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function getThemaA2B1Translations(){
  const map=new Map();
  const add=(de,en)=>{
    const d=String(de||'').trim(), e=String(en||'').trim();
    if(!d || !e || e.length<2) return;
    map.set(d.toLocaleLowerCase(),e);
  };
  try{
    (DATA.understandable||[]).forEach(t=>(t.vocab||[]).forEach(v=>add(v&&v[0],v&&v[1])));
  }catch(e){}
  try{
    Object.entries(SCHRIBEN_TERMS?.B1||{}).forEach(([de,en])=>add(de,en));
  }catch(e){}
  return [...map.entries()].map(([de,en])=>[de,en]);
}
function renderThemaCompactGrammar(){
  return `<div class="thema-grammar-compact">
    <div class="thema-grammar-row"><strong>Modalverben</strong><span>können, müssen, wollen, sollen, dürfen — <span class="sound-word" onclick='event.stopPropagation();speak("Wir müssen die Wahrheit akzeptieren.")'>Wir müssen die Wahrheit akzeptieren.</span></span></div>
    <div class="thema-grammar-row"><strong>Perfekt</strong><span>haben / sein + Partizip II — <span class="sound-word" onclick='event.stopPropagation();speak("Viele Menschen sind gestorben.")'>Viele Menschen sind gestorben.</span></span></div>
    <div class="thema-grammar-row"><strong>Nebensätze</strong><span>dass, weil, obwohl, wenn → Verb am Ende — <span class="sound-word" onclick='event.stopPropagation();speak("Ich denke, dass das Leben schön ist.")'>Ich denke, dass das Leben schön ist.</span></span></div>
    <div class="thema-grammar-row"><strong>Zeit & Zweck</strong><span>als, wenn, nachdem, bevor, während; um … zu, damit — <span class="sound-word" onclick='event.stopPropagation();speak("Wir leben, um glücklich zu sein.")'>Wir leben, um glücklich zu sein.</span></span></div>
    <div class="thema-grammar-row"><strong>Vergleich</strong><span>Komparativ und Superlativ — <span class="sound-word" onclick='event.stopPropagation();speak("Die Gegenwart ist wichtiger als die Zukunft.")'>Die Gegenwart ist wichtiger als die Zukunft.</span></span></div>
    <div class="thema-grammar-row"><strong>Reflexiv & trennbar</strong><span>sich fragen, sich erinnern; aufwachen, nachdenken — <span class="sound-word" onclick='event.stopPropagation();speak("Wir konzentrieren uns auf das Leben.")'>Wir konzentrieren uns auf das Leben.</span></span></div>
    <div class="thema-grammar-row"><strong>Präpositionen</strong><span>denken an, Angst haben vor, warten auf — <span class="sound-word" onclick='event.stopPropagation();speak("Wir denken an den Tod.")'>Wir denken an den Tod.</span></span></div>
    <div class="thema-grammar-row"><strong>Adjektivdeklination</strong><span>der weise Mann · einen weisen Mann · mit weisem Mann</span></div>
  </div>`;
}
function renderThemaBlocks(blocks,highlightPlan,highlightState){
  let inGrammar=false;
  let grammarRendered=false;
  let section='';
  let lastHeadingIndex=-1;
  return (blocks||[]).map(b=>{
    if(inGrammar && b.type==='heading' && b.level<=1) inGrammar=false;
    if(b.type==='heading'){
      if(b.text==='🌍 Übersetzung') { section='translation'; inGrammar=false; return `<div class="section-title thema-section-title">🌍 Übersetzung</div>`; }
      if(b.text==='📚 Wortschatz') { section='vocab'; inGrammar=false; return `<div class="section-title thema-section-title">📚 Wortschatz</div>`; }
      if(b.text==='🧠 Grammatik (Alle wichtigen Konzepte)') { section='grammar'; inGrammar=true; grammarRendered=true; return `<div class="section-title thema-section-title">🧠 Grammatik</div>${renderThemaCompactGrammar()}`; }
      if(b.text==='🗣️ Nacherzählung (Retelling Practice)') { section='speak'; inGrammar=false; return `<div class="section-title thema-section-title">🗣️ Nacherzählung</div>`; }
      if(grammarRendered && section==='grammar' && b.level>=2) return '';
      const tag=b.level<=1?'h2':'h3';
      const cls=b.level<=1?'thema-heading':'thema-subheading';
      return `<${tag} class="${cls}" tabindex="0" role="button" data-thema-heading="1" title="Abschnitt anhören">${esc(b.text)}</${tag}>`;
    }
    if(grammarRendered && section==='grammar') return '';
    if(b.type==='paragraph') return `<p>${renderThemaInline(b.text,highlightPlan,highlightState)}</p>`;
    if(b.type==='list') return `<div class="cafe-reading-list">${b.items.map(x=>`<div>${renderThemaInline(x,highlightPlan,highlightState)}</div>`).join('')}</div>`;
    if(b.type==='table'){
      if(section==='vocab') return renderVocab((b.rows||[]).slice(1));
      if(section==='speak') return renderTable(b.rows||[],'speak');
      if(section==='translation') return renderTable(b.rows||[],'translation');
      return `<div class="thema-table">${renderThemaTable(b.rows)}</div>`;
    }
    return '';
  }).join('');
}


function renderThemaTodTopic(t){
  const panel=$('#detail');
  const storyText=(t.story||[]);
  const additionalA2B1=getThemaA2B1Translations();
  const combinedRows=(t.vocab||[]).concat(additionalA2B1,THEMA_A2_B1_EXTRA_HIGHLIGHTS);
  const highlightPlan=buildHighlightPlan(storyText,combinedRows,140,[]);
  const highlightState={used:new Set(),count:0,limit:140};
  const title=normalizeTopicTitle(t.title,true);
  const blocks=(t.themaBlocks||[]).filter(b=>!(b.type==='heading'&&b.text==='Übersetzung') && !(b.type==='next') && !(b.type==='paragraph' && /^\*\*Nächstes Thema:/i.test(String(b.text||''))));
  const audioParts=[];
  blocks.forEach(b=>{
    if(b.type==='heading') audioParts.push(String(b.text||''));
    else if(b.type==='paragraph') audioParts.push(String(b.text||'').replace(/\*\*/g,''));
    else if(b.type==='list') audioParts.push((b.items||[]).join(' '));
    else if(b.type==='table') (b.rows||[]).slice(1).forEach(r=>{
      if(Array.isArray(r)){
        if(r[0]) audioParts.push(String(r[0]).replace(/\*\*/g,''));
        if(r[1] && r[1].split(/\s+/).length<12 && !/^English|Bedeutung|Übersetzung$/i.test(String(r[0]||''))) audioParts.push(String(r[1]).replace(/\*\*/g,''));
        if(r[2] && /^(Beispiel|Antwort|Beispiele|Beispiel aus dem Text)$/i.test(String((b.rows||[])[0]?.[2]||''))) audioParts.push(String(r[2]).replace(/\*\*/g,''));
      }
    });
  });
  const fullContentAudio=audioParts.join(' ').replace(/\s+/g,' ').trim();
  panel.innerHTML=`<h2 class="story-heading thema-main-heading" tabindex="0" role="button" data-thema-main-heading="1" title="Gesamten Inhalt anhören">${esc(title)}</h2><div class="thema-reader story">${renderThemaBlocks(blocks,highlightPlan,highlightState)}</div>`;
  focusDetail();
}

function saveB1TranslationCache(){try{localStorage.setItem(B1_TRANSLATION_CACHE_KEY,JSON.stringify(B1_TRANSLATION_CACHE));}catch(e){}}
async function translateB1Paragraph(text,index){
  const key=String(index)+':'+String(text||'');
  if(B1_TRANSLATION_CACHE[key])return B1_TRANSLATION_CACHE[key];
  const cache={has:k=>!!B1_TRANSLATION_CACHE[k],get:k=>B1_TRANSLATION_CACHE[k],set:(k,v)=>{B1_TRANSLATION_CACHE[k]=v;}};
  const translated=await translateTextReliable(String(text||''),cache,'b1');
  B1_TRANSLATION_CACHE[key]=translated; saveB1TranslationCache(); return translated;
}
function renderB1Translation(t){
  const rows=(t?.story||[]).map((de,j)=>`<div class="b1-translation-row" data-b1-german="${esc(de)}" data-b1-index="${j}"><div class="b1-translation-de">${esc(de)}</div><div class="b1-translation-en b1-translation-loading">Translation will appear when opened.</div></div>`).join('');
  const id='b1-translation-'+Math.random().toString(36).slice(2,9);
  return `<div class="b1-translation-wrap"><button type="button" class="b1-translation-toggle" aria-expanded="false" aria-controls="${id}" onclick="toggleB1Translation(this)"><span class="b1-translation-icon">↕</span><span>🌍 Übersetzung</span></button><div id="${id}" class="b1-translation-panel" aria-live="polite">${rows}</div></div>`;
}
async function toggleB1Translation(btn){
  const panel=document.getElementById(btn?.getAttribute('aria-controls')||''); if(!panel)return;
  const open=!panel.classList.contains('open'); panel.classList.toggle('open',open); btn.classList.toggle('open',open); btn.setAttribute('aria-expanded',String(open));
  if(!open)return;
  const rows=[...panel.querySelectorAll('.b1-translation-row[data-b1-german]')];
  await Promise.all(rows.map(async row=>{
    if(row.dataset.loaded==='1'||row.dataset.loading==='1')return; row.dataset.loading='1';
    const out=row.querySelector('.b1-translation-en'); if(out)out.textContent='…';
    try{const en=await translateB1Paragraph(row.dataset.b1German||'',row.dataset.b1Index||'0'); if(out)out.textContent=en||'English translation unavailable.';}
    catch(e){if(out)out.textContent='English translation unavailable.';}
    row.dataset.loaded='1'; row.dataset.loading='0';
  }));
}


function renderGenreLabel(genre){
  return genre ? `<div class="lesson-genre"><span class="lesson-genre-kicker">TEXTSORTE</span><span>${esc(genre)}</span></div>` : '';
}
function renderReadingCheck(items,level){
  if(!Array.isArray(items)||!items.length) return '';
  return `<div class="section reading-check"><div class="section-title">🧩 Leseverständnis · ${esc(level||'')}</div><div class="section-note">Lies den Text und wähle die passende Antwort. Du bekommst direkt eine Rückmeldung.</div>${items.map((q,i)=>`<div class="reading-question" data-answered="0"><div class="reading-question-title">${i+1}. ${esc(q.question||'')}</div><div class="reading-options">${(q.options||[]).map((option,j)=>`<button type="button" class="reading-option" onclick="checkReadingAnswer(this,${Number(q.answer)},${j})">${String.fromCharCode(65+j)}. ${esc(option)}</button>`).join('')}</div><div class="reading-feedback" aria-live="polite"></div><div class="reading-explanation" hidden>${esc(q.explanation||'')}</div></div>`).join('')}</div>`;
}
function checkReadingAnswer(button,answer,selected){
  const row=button?.closest('.reading-question');
  if(!row||row.dataset.answered==='1') return;
  row.dataset.answered='1';
  const options=[...row.querySelectorAll('.reading-option')];
  options.forEach((option,index)=>{
    option.disabled=true;
    if(index===answer) option.classList.add('correct');
    if(index===selected&&index!==answer) option.classList.add('wrong');
  });
  const feedback=row.querySelector('.reading-feedback');
  const explanation=row.querySelector('.reading-explanation');
  if(feedback) feedback.textContent=selected===answer?'Richtig. Gut gelesen.':'Noch nicht richtig. Die passende Antwort ist markiert.';
  if(explanation) explanation.hidden=false;
}

function splitGermanReadingSentences(text){
  const source=String(text||'').trim();
  if(!source) return [];
  try{
    if(typeof Intl!=='undefined' && typeof Intl.Segmenter==='function'){
      const segmenter=new Intl.Segmenter('de',{granularity:'sentence'});
      const parts=Array.from(segmenter.segment(source),part=>String(part.segment||'').trim()).filter(Boolean);
      if(parts.length) return parts;
    }
  }catch(e){}
  return (source.match(/[^.!?…]+(?:[.!?…]+[»”"']*)?/gu)||[source]).map(x=>x.trim()).filter(Boolean);
}

function getB1ReadingBlocks(story){
  const source=(Array.isArray(story)?story:[]).map(x=>String(x??'').trim()).filter(Boolean);
  // A numbered section heading is stored in the story data as its own short entry,
  // e.g. "4. Für Kurse und Prüfungen anmelden": it starts with a number, is short,
  // and does not end like a sentence. The body text sits in the entries after it.
  const isHeading=(value)=>{
    const v=String(value||'').trim();
    return /^\d+\.\s+\S/.test(v) && v.split(/\s+/).length<=14 && !/[.!…]$/.test(v);
  };
  const merged=[];
  for(let i=0;i<source.length;i++){
    let value=source[i];
    // A heading always stays on its own line and is never merged with body text.
    if(isHeading(value)){ merged.push(value); continue; }
    const words=value.split(/\s+/).filter(Boolean).length;
    const next=source[i+1]||'';
    // Short scene-setting lines read better as the opening of the next paragraph.
    // Headings remain separate so the structure of the text is not lost.
    if(words<=28 && next && !isHeading(next) && i<source.length-1){
      value=(value+' '+next).trim();
      i++;
    }
    // Keep short closing sentences attached to the paragraph they conclude.
    else if(words<=22 && i===source.length-1 && merged.length && !isHeading(merged[merged.length-1])){
      merged[merged.length-1]=(merged[merged.length-1]+' '+value).trim();
      continue;
    }
    merged.push(value);
  }

  const blocks=[];
  for(const text of merged){
    if(isHeading(text)){ blocks.push({type:'heading',text}); continue; }

    const sentences=splitGermanReadingSentences(text);
    if(!sentences.length){blocks.push({type:'paragraph',text});continue;}
    const countWords=value=>String(value||'').split(/\s+/).filter(Boolean).length;
    const chunks=[];
    let chunk=[];
    let chunkWords=0;
    for(const sentence of sentences){
      const count=countWords(sentence);
      if(chunk.length && chunkWords>=42 && (chunkWords+count>72 || chunkWords>=64)){
        chunks.push(chunk); chunk=[]; chunkWords=0;
      }
      chunk.push(sentence); chunkWords+=count;
    }
    if(chunk.length) chunks.push(chunk);
    // Avoid a tiny final paragraph: move the preceding sentence across the break
    // when both resulting paragraphs remain readable.
    if(chunks.length>1){
      let tailWords=countWords(chunks[chunks.length-1].join(' '));
      const previous=chunks[chunks.length-2];
      while(tailWords<30 && previous.length>1){
        const candidate=previous[previous.length-1];
        const previousAfter=countWords(previous.slice(0,-1).join(' '));
        if(previousAfter<32) break;
        previous.pop();
        chunks[chunks.length-1].unshift(candidate);
        tailWords=countWords(chunks[chunks.length-1].join(' '));
      }
    }
    for(const part of chunks) blocks.push({type:'paragraph',text:part.join(' ')});
  }
  return blocks;
}

function renderB1StoryFlow(story,highlightPlan,highlightState){
  const blocks=getB1ReadingBlocks(story);
  return `<div class="story verstehen-story b1-reading-flow">${blocks.map(block=>block.type==='heading'
    ? `<h3 class="b1-reading-subheading">${renderHighlightedText(block.text,highlightPlan,highlightState)}</h3>`
    : `<p>${renderHighlightedText(block.text,highlightPlan,highlightState)}</p>`).join('')}</div>`;
}

function openComprehensionTopic(i){
  current=i;
  const contentLevel=comprehensionLevel==='A1'?'simple':comprehensionLevel==='A2'?'understandable':comprehensionLevel==='B1'?'b1':null;
  if(!contentLevel){ renderComprehensionPanel(); return; }
  const t=(DATA[contentLevel]||[])[i];
  if(!t){ $('#detail').innerHTML='<div class="empty">Noch keine Themen verfügbar.</div>'; return; }
  if(t.isThemaTod){ renderTopics(); renderThemaTodTopic(t); return; }
  renderTopics();
  const fullStory=t.story.join(' ');
  const highlightPlan=buildHighlightPlan(t.story,t.vocab,contentLevel==='simple'?20:contentLevel==='b1'?80:10,contentLevel==='simple'?(SIMPLE_EXTRA_HIGHLIGHTS[i]||[]):[]);
  const highlightState={used:new Set(),count:0,limit:contentLevel==='simple'?18:contentLevel==='b1'?80:10};
  $('#detail').innerHTML=`<h2 class="story-heading" onclick='speak(${JSON.stringify(fullStory)})' title="Gesamten Text anhören">${esc(comprehensionLevel==='B1'?b1DisplayTitle(t.title):normalizeTopicTitle(t.title,true))}</h2>${renderGenreLabel(t.genre)}${renderVerstehenStoryArt(t.title,comprehensionLevel,i)}${comprehensionLevel==='B1'?renderB1StoryFlow(t.story,highlightPlan,highlightState):`<div class="story verstehen-story">${t.story.map(p=>`<p>${renderHighlightedText(p,highlightPlan,highlightState)}</p>`).join('')}</div>`}${(contentLevel==='b1'||contentLevel==='understandable')?renderB1Translation(t):`<div class="section translation-section"><div class="section-title">🌍 Übersetzung</div>${renderTable(t.translation,'translation')}</div>`}${renderReadingCheck(t.readingQuestions,comprehensionLevel)}<div class="section vocab-section"><div class="section-title">📚 Wortschatz</div>${renderVocab(t.vocab)}</div>${t.grammar?`<div class="section"><div class="section-title">🧠 Grammatik</div><div class="section-note"><strong>${esc(t.grammar.title)}</strong><br>${esc(t.grammar.text)}<br><br>${t.grammar.examples.map(x=>'• '+esc(x)).join('<br>')}</div></div>`:''}${renderCultureNote(t.title)}<div class="section retelling-section"><div class="section-title">🗣️ Nacherzählung</div>${renderTable(t.speaking,'speak')}</div>${t.listening?`<div class="section"><div class="section-title">🎧 Hörverstehen</div>${renderListening(t.listening)}</div>`:''}`;
  focusDetail();
}

async function translateTextReliable(source, cache, prefix='translation'){
  const plain=String(source||'').replace(/\s+/g,' ').trim();
  if(!plain) return '';
  const key=prefix+':'+plain.toLocaleLowerCase();
  const cached=cache.has(key)?String(cache.get(key)||'').trim():'';
  if(cached && cached.toLocaleLowerCase()!==plain.toLocaleLowerCase() && !/QUERY LENGTH LIMIT EXCEEDED|MAX ALLOWED QUERY|translation unavailable|translation failed/i.test(cached)) return cached;
  const chunks=splitTranslationChunks(plain,440);
  const translatedChunks=[];
  for(const chunk of chunks){
    const chunkKey=prefix+':chunk:'+chunk.toLocaleLowerCase();
    const cachedChunk=cache.has(chunkKey)?String(cache.get(chunkKey)||'').trim():'';
    if(cachedChunk && cachedChunk.toLocaleLowerCase()!==chunk.toLocaleLowerCase() && !/QUERY LENGTH LIMIT EXCEEDED|MAX ALLOWED QUERY|translation unavailable|translation failed/i.test(cachedChunk)){
      translatedChunks.push(cachedChunk);
      continue;
    }
    if(cache.has(chunkKey)) cache.delete?.(chunkKey);
    let translated='';
    const providers=[
      async()=>{
        const url='https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=en&dt=t&q='+encodeURIComponent(chunk);
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),8000);
        try{
          const response=await fetch(url,{mode:'cors',headers:{Accept:'application/json'},signal:controller.signal});
          if(!response.ok) throw new Error('Google translation request failed');
          const data=await response.json();
          const out=Array.isArray(data?.[0])?data[0].map(x=>String(x?.[0]||'')).join('').trim():'';
          if(!out || out===chunk || /QUERY LENGTH LIMIT EXCEEDED|MAX ALLOWED QUERY/i.test(out)) throw new Error('Invalid Google translation');
          return out;
        }finally{clearTimeout(timer);}
      },
      async()=>{
        const url='https://api.mymemory.translated.net/get?langpair=de|en&q='+encodeURIComponent(chunk);
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),8000);
        try{
          const response=await fetch(url,{mode:'cors',headers:{Accept:'application/json'},signal:controller.signal});
          if(!response.ok) throw new Error('MyMemory translation request failed');
          const data=await response.json();
          const out=String(data?.responseData?.translatedText||'').trim();
          const status=String(data?.responseStatus??'200');
          if(status!=='200' || !out || out===chunk || /QUERY LENGTH LIMIT EXCEEDED|MAX ALLOWED QUERY/i.test(out)) throw new Error('Invalid MyMemory translation');
          return out;
        }finally{clearTimeout(timer);}
      }
    ];
    for(let attempt=0;attempt<2 && !translated;attempt++){
      for(const provider of providers){
        try{translated=await provider(); if(translated) break;}catch(err){/* try next provider */}
      }
    }
    if(!translated) throw new Error('English translation unavailable');
    cache.set(chunkKey,translated);
    translatedChunks.push(translated);
  }
  const result=translatedChunks.join(' ').replace(/\s+([,.!?;:])/g,'$1').trim();
  if(!result || result.toLocaleLowerCase()===plain.toLocaleLowerCase()) throw new Error('English translation unavailable');
  cache.set(key,result);
  return result;
}

function b1DisplayTitle(title){return String(title||'').replace(/\s*\(\d+\)\s*$/,'').trim();}

function renderTable(rows,kind){if(!rows.length)return '<div class="section-note">Keine Einträge vorhanden.</div>'; if(kind==='speak'){return `<div class="table-wrap"><table class="data-table dialogue-table retelling-table"><thead><tr><th>Frage 🇩🇪<button type="button" class="dialogue-translate-btn" onclick="event.stopPropagation();toggleDialogueTranslations(this.closest('.dialogue-table'))" aria-label="Show translations" title="Translation">EN</button></th><th>Antwort 🇩🇪<button type="button" class="dialogue-translate-btn" onclick="event.stopPropagation();toggleDialogueTranslations(this.closest('.dialogue-table'))" aria-label="Show translations" title="Translation">EN</button></th></tr></thead><tbody>${rows.map(r=>`<tr><td>${renderDialogueCell(r[0],'','', 'A')}</td><td>${renderDialogueCell(r[1]||'','','','B')}</td></tr>`).join('')}</tbody></table></div>`;} return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Deutsch</th><th>English</th></tr></thead><tbody>${rows.map(r=>`<tr><td><span class="speakable" onclick='speak(${JSON.stringify(r[0])})'>${esc(r[0])}</span></td><td>${esc(r[1]||'')}</td></tr>`).join('')}</tbody></table></div>`;}
function vocabMatchTerm(term){
  const raw=String(term||'').trim();
  const variants=[raw];
  const stripped=raw.replace(/^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|zu|zum|zur)\s+/i,'').trim();
  if(stripped && stripped!==raw) variants.push(stripped);
  return variants;
}
function escapeRegExp(value){return String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}

// Extra Simple-level highlights for useful A1/A2 vocabulary that is not always in the visible vocabulary list.
function buildHighlightPlan(story,rows,maxItems=10,extraRows=[]){
  const text=(story||[]).join(' ');
  const candidates=[];
  (rows||[]).concat(extraRows||[]).forEach((r,idx)=>{
    const term=String(r[0]||'').trim();
    const en=String(r[1]||'').trim();
    if(!term) return;
    let matched='';
    for(const variant of vocabMatchTerm(term)){
      const re=new RegExp('(^|[^\p{L}])'+escapeRegExp(variant)+'(?=$|[^\p{L}])','iu');
      if(re.test(text)){matched=variant;break;}
    }
    if(matched) candidates.push({term,en,matched,idx});
  });
  // Prefer useful phrases/longer terms first, then preserve vocabulary-table order.
  candidates.sort((a,b)=>b.matched.length-a.matched.length || a.idx-b.idx);
  return candidates.slice(0,maxItems);
}
function renderHighlightedText(text,plan,state){
  const source=String(text??'');
  const plain=(value)=>renderThemaSpeakablePlain(value);
  if(!plan.length) return plain(source);
  const choices=plan.filter(v=>!state.used.has(v.matched.toLocaleLowerCase()));
  if(!choices.length) return plain(source);
  const byPhrase=choices.map(v=>v.matched).sort((a,b)=>b.length-a.length);
  const re=new RegExp('(^|[^\p{L}])('+byPhrase.map(escapeRegExp).join('|')+')(?=$|[^\p{L}])','giu');
  let out='',last=0,m;
  while((m=re.exec(source))){
    const token=m[2];
    const hit=choices.find(v=>v.matched.toLocaleLowerCase()===token.toLocaleLowerCase());
    if(!hit) continue;
    const key=hit.matched.toLocaleLowerCase();
    if(state.used.has(key)) continue;
    const start=m.index+(m[1]?m[1].length:0);
    const end=start+token.length;
    out+=plain(source.slice(last,start));
    out+=`<span class="term-link" tabindex="0" role="button" onclick='event.stopPropagation();speak(${JSON.stringify(token)})' onkeydown='if(event.key==="Enter"||event.key===" " ){event.preventDefault();event.stopPropagation();speak(${JSON.stringify(token)});}' aria-label="${esc(hit.en)}">${esc(token)}<span class="term-tip">${esc(hit.en)}</span></span>`;
    state.used.add(key);
    state.count++;
    last=end;
    if(state.count>=(state.limit||10)){
      out+=plain(source.slice(last));
      return out;
    }
  }
  out+=plain(source.slice(last));
  return out;
}
function renderVocab(rows){return `<div class="vocab-grid">${rows.map(r=>`<div class="vocab-item speakable" title="Klicken zum Listen" onclick='speak(${JSON.stringify(r[0])})'><div class="vocab-de">${esc(r[0])}</div><div class="vocab-en">${esc(r[1]||'')}</div></div>`).join('')}</div>`}


function getBookTranslation(bookIndex,i){
  if(bookIndex===2) return LAW_TRANSLATIONS[i]||'';
  if(bookIndex===3) return PRINCE_TRANSLATIONS[i]||'';
  if(bookIndex===4) return RICH_DAD_TRANSLATIONS[i]||'';
  if(bookIndex===5) return EGO_ENEMY_TRANSLATIONS[i]||'';
  return '';
}

function addTranslationPair(index, de, en){
  const german=String(de||'').trim();
  const english=String(en||'').trim();
  if(!german || !english) return;
  if(/^german$/i.test(german) || /^english$/i.test(english) || /^[-:]+$/.test(german)) return;
  const bad=/^(translation not available|english translation|important word|wichtiger wortschatz)$/i.test(english);
  if(bad) return;
  index.set(german.toLocaleLowerCase(), english);
}

function getBookMarkdownVocabIndex(){
  if(BOOK_MARKDOWN_VOCAB_INDEX) return BOOK_MARKDOWN_VOCAB_INDEX;
  const index = new Map();
  const sources = [];
  try{ if(typeof CAFE_DATA !== 'undefined') sources.push(...CAFE_DATA); }catch(e){}
  try{ if(typeof FRANKFURT_DATA !== 'undefined') sources.push(...FRANKFURT_DATA); }catch(e){}
  try{ if(typeof MORD_BOOK_DATA !== 'undefined') sources.push(...MORD_BOOK_DATA); }catch(e){}
  try{ if(typeof DINO_BOOK_DATA !== 'undefined') sources.push(...DINO_BOOK_DATA); }catch(e){}
  try{ if(typeof LAWS_DATA !== 'undefined') sources.push(...LAWS_DATA); }catch(e){}
  try{ if(typeof PRINCE_DATA !== 'undefined') sources.push(...PRINCE_DATA); }catch(e){}
  try{ if(typeof RICH_DAD_DATA !== 'undefined') sources.push(...RICH_DAD_DATA); }catch(e){}
  try{ if(typeof EGO_ENEMY_DATA !== 'undefined') sources.push(...EGO_ENEMY_DATA); }catch(e){}
  for(const item of sources){
    const content=String(item?.content||'');
    const re=/^\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/gm;
    let m;
    while((m=re.exec(content))) addTranslationPair(index,m[1],m[2]);
    if(Array.isArray(item?.vocab)) item.vocab.forEach(row=>addTranslationPair(index,row?.[0],row?.[1]));
  }
  BOOK_MARKDOWN_VOCAB_INDEX=index;
  return index;
}

function getBookTranslationIndex(){
  if(BOOK_TRANSLATION_INDEX) return BOOK_TRANSLATION_INDEX;
  const index = new Map(getBookMarkdownVocabIndex());
  try{ Object.entries(CAFE_TRANSLATIONS||{}).forEach(([de,en])=>addTranslationPair(index,de,en)); }catch(e){}
  try{ Object.entries(FRANKFURT_TRANSLATIONS||{}).forEach(([de,en])=>addTranslationPair(index,de,en)); }catch(e){}
  try{ (EXTRA_BOOK_VOCAB||[]).forEach(row=>addTranslationPair(index,row?.[0],row?.[1])); }catch(e){}
  try{ (FRANKFURT_HIGHLIGHTS||[]).flat().forEach(row=>addTranslationPair(index,row?.[0],row?.[1])); }catch(e){}
  BOOK_TRANSLATION_INDEX=index;
  return index;
}

function resolveTermTranslation(raw, vocab=[]) {
  const rawText = String(raw || '').trim();
  const variants = [
    rawText,
    rawText.replace(/^[\s\"“”‘’¿¡]+|[\s\"“”‘’.,!?;:]+$/g,'')
  ].filter(Boolean);
  if(!variants.length) return '';

  const local = new Map();
  (Array.isArray(vocab) ? vocab : []).forEach(row=>addTranslationPair(local,row?.[0],row?.[1]));
  for(const variant of variants){
    const hit=local.get(variant.toLocaleLowerCase());
    if(hit) return hit;
  }

  const all=getBookTranslationIndex();
  for(const variant of variants){
    const hit=all.get(variant.toLocaleLowerCase());
    if(hit) return hit;
  }
  return '';
}

function buildBookVocab(t, maxItems=20){
  const source=String(t?.content||'');
  const local=Array.isArray(t?.vocab)?t.vocab:[];
  return collectBookHighlightTerms(source,local,null,maxItems).map(x=>[x.term,x.en]);
}

function cleanBookMarkup(markdown){
  return String(markdown||'')
    .replace(/\r/g,'')
    .replace(/^\s*\\?---\s*$/gm,'')
    .replace(/^\s*```(?:markdown|md|text)?\s*$/gmi,'')
    .replace(/^\s*```\s*$/gm,'')
    .replace(/[ \t]+([,.;:!?])/g,'$1')
    .replace(/([,.;:!?]) {2,}/g,'$1 ')
    .replace(/[ \t]{2,}/g,' ')
    .replace(/\n{3,}/g,'\n\n')
    .split('\n')
    .map(line=>line.trimEnd())
    .join('\n')
    .trim();
}

function renderBoldBookContent(markdown,vocab=[]){
  const cleaned=cleanBookMarkup(markdown);
  const blocks=cleaned.split(/\n\s*\n/);
  return blocks.map(block=>{
    const text=block.trim(); if(!text) return '';
    if(/^###\s+/.test(text)) return `<h3 class="cafe-subheading">${renderBookInline(text.replace(/^###\s+/,'').replace(/\*\*/g,''),vocab,null,20)}</h3>`;
    if(/^##\s+/.test(text)) return `<h3 class="cafe-subheading">${renderBookInline(text.replace(/^##\s+/,'').replace(/\*\*/g,''),vocab,null,20)}</h3>`;
    if(/^#\s+/.test(text)) return `<h2 class="cafe-subheading">${renderBookInline(text.replace(/^#\s+/,'').replace(/\*\*/g,''),vocab,null,20)}</h2>`;
    return `<p>${renderBookInline(text,vocab,null,20).replace(/\n/g,'<br>')}</p>`;
  }).join('');
}

function elvisRichText(text, chapterHighlights=[], clickContext=null){
  const used=new Set();
  const highlightUsed=new Set();
  const hl=[...chapterHighlights].sort((a,b)=>b[0].length-a[0].length);
  function escapeRegExp(str){return String(str).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
  function plainPart(rawText){
    if(!hl.length) return esc(rawText);
    const re=new RegExp(hl.map(x=>escapeRegExp(x[0])).join('|'),'gi');
    let out='', last=0, m;
    while((m=re.exec(rawText))!==null){
      const matched=m[0];
      const idx=hl.findIndex(x=>x[0].toLocaleLowerCase()===matched.toLocaleLowerCase());
      if(idx<0 || highlightUsed.has(idx)) continue;
      highlightUsed.add(idx);
      out+=esc(rawText.slice(last,m.index));
      const en=hl[idx][1];
      out+=`<span class="term-link" tabindex="0" role="button" onclick='event.preventDefault();event.stopPropagation();speak(${JSON.stringify(matched)})' onkeydown='if(event.key==="Enter"||event.key===" "){event.preventDefault();event.stopPropagation();speak(${JSON.stringify(matched)});}' aria-label="${esc(en)}">${esc(matched)}<span class="term-tip">${esc(en)}</span></span>`;
      last=m.index+matched.length;
    }
    return out+esc(rawText.slice(last));
  }
  return String(text||'').split(/(\*\*[^*]+\*\*)/g).map(part=>{
    if(part.startsWith('**')&&part.endsWith('**')){
      const raw=part.slice(2,-2).trim();
      const key=raw.toLocaleLowerCase();
      if(used.has(key)) return esc(raw);
      used.add(key);
      const en=ELVIS_TRANSLATIONS[raw]||ELVIS_TRANSLATIONS[key]||'';
      if(!en) return esc(raw);
      return `<span class="term-link" tabindex="0" role="button" onclick='event.preventDefault();event.stopPropagation();speak(${JSON.stringify(raw)})' onkeydown='if(event.key==="Enter"||event.key===" "){event.preventDefault();event.stopPropagation();speak(${JSON.stringify(raw)})}' aria-label="${esc(en)}">${esc(raw)}<span class="term-tip">${esc(en)}</span></span>`;
    }
    return plainPart(part);
  }).join('').replace(/\n/g,'<br>');
}
function renderElvisContent(markdown, chapterIndex){
  const chapterHighlights=ELVIS_CHAPTER_HIGHLIGHTS[chapterIndex]||[];
  const blocks=cleanBookMarkup(markdown||'').split(/\n\s*\n/);
  return blocks.map((block,blockIndex)=>{
    const text=block.trim(); if(!text) return '';
    const nextBlock=(blocks[blockIndex+1]||'').trim();
    const nextContext=nextBlock && !/^#{1,6}\s+/.test(nextBlock) ? nextBlock.replace(/\n+/g,' ') : '';
    if(/^###\s+/.test(text)){
      const heading=text.replace(/^###\s+/,'').trim();
      const context=[heading,nextContext].filter(Boolean).join(' ');
      return `<h3 class="cafe-subheading" onclick='event.stopPropagation();speak(${JSON.stringify(context)})' title="Abschnitt anhören">${elvisRichText(heading,chapterHighlights,context)}</h3>`;
    }
    if(/^##\s+/.test(text)){
      const heading=text.replace(/^##\s+/,'').trim();
      const context=[heading,nextContext].filter(Boolean).join(' ');
      return `<h3 class="cafe-subheading" onclick='event.stopPropagation();speak(${JSON.stringify(context)})' title="Abschnitt anhören">${elvisRichText(heading,chapterHighlights,context)}</h3>`;
    }
    if(/^#\s+/.test(text)){
      const heading=text.replace(/^#\s+/,'').trim();
      const context=[heading,nextContext].filter(Boolean).join(' ');
      return `<h2 class="cafe-subheading" onclick='event.stopPropagation();speak(${JSON.stringify(context)})' title="Abschnitt anhören">${elvisRichText(heading,chapterHighlights,context)}</h2>`;
    }
    if(/^\d+\.\s+/.test(text)){
      const lines=text.split('\n').map(line=>line.trim()).filter(Boolean);
      return `<div class="cafe-reading-list">${lines.map(line=>`<div>${elvisRichText(line,chapterHighlights)}</div>`).join('')}</div>`;
    }
    return `<p>${elvisRichText(text,chapterHighlights)}</p>`;
  }).join('');
}
function renderElvisTopic(i){
  const t=ELVIS_DATA[i];
  if(!t) return '<div class="empty">Noch kein Kapitel.</div>';
  const full=cleanBookMarkup(t.content||'');
  const title=normalizeTopicTitle(t.title,true);
  if(i===11){
    return `<button class="back" onclick="showLessonBooks()">← Bücher</button><div class="lesson-book-heading">🎭 Elvis in Köln · Stufe 1</div><h2 class="cafe-chapter-heading" onclick='speak(${JSON.stringify(full)})' title="Abschnitt anhören">${esc(title)}</h2><div class="cafe-reading"><div class="section"><div class="section-title">✍️ Übungen und Tests</div>${renderElvisExerciseContent()}</div></div>`;
  }
  const speakText=full.replace(/\*\*/g,'').replace(/\n+/g,' ');
  return `<button class="back" onclick="showLessonBooks()">← Bücher</button><div class="lesson-book-heading">🎭 Elvis in Köln · Stufe 1</div><h2 class="cafe-chapter-heading" onclick='speak(${JSON.stringify(speakText)})' title="Kapitel anhören">${esc(title)}</h2><div class="cafe-reading">${renderElvisContent(full,i)}</div>`;
}
function renderElvisExerciseContent(){
  const id='elvis-exercises-'+Math.random().toString(36).slice(2,9);
  const rf=[
    'Bea hat noch nie Karneval in Köln gefeiert.',
    '„Alaaf“ ist ein niederländisches Wort.',
    'Müller ist eifersüchtig auf Alfred.',
    'Müller liebt Maskenbälle.',
    'Als Kind mochte er Karneval nicht.',
    'Er will kein Obelix-Kostüm.',
    'Er ist sehr schlank.',
    'Elvis Presley war ziemlich dick.'
  ];
  const headings=['Eine Einladung wirft Probleme auf','Das passende Kostüm','Bea und Müller planen eine Reise','„Köln Hauptbahnhof, Köln Hauptbahnhof!“'];
  const phrases=['verkleide mich als ...','gehe als ...','möchte ... werden/sein.','ziehe ... an.','klebe mir ... an.','binde ... um.','setze ... auf.','schminke mich ... (mit ...).','färbe mir die Haare ...'];
  const whenRows=['Karl','Ilse','Alfred','Müller','Zorro','Bea'];
  const verbs=['rauchen','tanzen','frieren','sich amüsieren','flüstern','verschwinden','überlegen','sich unterhalten','anrufen','abhauen','nachdenken','klauen','wieder erkennen'];
  const adjectives=['nervös','ruhig','klug','enttäuscht','stolz','ärgerlich','umsichtig','gewalttätig','listig','fröhlich','eifersüchtig','neugierig','verzweifelt','ängstlich','erstaunt'];
  const persons=['Zorro','Alfred','die Polizei','Müller','Ilse','Karl','Bea'];
  const actions=['a) hat sich als Elvis verkleidet.','b) hat einen Maskenball veranstaltet.','c) hat ihre Handtasche gesucht.','d) hat Zorro im Bad eingesperrt.','e) hat eine Einladung nach Berlin geschickt.','f) hat Müllers Uhr an Zorros Arm entdeckt.','g) hat sich auf dem Ball eingeschlichen.','h) hat seine Brieftasche gesucht.','i) hat Karl, Ilse und Müller beklaut.','j) hat mit Zorro getanzt.','k) hat Alfred geschlagen.','l) ist mit Bea nach Köln gefahren.','m) hat eine Maske getragen.','n) war eifersüchtig auf Zorro.','o) ist mit Zorro nach Hause gefahren.','p) hat Zorro in Handschellen abgeführt.'];
  return `<div class="section exercise-section"><button class="exercise-toggle" type="button" aria-expanded="false" aria-controls="${id}" onclick="toggleExercise('${id}',this)"><span>✍️ Übungen und Tests</span><span class="exercise-chevron" aria-hidden="true">＋</span></button><div id="${id}" class="cafe-exercises" hidden style="display:none"><div class="cafe-exercise-card"><div class="cafe-exercise-question">1. Was steht im Text?</div><div class="table-wrap"><table class="data-table"><thead><tr><th>Aussage</th><th>R</th><th>F</th></tr></thead><tbody>${rf.map(x=>`<tr><td>${esc(x)}</td><td>□</td><td>□</td></tr>`).join('')}</tbody></table></div></div><div class="cafe-exercise-card"><div class="cafe-exercise-question">2. Gucken Sie sich die Bilder an: Als wer will Müller zum Kölner Karneval gehen?</div></div><div class="cafe-exercise-card"><div class="cafe-exercise-question">3. Bea bereitet die Reise nach Köln vor. Woran muss sie denken?</div><div class="table-wrap"><table class="data-table"><thead><tr><th>Termine</th><th>Telefonate</th><th>Kosten</th><th>Gepäck</th><th>…</th></tr></thead><tbody><tr><td></td><td></td><td></td><td></td><td></td></tr></tbody></table></div></div><div class="cafe-exercise-card"><div class="cafe-exercise-question">4. Ordnen Sie die Überschriften den Abschnitten 1.-4. zu und schreiben Sie eine kurze Zusammenfassung zu jedem Abschnitt.</div>${headings.map(x=>`<div>${esc(x)}</div>`).join('')}</div><div class="cafe-exercise-card"><div class="cafe-exercise-question">5.-6. Fahren Sie auch zum Kölner Karneval! Wie verkleiden Sie sich?</div><div class="cafe-reading-list">${phrases.map(x=>`<div>${esc(x)}</div>`).join('')}</div></div><div class="cafe-exercise-card"><div class="cafe-exercise-question">6. Helfen Sie Helmut Müller. Was geschieht?</div><div class="table-wrap"><table class="data-table"><thead><tr><th>Person</th><th>wann?</th><th>wo?</th><th>warum?</th><th>wie?</th><th>wem?</th></tr></thead><tbody>${whenRows.map(x=>`<tr><td>${esc(x)}</td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table></div><p class="lesson-guide-title">Wer verdächtigen Sie? Warum? Machen Sie einen kurzen Bericht für Helmut Müller.</p></div><div class="cafe-exercise-card"><div class="cafe-exercise-question">7.-8. Beschreiben Sie, wie sich Müller, Bea, Alfred und Zorro in Abschnitt 7 und 8 verhalten.</div><div class="lesson-vocab-note">Verben</div><div class="cafe-reading-list">${verbs.map(x=>`<div>${esc(x)}</div>`).join('')}</div><div class="lesson-vocab-note">Adjektive</div><div class="cafe-reading-list">${adjectives.map(x=>`<div>${esc(x)}</div>`).join('')}</div><p class="lesson-guide-title">Beispiel: Müller ist eifersüchtig auf Zorro.</p></div><div class="cafe-exercise-card"><div class="cafe-exercise-question">1.-9. Stellen Sie sich noch einmal die ganze Geschichte vor und ordnen Sie zu.</div><div class="table-wrap"><table class="data-table"><thead><tr><th>Person</th><th>Aktion</th></tr></thead><tbody>${persons.map(x=>`<tr><td>${esc(x)}</td><td></td></tr>`).join('')}</tbody></table></div><div class="cafe-reading-list">${actions.map(a=>`<div>${esc(a)}</div>`).join('')}</div><p class="lesson-guide-title">Ordnen Sie die Aussagen den Personen zu.</p><p class="lesson-guide-title">1.-9. Was geschah wann? Ordnen Sie die Sätze, die Sie oben zusammengebaut haben, in der richtigen zeitlichen Reihenfolge.</p><p class="lesson-guide-title">Start: e)</p></div></div></div>`;
}

function splitTranslationChunks(text,maxChars=440){
  const input=String(text||'').replace(/\s+/g,' ').trim();
  if(input.length<=maxChars) return input?[input]:[];
  const sentences=input.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g)||[input];
  const chunks=[]; let current='';
  const push=part=>{ const t=String(part||'').trim(); if(t) chunks.push(t); };
  for(const sentence of sentences){
    const s=sentence.trim();
    if(!s) continue;
    if(s.length>maxChars){
      const words=s.split(/\s+/);
      let piece='';
      for(const word of words){
        if((piece+' '+word).trim().length>maxChars){push(piece); piece=word;}else piece=(piece+' '+word).trim();
      }
      push(piece);
      continue;
    }
    if((current+' '+s).trim().length>maxChars){push(current); current=s;}else current=(current+' '+s).trim();
  }
  push(current);
  return chunks;
}

async function translateLessonText(source){
  try{
    return await translateTextReliable(source,{has:(k)=>!!LESSON_TRANSLATION_CACHE[k],get:(k)=>LESSON_TRANSLATION_CACHE[k],set:(k,v)=>{LESSON_TRANSLATION_CACHE[k]=v;}},'lesson');
  }catch(err){
    console.warn('Lesson translation failed:',err);
    throw err;
  }
}

async function translateLessonDom(root){
  if(!root) return;
  const units=[];
  const selector='p,li,td,th,.cafe-reading-list > div,.lesson-reading-list > div';
  root.querySelectorAll(selector).forEach(el=>{
    if(el.closest('button,a,input,textarea,select,.section-title,.lesson-book-heading,.lesson-vocab-note')) return;
    if(el.parentElement?.closest(selector)) return;
    const text=String(el.textContent||'').replace(/\s+/g,' ').trim();
    if(text) units.push({el,text});
  });
  for(const unit of units){
    const translated=await translateLessonText(unit.text);
    if(translated) unit.el.textContent=translated;
  }
}

function buildDirectLessonTranslation(bookIndex,i){
  const book=lessonBookData(bookIndex), t=book?.data?.[i];
  const direct=String(t?.translation||getBookTranslation(bookIndex,i)||'').trim();
  return direct;
}

function getLessonContentRoot(shell){
  return shell?.querySelector('.lesson-de-view > .lesson-reader, .lesson-de-view > .cafe-reading')||null;
}

async function toggleLessonTranslation(btn){
  const shell=btn?.closest('.lesson-reader-shell');
  if(!shell)return;
  const open=shell.classList.contains('translation-open');
  const deView=shell.querySelector('.lesson-de-view');
  let enView=shell.querySelector('.lesson-en-view');
  const sourceRoot=getLessonContentRoot(shell);
  if(!sourceRoot || !deView || !enView)return;
  if(open){
    shell.classList.remove('translation-open');
    btn.classList.remove('rotating');
    btn.textContent='↻';
    btn.setAttribute('aria-label','English translation');
    btn.title='English translation';
    return;
  }
  btn.disabled=true;
  btn.textContent='…';
  btn.setAttribute('aria-label','Translating');
  btn.title='Translating';
  try{
    if(enView.dataset.loaded!=='1'){
      const translatedRoot=sourceRoot.cloneNode(true);
      translatedRoot.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      const direct=buildDirectLessonTranslation(Number(shell.dataset.bookIndex),Number(shell.dataset.topicIndex));
      if(direct){
        const contentRoot=translatedRoot.matches('.lesson-reader,.cafe-reading')?translatedRoot:null;
        if(contentRoot){
          const blocks=[...contentRoot.querySelectorAll('p')].filter(p=>!p.closest('.section-title,.lesson-book-heading'));
          if(blocks.length===1) blocks[0].textContent=direct;
          else await translateLessonDom(translatedRoot);
        }else await translateLessonDom(translatedRoot);
      }else{
        await translateLessonDom(translatedRoot);
      }
      enView.innerHTML='';
      enView.appendChild(translatedRoot);
      enView.dataset.loaded='1';
    }
    shell.classList.add('translation-open');
    btn.classList.add('rotating');
    btn.textContent='↺';
    btn.setAttribute('aria-label','German text');
    btn.title='German text';
  }catch(err){
    console.warn('Lesson translation failed:',err);
    shell.classList.remove('translation-open');
    enView.textContent='English translation could not be loaded. Please try again.';
    enView.dataset.loaded='0';
    btn.textContent='↻';
    btn.setAttribute('aria-label','English translation');
    btn.title='English translation';
  }finally{
    btn.disabled=false;
  }
}




function normalizeRoteWolfParagraph(text){
  return String(text||'').replace(/\r/g,'').split('\n').map(x=>x.trim()).filter(Boolean).join(' ');
}


function renderRoteWolfGrammar(html,i){
  if(!html) return '';
  const title=ROTE_WOLF_LAYOUT[i]?.grammar?.title || 'Grammatik';
  return `<section class="rotewolf-grammar-card"><div class="rotewolf-card-head"><span class="rotewolf-card-letter">🧠</span><div class="rotewolf-card-title">Grammatik</div></div><div class="rotewolf-grammar-title">${esc(title)}</div><div class="rotewolf-card-body">${html}</div></section>`;
}

function renderRoteWolfSpecialCopy(text){
  const blocks=String(text||'').replace(/\r/g,'').split(/\n\s*\n/).map(block=>{
    return block.split('\n').map(x=>x.trim()).filter(Boolean).join(' ');
  }).filter(block=>block && block!=='---');
  return blocks.map(block=>`<p>${esc(block)}</p>`).join('');
}
function renderRoteWolfSpecialTopic(i,t){
  const title=normalizeTopicTitle(t.title,true);
  const text=String(t.content||'').replace(/\r/g,'').trim();
  let intro='';
  if(t.kind==='front') intro='Originalinhalt und Buchvorschau aus dem PDF.';
  if(t.kind==='authors') intro='Die Autorinnen des Originalbuchs.';
  if(t.kind==='back') intro='Originale Buchrückseite.';
  const pageSets={front:[1,2,3,4],authors:[63],back:[64]};
  const pages=pageSets[t.kind]||[];
  const imgs=pages.map(pg=>ROTE_WOLF_AUX_IMAGES[String(pg)]?`<figure><img src="${ROTE_WOLF_AUX_IMAGES[String(pg)]}" alt="Original-Buchseite ${pg} von Der Rote Wolf"><figcaption>Buchseite ${pg}</figcaption></figure>`:'').join('');
  return `<div class="lesson-reader-shell" data-book-index="9" data-topic-index="${i}"><button type="button" class="lesson-translate-btn" aria-label="English translation" title="English translation" onclick="toggleLessonTranslation(this)">↻</button><div class="lesson-de-view"><button class="back" onclick="showLessonBooks()">← Bücher</button><h2 class="cafe-chapter-heading" onclick='speak(${JSON.stringify(text.replace(/\n+/g,' '))})' title="Text anhören">${esc(title)}</h2><div class="lesson-reader cafe-reading rotewolf-reading"><div class="rotewolf-book-reader">${intro?`<div class="rotewolf-book-lead">${esc(intro)}</div>`:''}<div class="rotewolf-special-text">${renderRoteWolfSpecialCopy(text)}</div><details class="rotewolf-source"><summary>📖 Original-Buchseiten anzeigen</summary><div class="rotewolf-special-images">${imgs}</div></details></div></div></div><div class="lesson-en-view" aria-live="polite"></div></div>`;
}
function renderRoteWolfTopic(i){
  const t=ROTE_WOLF_DATA[i+1];
  if(!t) return '<div class="empty">Noch kein Inhalt.</div>';
  if(t.kind!=='chapter') return renderRoteWolfSpecialTopic(i,t);
  const layout=ROTE_WOLF_LAYOUT[i]||{};
  const displayTitle=t.title.replace(/^🐺\s*/,'');
  const story=layout.story||[];
  const fullStory=story.join(' ');
  const body=story.map(p=>`<p>${renderBookInline(p,[],null,20)}</p>`).join('')+renderRoteWolfGrammar(i);
  const image=t.image?`<img class="rotewolf-illustration" src="${t.image}" alt="Illustration aus Der Rote Wolf" onerror="this.remove()">`:'';
  return `<div class="lesson-reader-shell" data-book-index="9" data-topic-index="${i}"><button type="button" class="lesson-translate-btn" aria-label="English translation" title="English translation" onclick="toggleLessonTranslation(this)">↻</button><div class="lesson-de-view"><button class="back" onclick="showLessonBooks()">← Bücher</button><h2 class="cafe-chapter-heading" onclick='speak(${JSON.stringify(fullStory)})' title="Kapitel anhören">${esc(displayTitle)}</h2><div class="lesson-reader cafe-reading rotewolf-reading">${image}${body}</div></div><div class="lesson-en-view" aria-live="polite"></div></div>`;
}

function renderNewBookTopic(bookIndex,i){
  const book=lessonBookData(bookIndex);
  const t=book?.data?.[i];
  if(!t) return '<div class="empty">Noch kein Inhalt.</div>';
  let deHtml='';
  let sourceText=String(t.content||'');
  let directTranslation=String(t.translation||'').trim() || getBookTranslation(bookIndex,i);
  if(book.type==='dino' || book.type==='mord'){
    const answers=book.type==='dino' ? DINO_BOOK_ANSWERS[i]||[] : MORD_BOOK_ANSWERS[i-1]||[];
    const parsed=parseBookExercise(t.content,answers);
    sourceText=String(parsed.main||'');
    const chapterText=sourceText.replace(/\*\*/g,'').replace(/^#\s+[^\n]*\n*/,'').replace(/\n+/g,' ');
    const displayTitle=normalizeTopicTitle(book.type==='mord'?mordDisplayTitle(t.title):t.title,true);
    const vocabMatch=book.type==='mord' ? parsed.main.match(/(?:^|\n)\*\*Vocabulary:\*\*[\s\S]*?(?=\n---|$)/i) : null;
    let mainText=parsed.main;
    let vocabHtml=''; let rows=[];
    if(vocabMatch){
      const rowRe=/\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/g; let rm;
      while((rm=rowRe.exec(vocabMatch[0]))){ if(rm[1].trim().toLowerCase()!=='german' && rm[1].trim()!=='--------') rows.push([rm[1].trim(),rm[2].trim()]); }
      if(rows.length) vocabHtml=`<div class="section"><div class="section-title">📚 Wortschatz</div>${renderVocab(rows)}</div>`;
      mainText=mainText.replace(vocabMatch[0],'').trim();
      sourceText=mainText;
    }
    const parsedMain={main:mainText,exercise:parsed.exercise,vocab:book.type==='mord'?rows:(t.vocab||[])};
    const body=book.type==='mord' ? renderMordBookContent(parsedMain.main, parsedMain.vocab||[], i) : renderBoldBookContent(parsedMain.main, parsedMain.vocab||[]);
    deHtml=`<button class="back" onclick="showLessonBooks()">← Bücher</button><div class="lesson-book-heading">${esc(book.title)}</div><h2 class="story-heading" onclick='speak(${JSON.stringify(chapterText)})' title="Text anhören">${esc(displayTitle)}</h2><div class="lesson-reader">${body}</div>${vocabHtml}${renderCafeExercise(parsedMain.exercise)}`;
  } else {
    const full=cleanBookMarkup(t.content||'');
    sourceText=full;
    const displayFull=full.replace(/^\s*#{1,6}\s+/gm,'');
    const body=renderBookInline(displayFull,Array.isArray(t.vocab)?t.vocab:[],null,20);
    const paras=body.split(/\n\s*\n/).filter(Boolean).map(p=>`<p>${p.replace(/\n/g,'<br>')}</p>`).join('');
    const displayTitle=normalizeTopicTitle((bookIndex===4||bookIndex===5)?decorateBookSectionTitle(bookIndex,i,t.title):t.title,true);
    deHtml=`<button class="back" onclick="showLessonBooks()">← Bücher</button><div class="lesson-book-heading">${esc(book.title)}</div><h2 class="story-heading" onclick='speak(${JSON.stringify(full)})' title="Text anhören">${esc(displayTitle)}</h2><div class="lesson-reader">${paras}</div>`;
  }
  return `<div class="lesson-reader-shell" data-book-index="${bookIndex}" data-topic-index="${i}"><button type="button" class="lesson-translate-btn" aria-label="English translation" title="English translation" onclick="toggleLessonTranslation(this)">↻</button><div class="lesson-de-view">${deHtml}</div><div class="lesson-en-view" aria-live="polite"></div></div>`;
}


function wrapExistingLessonTranslation(bookIndex,i,deHtml){
  const book=lessonBookData(bookIndex), t=book?.data?.[i];
  if(!t) return deHtml;
  return `<div class="lesson-reader-shell" data-book-index="${bookIndex}" data-topic-index="${i}"><button type="button" class="lesson-translate-btn" aria-label="English translation" title="English translation" onclick="toggleLessonTranslation(this)">↻</button><div class="lesson-de-view">${deHtml}</div><div class="lesson-en-view" aria-live="polite"></div></div>`;
}

