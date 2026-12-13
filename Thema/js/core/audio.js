let cachedGermanFemaleVoice=null;
let cachedGermanMaleVoice=null;
// Picks the best German voice for a role: 'A' = female (narration, speaker A), 'B' = male (speaker B).
// Natural / neural / enhanced voices are preferred over basic ones, which sound robotic.
const GERMAN_FEMALE_RE=/(katja|hedda|amala|seraphina|vicki|anna|helena|petra|marlene|anja|julia|marie|sabine|nicole|steffi|viktoria|claudia|ingrid|leni|female|frau|weib|google deutsch)/i;
const GERMAN_MALE_RE=/(stefan|conrad|killian|florian|markus|yannick|viktor|michael|thomas|andreas|martin|daniel|hans|klaus|jonas|\bjan\b|\bmale\b|herr|männ)/i;
function scoreGermanVoice(v,role){
  const name=String(v.name||''), lang=String(v.lang||'');
  const isFemale=GERMAN_FEMALE_RE.test(name), isMale=GERMAN_MALE_RE.test(name)&&!isFemale;
  let score=0;
  if(role==='A'){ if(isMale) score-=1000; if(isFemale) score+=100; }
  else { if(isFemale) score-=1000; if(isMale) score+=100; }
  if(/^de[-_]DE$/i.test(lang)) score+=30; else if(/^de[-_](AT|CH)$/i.test(lang)) score+=10; else score+=5;
  if(/natural|neural/i.test(name)) score+=60;
  else if(/premium|enhanced|erweitert/i.test(name)) score+=45;
  if(/online/i.test(name)) score+=15;
  if(/google/i.test(name)) score+=20;
  if(/compact|eloquence|espeak|robot|novelty/i.test(name)) score-=80;
  if(v.localService) score+=5;
  return score;
}
function getGermanVoice(role){
  if(!('speechSynthesis' in window)) return null;
  const all=(speechSynthesis.getVoices?speechSynthesis.getVoices():[]);
  const german=all.filter(v=>/^de(-|_)/i.test(v.lang||'') || /german|deutsch/i.test(v.name||''));
  if(!german.length) return null;
  if(role==='A' && cachedGermanFemaleVoice) return cachedGermanFemaleVoice;
  if(role==='B' && cachedGermanMaleVoice) return cachedGermanMaleVoice;
  const r=role==='A'?'A':'B';
  let best=null,bestScore=-Infinity;
  for(const v of german){ const sc=scoreGermanVoice(v,r); if(sc>bestScore){best=v;bestScore=sc;} }
  if(r==='A') cachedGermanFemaleVoice=best; else cachedGermanMaleVoice=best;
  return best;
}
if('speechSynthesis' in window){
  speechSynthesis.addEventListener('voiceschanged',()=>{
    cachedGermanFemaleVoice=null;
    cachedGermanMaleVoice=null;
    getGermanVoice('A');
    getGermanVoice('B');
  });
}
const STUDENT_SPEECH_RATE=.80;   // 80 % speed: single words and short dialogue lines
const READING_SPEECH_RATE=.85;   // whole sentences and paragraphs: a little slower and calmer
function speakWithRole(text,role){
  const textValue=speechCleanText(text);
  if(!textValue || !('speechSynthesis' in window)) return;
  const synth=window.speechSynthesis;
  synth.cancel();
  const u=new SpeechSynthesisUtterance(textValue);
  u.lang='de-DE';
  u.rate=STUDENT_SPEECH_RATE;
  u.volume=1;
  u.pitch=role==='A'?1.06:.96;
  const voice=getGermanVoice(role);
  if(voice) u.voice=voice;
  synth.speak(u);
}
function speakDialogue(i){
  const t=DIALOGUE_DATA[i];
  if(!t || !('speechSynthesis' in window)) return;
  const synth=window.speechSynthesis;
  synth.cancel();
  const parts=[];
  for(let j=0;j<t.rows.length;j+=2){
    const left=speechCleanText(t.rows[j]?.[0]||'');
    const right=speechCleanText(t.rows[j+1]?.[0]||'');
    if(left) parts.push({text:left,role:'A'});
    if(right) parts.push({text:right,role:'B'});
  }
  let index=0;
  const playNext=()=>{
    if(index>=parts.length) return;
    const part=parts[index++];
    const u=new SpeechSynthesisUtterance(part.text);
    u.lang='de-DE';
    u.rate=STUDENT_SPEECH_RATE;
    u.volume=1;
    u.pitch=part.role==='A'?1.06:.96;
    const voice=getGermanVoice(part.role);
    if(voice) u.voice=voice;
    u.onend=()=>setTimeout(playNext,180);
    synth.speak(u);
  };
  playNext();
}
function speakDialogueTable(table){ ttsRead(ttsDialogueItems(table),null); }
let themaUtterance=null;
function speak(text){
  const textValue=String(text||'').trim();
  if(!textValue) return;
  const synth=window.speechSynthesis;
  if(!synth || typeof window.SpeechSynthesisUtterance!=='function'){
    console.warn('Speech synthesis is unavailable in this browser.');
    return;
  }
  try{
    synth.cancel();
    const u=new SpeechSynthesisUtterance(textValue);
    u.lang='de-DE';
    // A whole paragraph read through this fallback also gets the calmer narration speed.
    u.rate=(textValue.split(/\s+/).length>8?READING_SPEECH_RATE:STUDENT_SPEECH_RATE);
    u.pitch=1;
    const voices=synth.getVoices ? synth.getVoices() : [];
    const deVoice=getGermanVoice('A') || voices.find(v=>/^de(-|_)/i.test(v.lang)) || voices.find(v=>/german|deutsch/i.test(v.name||''));
    if(deVoice) u.voice=deVoice;
    themaUtterance=u;
    const play=()=>{try{ synth.speak(themaUtterance); }catch(err){ console.warn('Speech synthesis failed:',err); }};
    play();
  }catch(err){
    console.warn('Speech synthesis failed:',err);
  }
}
// Render the left-side navigation for the active section.

