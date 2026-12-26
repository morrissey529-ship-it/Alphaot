/* Braidwood seasonal theme -- presentation only, scheduled in America/Chicago. */
(function(){
'use strict';
if(document.getElementById('bwSeasonBanner'))return;
const root=document.querySelector('body > .app, body > .container, body > .wrap');
if(!root)return;
const central=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'numeric',day:'numeric'});
const centralParts=now=>{
 const out={};for(const p of central.formatToParts(now))if(p.type==='year'||p.type==='month'||p.type==='day')out[p.type]=Number(p.value);
 return out;
};
const dateKey=(m,d)=>m*100+d;
function holidayFor(now){
 const {year,month,day}=centralParts(now),key=dateKey(month,day);
 if(month===12&&day>=1&&day<=25)return {theme:'christmas',message:'Merry Christmas',icon:'🎄',year};
 if((month===12&&day>=26)||(month===1&&day===1))return {theme:'newyear',message:'Happy New Year',icon:'✦',year:month===12?year+1:year,countdown:month===12};
 if(key===214)return {theme:'valentine',message:'Happy Valentine’s Day',icon:'♥',year};
 if(key===317)return {theme:'stpatrick',message:'Happy St. Patrick’s Day',icon:'☘',year};
 if(key>=701&&key<=704)return {theme:'independence',message:'Happy Independence Day',icon:'★',year};
 if(key>=1025&&key<=1031)return {theme:'halloween',message:'Happy Halloween',icon:'🎃',year};
 // Fourth Thursday of November, decorated Monday through Sunday.
 const firstWeekday=new Date(Date.UTC(year,10,1)).getUTCDay();
 const thanksgiving=1+(4-firstWeekday+7)%7+21;
 const start=Date.UTC(year,10,thanksgiving-3),end=Date.UTC(year,10,thanksgiving+3);
 const thisDate=Date.UTC(year,month-1,day);
 if(thisDate>=start&&thisDate<=end)return {theme:'thanksgiving',message:'Happy Thanksgiving',icon:'🍂',year};
 return null;
}
function remainingParts(ms){
 ms=Math.max(0,Math.floor(ms));return [Math.floor(ms/86400000),Math.floor(ms%86400000/3600000),Math.floor(ms%3600000/60000),Math.floor(ms%60000/1000),ms%1000];
}
const themes={
 christmas:{particles:['❄','✦','❅'],colors:['#e1f2fd','#c5e1f5'],ornaments:['❄','✦']},
 newyear:{particles:['✦','✧','·','✶'],colors:['#edcf8c','#f9edcc','#9cc5ed'],ornaments:['✦','✧','✷','✶']},
 valentine:{particles:['♥','♡'],colors:['#e9a3b4','#d6b3cb'],ornaments:['♥','♡']},
 stpatrick:{particles:['☘','✦'],colors:['#8fd0a3','#b6e1bd'],ornaments:['☘','✦']},
 independence:{particles:['★','✦','·'],colors:['#e9a4a7','#eaf5ff','#8dbce9'],ornaments:['★','✦']},
 halloween:{particles:['✦','·','🍂'],colors:['#e5b47f','#c8b5db'],ornaments:['✦','🎃']},
 thanksgiving:{particles:['🍂','🍁'],colors:['#e2ac79','#d4a47e'],ornaments:['🍂','✦']}
};
const banner=document.createElement('aside');
banner.id='bwSeasonBanner';banner.hidden=true;banner.setAttribute('aria-label','Seasonal greeting');
banner.innerHTML='<div class="bw-season-ornaments" aria-hidden="true"></div><div class="bw-season-message"><span class="bw-season-icon" aria-hidden="true"></span><strong class="bw-season-title"></strong></div><div class="bw-countdown" role="timer" aria-live="off" hidden></div><span class="bw-central-note" hidden>Central Time</span>';
// Keep greetings inside their page's identity card, below any iOS safe-area inset.
const crewHeader=root.querySelector(':scope > header > .head');
const homeHeader=root.querySelector(':scope > .site-head');
const heroHeader=root.querySelector('.hero');
const contractHeader=document.body.dataset.bwPage==='contract'?heroHeader:null;
const powerHeader=contractHeader?null:heroHeader;
const identityHeader=crewHeader||homeHeader||powerHeader||contractHeader;
if(identityHeader){
 banner.dataset.bwPlacement=crewHeader?'crew':homeHeader?'home':contractHeader?'contract':'power';
 identityHeader.appendChild(banner);
}else root.insertBefore(banner,root.firstChild);
const ornaments=banner.querySelector('.bw-season-ornaments');
const icon=banner.querySelector('.bw-season-icon');
const title=banner.querySelector('.bw-season-title');
const timer=banner.querySelector('.bw-countdown');
const centralNote=banner.querySelector('.bw-central-note');
const unitLabels=['Days','Hrs','Min','Sec','MS'];
const numbers=[];
unitLabels.forEach((label,i)=>{
 if(i>0){const sep=document.createElement('span');sep.className='bw-count-colon';sep.textContent=i===4?'.':':';sep.setAttribute('aria-hidden','true');timer.appendChild(sep);}
 const unit=document.createElement('span');unit.className='bw-count-unit';
 const value=document.createElement('b');value.textContent=i===4?'000':'00';const name=document.createElement('small');name.textContent=label;
 unit.append(value,name);timer.appendChild(unit);numbers.push(value);
});
const particles=document.createElement('div');particles.id='bwSeasonParticles';particles.setAttribute('aria-hidden','true');particles.hidden=true;document.body.appendChild(particles);
function decorate(theme){
 particles.replaceChildren();ornaments.replaceChildren();if(!theme)return;
 const d=themes[theme];
 const xs=[1.1,98.0,3.3,96.8,0.2,98.8,4.3,95.4,2.2,97.6,0.5,99.0];
 xs.forEach((x,i)=>{
  const node=document.createElement('span');node.textContent=d.particles[i%d.particles.length];
  node.style.setProperty('--bw-x',x+'%');node.style.setProperty('--bw-size',(8+(i*7)%7+((i%3)*2))+'px');
  node.style.setProperty('--bw-color',d.colors[i%d.colors.length]);node.style.setProperty('--bw-time',(12+(i*3)%10)+'s');
  node.style.setProperty('--bw-delay',(-i*2.7-1)+'s');node.style.setProperty('--bw-drift',(i%2?-4:6)+'px');
  particles.appendChild(node);
 });
 [3,8,15,84,91,96].forEach((x,i)=>{
  const node=document.createElement('span');node.textContent=d.ornaments[i%d.ornaments.length];
  node.style.setProperty('--bw-x',x+'%');node.style.setProperty('--bw-y',(i%2?57:20)+'%');node.style.setProperty('--bw-size',(11+i%3*3)+'px');
  node.style.setProperty('--bw-color',d.colors[i%d.colors.length]);ornaments.appendChild(node);
 });
}
/* All seven original tracks are local and quiet. Respect explicit mute and browser autoplay policies. */
const audioBase=new URL('seasonal-music/',document.currentScript.src);
const musicPrefKey='bw-seasonal-music-enabled-v1';
// The default is on; an explicit user mute preference is respected on every page.
let musicEnabled=true;
try{musicEnabled=localStorage.getItem(musicPrefKey)!=='false';}catch(_){}
const music=document.createElement('audio');
music.loop=true;music.preload='none';music.volume=.75;music.hidden=true;music.setAttribute('aria-hidden','true');
root.appendChild(music);
const musicButton=document.createElement('button');
musicButton.type='button';musicButton.className='bw-season-music';musicButton.hidden=true;
const musicIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');
musicIcon.setAttribute('viewBox','0 0 24 24');musicIcon.setAttribute('aria-hidden','true');
const musicPath=document.createElementNS('http://www.w3.org/2000/svg','path');
musicPath.setAttribute('stroke-linecap','round');musicPath.setAttribute('stroke-linejoin','round');
musicIcon.appendChild(musicPath);
const musicLabel=document.createElement('span');musicButton.append(musicIcon,musicLabel);banner.appendChild(musicButton);
let currentMusicTheme=null,musicRequest=0,awaitingPlay=false;
function drawMusicButton(){
 const playing=!music.paused&&musicEnabled&&!document.hidden;
 musicButton.setAttribute('aria-pressed',String(playing));
 musicButton.setAttribute('aria-label',playing?'Turn seasonal music off':'Play seasonal music');
 musicLabel.textContent=playing?'Music on':musicEnabled?(awaitingPlay?'Loading music…':'Play music'):'Music off';
 musicPath.setAttribute('d',playing?'M3 9v6h4l5 4V5L7 9H3z M15 9a4 4 0 0 1 0 6 M18 6a8 8 0 0 1 0 12':'M3 9v6h4l5 4V5L7 9H3z M16 9l5 6 M21 9l-5 6');
}
function stopMusic(){
 musicRequest++;awaitingPlay=false;music.pause();drawMusicButton();
}
function updateMusic(){
 if(!currentMusicTheme||!musicEnabled||document.hidden){stopMusic();return;}
 const track=currentMusicTheme==='newyear'?'newyear-synth-funk.mp3':currentMusicTheme+'.mp3';
 const url=new URL(track,audioBase).href;
 if(music.src!==url){music.src=url;}
 if(!music.paused||awaitingPlay){drawMusicButton();return;}
 const request=++musicRequest;awaitingPlay=true;drawMusicButton();
 // play() is called synchronously by the button click handler to satisfy Safari's gesture policy.
 try{
  const result=music.play();
  if(result&&typeof result.then==='function'){
   result.then(()=>{if(request!==musicRequest)return;awaitingPlay=false;drawMusicButton();},
    ()=>{if(request!==musicRequest)return;awaitingPlay=false;drawMusicButton();});
  }else{awaitingPlay=false;drawMusicButton();}
 }catch(_){awaitingPlay=false;drawMusicButton();}
}
function selectMusicTheme(theme){
 if(theme!==currentMusicTheme){stopMusic();currentMusicTheme=theme;}
 musicButton.hidden=!theme;
 if(!theme||!musicEnabled){music.removeAttribute('src');music.load();drawMusicButton();return;}
 updateMusic();
}
musicButton.addEventListener('click',()=>{
 if(!music.paused||awaitingPlay){musicEnabled=false;stopMusic();}
 else{musicEnabled=true;updateMusic();}
 try{localStorage.setItem(musicPrefKey,String(musicEnabled));}catch(_){}
});
function unlockSeasonMusic(event){
 if(event.isTrusted===false||!musicEnabled||!currentMusicTheme||document.hidden||awaitingPlay||!music.paused)return;
 if(event.target&&event.target.closest&&event.target.closest('.bw-season-music'))return;
 updateMusic();
}
document.addEventListener('click',unlockSeasonMusic);
document.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' ')unlockSeasonMusic(event);});
music.addEventListener('playing',drawMusicButton);
music.addEventListener('pause',drawMusicButton);
music.addEventListener('error',()=>{awaitingPlay=false;drawMusicButton();});
window.addEventListener('storage',event=>{
 if(event.key===musicPrefKey){musicEnabled=event.newValue==='true';if(musicEnabled)updateMusic();else stopMusic();}
});
window.addEventListener('pagehide',stopMusic);
window.addEventListener('pageshow',()=>{if(musicEnabled)updateMusic();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusic();else if(musicEnabled)updateMusic();});
drawMusicButton();

