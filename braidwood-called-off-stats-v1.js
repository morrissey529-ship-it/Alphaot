/* Braidwood — private, calendar-year called-off counts. */
(function(){
  'use strict';
  const crew=document.currentScript.dataset.crew;
  const power=crew==='Power';
  const adapter=power?window.braidwoodPowerCallOffAdapter:{
    isAdmin:()=>typeof role!=='undefined'&&role==='admin',
    token:()=>typeof session!=='undefined'?session?.access_token:null,
    fetch:()=>api('/rest/v1/rpc/braidwood_called_off_overview',{
      method:'POST',body:JSON.stringify({p_crew:crew})
    })
  };
  const panel=document.getElementById(power?'powerOTStats':'alphaStatsPanel');
  if(!adapter||!panel)return;
  const style=document.createElement('style');
  style.textContent=`
    .called-off-stats[hidden]{display:none!important}
    .called-off-stats{color:var(--text,#eef2f7);background:var(--surface,#142231);border:1px solid var(--line,#334457);border-radius:13px;padding:16px;margin:0 0 12px;min-width:0}
    .called-off-stats h3{font-size:18px;margin:0;line-height:1.35}
    .called-off-stats p{font-size:12px;line-height:1.5;color:var(--muted,#adbbcc);margin:5px 0 12px}
    .called-off-stats .co-header{display:flex;align-items:center;justify-content:space-between;gap:12px}
    .called-off-stats .co-total{font-size:26px;font-weight:800;white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}
    .called-off-stats .co-total small{display:block;font-size:11px;font-weight:600;color:var(--muted,#adbbcc)}
    .called-off-stats details{border-top:1px solid var(--line,#334457);padding-top:10px}
    .called-off-stats summary{cursor:pointer;color:var(--text,#edf3f9);font-weight:700;font-size:14px;padding:5px 0}
    .called-off-stats .co-rows{border:1px solid var(--line,#334457);border-radius:8px;overflow:hidden;margin:8px 0 0}
    .called-off-stats .co-row{display:grid;grid-template-columns:minmax(0,1fr) 60px;gap:12px;padding:10px 12px;border-bottom:1px solid var(--line,#334457);font-size:14px}
    .called-off-stats .co-row:last-child{border-bottom:0}
    .called-off-stats .co-row span{overflow-wrap:anywhere}
    .called-off-stats .co-row strong{text-align:right;font-variant-numeric:tabular-nums}
    .called-off-stats .co-table-head{font-weight:700;color:var(--muted,#adbbcc)}
    .called-off-stats .co-status:empty{display:none}
    .called-off-stats .co-status{margin:10px 0 0}
    #powerOTStats{margin-top:18px}
  `;
  document.head.append(style);
  const card=document.createElement('section');
  card.className='called-off-stats';card.hidden=true;
  card.setAttribute('aria-labelledby','coStatsTitle');
  card.innerHTML='<div class="co-header"><div><h3 id="coStatsTitle">'+(power?'OT Stats · Called Off':'Called Off')+'</h3><p class="co-year">Year to date · Admin only</p></div><div class="co-total"><span>—</span><small>Crew total</small></div></div>'+
    '<details><summary>View officer totals</summary><div class="co-rows"></div></details><p class="co-status" role="status"></p>';
  panel.append(card);
  const detail=card.querySelector('details'),summary=card.querySelector('summary'),rows=card.querySelector('.co-rows'),year=card.querySelector('.co-year'),total=card.querySelector('.co-total span'),status=card.querySelector('.co-status');
  let sequence=0,activeToken=null,loading=false,snapshot=null;
  function clear(){
    sequence++;loading=false;activeToken=null;snapshot=null;
    card.hidden=true;detail.open=false;rows.replaceChildren();
    total.textContent='—';status.textContent='';
    summary.textContent='View officer totals';
    year.textContent='Year to date · Admin only';
  }
  function row(name,count,head=false){
    const line=document.createElement('div');line.className='co-row'+(head?' co-table-head':'');
    const label=document.createElement('span');label.textContent=name;
    const amount=document.createElement('strong');amount.textContent=String(count);
    line.append(label,amount);return line;
  }
  function visible(){return power||!panel.hidden}
  async function refresh(background=false){
    const token=adapter.token();
    if(!adapter.isAdmin()||!token){clear();return}
    if(activeToken&&activeToken!==token)clear();
    if(!visible()||loading||(background&&!window.braidwoodQuietRefresh.canRefresh()))return;
    const nonce=++sequence;loading=true;activeToken=token;
    card.hidden=false;
    if(!rows.children.length)status.textContent='Loading call-off totals…';
    try{
      const data=await adapter.fetch();
      if(nonce!==sequence||!adapter.isAdmin()||token!==adapter.token())return;
      if(data?.crew!==crew||!Array.isArray(data.officers)||!Number.isInteger(data.year))throw Error('Invalid call-off statistics response');
      if(background&&!window.braidwoodQuietRefresh.canRefresh())return;
      const signature=JSON.stringify(data);
      if(signature!==snapshot){
        window.braidwoodQuietRefresh.preserveScroll(()=>{
          year.textContent=data.year+' year to date · Admin only · Resets January 1';
          total.textContent=String(data.crew_total);
          summary.textContent='View '+data.officers.length+' officer totals';
          const fragment=document.createDocumentFragment();
          fragment.append(row('Officer','Count',true));
          for(const o of data.officers)fragment.append(row(String(o.name),Number(o.called_off)||0));
          rows.replaceChildren(fragment);
        });
        snapshot=signature;
      }
      status.textContent=data.year===2026?'Includes confirmed call-offs from available history.':'';
    }catch(error){
      if(nonce!==sequence)return;
      if(!adapter.isAdmin()||adapter.token()!==token||error.status===401||error.status===403){clear();return}
      status.textContent=snapshot?'Unable to refresh. Showing last loaded call-off totals.':'Unable to load call-off totals. Refresh to try again.';
    }finally{if(nonce===sequence)loading=false}
  }
  const mode=document.getElementById(power?'roleLabel':'topMode');
  if(mode)new MutationObserver(()=>void refresh()).observe(mode,{childList:true,characterData:true,subtree:true});
  if(!power)new MutationObserver(()=>void refresh()).observe(panel,{attributes:true,attributeFilter:['hidden','class']});
  document.getElementById('alphaStatsTab')?.addEventListener('click',()=>setTimeout(refresh,0));
  document.getElementById('alphaStatsRefresh')?.addEventListener('click',()=>void refresh());
  window.addEventListener('storage',e=>{if(e.key==='alpha_session'){clear();setTimeout(refresh,0)}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh(true)});
  setInterval(()=>{if(!document.hidden)void refresh(true)},60000);
  void refresh();
})();