// ---------------------------------
// Ferien in Frankfurt reader
// ---------------------------------
function speechCleanText(text){
  return String(text||'')
    .replace(/\u00a0/g,' ')
    .replace(/\r/g,'')
    .replace(/\s+/g,' ')
    .trim();
}
function speechTextFromElement(el){
  if(!el) return '';
  const clone=el.cloneNode(true);
  clone.querySelectorAll('.term-tip,.qa-en,.speaking-english,.lesson-vocab-note,.lesson-translation-title,.transcript-toggle,.listening-en,.dialogue-translation').forEach(n=>n.remove());
  return speechCleanText(clone.textContent||'');
}
// =====================================================================
// Read-aloud with live word highlighting
// ---------------------------------------------------------------------
//  * Click a heading            -> the text under it is read aloud and the
//                                  word being spoken is highlighted (amber).
//  * Click the highlighted word -> pause (the highlight turns blue).
//  * Click the blue word        -> resume from exactly that word.
//  * Esc                        -> stop and remove the highlight.
//
// Word positions come from the browser's "boundary" events when the voice
// provides them (exact). Some voices never send them (Chrome's online Google
// voices, Chrome on Android). For those the position is estimated from timing:
// it is re-synchronised at the start of every sentence/clause and calibrated
// automatically to the real speed of the voice.
// Pause/resume is done by stopping and restarting from the highlighted word,
// because the browser's own pause()/resume() is unreliable across browsers.
// =====================================================================
const TTSReader=(function(){
  'use strict';
  const synth=('speechSynthesis' in window && typeof window.SpeechSynthesisUtterance==='function')?window.speechSynthesis:null;
  if(!synth){
    return {supported:false,start(){return false;},toggle(){},pause(){},resume(){},stop(){},get state(){return 'idle';}};
  }
  const nativeSpeak=synth.speak.bind(synth);
  const nativeCancel=synth.cancel.bind(synth);

  // ---------- tuning ----------
  const GAP_BETWEEN_ITEMS=220;     // ms pause between paragraphs / table cells
  const GAP_AFTER_SENTENCE=360;    // ms breath at the end of a sentence inside a paragraph
  const GAP_BETWEEN_CLAUSES=120;   // ms pause after a comma or a cut inside a long sentence
  const RATE=READING_SPEECH_RATE;  // narration runs slower than the single-word sounds
  const START_DELAY=60;            // ms after cancel() before speak() (Chrome drops speak() right after cancel())
  const DEFAULT_UNIT_MS=201;       // estimated ms per "syllable unit" before calibration (speech rate 0.74)
  const MAX_WORDS_SENTENCE=28, MAX_WORDS_CLAUSE=14;
  const ITEM_SKIP='.term-tip,.qa-en,.speaking-english,.lesson-vocab-note,.lesson-translation-title,.transcript-toggle,.listening-en,.dialogue-translation';
  const BLOCK_TAGS=new Set(['P','DIV','LI','UL','OL','TR','TD','TH','TABLE','TBODY','THEAD','SECTION','ARTICLE','BR','H1','H2','H3','H4','H5','H6','BLOCKQUOTE','FIGURE','FIGCAPTION']);
  const WORD_RE=/[\p{L}\p{M}\p{N}]+(?:(?:['’\-.]|,(?=\d))[\p{L}\p{M}\p{N}]+)*/gu;
  const PICTO_RE=/[\p{Extended_Pictographic}\u200d\ufe0f\u20e3]/gu;
  const ABBR_RE=/(?:^|\s)(?:[A-Za-zÄÖÜäöü]|bzw|ca|Nr|Dr|Prof|ggf|evtl|usw|etc|inkl|vgl|sog|bspw|Hr|Fr|Str|Tel|Abb|Kap|Jh)\.$/;
  // "Am 10. Dezember" is one sentence, not "Am 10." — a number and a full stop
  // is an ordinal or a date, so the speech is not cut in the middle of it.
  const NUM_DOT_RE=/\d\.$/;
  const CONJ_RE=/^(?:und|oder|aber|denn|weil|dass|damit|wenn|als|ob|sondern|während|obwohl|bevor|nachdem|sodass|bis|falls|indem)$/i;
  const STORE_KEY='tts-reader-v1';

  // ---------- persisted calibration ----------
  let store={units:{},caps:{}};
  try{const raw=localStorage.getItem(STORE_KEY); if(raw){const o=JSON.parse(raw); if(o&&typeof o==='object') store={units:o.units||{},caps:o.caps||{}};}}catch(e){}
  const saveStore=()=>{try{localStorage.setItem(STORE_KEY,JSON.stringify(store));}catch(e){}};

  // ---------- highlight rendering ----------
  // Two ranges cover the same word when their containers and offsets match (Range objects are never ===).
  const sameRange=(a,b)=>!!a&&!!b&&a.startContainer===b.startContainer&&a.endContainer===b.endContainer&&a.startOffset===b.startOffset&&a.endOffset===b.endOffset;
  const HL={
    api:!!(window.CSS && CSS.highlights && typeof window.Highlight==='function'),
    range:null, paused:false, layer:null, listening:false, fadeEl:null, outTimer:null,
    // The spoken word fades to the accent colour while the word before it fades back to the
    // normal text colour, so the colour travels along with the voice instead of jumping.
    set(range,paused,el){
      if(sameRange(this.range,range) && this.paused===!!paused){ this.range=range; return; }  // same word, same state
      const prevRange=this.range, prevHost=this.fadeEl;
      this.range=range; this.paused=!!paused;
      if(!this.api){ this.layout(); return; }
      const node=range.startContainer;
      const host=el||(node.nodeType===3?node.parentElement:node);
      if(!host) return;
      const probe=node.nodeType===3?node.parentElement:host;
      const base=getComputedStyle(probe||host).color;
      const sameWord=!!prevRange && sameRange(prevRange,range);
      // a finished word keeps its colour on its way back to the normal one (same paragraph)
      const cross=!this.paused && !sameWord && !!prevRange && prevHost===host;
      // pausing starts from the accent the word already has; resuming starts from the pause colour
      const startC=this.paused?'var(--tts-accent)':(sameWord&&prevHost===host?'var(--tts-paused)':base);
      if(prevHost && prevHost!==host) this.clearHost(prevHost);
      this.fadeEl=host; host.setAttribute('data-tts-fade','');
      host.style.transition='none';                       // set the start colours without animating
      host.style.setProperty('--tts-c',startC);
      host.style.setProperty('--tts-o',cross?'var(--tts-accent)':base);
      void host.offsetWidth;                              // let the browser register those start values
      host.style.transition='';                           // both fades start now, from the right colours
      host.style.setProperty('--tts-c',this.paused?'var(--tts-paused)':'var(--tts-accent)');
      host.style.setProperty('--tts-o',base);
      CSS.highlights.delete('tts-word'); CSS.highlights.delete('tts-word-paused');
      { const h=new Highlight(range); try{h.priority=3;}catch(e){} CSS.highlights.set(this.paused?'tts-word-paused':'tts-word',h); }
      clearTimeout(this.outTimer); this.outTimer=null;
      if(cross){
        const out=new Highlight(prevRange); try{out.priority=2;}catch(e){}
        CSS.highlights.set('tts-word-out',out);
        this.outTimer=setTimeout(()=>{CSS.highlights.delete('tts-word-out');this.outTimer=null;},320);
      }else CSS.highlights.delete('tts-word-out');
    },
    clearHost(el){
      if(!el) return;
      el.style.removeProperty('--tts-c'); el.style.removeProperty('--tts-o');
      el.style.transition=''; el.removeAttribute('data-tts-fade');
    },
    clear(){
      this.range=null;
      clearTimeout(this.outTimer); this.outTimer=null;
      this.clearHost(this.fadeEl); this.fadeEl=null;
      if(this.api){CSS.highlights.delete('tts-word'); CSS.highlights.delete('tts-word-paused'); CSS.highlights.delete('tts-word-out');}
      else if(this.layer) this.layer.textContent='';
    },
    rects(){
      if(!this.range) return [];
      try{return Array.from(this.range.getClientRects());}catch(e){return [];}
    },
    hit(x,y){
      const pad=3;
      return this.rects().some(r=>r.width>0 && x>=r.left-pad && x<=r.right+pad && y>=r.top-pad && y<=r.bottom+pad);
    },
    // Fallback for browsers without the CSS Custom Highlight API: a thin underline under the word.
    layout(){
      if(this.api) return;
      if(!this.layer){
        this.layer=document.createElement('div');
        this.layer.id='tts-fallback-layer';
        document.body.appendChild(this.layer);
      }
      if(!this.listening){
        this.listening=true;
        const redo=()=>{ if(this.range) this.layout(); };
        window.addEventListener('resize',redo);
        window.addEventListener('scroll',redo,true);
      }
      this.layer.textContent='';
      const sx=window.pageXOffset, sy=window.pageYOffset;
      for(const r of this.rects()){
        if(!(r.width>0)) continue;
        const b=document.createElement('div');
        b.className='tts-fallback-box'+(this.paused?' paused':'');
        b.style.cssText=`left:${r.left+sx}px;top:${r.bottom+sy-3}px;width:${r.width}px;height:3px`;
        this.layer.appendChild(b);
      }
    }
  };

  // ---------- state ----------
  let items=[], state='idle', scopeEl=null;
  let session=0, utter=null, seg=null, cursor=null, gapNext=null;
  let est=null, probeTimer=null, startTimer=null, gapTimer=null, watchdog=null;
  let boundarySeen=false, lastEventAt=0, lastUserScrollAt=0, lastAutoScrollAt=0;
  let observer=null, inited=false;

  // ---------- building an item: text + map from every character back to the DOM ----------
  function buildItem(desc){
    const root=desc.el; if(!root||!root.isConnected) return null;
    const skip=desc.skip||ITEM_SKIP;
    const chars=[], ni=[], off=[], nodes=[];
    let lastSpace=true;
    const pushSpace=()=>{ if(!lastSpace){chars.push(' ');ni.push(-1);off.push(0);lastSpace=true;} };
    const visit=n=>{
      if(n.nodeType===3){
        const s=n.data; let idx=-1;
        for(let k=0;k<s.length;k++){
          const c=s.charCodeAt(k);
          if(c<=32||c===160||(c>=0x2000&&c<=0x200a)||c===0x202f||c===0x205f||c===0x3000){pushSpace();continue;}
          if(idx<0){idx=nodes.length;nodes.push(n);}
          chars.push(s[k]);ni.push(idx);off.push(k);lastSpace=false;
        }
      }else if(n.nodeType===1){
        if(n!==root && n.matches(skip)) return;
        const blk=BLOCK_TAGS.has(n.tagName);
        if(blk) pushSpace();
        for(let c=n.firstChild;c;c=c.nextSibling) visit(c);
        if(blk) pushSpace();
      }
    };
    visit(root);
    if(chars.length && chars[chars.length-1]===' '){chars.pop();ni.pop();off.pop();}
    const text=chars.join('');
    let start=0;
    if(desc.skipNumber){const m=/^\d+\.\s+/.exec(text); if(m) start=m[0].length;}
    const words=[]; WORD_RE.lastIndex=start;
    let m; const re=new RegExp(WORD_RE.source,'gu'); re.lastIndex=start;
    while((m=re.exec(text))) words.push([m.index,m.index+m[0].length]);
    if(!words.length) return null;
    return {desc,el:root,text,nodes,ni:Int32Array.from(ni),off:Uint32Array.from(off),start,words,sents:null};
  }
  function getItem(i){
    const d=items[i]; if(!d) return null;
    if(d._built===undefined) d._built=buildItem(d);
    return d._built;
  }
  // index of the first word whose end is after char position pos
  function findWordIdx(it,pos){
    const w=it.words; let lo=0,hi=w.length;
    while(lo<hi){const mid=(lo+hi)>>1; if(w[mid][1]>pos) hi=mid; else lo=mid+1;}
    return lo<w.length?lo:-1;
  }
  function locate(i,wi){
    for(;i<items.length;i++,wi=0){
      const it=getItem(i); if(!it) continue;
      if(wi<it.words.length) return {i,wi};
    }
    return null;
  }

  // ---------- sentences / clauses ----------
  function sentenceBounds(it){
    if(it.sents) return it.sents;
    const text=it.text, from=it.start, raw=[];
    try{
      if(typeof Intl!=='undefined' && Intl.Segmenter){
        for(const p of new Intl.Segmenter('de',{granularity:'sentence'}).segment(text.slice(from)))
          raw.push([from+p.index,from+p.index+p.segment.length]);
      }
    }catch(e){raw.length=0;}
    if(!raw.length){
      const re=/[^.!?…]+(?:[.!?…]+["'»”’)]*)?/g; let m; const t=text.slice(from);
      while((m=re.exec(t))) raw.push([from+m.index,from+m.index+m[0].length]);
    }
    const out=[];
    for(const [a,b] of raw){
      let s=a,e=b;
      while(s<e&&text[s]===' ') s++;
      while(e>s&&text[e-1]===' ') e--;
      if(e<=s) continue;
      const slice=text.slice(s,e);
      const wordCount=(slice.match(WORD_RE)||[]).length;
      if(!wordCount) { if(out.length) out[out.length-1][1]=e; continue; }
      const prev=out[out.length-1];
      if(prev){
        const prevText=text.slice(prev[0],prev[1]);
        const prevWords=(prevText.match(WORD_RE)||[]).length;
        if(prevWords<2||ABBR_RE.test(prevText)||NUM_DOT_RE.test(prevText)){prev[1]=e;continue;}
      }
      out.push([s,e]);
    }
    if(!out.length) out.push([from,text.length]);
    return it.sents=out;
  }
  function clauseEnd(it,s,e){
    // cut after , ; : – — when both sides keep a few words; also cut long run-ons before a conjunction
    const w=it.words; let wi=findWordIdx(it,s); let count=0, lastConj=-1;
    for(let k=wi;k<w.length&&w[k][1]<=e;k++){
      count++;
      const isLast=(k+1>=w.length)||(w[k+1][1]>e);
      const after=it.text[w[k][1]]||'';
      if(!isLast && count>=3 && /[,;:–—]/.test(after)){
        const remain=(()=>{let r=0;for(let q=k+1;q<w.length&&w[q][1]<=e;q++)r++;return r;})();
        if(remain>=2) return w[k][1]+1;
      }
      if(count>=5 && k+1<w.length && w[k+1][1]<=e && CONJ_RE.test(it.text.slice(w[k+1][0],w[k+1][1]))) lastConj=k;
      if(count>=MAX_WORDS_CLAUSE){
        if(lastConj>=0) return w[lastConj][1];
        return w[k][1]+(/[,;:–—.!?]/.test(it.text[w[k][1]]||'')?1:0);
      }
    }
    return e;
  }
  function makeSegment(i,wi,mode){
    const it=getItem(i); if(!it) return null;
    const s0=it.words[wi][0];
    const sents=sentenceBounds(it);
    let e=it.text.length, sentEnd=it.text.length;
    for(const b of sents){ if(b[1]>s0){e=b[1];sentEnd=b[1];break;} }
    e=Math.max(e,it.words[wi][1]);
    sentEnd=Math.max(sentEnd,it.words[wi][1]);
    if(mode==='clause') e=clauseEnd(it,s0,e);
    let sentenceDone=e>=sentEnd;   // true only when the whole sentence was spoken in one piece
    // hard cap on length (keeps estimation drift small and avoids very long utterances)
    const cap=mode==='clause'?MAX_WORDS_CLAUSE:MAX_WORDS_SENTENCE;
    let wj=wi; while(wj+1<it.words.length && it.words[wj+1][1]<=e) wj++;
    if(wj-wi+1>cap){
      wj=wi+cap-1;
      e=it.words[wj][1]+(/[,;:–—.!?]/.test(it.text[it.words[wj][1]]||'')?1:0);
      sentenceDone=false;
    }
    return {i,s:s0,e,w0:wi,w1:wj,sentenceDone};
  }
  function speechText(it,s,e){ return it.text.slice(s,e).replace(PICTO_RE,' '); }

  // ---------- timing estimate (used only when the voice sends no boundary events) ----------
  function syllables(w){
    const lw=w.toLowerCase();
    if(/^\d/.test(lw)) return Math.max(1,Math.round(lw.replace(/\D/g,'').length*1.6));
    return Math.max(1,(lw.match(/[aeiouäöüy]+/g)||[]).length);
  }
  function buildPlan(sg){
    const it=getItem(sg.i), cum=[]; let acc=0;
    for(let k=sg.w0;k<=sg.w1;k++){
      cum.push(acc);
      const [a,b]=it.words[k];
      acc+=syllables(it.text.slice(a,b))+0.45;
      const after=it.text[b]||'';
      if(k<sg.w1){ if(/[,–—]/.test(after)) acc+=0.8; else if(/[;:]/.test(after)) acc+=1; else if(/[.!?…]/.test(after)) acc+=1.2; }
    }
    return {cum,total:acc};
  }
  const voiceKey=v=>v?(v.voiceURI||v.name||'voice'):'default';
  const unitFor=key=>{const u=store.units[key+'|'+RATE]; return (u>=60&&u<=600)?u:DEFAULT_UNIT_MS;};
  // The highlight runs on a clock over the predicted word timings. Every "boundary" event
  // from the voice re-anchors that clock on the word being spoken right now, so the text
  // stays on the word even when the voice sends those events late, sparsely or not at all.
  function startEstimator(){
    if(est||!seg) return;
    est={plan:buildPlan(seg),k:-1,unit:unitFor(seg.key),shift:0,lastW:-1,lastT:0,raf:0};
    const loop=()=>{
      if(!est||state!=='playing') return;
      tick();
      if(est) est.raf=requestAnimationFrame(loop);
    };
    est.raf=requestAnimationFrame(loop);
  }
  function stopEstimator(){ if(est){cancelAnimationFrame(est.raf);est=null;} }
  function tick(){
    if(!est||!seg||!seg.t0||state!=='playing') return;
    const cum=est.plan.cum, t=performance.now()-seg.t0-est.shift;
    let k=est.k;
    while(k+1<cum.length && cum[k+1]*est.unit<=t) k++;
    if(k!==est.k){est.k=k; moveTo(seg.i,seg.w0+k);}
  }
  // Keep the learned speed of this voice for the next paragraph (must run before stopEstimator).
  function calibrate(){
    if(!seg||!seg.t0) return;
    const plan=buildPlan(seg);
    let unit=est?est.unit:unitFor(seg.key);
    const dur=performance.now()-seg.t0-(est?est.shift:0);
    if(!boundarySeen&&plan.total>=4&&dur>=250){
      const observed=Math.min(600,Math.max(60,dur/plan.total));
      unit=unit*0.6+observed*0.4;
    }
    store.units[seg.key+'|'+RATE]=Math.round(Math.min(600,Math.max(60,unit)));
    saveStore();
  }

  // ---------- voices ----------
  function neutralVoice(){
    const v=synth.getVoices?synth.getVoices():[];
    return v.find(x=>/^de-DE$/i.test(x.lang))||v.find(x=>/^de(-|_)/i.test(x.lang))||v.find(x=>/german|deutsch/i.test(x.name||''))||null;
  }
  // Narration and speaker A use the best German female voice; speaker B (dialogues) the best male one.
  function voiceFor(it){
    const r=it.desc.voice;
    const v=(typeof getGermanVoice==='function')?getGermanVoice(r==='B'?'B':'A'):null;
    return v||neutralVoice();
  }

  // ---------- highlighting the current word ----------
  function wordRange(it,wi){
    const [a,b]=it.words[wi];
    const na=it.ni[a], nb=it.ni[b-1];
    if(na<0||nb<0) return null;
    const n1=it.nodes[na], n2=it.nodes[nb];
    if(!n1.isConnected||!n2.isConnected) return null;
    const r=document.createRange();
    r.setStart(n1,it.off[a]); r.setEnd(n2,it.off[b-1]+1);
    return r;
  }
  function moveTo(i,wi,paused){
    const it=getItem(i); if(!it) return;
    if(!it.el.isConnected){stop();return;}
    const r=wordRange(it,wi); if(!r) return;
    cursor={i,wi};
    HL.set(r,!!paused,it.el);
    if(!paused) follow(r);
  }
  function headerBottom(){
    const t=document.querySelector('.top-area');
    const b=t?t.getBoundingClientRect().bottom:70;
    return Math.max(84,Math.min(b,150))+12;
  }
  function follow(range){
    const now=performance.now();
    if(now-lastUserScrollAt<3500||now-lastAutoScrollAt<500) return;
    const r=range.getBoundingClientRect();
    if(!r.width&&!r.height) return;
    if(r.top<headerBottom()||r.bottom>window.innerHeight-90){
      lastAutoScrollAt=now;
      window.scrollBy({top:r.top-window.innerHeight*0.38,behavior:'smooth'});
    }
  }

  // ---------- speaking ----------
  function clearTimers(){
    stopEstimator();
    clearTimeout(probeTimer);clearTimeout(startTimer);clearTimeout(gapTimer);
    probeTimer=startTimer=gapTimer=null;
  }
  function halt(){ session++; clearTimers(); utter=null; seg=null; gapNext=null; nativeCancel(); }

  function speakSegment(i,wi,sess){
    if(sess!==session||state!=='playing') return;
    const it=getItem(i);
    if(!it||!it.el.isConnected){stop();return;}
    const v=voiceFor(it), key=voiceKey(v);
    const cap=store.caps[key];
    const mode=(cap==='none'&&v&&v.localService)?'clause':'sentence';
    const sg=makeSegment(i,wi,mode); if(!sg){finish();return;}
    sg.key=key; sg.t0=0; sg.created=performance.now();
    seg=sg; gapNext=null; boundarySeen=false; lastEventAt=sg.created;
    moveTo(i,sg.w0);
    const u=new SpeechSynthesisUtterance(speechText(it,sg.s,sg.e));
    u.lang='de-DE'; u.rate=RATE; u.volume=1; u.pitch=it.desc.pitch||1;
    if(v) u.voice=v;
    sg.expectedMs=buildPlan(sg).total*unitFor(key);
    u.onstart=()=>{
      if(sess!==session) return;
      sg.t0=performance.now(); lastEventAt=sg.t0;
      startEstimator();
    };
    u.onboundary=ev=>{
      if(sess!==session) return;
      if(ev.name && ev.name!=='word') return;
      if(typeof ev.charIndex!=='number'||ev.charIndex<0||ev.charIndex>=u.text.length) return;
      const now=performance.now(); lastEventAt=now; boundarySeen=true;
      // The voice reports when the word really started, which is free of event-delivery jitter.
      const stamp=(typeof ev.elapsedTime==='number'&&ev.elapsedTime>0&&sg.t0)?sg.t0+ev.elapsedTime*1000:now;
      let k=findWordIdx(it,sg.s+ev.charIndex);
      if(k<0) return;
      k=Math.max(sg.w0,Math.min(sg.w1,k));
      if(est){
        const w=k-sg.w0, cum=est.plan.cum;
        // two consecutive events give the real duration of the syllables between them
        if(est.lastW>=0 && w>est.lastW && stamp>est.lastT){
          const observed=(stamp-est.lastT)/(cum[w]-cum[est.lastW]);
          if(observed>=45&&observed<=800) est.unit=est.unit*0.65+observed*0.35;
        }
        est.lastW=w; est.lastT=stamp;
        // put the clock exactly on this word so the time between events cannot drift
        if(seg===sg&&sg.t0) est.shift=(stamp-sg.t0)-cum[w]*est.unit;
        est.k=w;
      }
      if(!cursor||cursor.i!==i||cursor.wi!==k) moveTo(i,k);
    };
    u.onend=()=>segmentEnded(sess);
    u.onerror=ev=>{
      if(sess!==session) return;
      const err=ev&&ev.error;
      if(err==='canceled'||err==='interrupted') return;
      console.warn('Speech synthesis error:',err);
      stop();
    };
    utter=u;
    try{nativeSpeak(u);}catch(err){console.warn('Speech synthesis failed:',err);stop();}
  }

  function segmentEnded(sess){
    if(sess!==session||!seg) return;
    calibrate(); clearTimeout(probeTimer); stopEstimator();
    const it=getItem(seg.i);
    let next;
    if(seg.w1+1<it.words.length) next={i:seg.i,wi:seg.w1+1,same:true};
    else{const n=locate(seg.i+1,0); next=n?{i:n.i,wi:n.wi,same:false}:null;}
    if(!next){finish();return;}
    gapNext=next;
    // A finished sentence gets a short breath, the next clause of a long sentence only a tiny one.
    const pause=next.same?(seg.sentenceDone?GAP_AFTER_SENTENCE:GAP_BETWEEN_CLAUSES):GAP_BETWEEN_ITEMS;
    gapTimer=setTimeout(()=>speakSegment(next.i,next.wi,sess),pause);
  }

  function finish(){
    session++; clearTimers(); HL.clear();
    state='idle'; items=[]; seg=null; utter=null; cursor=null; gapNext=null; scopeEl=null;
  }

  function playFrom(i,wi){
    halt(); state='playing';
    moveTo(i,wi);
    const sess=session;
    startTimer=setTimeout(()=>speakSegment(i,wi,sess),START_DELAY);
  }


  // ---------- hover + "selected" colour for clickable words ----------
  // Hovering a clickable word fades it to blue (and back when the pointer leaves).
  // Clicking a word (it is pronounced) keeps it blue until another word is clicked or Esc is pressed.
  function makeFader(name,varName,priority,cls){
    const f={host:null,range:null,node:null,base:'',out:false,timer:null,
      show(range){
        const n=range.startContainer, host=n.nodeType===3?n.parentElement:n;
        if(!host) return;
        if(f.range&&!f.out&&sameRange(f.range,range)) return;
        f.clearNow();
        f.host=host; f.range=range; f.node=range.startContainer; f.out=false;
        if(!HL.api){                                   // old browsers: colour the element itself (word spans only)
          if(host.matches('.sound-word,.term-link')) host.classList.add(cls);
          return;
        }
        f.base=getComputedStyle(host).color;
        host.setAttribute('data-tts-t','');
        host.style.transition='none';
        host.style.setProperty(varName,f.base);        // start: normal text colour
        void host.offsetWidth;
        host.style.transition='';                      // the stylesheet transition takes over
        host.style.setProperty(varName,'var(--tts-accent)');
        const h=new Highlight(range); try{h.priority=priority;}catch(e){}
        CSS.highlights.set(name,h);
      },
      hide(){
        if(!f.host||f.out) return;
        if(!HL.api){f.clearNow();return;}
        f.out=true;
        f.host.style.setProperty(varName,f.base);      // fade back to the normal text colour
        f.timer=setTimeout(()=>f.clearNow(),340);
      },
      clearNow(){
        clearTimeout(f.timer); f.timer=null;
        if(f.host){f.host.style.removeProperty(varName);f.host.removeAttribute('data-tts-t');f.host.classList.remove(cls);}
        if(HL.api) CSS.highlights.delete(name);
        f.host=null; f.range=null; f.node=null; f.out=false;
      },
      // a Range silently moves to its container when its text is removed, so the original text node is checked instead
      stale(){ return !!f.node && !f.node.isConnected; }
    };
    return f;
  }
  const hoverF=makeFader('tts-hover','--tts-h',1,'tts-hover-el');
  const selectedF=makeFader('tts-selected','--tts-s',2,'tts-selected-el');
  const rangeOfElementText=el=>{
    let tn=el.firstChild; while(tn&&tn.nodeType!==3) tn=tn.nextSibling;
    if(!tn||!tn.data.trim()) return null;
    const r=document.createRange(); r.setStart(tn,0); r.setEnd(tn,tn.data.replace(/\s+$/,'').length); return r;
  };
  // A clicked word turns blue, is pronounced, and goes back to its own colour when the sound ends.
  let selToken=0, pendingSel=null, selSafety=null, hoverBlock=null;
  function beginSelection(r){
    hoverF.clearNow(); selectedF.show(r);
    const token=++selToken;
    pendingSel={token,t:performance.now()};   // the next utterance started by the page is this word's sound
    hoverBlock=r;                             // no hover-blue on this word again until the pointer has left it
    clearTimeout(selSafety);
    selSafety=setTimeout(()=>{ if(selToken===token) selectedF.hide(); },8000);   // safety if no sound ever plays
  }
  function endSelection(token){ if(selToken===token){ clearTimeout(selSafety); selectedF.hide(); } }
  function attachSelectionEnd(u){
    if(!pendingSel||performance.now()-pendingSel.t>1000) return;
    const token=pendingSel.token; pendingSel=null;
    const prevEnd=u.onend, prevErr=u.onerror;
    u.onend=function(ev){ endSelection(token); return prevEnd?prevEnd.call(this,ev):undefined; };
    u.onerror=function(ev){ endSelection(token); return prevErr?prevErr.call(this,ev):undefined; };
  }
  // called when a word was clicked to be pronounced
  function flashText(node,start,end){
    if(!node||node.nodeType!==3||end<=start) return;
    const r=document.createRange(); r.setStart(node,start); r.setEnd(node,end);
    beginSelection(r);
  }
  // word under the pointer: a word span / vocabulary term, or a plain word (same rules as clicking)
  function wordRangeAt(x,y){
    const target=document.elementFromPoint(x,y);
    const detail=document.getElementById('detail');
    if(!target||!detail||!detail.contains(target)) return null;
    const el=target.closest('.sound-word,.term-link');
    if(el) return rangeOfElementText(el);
    if(typeof window.ttsPlainWordAt==='function'){
      const w=window.ttsPlainWordAt(x,y,target);
      if(w){const r=document.createRange(); r.setStart(w.node,w.start); r.setEnd(w.node,w.end); return r;}
    }
    return null;
  }
  const hoverCapable=()=>!window.matchMedia||window.matchMedia('(hover:hover)').matches;
  let ptr=null, ptrRaf=0;
  function updateHover(){
    ptrRaf=0;
    if(selectedF.stale()) selectedF.clearNow();
    if(hoverF.stale()) hoverF.clearNow();
    if(!ptr||!hoverCapable()){hoverF.hide();return;}
    const r=wordRangeAt(ptr.x,ptr.y);
    if(hoverBlock&&!sameRange(hoverBlock,r)) hoverBlock=null;   // the pointer has left the clicked word
    if(!r){hoverF.hide();return;}
    // the word being read aloud, the selected word and a just-clicked word that is still under the pointer: no hover colour
    if(sameRange(HL.range,r)||sameRange(selectedF.range,r)||sameRange(hoverBlock,r)){hoverF.clearNow();return;}
    hoverF.show(r);
  }
  const queueHover=()=>{ if(!ptrRaf) ptrRaf=requestAnimationFrame(updateHover); };
  document.addEventListener('mousemove',e=>{ptr={x:e.clientX,y:e.clientY};queueHover();},{passive:true});
  document.addEventListener('mouseleave',()=>{ptr=null;queueHover();},{passive:true});
  { const dEl=document.getElementById('detail');   // page content replaced (another topic): drop hover/selection at once
    if(dEl&&typeof MutationObserver==='function') new MutationObserver(()=>{ if(selectedF.stale()) selectedF.clearNow(); if(hoverF.stale()) hoverF.clearNow(); }).observe(dEl,{childList:true}); }
  window.addEventListener('scroll',queueHover,{passive:true,capture:true});
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ selectedF.hide(); hoverF.hide(); } },true);
  // clicking a word span / vocabulary word makes it the selected (blue) word
  document.addEventListener('click',e=>{
    const t=e.target; if(!(t instanceof Element)) return;
    const el=t.closest('.sound-word,.term-link'); if(!el) return;
    if(state!=='idle' && HL.range && HL.hit(e.clientX,e.clientY) && (!scopeEl||scopeEl.contains(t))) return; // that click pauses/resumes instead
    const r=rangeOfElementText(el); if(!r) return;
    beginSelection(r);
  },true);

  // ---------- public controls ----------
  function pauseInternal(){
    if(state!=='playing') return;
    if(est) tick();
    const pos=gapNext||cursor;
    halt(); state='paused';
    if(pos) moveTo(pos.i,pos.wi,true);
  }
  function resume(){
    if(state!=='paused'||!cursor) return;
    playFrom(cursor.i,cursor.wi);
  }
  function toggle(){
    if(state==='playing') pauseInternal();
    else if(state==='paused') resume();
  }
  function stop(){
    halt(); HL.clear();
    state='idle'; items=[]; seg=null; cursor=null; scopeEl=null;
  }
  function start(descs,opts){
    init();
    const list=(descs||[]).filter(d=>d&&d.el&&d.el.isConnected);
    if(!list.length) return false;
    halt(); HL.clear();
    items=list; state='idle';
    scopeEl=(opts&&opts.scope)||list[0].el.closest('#detail')||document.body;
    const first=locate(0,0);
    if(!first){items=[];return false;}
    playFrom(first.i,first.wi);
    return true;
  }

  // Any speech started by other code (a clicked word, a dialogue line ...) interrupts
  // the reader: it pauses at the current word so it can be resumed by clicking it.
  function interrupted(){ if(state==='playing') pauseInternal(); }
  synth.speak=function(u){ interrupted(); attachSelectionEnd(u); return nativeSpeak(u); };
  synth.cancel=function(){ interrupted(); return nativeCancel(); };

  function init(){
    if(inited) return; inited=true;
    document.addEventListener('click',e=>{
      if(state==='idle'||!HL.range) return;
      if(scopeEl && !(e.target instanceof Node && scopeEl.contains(e.target))) return;
      if(!HL.hit(e.clientX,e.clientY)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      toggle();
    },true);
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&state!=='idle'){stop();return;}
      if(/^(Arrow|Page|Home|End| )/.test(e.key)) lastUserScrollAt=performance.now();
    },true);
    const userScroll=()=>{lastUserScrollAt=performance.now();};
    window.addEventListener('wheel',userScroll,{passive:true});
    window.addEventListener('touchmove',userScroll,{passive:true});
    const detail=document.getElementById('detail');
    if(detail&&typeof MutationObserver==='function'){
      observer=new MutationObserver(()=>{
        if(state==='idle') return;
        const d=items[0];
        if(!d||!d.el.isConnected) stop();
      });
      observer.observe(detail,{childList:true});
    }
    watchdog=setInterval(()=>{
      if(state!=='playing'||!seg||!utter) return;
      const idle=performance.now()-Math.max(lastEventAt,seg.created);
      if(idle>Math.max(9000,(seg.expectedMs||0)*2.2+4000)){
        console.warn('Speech seemed to stall; moving on.');
        segmentEnded(session);
      }
    },1000);
  }

  return {
    supported:true,start,toggle,pause:pauseInternal,resume,stop,flashText,
    get state(){return state;},
    get current(){return cursor;}
  };
})();