const themeMeta=document.querySelector('meta[name="theme-color"]');
const defaultMeta=themeMeta?themeMeta.getAttribute('content'):null;
const paletteBackground={christmas:'#081c19',newyear:'#111323',valentine:'#24121e',stpatrick:'#071c12',independence:'#101b35',halloween:'#191220',thanksgiving:'#201711'};
function setDocumentTheme(theme){
 if(theme){
  document.documentElement.dataset.bwSeason=theme;document.body.dataset.bwSeason=theme;
  if(themeMeta)themeMeta.setAttribute('content',paletteBackground[theme]);
 }else{
  delete document.documentElement.dataset.bwSeason;delete document.body.dataset.bwSeason;
  if(themeMeta&&defaultMeta!==null)themeMeta.setAttribute('content',defaultMeta);
 }
}
let activeKey='',target=0,frame=0,visible=true,lastValues=[];
const cancelFrames=()=>{if(frame){cancelAnimationFrame(frame);frame=0;}};
function updateTimer(){
 if(!target)return false;
 const left=target-Date.now();
 if(left<=0){sync();return false;}
 const values=remainingParts(left).map((n,i)=>String(n).padStart(i===4?3:2,'0'));
 values.forEach((v,i)=>{if(v!==lastValues[i])numbers[i].textContent=v;});
 lastValues=values;
 return true;
}
function step(){
 frame=0;
 if(target&&!document.hidden&&visible&&updateTimer())frame=requestAnimationFrame(step);
}
function startFrames(){if(!frame&&target&&!document.hidden&&visible)frame=requestAnimationFrame(step);}
function sync(){
 const now=new Date(),h=holidayFor(now);
 const key=h?h.theme+':'+h.year+':'+Boolean(h.countdown):'ordinary';
 if(key===activeKey){if(target){updateTimer();startFrames();}return;}
 activeKey=key;cancelFrames();lastValues=[];target=0;
 if(!h){setDocumentTheme(null);banner.hidden=true;timer.hidden=true;centralNote.hidden=true;particles.hidden=true;decorate(null);selectMusicTheme(null);return;}
 setDocumentTheme(h.theme);
 banner.hidden=false;particles.hidden=false;icon.textContent=h.icon;decorate(h.theme);selectMusicTheme(h.theme);
 if(h.theme==='newyear'&&h.countdown){
  title.textContent='Countdown to '+h.year;
  timer.hidden=false;centralNote.hidden=false;
  // January 1 is Central Standard Time (UTC−06:00) in America/Chicago.
  target=Date.UTC(h.year,0,1,6,0,0,0);
  timer.setAttribute('aria-label','Time until New Year '+h.year+' at midnight Central Time');
  updateTimer();startFrames();
 }else{
  title.textContent=h.message+(h.theme==='newyear'?' '+h.year+'!':'!');
  timer.hidden=true;centralNote.hidden=true;
 }
}
if('IntersectionObserver' in window){new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(visible){if(target)updateTimer();startFrames();}else cancelFrames();},{threshold:0}).observe(banner);}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelFrames();else sync();});
window.addEventListener('pageshow',sync);
window.addEventListener('pagehide',cancelFrames);
sync();setInterval(sync,15000);
})();
