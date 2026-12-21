/* Braidwood paired day trades. Trade records are managed by Admins; visitor OT is credited to the officer's home crew. */
(function(){
'use strict';
const partners={alpha:'bravo',bravo:'alpha',charlie:'delta',delta:'charlie'};
if(typeof OT_CREW!=='string'||!partners[OT_CREW])return;
const partner=partners[OT_CREW], title=s=>s[0].toUpperCase()+s.slice(1);
const rpc=(name,data)=>api('/rest/v1/rpc/'+name,{method:'POST',body:JSON.stringify(data)});
const mount=document.getElementById('addBtn');
if(!mount)return;
const button=document.createElement('button');
button.type='button';button.className='dark hidden';button.id='dayTradeOpen';button.textContent='Day Trades';mount.after(button);
const style=document.createElement('style');
style.textContent=`
#dayTradeDialog .modal{width:min(92vw,560px);max-width:560px;max-height:86vh;overflow:auto;box-sizing:border-box}
#dayTradeDialog .trade-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}
#dayTradeDialog label{display:block;font-size:13px;font-weight:700;margin-bottom:4px}
#dayTradeDialog select,#dayTradeDialog input{width:100%;min-height:42px;box-sizing:border-box}
#dayTradeDialog .trade-info{color:var(--muted);line-height:1.45;font-size:13px}
#dayTradeDialog .trade-row{border:1px solid var(--line);border-radius:10px;padding:10px;margin:8px 0}
#dayTradeDialog .trade-row strong{display:block;margin-bottom:4px}
#dayTradeDialog .trade-row small{display:block;color:var(--muted);line-height:1.5}
#dayTradeDialog .trade-row button{margin-top:8px}
#dayTradeDialog .trade-footer{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin:12px 0}
#dayTradeDialog .trade-error{color:var(--red);min-height:20px;font-size:13px}
.day-trade-tag{background:#184b5d!important;color:#e5f8ff!important;border-color:#388da3!important}
.day-trade-blocked-tag{background:#533827!important;color:#fff1d8!important;border-color:#b58048!important}
.day-trade-note{margin:6px 0;color:var(--muted);font-size:12px;line-height:1.4}
@media(max-width:460px){#dayTradeDialog .trade-grid{grid-template-columns:1fr}}
`;
document.head.appendChild(style);
const dlg=document.createElement('dialog');dlg.id='dayTradeDialog';dlg.setAttribute('aria-labelledby','dayTradeTitle');
dlg.innerHTML=`<div class="modal"><h2 id="dayTradeTitle">Day Trades</h2>
<p class="trade-info">Schedule a two-officer trade between ${title(OT_CREW)} and ${title(partner)}. Each gives up one scheduled workday and works the other's day. Overtime is only available on the date given up.</p>
<form id="dayTradeForm">
<div class="trade-grid"><div><label for="tradeOfficer">${title(OT_CREW)} officer</label><select id="tradeOfficer" required></select></div>
<div><label for="tradeDate">${title(OT_CREW)} workday given up</label><input id="tradeDate" type="date" required></div>
<div><label for="tradePartner">${title(partner)} officer</label><select id="tradePartner" required></select></div>
<div><label for="tradePartnerDate">${title(partner)} workday given up</label><input id="tradePartnerDate" type="date" required></div></div>
<p class="trade-error" id="tradeError" role="alert"></p>
<div class="trade-footer"><button type="submit" class="blue" id="tradeSave" disabled>Save Day Trade</button></div></form>
<h3>Scheduled &amp; recent trades</h3><div id="tradeRecords" aria-live="polite"></div>
<div class="trade-footer"><button type="button" class="dark" id="tradeClose">Close</button></div></div>`;
document.body.appendChild(dlg);
const byId=id=>document.getElementById(id), selectA=byId('tradeOfficer'),selectB=byId('tradePartner'),dateA=byId('tradeDate'),dateB=byId('tradePartnerDate'),records=byId('tradeRecords'),error=byId('tradeError'),save=byId('tradeSave');
let busy=false,loadSequence=0;
function setBusy(b){busy=b;save.disabled=b||role!=='admin';byId('tradeClose').disabled=b;}
function options(el,people){el.replaceChildren(new Option('Select officer',''));for(const p of people){const opt=new Option(p.name+(p.status!=='Active'?' · '+p.status:''),p.id);opt.disabled=p.status!=='Active';el.add(opt);}}
function writeRecords(items){
 records.replaceChildren();
 if(!items.length){records.textContent='No scheduled or recent day trades.';return;}
 for(const t of items){
  const row=document.createElement('div');row.className='trade-row';
  const h=document.createElement('strong');h.textContent=t.name_a+' ↔ '+t.name_b;
  const b=document.createElement('small');b.textContent=t.name_a+' ('+title(t.crew_a)+') gives up '+fmt(t.date_a)+'; works '+fmt(t.date_b)+'.';
  const c=document.createElement('small');c.textContent=t.name_b+' ('+title(partners[t.crew_a])+') gives up '+fmt(t.date_b)+'; works '+fmt(t.date_a)+'.';
  const state=document.createElement('small');state.textContent=t.cancelled_at?'Cancelled':(t.date_a<today()&&t.date_b<today()?'Completed':'Scheduled');row.append(h,b,c,state);
  if(!t.cancelled_at&&t.date_a>=today()&&t.date_b>=today()){
   const cancel=document.createElement('button');cancel.className='dark';cancel.type='button';cancel.textContent='Cancel trade';
   cancel.onclick=async()=>{if(busy||role!=='admin'||!confirm('Cancel this trade and restore both original scheduled workdays?'))return;setBusy(true);error.textContent='';try{await rpc('braidwood_day_trade_cancel',{p_trade_id:t.id});await refreshRecords();await loadAll();toast('Day trade cancelled');}catch(e){error.textContent=e.message;}finally{setBusy(false);}};
   row.append(cancel);
  }
  records.append(row);
 }
}
async function refreshRecords(){
 const seq=++loadSequence;
 const data=await rpc('braidwood_day_trade_manage',{p_crew:OT_CREW});
 if(seq!==loadSequence||role!=='admin'||!dlg.open)return;
 const a=selectA.value,b=selectB.value;
 options(selectA,data.officers||[]);options(selectB,data.partners||[]);
 if([...selectA.options].some(o=>o.value===a))selectA.value=a;
 if([...selectB.options].some(o=>o.value===b))selectB.value=b;
 writeRecords(data.trades||[]);
}
button.onclick=async()=>{if(role!=='admin'||busy)return;dateA.min=dateB.min=today();dateA.max=dateB.max=otShiftISO(today(),180);dateA.value=dateB.value='';error.textContent='';records.textContent='Loading trades…';dlg.showModal();setBusy(true);try{await refreshRecords();}catch(e){error.textContent=e.message;records.textContent='Unable to load day trades.';}finally{setBusy(false);}};
byId('tradeClose').onclick=()=>{if(!busy)dlg.close();};
dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
byId('dayTradeForm').onsubmit=async e=>{e.preventDefault();if(busy||role!=='admin')return;setBusy(true);error.textContent='';try{
 await rpc('braidwood_day_trade_create',{p_crew:OT_CREW,p_officer_id:selectA.value,p_partner_id:selectB.value,p_away_date:dateA.value,p_partner_away_date:dateB.value});
 dateA.value=dateB.value='';selectA.value=selectB.value='';await refreshRecords();await loadAll();toast('Day trade saved for both crews');
 }catch(e){error.textContent=e.message||'Could not save trade.';}finally{setBusy(false);}};
const priorMode=refreshMode;
refreshMode=function(){priorMode();button.classList.toggle('hidden',role!=='admin');if(role!=='admin'&&dlg.open){++loadSequence;dlg.close();}};
const priorRender=render;
render=function(){
 priorRender();
 for(const o of officers){
  const blockedDates=Array.isArray(o.day_trade_blocked_dates)?o.day_trade_blocked_dates:[];
  const blockedHome=!o.day_trade_guest&&(blockedDates.length>0||o.day_trade_home_placeholder);
  if(!o.day_trade_id&&!blockedHome)continue;
  const card=byId('c-'+o.id);if(!card)continue;
  const row=card.querySelector('.nameRow');if(row){
   const badge=document.createElement('span');
   badge.className='badge '+(blockedHome&&o.day_trade_unavailable?'day-trade-blocked-tag':'day-trade-tag');
   badge.textContent=blockedHome?(o.day_trade_unavailable?'Ineligible Due to Day Trade':'Day Trade · Partial availability'):(o.day_trade_guest?'Day Trade · '+title(o.day_trade_home_crew):'Traded workday');
   row.append(badge);
   const note=document.createElement('div');note.className='day-trade-note';
   if(blockedHome){
    const parts=[];
    if(o.day_trade_home_placeholder)parts.push('Working '+title(partner)+' today; retains home rotation position');
    if(blockedDates.length)parts.push('Already working '+blockedDates.map(fmt).join(' & '));
    if(!o.day_trade_unavailable)parts.push('Eligible on the remaining untraded workday(s)');
    note.textContent=parts.join(' · ');
   }else{
    note.textContent=o.day_trade_ot_date<today()?'Traded-away date passed · not eligible for OT':o.day_trade_assignment_unavailable?'Unavailable for OT on '+fmt(o.day_trade_ot_date):o.day_trade_unavailable?'OT only '+fmt(o.day_trade_ot_date)+' · outside the current fill block':'OT eligible only '+fmt(o.day_trade_ot_date);
   }
   row.after(note);
  }
  if(!o.day_trade_guest)continue;
  card.querySelectorAll('.reorderTools,.removeOfficerBtn,.switchCrewButton,.nameChangeRow,[onclick^="openHistory"]').forEach(x=>x.remove());
  const select=byId('a-'+o.id);
  if(select){
   select.replaceChildren(...['Volunteer OT','Required OT','Called Off'].map(x=>new Option(x,x)));
   if(o.day_trade_assignment_unavailable){select.options[0].disabled=true;select.options[1].disabled=true;select.value='Called Off';}
   if(o.day_trade_ot_date<today()){
    card.querySelector('.actions')?.remove();card.querySelector('.editor')?.remove();
   }
  }
 }
};
const priorChange=chg;
chg=function(id){priorChange(id);const o=officers.find(x=>x.id===id),a=byId('a-'+id)?.value,d=byId('d-'+id);if(!o?.day_trade_id||!d)return;
 const fixed=o.day_trade_guest||['Volunteer OT','Required OT'].includes(a);
 d.disabled=fixed;
 if(fixed){d.value=o.day_trade_ot_date;d.min=d.max=o.day_trade_ot_date;byId('dw-'+id)?.classList.remove('hidden');}
 else{d.removeAttribute('min');d.removeAttribute('max');}
};
const priorApply=apply;
apply=async function(id){
 const o=officers.find(x=>x.id===id);
 const a=byId('a-'+id)?.value,d=byId('d-'+id)?.value;
 if(!o?.day_trade_guest){
  if(['Volunteer OT','Required OT','Training'].includes(a)&&(o?.day_trade_blocked_dates||[]).includes(d))return toast('Ineligible due to day trade · already working '+fmt(d));
  if(['Volunteer OT','Required OT'].includes(a)&&o?.day_trade_home_placeholder)return toast('Assign overtime for the traded-away day from the visiting crew.');
  return priorApply(id);
 }
 if(!['admin','editor'].includes(role)||!['Volunteer OT','Required OT','Called Off'].includes(a)||d!==o.day_trade_ot_date)return toast('Only the date traded away can be assigned');
 if(a!=='Called Off'&&o.day_trade_assignment_unavailable)return toast('Not eligible for this OT date');
 if(a==='Called Off'&&!confirm('Record a call-off for '+o.name+' on '+fmt(d)+'? This will be recorded against '+title(o.day_trade_home_crew)+' Crew.'))return;
 try{await rpc('braidwood_day_trade_action',{p_display_crew:OT_CREW,p_officer_id:id,p_action:a,p_event_date:d});await loadAll();toast(a+' saved · '+title(o.day_trade_home_crew)+' Crew');}catch(e){toast(e.message);}
};
const priorApi=api;
api=function(path,opt={}){
 if(/\/rpc\/(alpha|bravo|charlie|delta)_bulk_assign$/.test(path)){
  const data=JSON.parse(opt.body||'{}');
  if((data.p_officer_ids||[]).some(id=>officers.some(o=>o.id===id&&o.day_trade_guest)))return priorApi('/rest/v1/rpc/braidwood_day_trade_bulk_assign',{...opt,body:JSON.stringify({...data,p_crew:OT_CREW})});
 }
 return priorApi(path,opt);
};
function updateBulk(){
 const dlg=byId('alphaBulkDialog');if(!dlg?.open)return;
 const date=byId('alphaBulkDate')?.value,action=byId('alphaBulkType')?.value;
 for(const box of dlg.querySelectorAll('input[data-bulk-id]')){
  const o=officers.find(x=>x.id===box.dataset.bulkId);if(!o)continue;
  const label=box.closest('label'),name=label?.querySelector('span'),rank=label?.querySelector('small');
  if(rank&&byId('c-'+o.id)?.querySelector('.num'))rank.textContent=byId('c-'+o.id).querySelector('.num').textContent.trim();
  const blockedDates=Array.isArray(o.day_trade_blocked_dates)?o.day_trade_blocked_dates:[];
  if(!o.day_trade_id&&!blockedDates.length&&!o.day_trade_home_placeholder)continue;
  if(name)name.textContent=o.name+(o.day_trade_guest||o.day_trade_id?' · Day Trade ('+fmt(o.day_trade_ot_date)+')':o.day_trade_unavailable?' · Ineligible due to day trade':' · Day Trade');
  box.disabled=(o.day_trade_guest&&action==='Training')||(['Volunteer OT','Required OT','Training'].includes(action)&&blockedDates.includes(date))||(['Volunteer OT','Required OT'].includes(action)&&(o.day_trade_home_placeholder||(o.day_trade_id&&(date!==o.day_trade_ot_date||o.day_trade_assignment_unavailable))));
  if(box.disabled&&box.checked){box.checked=false;box.dispatchEvent(new Event('change',{bubbles:true}));}
 }
}
byId('alphaBulkOpen')?.addEventListener('click',updateBulk);
byId('alphaBulkDate')?.addEventListener('change',updateBulk);
byId('alphaBulkType')?.addEventListener('change',updateBulk);
refreshMode();if(officers.length)render();
})();