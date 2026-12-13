let level='welcome', current=0, instructionSection='how';
const $=s=>document.querySelector(s);
function focusDetail(){const el=document.getElementById('detail');if(!el)return;el.querySelectorAll('.story-heading,.cafe-chapter-heading,.dialogue-heading,.speaking-section-title,.thema-main-heading,.thema-heading,.thema-subheading,.mz-head').forEach(h=>{if(!h.hasAttribute('tabindex'))h.setAttribute('tabindex','0');});requestAnimationFrame(()=>{try{el.focus({preventScroll:true});}catch(_e){el.focus();}});}
function esc(s){return String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
// Text-to-speech helper: heading = whole story/dialogue, term = only the clicked word/phrase.
const themeToggle=document.getElementById('themeToggle');
function applyTheme(light){document.body.classList.toggle('light',light);themeToggle.textContent=light?'☾ Dunkel':'☀︎ Hell';localStorage.setItem('thema-theme',light?'light':'dark');}
const savedTheme=localStorage.getItem('thema-theme');applyTheme(savedTheme==='light');themeToggle.addEventListener('click',()=>applyTheme(!document.body.classList.contains('light')));
