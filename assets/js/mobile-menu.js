/* ==========================================================================
   One mobile subtopic menu logic for Thema, Vokabular and Pattern
   --------------------------------------------------------------------------
   Loaded last on all three pages, so it replaces any page-local copy:
     * the menu starts closed on phones / small tablets (< 900px),
     * choosing a subtopic closes it,
     * rotating the device or crossing the breakpoint re-applies the rule,
     * the full-width close bar, a tap on the backdrop and Esc all close it.

   The design lives in assets/css/mobile-menu.css.
   ========================================================================== */
(function(){
  'use strict';
  var MQ=window.matchMedia?window.matchMedia('(max-width:900px)'):{matches:false};

  function shell(){ return document.querySelector('.topic-shell'); }

  function toggleMobileTopics(open){
    var s=shell();
    if(!s) return;
    s.classList.toggle('mobile-topics-collapsed',!open);
    var pill=document.querySelector('.mobile-topic-pill');
    if(pill) pill.setAttribute('aria-expanded',String(!!open));
  }

  window.toggleMobileTopics=toggleMobileTopics;

  function applyStacked(){
    // stacked layout: closed by default (a sidebar has nothing to collapse)
    toggleMobileTopics(!MQ.matches);
  }

  function isOpen(){
    var s=shell();
    return !!s && !s.classList.contains('mobile-topics-collapsed');
  }

  function init(){
    applyStacked();

    // choosing a subtopic closes the sheet (one rule for every page and list)
    document.addEventListener('click',function(e){
      if(!MQ.matches || !isOpen()) return;
      var t=e.target;
      if(!t || !t.closest) return;
      if(t.closest('.topic-btn,.a2-nav-card')){ toggleMobileTopics(false); return; }
      if(t===shell()) toggleMobileTopics(false);          // tap on the backdrop
    },true);

    document.addEventListener('keydown',function(e){
      if(e.key==='Escape' && MQ.matches && isOpen()) toggleMobileTopics(false);
    });

    // the media query change fires after the new layout is in place, so rotation
    // and breakpoint crossing always re-apply the right state
    if(MQ.addEventListener) MQ.addEventListener('change',applyStacked);
    else if(MQ.addListener) MQ.addListener(applyStacked);
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
  else init();
})();