// ---- What to read when a heading is clicked (same content rules as before, but taken from the live page) ----
const TTS_ITEM_SKIP='.term-tip,.qa-en,.speaking-english,.lesson-vocab-note,.lesson-translation-title,.transcript-toggle,.listening-en,.dialogue-translation';
const TTS_ROOT_EXCLUDE='h1,h2,h3,h4,h5,h6,.lesson-book-heading,.lesson-vocab-note,.back,.lesson-translation-title,.section-title,.speaking-section-title,.mz-kicker,.mz-dek,.mz-pull,.mz-art,.mz-src,.mz-data';
const TTS_NATURAL_SELECTOR='p, li, .cafe-reading-list > div, .lesson-reader p, .story p, .lesson-translation > div:last-child';
const ttsNeutral=el=>({el,voice:'N',pitch:1});
function ttsItemsFromRoot(root,headingSel){
  if(!root) return [];
  const skip=TTS_ITEM_SKIP+','+TTS_ROOT_EXCLUDE;
  const out=[];
  // headings that stay part of the reading (numbered B1 subheadings, and Thema headings when asked for)
  const kept='.b1-reading-subheading'+(headingSel?','+headingSel:'');
  root.querySelectorAll(TTS_NATURAL_SELECTOR+','+kept).forEach(el=>{
    if(el.closest('.lesson-translation-title,.speaking-section')) return;
    const keptHeading=el.matches(kept);
    if(!keptHeading){const ex=el.closest(TTS_ROOT_EXCLUDE); if(ex&&root.contains(ex)) return;}
    if(out.length&&out[out.length-1].el.contains(el)) return;
    // numbered B1 headings ("4. Für Kurse ...") are read without the list number
    out.push({el,voice:'N',pitch:1,skip,skipNumber:el.matches('.b1-reading-subheading')});
  });
  if(!out.length&&!root.matches('.speaking-section')) out.push({el:root,voice:'N',pitch:1,skip});
  return out;
}
function ttsSpeakingSectionItems(section){
  if(!section) return [];
  const out=[];
  [...section.children].filter(el=>!el.matches('.speaking-section-title,.table-wrap,.speaking-table')).forEach(el=>out.push(ttsNeutral(el)));
  section.querySelectorAll('.speaking-table tbody tr').forEach(row=>{
    [...row.querySelectorAll('td')].forEach((cell,col)=>out.push({el:cell,voice:col%2===0?'A':'B',pitch:col%2===0?1.05:.95}));
  });
  return out;
}
function ttsDialogueItems(table){
  const out=[];
  if(!table) return out;
  table.querySelectorAll('tbody tr').forEach(row=>{
    [...row.querySelectorAll('td')].forEach((cell,col)=>out.push({el:cell,voice:col%2===0?'A':'B',pitch:col%2===0?1.06:.96}));
  });
  return out;
}
function ttsSubheadingItems(heading){
  const out=[ttsNeutral(heading)];
  let node=heading.nextElementSibling;
  while(node){
    if(node.matches('h1,h2,h3,h4,h5,h6')) break;
    out.push(ttsNeutral(node));
    // for a subheading, keep the natural first paragraph/list block with it
    if(node.matches('p,.cafe-reading-list')) break;
    node=node.nextElementSibling;
  }
  return out;
}
function ttsThemaSectionItems(heading){
  const level=Number(heading.tagName.slice(1))||2;
  const out=[ttsNeutral(heading)];
  let node=heading.nextElementSibling;
  while(node){
    if((/^H[1-6]$/.test(node.tagName)&&Number(node.tagName.slice(1))<=level)||node.matches('.section-title')) break;
    out.push(ttsNeutral(node));
    node=node.nextElementSibling;
  }
  return out;
}
function ttsRead(items,fallbackEl){
  if(items&&items.length&&TTSReader.start(items)) return true;
  const self=fallbackEl?speechTextFromElement(fallbackEl):'';
  if(self) speak(self);
  return false;
}
function speakTextChunks(textOrRoot){
  if(textOrRoot&&textOrRoot.nodeType===1) return ttsRead(ttsItemsFromRoot(textOrRoot),null);
  const text=speechCleanText(textOrRoot); if(text) speak(text);
}
function speakSpeakingSection(section){ ttsRead(ttsSpeakingSectionItems(section),null); }
function speakThemaMainHeading(heading){
  const root=heading.parentElement&&heading.parentElement.querySelector(':scope > .thema-reader');
  ttsRead(ttsItemsFromRoot(root,'.thema-heading,.thema-subheading'),heading);
}
function speakThemaHeading(heading){ ttsRead(ttsThemaSectionItems(heading),heading); }

