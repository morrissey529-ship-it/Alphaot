/* Braidwood Security Overtime Phase 2 — crew-local usability only.
   Read-only block label, saved-list timestamp and save feedback.
   Does not write to Supabase, reorder officers, alter eligibility, or change dates. */
(function(){
  'use strict';
  if(document.getElementById('otPhase2Panel'))return;
  const roster=document.getElementById('list');
  const loading=document.getElementById('rosterLoadState');
  const heading=roster?.parentElement?.querySelector('.section');
  if(!roster||!loading||!heading)return;
  const panel=document.createElement('section');
  panel.id='otPhase2Panel';
  panel.className='ot-phase2-panel';
  panel.setAttribute('aria-label','Overtime block and list freshness');
  panel.innerHTML=
    '<div class="ot-phase2-block"><span class="ot-phase2-kicker">NEXT OT BLOCK</span>'+
      '<strong id="otPhase2BlockDate">Checking crew schedule…</strong>'+
      '<span class="ot-phase2-detail">Rotation eligibility is calculated for this block</span></div>'+
    '<div class="ot-phase2-freshness" id="otPhase2Freshness" role="status" aria-live="polite">'+
      '<span class="ot-phase2-dot" aria-hidden="true"></span>'+
      '<span id="otPhase2FreshnessText">Checking live list…</span></div>';
  heading.insertAdjacentElement('afterend',panel);
  const feedback=document.createElement('div');
  feedback.id='otPhase2SaveFeedback';
  feedback.className='ot-phase2-save-feedback';
  feedback.setAttribute('role','status');
  feedback.setAttribute('aria-live','polite');
  feedback.hidden=true;
  panel.insertAdjacentElement('afterend',feedback);

  const dateNode=document.getElementById('otPhase2BlockDate');
  const freshnessNode=document.getElementById('otPhase2Freshness');
  const freshnessText=document.getElementById('otPhase2FreshnessText');
  let lastLoaded=null;
  let loadState='loading';
  let lastBlock='';

  function chicagoTime(date){
    return new Intl.DateTimeFormat('en-US',{
      timeZone:'America/Chicago',hour:'numeric',minute:'2-digit'
    }).format(date)+' CT';
  }
  function printDate(iso,showYear){
    return new Intl.DateTimeFormat('en-US',{
      timeZone:'UTC',weekday:'short',month:'short',day:'numeric',
      ...(showYear?{year:'numeric'}:{})
    }).format(new Date(iso+'T12:00:00Z'));
  }
  function setBlock(){
    try{
      if(typeof getOTTargetDate!=='function'||
         typeof otShiftISO!=='function'||typeof alphaWorks!=='function')return;
      const target=getOTTargetDate();
      if(!/^\d{4}-\d{2}-\d{2}$/.test(target))return;
      let start=target,end=target;
      // The target day is already chosen by the existing crew-specific rules.
      // The display merely finds adjoining days in that same off-shift block.
      for(let i=0;i<3;i++){
        const previous=otShiftISO(start,-1);
        if(alphaWorks(previous))break;
        start=previous;
      }
      for(let i=0;i<3;i++){
        const next=otShiftISO(end,1);
        if(alphaWorks(next))break;
        end=next;
      }
      const key=start+'/'+end;
      if(key===lastBlock)return;
      lastBlock=key;
      dateNode.textContent=start===end
        ?printDate(start,true)
        :printDate(start,false)+' – '+printDate(end,true);
    }catch(error){
      dateNode.textContent='Crew schedule unavailable';
    }
  }
  function setFreshness(state){
    loadState=state;
    if(!navigator.onLine){
      freshnessNode.dataset.state='offline';
      freshnessText.textContent=lastLoaded
        ?'Device offline · Last loaded '+chicagoTime(lastLoaded)
        :'Device offline · Live list not loaded';
    }else if(state==='error'){
      freshnessNode.dataset.state='error';
      freshnessText.textContent=lastLoaded
        ?'Refresh failed · Last loaded '+chicagoTime(lastLoaded)
        :'Could not load live list · Tap Refresh';
    }else if(state==='loading'){
      freshnessNode.dataset.state='loading';
      freshnessText.textContent=lastLoaded
        ?'Refreshing · Last loaded '+chicagoTime(lastLoaded)
        :'Connecting to live list…';
    }else if(lastLoaded){
      freshnessNode.dataset.state='ready';
      freshnessText.textContent='Live list loaded · '+chicagoTime(lastLoaded);
    }else{
      freshnessNode.dataset.state='loading';
      freshnessText.textContent='Waiting for live list';
    }
  }
  setBlock();
  if(typeof rosterLoadingState==='function'){
    const previousState=rosterLoadingState;
    rosterLoadingState=function(state){
      const result=previousState.apply(this,arguments);
      if(state==='ready')lastLoaded=new Date();
      setFreshness(state);
      setBlock();
      return result;
    };
  }
  if(typeof loadAll==='function'){
    const previousLoad=loadAll;
    loadAll=async function(){
      if(!rosterRequest&&!reorderBusy&&!drag&&!(arguments[0]===true&&!window.braidwoodQuietRefresh.canRefresh()))setFreshness('loading');
      return await previousLoad.apply(this,arguments);
    };
  }
  if(loading.dataset.state==='ready'&&Array.isArray(officers)&&officers.length){
    lastLoaded=new Date();setFreshness('ready');
  }else{
    setFreshness(loading.dataset.state==='error'?'error':'loading');
  }
  window.addEventListener('online',()=>setFreshness(loadState));
  window.addEventListener('offline',()=>setFreshness(loadState));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){setBlock();setFreshness(loadState);}});
  setInterval(()=>{if(!document.hidden){setBlock();setFreshness(loadState);}},60000);

  // Called ONLY after a successful write and attempted fresh roster read.
  window.otPhase2ConfirmSave=function(officerId,actionSummary){
    const officer=Array.isArray(officers)?officers.find(o=>o.id===officerId):null;
    const card=document.getElementById('c-'+officerId);
    const raw=card?.querySelector('.main > .num')?.textContent.trim()||'';
    let position='';
    if(loadState==='ready'&&navigator.onLine){
      position=/^\d+$/.test(raw)
        ?' · Eligible OT position #'+raw
        :' · No eligible OT number currently displayed';
    }else{
      position=' · Position not verified (refresh the live list)';
    }
    const message='Saved: '+(officer?.name||'Officer')+' — '+actionSummary+position;
    feedback.textContent=message;
    feedback.hidden=false;
    feedback.dataset.state=(loadState==='ready'&&navigator.onLine)?'saved':'verify';
    if(typeof toast==='function')toast('Saved · '+(officer?.name||'Officer'));
  };
})();