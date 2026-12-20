/* Braidwood: background refreshes must never interrupt active interaction. */
(function(){
 'use strict';
 let lastInteraction=0;
 const touch=()=>{lastInteraction=Date.now()};
 for(const event of ['scroll','pointerdown','touchstart','keydown','wheel'])window.addEventListener(event,touch,{passive:true,capture:true});
 function editing(){
   return !!document.querySelector('.card.open,.ieas-entry:not([hidden]),.ieas-move-entry:not([hidden]),dialog[open],#signInModal:not([hidden])')||
     !!document.activeElement?.matches?.('input,select,textarea,[contenteditable="true"]');
 }
 function canRefresh(){return !document.hidden&&!editing()&&Date.now()-lastInteraction>1500}
 function preserveScroll(fn){
   const x=window.scrollX,y=window.scrollY;
   const point=document.elementFromPoint(Math.min(innerWidth-1,Math.max(0,innerWidth/2)),Math.min(innerHeight-1,Math.max(0,innerHeight/3)));
   const anchor=point?.closest?.('[id^="c-"],.ieas-card[data-officer-id],details[data-ot-month],details[data-training-month],.alpha-training-card[data-training-roster]');
   const before=anchor?.getBoundingClientRect().top;
   const selector=anchor?.id?'#'+CSS.escape(anchor.id):anchor?.dataset.officerId?'.ieas-card[data-officer-id="'+CSS.escape(anchor.dataset.officerId)+'"]':anchor?.dataset.otMonth?'details[data-ot-month="'+CSS.escape(anchor.dataset.otMonth)+'"]':anchor?.dataset.trainingMonth?'details[data-training-month="'+CSS.escape(anchor.dataset.trainingMonth)+'"]':anchor?.dataset.trainingRoster?'[data-training-roster="'+CSS.escape(anchor.dataset.trainingRoster)+'"]':null;
   const result=fn();
   const after=selector?document.querySelector(selector):null;
   if(after&&Number.isFinite(before)){
     const delta=after.getBoundingClientRect().top-before;
     if(Math.abs(delta)>1)window.scrollBy({top:delta,left:0,behavior:'instant'});
   }else if(window.scrollY!==y||window.scrollX!==x)window.scrollTo({top:y,left:x,behavior:'instant'});
   return result;
 }
 function offerUpdate(){
   if(document.getElementById('braidwoodUpdateApp'))return;
   const nav=document.querySelector('nav.tools,.tools');
   if(!nav)return;
   const button=document.createElement('button');
   button.id='braidwoodUpdateApp';button.type='button';button.className='dark';button.textContent='Update App';
   button.addEventListener('click',()=>{
     if(editing()){if(typeof toast==='function')toast('Finish or cancel your current edit before updating.');return}
     try{sessionStorage.setItem('braidwoodUpdateView:'+location.pathname,JSON.stringify({tab:document.querySelector('[role="tab"][aria-selected="true"]')?.id,y:window.scrollY}))}catch{}
     location.reload();
   });
   nav.append(button);
 }
 function restoreView(){
   let saved;
   try{const key='braidwoodUpdateView:'+location.pathname;saved=JSON.parse(sessionStorage.getItem(key)||'null');sessionStorage.removeItem(key)}catch{}
   if(!saved)return;
   if(saved.tab)document.getElementById(saved.tab)?.click();
   requestAnimationFrame(()=>window.scrollTo({top:Number(saved.y)||0,behavior:'instant'}));
 }
 window.braidwoodQuietRefresh={editing,canRefresh,preserveScroll,offerUpdate,restoreView};
})();