function headingContentRoot(heading){
  if(!heading) return null;
  // Magazin: the headline reads the article body under it, nothing else
  // (not the dek, not the pull quote, not the sources at the end).
  if(heading.matches('.mz-head')){
    const article=heading.closest('.mz-article');
    return article?article.querySelector('.mz-text'):null;
  }
  if(heading.matches('.story-heading,.cafe-chapter-heading')){
    let node=heading.nextElementSibling;
    while(node){
      if(node.matches('.story,.lesson-reader,.cafe-reading,.thema-reader')) return node;
      if(node.matches('.lesson-vocab-note')) node=node.nextElementSibling;
      else node=node.nextElementSibling;
    }
    return null;
  }
  if(heading.matches('.speaking-section-title')) return heading.closest('.speaking-section');
  if(heading.matches('.section-title')) return heading.closest('.section');
  if(heading.matches('.dialogue-heading')) return heading.nextElementSibling || heading.parentElement;
  if(heading.matches('.thema-main-heading')) return heading.parentElement?.querySelector(':scope > .thema-reader');
  return heading.nextElementSibling;
}
function speakHeadingContent(heading){
  if(!heading) return;
  if(heading.dataset.speakSelf==='1'){
    const self=speechTextFromElement(heading);
    if(self) speak(self);
    return;
  }
  if(heading.matches('.thema-main-heading')){ speakThemaMainHeading(heading); return; }
  if(heading.matches('.thema-heading,.thema-subheading')){ speakThemaHeading(heading); return; }
  if(heading.matches('.speaking-section-title')){
    speakSpeakingSection(heading.closest('.speaking-section'));
    return;
  }
  if(heading.matches('.dialogue-heading')){
    const table=heading.nextElementSibling?.nextElementSibling?.querySelector('.dialogue-table')
      || heading.parentElement?.querySelector('.dialogue-table');
    if(table){ speakDialogueTable(table); return; }
  }
  if(heading.matches('.cafe-subheading')){
    ttsRead(ttsSubheadingItems(heading),heading);
    return;
  }
  const root=headingContentRoot(heading);
  if(!root){ ttsRead([],heading); return; }
  if(root.classList&&root.classList.contains('speaking-section')){ speakSpeakingSection(root); return; }
  ttsRead(ttsItemsFromRoot(root),heading);
}
function speakDialogueLine(target){
  if(!target) return false;
  if(target.closest('.term-link,.sound-word,.speakable,.speaker,button,a,input,textarea,select')) return false;
  const cell=target.closest('.dialogue-table td');
  if(!cell) return false;
  const row=cell.closest('tr');
  if(!row) return false;
  const cells=[...row.querySelectorAll('td')];
  const col=cells.indexOf(cell);
  if(col<0) return false;
  const text=speechTextFromElement(cell);
  if(!text) return false;
  speakWithRole(text,col===0?'A':'B');
  return true;
}
function speakSpeakingLine(target){
  if(!target) return false;
  if(target.closest('.term-link,.sound-word,.speakable,.speaker,button,a,input,textarea,select')) return false;
  const cell=target.closest('.speaking-section td');
  if(!cell) return false;
  const row=cell.closest('tr');
  if(!row) return false;
  const cells=[...row.querySelectorAll('td')];
  const col=cells.indexOf(cell);
  if(col<0) return false;
  const text=speechTextFromElement(cell);
  if(!text) return false;
  speakWithRole(text,col%2===0?'A':'B');
  return true;
}

