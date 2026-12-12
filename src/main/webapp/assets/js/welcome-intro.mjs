import {createIntroFlow,workspaceHash} from './intro-flow.mjs?v=intro1';

const root=document.querySelector('#introScreen');
const copy=document.querySelector('#introCopy');
const start=document.querySelector('#introStart');
const skip=document.querySelector('#introSkip');
const replay=document.querySelector('#introReplay');
const status=document.querySelector('#introStatus');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function syncDestination(){const url=new URL(start.href,location.href);url.hash=workspaceHash(location.hash);start.href=url.href;}
syncDestination();window.addEventListener('hashchange',syncDestination);
const flow=createIntroFlow({
  reduced:reduced.matches,
  navigate:()=>location.assign(start.href),
  onPhase(phase){
    const moveFocus=phase==='ready'&&document.activeElement===skip;
    if(phase==='building'){
      root.classList.remove('intro-skipped','intro-playing');
      root.dataset.stage=phase;
      void root.getBoundingClientRect();
      root.classList.add('intro-playing');
    }else root.dataset.stage=phase;
    const ready=phase==='ready';
    copy.inert=!ready;start.setAttribute('aria-disabled',String(!ready));
    skip.hidden=ready||phase==='entering';replay.hidden=!ready||reduced.matches;
    if(moveFocus)start.focus({preventScroll:true});
    const messages={building:'积木正在落下，拼成坐在电脑前的人。',assembled:'拼装完成。',split:'电脑向左，人物向右，为你让出中间的位置。',ready:'准备好了，开始你的健康学习时光。',entering:'正在进入 HealthVerse…'};
    status.textContent=messages[phase];
  }
});
function skipAnimation(){root.classList.add('intro-skipped');flow.skip();start.focus({preventScroll:true});}
skip.addEventListener('click',skipAnimation);
replay.addEventListener('click',()=>{flow.play();if(flow.phase==='building')skip.focus({preventScroll:true});});
start.addEventListener('click',event=>{
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button>0)return;
  event.preventDefault();flow.enter();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&['building','assembled','split'].includes(flow.phase)){event.preventDefault();skipAnimation();}});
reduced.addEventListener('change',()=>{root.classList.toggle('intro-skipped',reduced.matches);flow.setReduced(reduced.matches);replay.hidden=flow.phase!=='ready'||reduced.matches;});
window.addEventListener('pageshow',event=>{if(event.persisted){root.classList.add('intro-skipped');flow.restore();}});
window.addEventListener('pagehide',event=>{if(!event.persisted)flow.dispose();});
if(reduced.matches)root.classList.add('intro-skipped');
flow.play();
