/* Lightweight, read-only visual motion. The roster, dates, eligibility and refresh
   remain owned by the existing app. No polling, network requests, or global refresh. */
(function(){
 'use strict';
 if(document.getElementById('bwMotionAmbient'))return;
 const doc=document,root=doc.documentElement,body=doc.body;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const canMove=()=>!doc.hidden&&!reduced.matches;
 const visible=el=>!!el&&el.getClientRects().length>0&&el.getBoundingClientRect().bottom>0&&el.getBoundingClientRect().top<innerHeight;
 const enabled=typeof Element.prototype.animate==='function';
 const moving=new Set();
 function animate(el,frames,options){
  if(!enabled||!canMove()||!visible(el))return null;
  try{const a=el.animate(frames,options);moving.add(a);a.finished.then(()=>moving.delete(a),()=>moving.delete(a));return a}catch(_){return null}
 }
 const ambient=doc.createElement('div');ambient.id='bwMotionAmbient';ambient.setAttribute('aria-hidden','true');
 for(let i=0;i<8;i++){
  const dot=doc.createElement('span');dot.className='bw-motion-spark';
  dot.style.cssText='--bwm-x:'+(i%2?96+(i%3)*1.2:1+(i%3)*1.4)+'%;--bwm-y:'+(12+i*10.7)+'%;--bwm-t:'+(13+(i%4)*3)+'s;--bwm-delay:'+(-i*2.8)+'s';
  ambient.append(dot);
 }
 for(let i=0;i<2;i++){const burst=doc.createElement('span');burst.className='bw-motion-burst';ambient.append(burst)}
 body.append(ambient);
 const headings=doc.querySelectorAll('.app>header .head,.container .site-head,.wrap .hero,.topbar');
 for(const el of headings){if(getComputedStyle(el).position==='static')continue;const span=doc.createElement('span');span.className='bw-motion-heading-sheen';span.setAttribute('aria-hidden','true');el.append(span)}
 const tracked=new Set();
 const io=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const ent of entries){const rail=ent.target.querySelector(':scope > .bw-motion-rail');if(rail)rail.dataset.bwmVisible=String(ent.isIntersecting&&canMove())}
 },{rootMargin:'0px',threshold:.025}):null;
 function removeRail(card){const rail=card.querySelector(':scope > .bw-motion-rail');rail?.remove();if(tracked.delete(card))io?.unobserve(card)}
 function railFor(card,eligible){
  if(!eligible||reduced.matches||!io){removeRail(card);return}
  let rail=card.querySelector(':scope > .bw-motion-rail');
  if(!rail){rail=doc.createElement('span');rail.className='bw-motion-rail';rail.setAttribute('aria-hidden','true');rail.dataset.bwmVisible=String(visible(card)&&canMove());const seed=Array.from(card.id||card.dataset.officerId||'').reduce((sum,ch)=>sum+ch.charCodeAt(0),0);rail.style.animationDelay='-'+((Date.now()/1000+seed*.37)%10).toFixed(2)+'s';card.append(rail)}
  if(!tracked.has(card)){tracked.add(card);io.observe(card)}
 }
 const filterOff='grayscale(.9) brightness(.82)',filterOn='grayscale(0) brightness(1)';
 const rosterDefs=[
  {root:doc.getElementById('list'),selector:'.card[id^="c-"]',rank:'.main > .num',off:'off',key:e=>e.id},
  {root:doc.getElementById('ieasCards'),selector:'.ieas-card[data-officer-id]',rank:'.ieas-number',off:'ieas-number-off',key:e=>e.dataset.officerId},
  {root:doc.getElementById('record'),selector:'.card',rank:null,key:()=> 'power'}
 ].filter(x=>x.root);
 const state=new Map();
 const text=(el,selector)=>Array.from(el.querySelectorAll(selector)).map(x=>x.textContent.trim().replace(/\s+/g,' ')).join('|');
 function fingerprint(card,def){
  if(!def.rank)return text(card,'#officerStatus,#callNumber,#latestEvent,#recentList');
  return text(card,def.off==='off'?'.nameRow,.main .meta,.main .scheduled,.activityLine,.alpha-call-number,.day-trade-note':'.ieas-name-line,.ieas-badge,.ieas-last,.ieas-call');
 }
 function feedback(card){
  if(!visible(card)||!canMove())return;
  const old=card.querySelector(':scope > .bw-motion-feedback');old?.remove();
  const glow=doc.createElement('span');glow.className='bw-motion-feedback';glow.setAttribute('aria-hidden','true');card.append(glow);
  const a=animate(glow,[{opacity:0},{opacity:.84,offset:.23},{opacity:0}],{duration:950,easing:'ease-out'});
  if(a)a.finished.then(()=>glow.remove(),()=>glow.remove());else glow.remove();
 }
 function reconcile(def,quiet=false){
  const box=def.root,previous=state.get(def),next=new Map(),cards=Array.from(box.querySelectorAll(def.selector));
  const boxRect=box.getBoundingClientRect(),shown=!!box.getClientRects().length;
  const order=cards.map(def.key);
  const oldOrder=previous?.order||[];
  const reordered=oldOrder.length>0&&order.join('|')!==oldOrder.join('|');
  const busy=!!doc.querySelector('.card.dragging,.card.open,dialog[open],.ieas-move-entry:not([hidden])');
  for(let index=0;index<cards.length;index++){
   const el=cards[index],key=def.key(el),rank=def.rank?el.querySelector(def.rank):null,eligible=!!rank&&!rank.classList.contains(def.off)&&/^\d+$/.test(rank.textContent.trim());
   const before=previous?.rows.get(key),rect=el.getBoundingClientRect(),top=shown?rect.top-boxRect.top:null,fp=fingerprint(el,def);
   next.set(key,{index,top,eligible,fp});
   railFor(el,eligible);
   if(quiet||!previous||!shown||busy||!canMove()||!visible(el)||!before)continue;
   if(def.rank&&before.eligible!==eligible){
    animate(el,[{filter:before.eligible?filterOn:filterOff},{filter:eligible?filterOn:filterOff}],{duration:350,easing:'ease-in-out'});
   }
   if(reordered&&before.index!==index&&before.top!==null&&top!==null){
    const dy=before.top-top;
    if(Math.abs(dy)>2&&Math.abs(dy)<350)animate(el,[{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:300,easing:'cubic-bezier(.22,.75,.25,1)'});
    else if(Math.abs(dy)>=350)animate(el,[{opacity:.65},{opacity:1}],{duration:220,easing:'ease-out'});
   }
   if(before.fp&&fp&&before.fp!==fp)feedback(el);
  }
  for(const card of tracked){if(!card.isConnected){io?.unobserve(card);tracked.delete(card)}}
  // Initial empty loading states are not genuine roster changes.
  if(cards.length||previous)state.set(def,{rows:next,order});
 }
 let rosterFrame=0;const dirty=new Set();
 function scheduleRoster(def){dirty.add(def);if(rosterFrame)return;rosterFrame=requestAnimationFrame(()=>{rosterFrame=0;for(const d of dirty)reconcile(d);dirty.clear()})}
 function meaningful(records){
  return records.some(r=>{
   if(r.type==='attributes')return r.target.matches?.('.num,.ieas-number');
   if(r.target.closest?.('.bw-motion-rail,.bw-motion-feedback'))return false;
   if(r.type==='characterData')return !r.target.parentElement?.closest('.bw-motion-rail,.bw-motion-feedback');
   return [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType!==1||!n.matches('.bw-motion-rail,.bw-motion-feedback'));
  });
 }
 for(const def of rosterDefs){
  reconcile(def,true);
  new MutationObserver(records=>{if(meaningful(records))scheduleRoster(def)}).observe(def.root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});
 }
 /* A brief numeric roll. Real DOM values remain authoritative for every feature and assistive technology. */
 const totals=doc.querySelector('.infoHub .stats');
 const totalValues=new Map(),rolls=new Map();let tallyFrame=0,tallyReady=false;
 function clearRoll(b){const r=rolls.get(b);if(r){cancelAnimationFrame(r);rolls.delete(b)}b.removeAttribute('data-bwm-count');b.style.removeProperty('--bwm-count-ink')}
 function roll(b,old,next){
  clearRoll(b);if(!canMove()||!visible(b)||old===next)return;
  const ink=getComputedStyle(b).color,started=performance.now();
  b.style.setProperty('--bwm-count-ink',ink);b.dataset.bwmCount=String(old);
  const tick=now=>{
   if(!canMove()||!b.isConnected){clearRoll(b);return}
   const t=Math.min(1,(now-started)/310);
   b.dataset.bwmCount=String(Math.round(old+(next-old)*(1-Math.pow(1-t,3))));
   if(t<1)rolls.set(b,requestAnimationFrame(tick));else clearRoll(b);
  };
  rolls.set(b,requestAnimationFrame(tick));
 }
 function tally(){
  const ready=doc.getElementById('rosterLoadState')?.dataset.state==='ready';
  for(const b of totals?.querySelectorAll('.stat b[id]')||[]){
   const k=b.id,n=Number(b.textContent.trim()),old=totalValues.get(k);if(!Number.isFinite(n))continue;
   if(ready&&tallyReady&&Number.isFinite(old)&&old!==n)roll(b,old,n);
   totalValues.set(k,n);
  }
  if(ready)tallyReady=true;
 }
 function scheduleTally(){if(tallyFrame)return;tallyFrame=requestAnimationFrame(()=>{tallyFrame=0;tally()})}
 if(totals){tally();new MutationObserver(scheduleTally).observe(totals,{childList:true,characterData:true,subtree:true});const load=doc.getElementById('rosterLoadState');if(load)new MutationObserver(scheduleTally).observe(load,{attributes:true,attributeFilter:['data-state']})}
 /* Select a tab without changing scroll or app selection; animate each real selection once. */
 const tabs=Array.from(doc.querySelectorAll('.alpha-tabs [role="tab"]'));
 let lastTab=tabs.find(t=>t.getAttribute('aria-selected')==='true')?.id;
 const statsPanel=doc.getElementById('alphaStatsPanel');
 const chartRoots=['alphaStatsSpotsChart','alphaStatsAverageChart','alphaWorkedPodium'].map(id=>doc.getElementById(id)).filter(Boolean);
 const chartStamps=new Map();
 function stamp(el){return Array.from(el.querySelectorAll('[aria-label]')).map(x=>x.getAttribute('aria-label')).join('|')+'|'+el.textContent.trim().replace(/\s+/g,' ')}
 function animateChart(el,force=false){
  const s=stamp(el),old=chartStamps.get(el);chartStamps.set(el,s);
  if(!canMove()||!visible(el)||(!force&&old===s))return;
  for(const bar of el.querySelectorAll('.otstats-bar-fill'))animate(bar,[{transform:'scaleY(.12)',opacity:.6},{transform:'scaleY(1)',opacity:1}],{duration:420,easing:'cubic-bezier(.22,.72,.25,1)'});
  for(const line of el.querySelectorAll('.otstats-line-svg'))animate(line,[{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:350,easing:'ease-out'});
  for(const person of el.querySelectorAll('.otworked-place'))animate(person,[{opacity:.55,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:370,easing:'ease-out'});
 }
 let tabFrame=0;
 function selectedTab(){
  if(tabFrame)return;tabFrame=requestAnimationFrame(()=>{
   tabFrame=0;const tab=tabs.find(t=>t.getAttribute('aria-selected')==='true');
   if(!tab||tab.id===lastTab)return;lastTab=tab.id;
   const panel=doc.getElementById(tab.getAttribute('aria-controls')||'')||doc.getElementById(tab.id.replace(/Tab$/,'Panel'));
   if(panel)animate(panel,[{opacity:.72,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
   for(const def of rosterDefs)reconcile(def,true);
   if(panel===statsPanel)for(const c of chartRoots)animateChart(c,true);
  });
 }
 if(tabs.length){const watcher=new MutationObserver(selectedTab);for(const tab of tabs)watcher.observe(tab,{attributes:true,attributeFilter:['aria-selected']})}
 for(const c of chartRoots){chartStamps.set(c,stamp(c));let frame=0;new MutationObserver(()=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;animateChart(c)})}).observe(c,{childList:true,characterData:true,subtree:true})}
 function visibility(){
  root.toggleAttribute('data-bwm-paused',!canMove());
  if(!canMove()){for(const a of moving)a.cancel();for(const b of [...rolls.keys()])clearRoll(b);for(const c of tracked){const rail=c.querySelector(':scope > .bw-motion-rail');if(rail)rail.dataset.bwmVisible='false'}}
  else {for(const c of tracked){const rail=c.querySelector(':scope > .bw-motion-rail');if(rail)rail.dataset.bwmVisible=String(visible(c))}}
  for(const def of rosterDefs)reconcile(def,true);
 }
 doc.addEventListener('visibilitychange',visibility);
 if(typeof reduced.addEventListener==='function')reduced.addEventListener('change',visibility);
 window.addEventListener('resize',()=>{for(const def of rosterDefs)reconcile(def,true)},{passive:true});
 visibility();
})();