function installThemaHeadingSpeech(){
  const detail=document.getElementById('detail');
  if(!detail || detail.dataset.themaHeadingSpeech==='1') return;
  detail.dataset.themaHeadingSpeech='1';

  const headingSelector=[
    '.story-heading','.cafe-chapter-heading','.cafe-subheading','.dialogue-heading','.speaking-section-title',
    '.section-title','.thema-main-heading','.thema-heading','.thema-subheading','.mz-head'
  ].join(',');

  detail.addEventListener('click',event=>{
    const target=event.target instanceof Element ? event.target : null;
    if(!target) return;

    // Vocabulary/term clicks always have priority over any clickable heading
    // that contains the term (for example Elvis subheadings).
    if(target.closest('.term-link')) return;

    const heading=target.closest(headingSelector);
    if(heading && detail.contains(heading)){
      event.preventDefault();
      event.stopImmediatePropagation();
      speakHeadingContent(heading);
      return;
    }
    if(speakDialogueLine(target)){
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if(speakSpeakingLine(target)){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },true);

  detail.addEventListener('keydown',event=>{
    if(event.key!=='Enter' && event.key!==' ') return;
    const target=event.target instanceof Element ? event.target : null;
    if(!target) return;
    if(target.closest('.term-link')) return;
    const heading=target.closest(headingSelector);
    if(heading && detail.contains(heading)){
      event.preventDefault();
      event.stopImmediatePropagation();
      speakHeadingContent(heading);
    }
  },true);
}

function speakElvisHeadingContext(target, fallback=''){
  const heading=target && target.closest ? target.closest('.cafe-subheading') : null;
  if(!heading){ speak(fallback || ''); return; }
  const readableText=el=>{
    const clone=el.cloneNode(true);
    clone.querySelectorAll?.('.term-tip').forEach(n=>n.remove());
    return (clone.innerText || clone.textContent || '').replace(/\s+/g,' ').trim();
  };
  const parts=[];
  const headingText=readableText(heading);
  if(headingText) parts.push(headingText);
  let node=heading.nextElementSibling;
  while(node){
    if(node.matches && node.matches('h1,h2,h3,h4,h5,h6')) break;
    const text=readableText(node);
    if(text){
      parts.push(text);
      if(node.matches && node.matches('p')) break;
    }
    node=node.nextElementSibling;
  }
  speak(parts.join(' ') || fallback || headingText);
}

