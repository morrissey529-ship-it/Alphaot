/* Daily status totals for the Braidwood overtime overview.
   Display-only. Never changes officer status, eligibility, OT/IEAS order,
   vacation/drop processing, or the target date used to fill OT. */
(function(){
  'use strict';
  if(typeof render!=='function')return;

  const totals={
    'Active':'ac',
    'Off Shift':'oc',
    'Vacation':'vc',
    'Bereavement':'bc',
    'Military':'mc',
    'Bonding':'bnc',
    'Jury Duty':'jc',
    'OJT':'ojtc',
    'Unavailable':'uc',
    'Called Off Today':'cotc'
  };
  const datedReasons=new Set(['Vacation','Bereavement','Military','Bonding','Jury Duty']);
  function centralDate(){
    try{
      const parts=new Intl.DateTimeFormat('en-US',{
        timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'
      }).formatToParts(new Date());
      const get=type=>parts.find(p=>p.type===type)?.value;
      return get('year')+'-'+get('month')+'-'+get('day');
    }catch(_){return typeof today==='function'?today():'';}
  }
  function dailyCategory(officer,day){
    const reason=String(officer.today_unavailable_reason||'');
    // An actual booked day of leave takes precedence over general/legacy
    // roster status. A full workblock of vacation never counts as vacation
    // today unless today itself is a booked vacation date.
    if(datedReasons.has(reason))return reason;
    if(reason==='Unavailable Today')return 'Unavailable';
    if(reason==='Called Off Today')return 'Called Off Today';

    const status=String(officer.status||'');
    if(status==='Off Shift'||status==='OJT')return status;
    if(['Military','Bonding','Jury Duty'].includes(status))return status;
    if(status==='Bereavement'){
      const start=officer.bereavement_start_date,finish=officer.bereavement_return_date;
      if(!start||!finish||day>=start&&day<finish)return 'Bereavement';
      return 'Unavailable'; // legacy status can linger, but no leave today
    }
    if(status==='Vacation')return 'Unavailable'; // workblock hold, not a vacation day

    if(officer.today_unavailable===true ||
       officer.temporarily_unavailable&&officer.temporarily_unavailable_date===day)
      return 'Unavailable';
    return status==='Active'?'Active':'Unavailable';
  }
  function ensureCalledOffTotal(){
    if(document.getElementById('cotc'))return;
    const stats=document.querySelector('.infoHub .stats')||document.querySelector('.stats');
    if(!stats)return;
    const tile=document.createElement('div');
    tile.className='stat';
    tile.innerHTML='<b id="cotc">0</b><span>Called Off Today</span>';
    stats.appendChild(tile);
  }
  function updateDailyTotals(){
    if(typeof officers==='undefined'||!Array.isArray(officers)||!officers.length)return;
    ensureCalledOffTotal();
    const day=centralDate();
    const counts=Object.fromEntries(Object.keys(totals).map(x=>[x,0]));
    for(const officer of officers){
      if(officer.archived)continue; // Keep the existing crew roster's headcount scope.
      const category=dailyCategory(officer,day);
      if(Object.prototype.hasOwnProperty.call(counts,category))counts[category]++;
    }
    for(const [category,id] of Object.entries(totals)){
      const el=document.getElementById(id);
      if(!el)continue;
      el.textContent=String(counts[category]);
      // Preserve existing behavior of hiding the empty OJT tile.
      if(id==='ojtc'&&el.closest('.stat'))el.closest('.stat').hidden=counts.OJT===0;
      el.title=category+' today ('+day+')';
    }
  }
  const originalRender=render;
  render=function(){
    const result=originalRender.apply(this,arguments);
    updateDailyTotals();
    return result;
  };
  if(typeof rosterLoaded!=='undefined'&&rosterLoaded)updateDailyTotals();
})();