import {offerSurvey} from './survey.mjs?v=scene2';

const root=document.getElementById('arrival');
const motion=document.getElementById('motion');
const enter=document.getElementById('enter');
const survey=document.getElementById('firstVisit');
const copy=root.querySelector('.welcome');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// Split only the wordmark, retaining its two colors and a single accessible name.
const title=copy.querySelector('h1');
const wordmark=title.textContent;
title.setAttribute('aria-label',wordmark);
const split=title.firstChild.textContent.length;
title.replaceChildren(...Array.from(wordmark,(ch,i)=>{
  const letter=document.createElement('span');
  letter.textContent=ch;
  letter.className=i<split?'letter':'letter accent';
  letter.setAttribute('aria-hidden','true');
  letter.style.setProperty('--order',i);
  return letter;
}));
// A short, diminishing wave. Transforms never alter a letter's layout width.
let lastRipple=-Infinity;
function ripple(event){
  if(reduced.matches||root.dataset.stage!=='ready'||performance.now()-lastRipple<150)return;
  const origin=[...title.children].indexOf(event.target);
  if(origin<0)return;
  lastRipple=performance.now();
  Array.from(title.children).forEach((letter,i)=>{
    const distance=Math.abs(i-origin);
    if(distance>2)return;
    const height=[.18,.105,.055][distance];
    const start=getComputedStyle(letter).transform;
    letter.getAnimations().forEach(a=>a.cancel());
    letter.animate([{transform:start},
      {transform:'translateY(-'+height+'em) rotate('+Math.sign(i-origin)*3+'deg)',offset:.4},
      {transform:'scale(1.02,.96)',offset:.77},{transform:'none'}],
      {duration:410,delay:distance*68,easing:'ease-in-out',fill:'backwards'});
  });
}
title.addEventListener('pointerover',ripple);
title.addEventListener('pointerdown',ripple);
let start=0,leaving=0,frame=0,last=-Infinity,draw,px=0,py=0,tx=0,ty=0;
let approach=null;
const skipIcon='<path d="M5 5l10 7-10 7zm14 0v14"/>';
const replayIcon='<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>';
function phase(state) {
  if(root.dataset.stage===state)return;
  root.dataset.stage=state;
  const ready=state==='ready';
  copy.inert=state==='flight'||state==='approach'||state==='setup';
  motion.hidden=reduced.matches||state==='entering'||state==='setup';
  motion.innerHTML=(ready?'重播动画':'跳过动画')+'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+(ready?replayIcon:skipIcon)+'</svg>';
}
function display(ms){
  cancelAnimationFrame(frame);
  if(!draw)return;
  const t=(ms-start)*.001;
  if(window.healthVerseDesktop || ms-last>30 || leaving || reduced.matches || approach){
    // Match pointer damping to elapsed time at any display refresh rate.
    const blend=1-Math.pow(.927,Math.min(100,Math.max(0,ms-last))*.03);
    last=ms;
    px+=(tx-px)*blend;py+=(ty-py)*blend;
    const focus=approach?Math.min(1,(ms-approach.start)/2200):0;
    const bounds=draw(t,reduced.matches?1:ms*.001,leaving?Math.min(1,(ms-leaving)/520):0,px,py,focus);
    if(bounds){
      survey.style.width=bounds.width+'px';
      survey.style.height=bounds.height+'px';
      presentSurvey();
      return; // Hold this exact shot until a resize or navigation.
    }
    if(!leaving&&!approach)phase(t>=7.14?'ready':t>=5.12?'landing':'flight');
  }
  if(!reduced.matches&&!document.hidden)frame=requestAnimationFrame(display);
}
function play(skip){
  approach=null;
  leaving=0;last=-Infinity;start=performance.now()-(skip?7500:0);
  phase(skip?'ready':'flight');
  display(performance.now());
}
function finish(){
  if(approach){approach.start=-Infinity;display(performance.now());return}
  play(true);enter.focus({preventScroll:true});
}
motion.onclick=()=>root.dataset.stage==='ready'?play(false):finish();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!leaving&&draw&&!document.querySelector('dialog[open]'))finish()});
window.addEventListener('pointermove',e=>{tx=e.clientX/innerWidth-.5;ty=e.clientY/innerHeight-.5});
enter.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  if(leaving||approach)return;
  offerSurvey(openWorkspace,show=>{
    approach={start:reduced.matches?-Infinity:performance.now(),show};
    phase('approach');
    if(draw)display(performance.now());
    else presentSurvey();
  });
});
function presentSurvey(){
  if(!approach.show)return;
  phase('setup');
  approach.show();
  approach.show=null;
}
survey.oncancel=()=>{
  if(draw)play(true);
  else{approach=null;phase('ready');motion.hidden=true}
  enter.focus({preventScroll:true});
};
function openWorkspace(){
  if(approach||!draw||reduced.matches)return location.assign(enter.href);
  leaving=performance.now();
  phase('entering');
  setTimeout(()=>location.assign(enter.href),510);
}
// Check account changes both across tabs and after navigating back.
function loginRevision(){
  try{return localStorage.getItem('healthverse.login-change')}catch{return null}
}
const initialLogin=loginRevision();
window.addEventListener('storage',e=>{if(e.key==='healthverse.login-change')location.reload()});
function restore(){
  if(survey.open)survey.close();
  approach=null;
  if(!draw){phase('ready');motion.hidden=true;return}
  play(true);
  motion.hidden=reduced.matches;
}
window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  if(loginRevision()!==initialLogin)location.reload();
  else restore();
});
reduced.addEventListener('change',()=>approach?finish():restore());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)display(performance.now())});
window.addEventListener('resize',()=>{if(reduced.matches||approach)display(performance.now())});
function fallback(){
  cancelAnimationFrame(frame);draw=null;phase('ready');root.classList.add('still');motion.hidden=true;
  document.getElementById('sky').hidden=true;
  if(approach){
    survey.style.removeProperty('width');survey.style.removeProperty('height');
    phase('setup');presentSurvey();
  }
}
const canvas=document.getElementById('sky');
canvas.addEventListener('webglcontextlost',fallback);
if(!location.hash || !/^#(sense|analytics|ranking|reflection|reflection-mine|reflection-demo|reflection-example|records|memory|experiment)$/.test(location.hash)){
  phase('flight');
  try{
    const {createFlight}=await import('./scene.mjs?v=laptop2');
    draw=createFlight(canvas);
    play(reduced.matches);
  }catch(error){console.warn('3D opening unavailable',error);fallback()}
}
