/* Future exact-date leave scheduling (Alpha / Bravo / Charlie / Delta).
   All bookings are separate from officer statuses and OT / IEAS rotation events.
   The database checks exact assignment dates. */
(function(){
  'use strict';
  const LEAVE_TYPES=['Bonding','Jury Duty','Military','Bereavement'];
  if(typeof OT_CREW!=='string'||!['alpha','bravo','charlie','delta'].includes(OT_CREW))return;
  if(typeof render!=='function'||typeof chg!=='function'||typeof apply!=='function')return;
  const selections=new Map();
  const isLeave=action=>LEAVE_TYPES.includes(action);
  const signedIn=()=>role==='admin'||role==='editor';
  const getOfficer=id=>Array.isArray(officers)?officers.find(x=>x.id===id):null;
  const safe=text=>typeof esc==='function'?esc(text):String(text);
  const maxDay=()=>typeof otShiftISO==='function'?otShiftISO(today(),365):today();
  function selectedFor(id,type){
    const current=selections.get(id);
    if(current?.type===type)return current.days;
    const days=new Set();
    selections.set(id,{type,days});
    return days;
  }
  function showSelected(id,type){
    const target=document.getElementById('leave-selected-'+id);
    if(!target)return;
    const days=[...selectedFor(id,type)].sort();
    target.innerHTML=days.length?days.map(day=>
      '<span class="scheduled-leave-pill">'+safe(fmt(day))+
      '<button type="button" aria-label="Remove selected '+safe(day)+'" data-leave-day="'+safe(day)+'">×</button></span>'
    ).join(''):'<span class="scheduled-leave-muted">No new days selected</span>';
    target.querySelectorAll('[data-leave-day]').forEach(button=>{
      button.addEventListener('click',()=>{
        selectedFor(id,type).delete(button.dataset.leaveDay);
        showSelected(id,type);
      });
    });
  }
  function existingHTML(id,items){
    if(!items.length)return '<span class="scheduled-leave-muted">No future leave dates recorded</span>';
    return items.map(item=>{
      const day=String(item.date||'');
      const type=String(item.type||'');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!isLeave(type))return '';
      return '<span class="scheduled-leave-pill">'+safe(type)+' · '+safe(fmt(day))+
        '<button type="button" data-cancel-day="'+safe(day)+'" data-cancel-type="'+safe(type)+'"'+
        ' aria-label="Cancel '+safe(type)+' on '+safe(day)+'">×</button></span>';
    }).join('');
  }
  function enhanceRoster(){
    if(!signedIn())return;
    for(const officer of officers){
      const card=document.getElementById('c-'+officer.id);
      const editor=card?.querySelector('.editor');
      if(!editor)continue;
      if(!editor.querySelector('.scheduledLeaveEditor')){
        const wrap=document.createElement('div');
        wrap.className='scheduledLeaveEditor';
        wrap.id='scheduled-leave-'+officer.id;
        wrap.hidden=true;
        wrap.innerHTML=
          '<div class="scheduled-leave-heading"><strong id="leave-title-'+officer.id+'">Scheduled leave days</strong>'+
          '<small>Only these dates are unavailable. No OT or IE/AS drop.</small></div>'+
          '<div class="scheduled-leave-add"><label>Unavailable date'+
          '<input type="date" id="leave-day-'+officer.id+'" min="'+today()+'" max="'+maxDay()+'" value="'+today()+'"></label>'+
          '<button type="button" class="dark" data-add-leave>+ Add Day</button></div>'+
          '<div class="scheduled-leave-title">Days to save</div>'+
          '<div class="scheduled-leave-pills" id="leave-selected-'+officer.id+'"></div>'+
          '<div class="scheduled-leave-title">Already scheduled</div>'+
          '<div class="scheduled-leave-pills" data-existing-leave></div>'+
          '<p class="scheduled-leave-info">Each date is independent. An officer remains eligible on every other day of the workblock. You can cancel individual future dates here.</p>';
        const vacation=editor.querySelector('.vacationDayEditor');
        if(vacation)vacation.insertAdjacentElement('afterend',wrap);
        else editor.querySelector('.row')?.before(wrap);
        wrap.querySelector('[data-add-leave]').addEventListener('click',()=>{
          const type=document.getElementById('a-'+officer.id)?.value;
          const day=document.getElementById('leave-day-'+officer.id)?.value;
          if(!isLeave(type)||!day||day<today()||day>maxDay())return toast('Choose a valid current or future date within one year');
          if((officer.leave_days||[]).some(x=>x.date===day&&x.type===type))return toast('That leave day is already saved');
          selectedFor(officer.id,type).add(day);
          showSelected(officer.id,type);
        });
        wrap.querySelectorAll('[data-existing-leave]')[0].innerHTML=existingHTML(officer.id,officer.leave_days||[]);
        wrap.querySelectorAll('[data-cancel-day]').forEach(button=>{
          button.addEventListener('click',()=>window.scheduledLeaveRemove(officer.id,button.dataset.cancelDay,button.dataset.cancelType));
        });
      }
      if(officer.leave_unavailable){
        const nameRow=card.querySelector('.nameRow');
        if(nameRow&&!nameRow.querySelector('.scheduled-leave-current')){
          const tag=document.createElement('span');
          tag.className='badge scheduled-leave-current';
          tag.textContent=String(officer.leave_type||'Scheduled leave')+' · '+fmt(getOTTargetDate());
          tag.title='Unavailable on this date only; other days remain eligible';
          nameRow.appendChild(tag);
        }
      }
    }
  }
  const previousRender=render;
  render=function(){previousRender();enhanceRoster()};
  const previousChange=chg;
  chg=function(id){
    previousChange(id);
    const action=document.getElementById('a-'+id)?.value;
    const leave=isLeave(action);
    const leaveEditor=document.getElementById('scheduled-leave-'+id);
    if(leaveEditor){
      leaveEditor.hidden=!leave;
      if(leave){
        document.getElementById('leave-title-'+id).textContent=action+' — unavailable dates';
        document.getElementById('leave-day-'+id).min=today();
        document.getElementById('leave-day-'+id).max=maxDay();
        showSelected(id,action);
      }
    }
    if(leave){
      const date=document.getElementById('dw-'+id);
      const returnDate=document.getElementById('rw-'+id);
      if(date)date.classList.add('hidden');
      if(returnDate)returnDate.classList.add('hidden');
      document.getElementById('vac-'+id)?.classList.add('hidden');
    }
  };
  window.scheduledLeaveRemove=async function(id,day,type){
    if(!signedIn()||!isLeave(type))return;
    const officer=getOfficer(id);
    if(!officer||!confirm('Cancel '+type+' on '+fmt(day)+' for '+officer.name+'?\nThis does not change their OT or IE/AS rotation.'))return;
    try{
      const result=await api('/rest/v1/rpc/'+OT_CREW+'_set_scheduled_leave_auth',{
        method:'POST',body:JSON.stringify({p_officer_id:id,p_leave_type:type,p_days:[day],p_operation:'remove'})
      });
      if(!result?.ok)throw Error('Leave cancellation not confirmed');
      await loadAll();
      toast(type+' leave day removed');
    }catch(error){toast(error?.message||'Unable to remove leave day')}
  };
  const previousApply=apply;
  apply=async function(id){
    const action=document.getElementById('a-'+id)?.value;
    if(!isLeave(action))return previousApply(id);
    if(!signedIn())return toast('Admin or Editor sign-in required');
    const officer=getOfficer(id);
    const days=[...selectedFor(id,action)].sort();
    if(!days.length)return toast('Add one or more '+action+' dates first');
    if(!officer)return toast('Officer record not found');
    if(!navigator.onLine)return toast('Connect to the internet to save');
    try{
      const result=await api('/rest/v1/rpc/'+OT_CREW+'_set_scheduled_leave_auth',{
        method:'POST',body:JSON.stringify({p_officer_id:id,p_leave_type:action,p_days:days,p_operation:'add'})
      });
      if(!result?.ok)throw Error('Leave days were not confirmed');
      selections.delete(id);
      await loadAll();
      if(typeof window.otPhase2ConfirmSave==='function')
        window.otPhase2ConfirmSave(id,action+' · '+days.length+' date'+(days.length===1?'':'s')+' scheduled; OT position unchanged');
      else toast(action+' dates scheduled');
    }catch(error){toast(error?.message||'Unable to save scheduled leave')}
  };
  if(Array.isArray(officers)&&officers.length)render();
})();
