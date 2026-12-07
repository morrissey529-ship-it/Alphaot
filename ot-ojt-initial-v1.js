/* Shared OJT / Initial-date admin editor. No rotation logic client-side.
   Actual authorization, revision checks, history and order safety are
   enforced by the four crew-specific Supabase RPCs. */
(function(){
  'use strict';
  const dialog=document.getElementById('initialDateDlg');
  const input=document.getElementById('initialDateInput');
  const label=document.getElementById('initialDateOfficer');
  const error=document.getElementById('initialDateFeedback');
  const save=document.getElementById('initialDateSaveBtn');
  if(!dialog||!input||!label||!error||!save)return;
  let selectedId=null;
  function currentOfficer(){
    return typeof officers!=='undefined'&&Array.isArray(officers)
      ?officers.find(officer=>officer.id===selectedId):null;
  }
  function initialEligible(officer){
    return officer&&officer.baseline_event_type==='Initial'
      &&officer.status!=='OJT';
  }
  function reset(){selectedId=null;error.textContent='';save.disabled=false;}
  dialog.addEventListener('close',reset);
  window.openInitialDateEditor=function(id){
    if(typeof role==='undefined'||role!=='admin'){
      if(typeof toast==='function')toast('Admin sign-in required');
      return;
    }
    const officer=Array.isArray(officers)?officers.find(o=>o.id===id):null;
    if(!initialEligible(officer)){
      if(typeof toast==='function')toast('Initial date not available for this officer');
      return;
    }
    selectedId=id;
    label.textContent=officer.name+' — first Active date on the OT list';
    input.value=officer.initial_date||officer.display_event_date||'';
    input.max=typeof today==='function'?today():'';
    error.textContent='';
    save.disabled=false;
    dialog.showModal();
  };
  window.saveOfficerInitialDate=async function(){
    if(typeof role==='undefined'||role!=='admin')return;
    const officer=currentOfficer(),day=input.value;
    if(!initialEligible(officer)||!day){
      error.textContent='Select a valid officer and Initial date.';
      return;
    }
    const todayISO=typeof today==='function'?today():new Date().toISOString().slice(0,10);
    if(day<'2000-01-01'||day>todayISO){
      error.textContent='Initial date must be today or an earlier valid date.';
      return;
    }
    if(!navigator.onLine){error.textContent='Connect to the internet to save this change.';return;}
    if(typeof OT_CREW!=='string'||!['alpha','bravo','charlie','delta'].includes(OT_CREW)){
      error.textContent='Crew identifier is unavailable.';return;
    }
    if(!confirm('Change '+officer.name+'\u2019s Initial OT-list date to '+day+'?\n\nThis corrects the Initial date only. Existing OT and IE/AS order will not move.'))return;
    save.disabled=true;error.textContent='Saving Initial date…';
    try{
      const revision=officers[0]?.revision;
      const result=await api('/rest/v1/rpc/'+OT_CREW+'_set_initial_date_auth',{
        method:'POST',
        body:JSON.stringify({
          p_officer_id:selectedId,
          p_initial_date:day,
          p_expected_revision:revision==null?null:Number(revision)
        })
      });
      if(!result?.ok||result.rotation_unchanged!==true)throw Error('Initial date was not confirmed');
      const committedId=selectedId;
      dialog.close();
      await loadAll();
      if(typeof window.otPhase2ConfirmSave==='function'){
        window.otPhase2ConfirmSave(committedId,'Initial OT date corrected to '+day);
      }else if(typeof toast==='function')toast('Initial OT date saved');
    }catch(e){
      error.textContent=e?.message||'Unable to save Initial date';
      save.disabled=false;
    }
  };
})();
