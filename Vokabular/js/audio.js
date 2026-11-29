/* Word-level audio buttons and keyboard access. */
(function(){
  const detail=document.getElementById('detail');
  const selector='table:not(.question-reference-table):not(.adj-reference-table):not(.komposita-build-table) tbody tr';
  function enhance(){
    detail.querySelectorAll(selector).forEach(row=>{
      const cell=row.querySelector('td:first-child');
      const audio=row.querySelector('button[data-word]');
      if(!cell||!audio||cell.querySelector('button')||cell.querySelector('[data-word]'))return;
      const button=document.createElement('button');
      button.type='button';button.className='vocabulary-word-button';
      button.dataset.word=audio.dataset.word;
      button.setAttribute('aria-label','Listen: '+audio.dataset.word);
      while(cell.firstChild)button.appendChild(cell.firstChild);
      cell.appendChild(button);
    });
    detail.querySelectorAll('.speakable[data-word]').forEach(el=>{
      el.setAttribute('role','button');el.tabIndex=0;
      el.setAttribute('aria-label','Listen: '+el.dataset.word);
    });
    detail.querySelectorAll('button[data-word],button[data-sentence],.practice-detail-audio').forEach(el=>{
      if(!el.hasAttribute('aria-label'))el.setAttribute('aria-label','Listen: '+(el.dataset.word||el.dataset.sentence||'word and example'));
    });
    document.querySelectorAll('.pill,.topic-btn').forEach(el=>el.setAttribute('aria-pressed',String(el.classList.contains('active'))));
  }
  detail.addEventListener('click',event=>{
    const button=event.target.closest('.vocabulary-word-button');
    if(button){playGerman(button.dataset.word);return;}
    const question=event.target.closest('.question-reference-table button[data-sentence]');
    if(question)playGerman(question.dataset.sentence);
  });
  detail.addEventListener('keydown',event=>{
    const term=event.target.closest('.speakable[data-word]');
    if(term&&['Enter',' '].includes(event.key)){event.preventDefault();term.click();}
  });
  enhance();
  new MutationObserver(enhance).observe(document.querySelector('.topic-shell'),{subtree:true,childList:true});
  document.addEventListener('click',event=>{if(event.target.closest('.pill,.topic-btn'))queueMicrotask(enhance);});
})();
