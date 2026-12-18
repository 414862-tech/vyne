/* ============================================================
   VYNE GLASS — klik-animatie (veert op en zakt terug) + pagina-in
   ============================================================ */
(function(){
  'use strict';
  var SEL = 'button, .btn, .nav-item, .icon-btn, .game-card, .deck, .arcade-chip, .thread, [data-page], [data-game], [data-vq-nav], [data-duel-kind], .mobile-nav button';

  function pop(el){
    if(!el || el.disabled) return;
    el.classList.remove('vyne-pop');
    void el.offsetWidth;
    el.classList.add('vyne-pop');
    clearTimeout(el.__vqPopT);
    el.__vqPopT = setTimeout(function(){ el.classList.remove('vyne-pop'); }, 480);
  }

  document.addEventListener('pointerdown', function(e){
    var t = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if(t) pop(t);
  }, true);

  document.addEventListener('keydown', function(e){
    if(e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if(t) pop(t);
  }, true);

  function ready(){
    var content = document.getElementById('content');
    if(!content) return;
    var mo = new MutationObserver(function(){
      content.classList.remove('vyne-page-in');
      void content.offsetWidth;
      content.classList.add('vyne-page-in');
    });
    mo.observe(content, { childList: true });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
