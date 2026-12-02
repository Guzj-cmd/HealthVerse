import './learning-experience.mjs?v=reference3';
import {requestedReturn} from './practice-return.mjs?v=reference3';
import {currentContext} from './context-scenes.mjs?v=scenes91';

const $=s=>document.querySelector(s);
function selectReflection(name){
 for(const b of document.querySelectorAll('[data-reflection-tab]')){
  const selected=b.dataset.reflectionTab===name;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;
 }
 $('#reflectionVideoPanel').hidden=name!=='video';$('#reflectionRecordsPanel').hidden=name!=='records';
 if(name==='records')$('#reflectionRoot video')?.pause();
 window.dispatchEvent(new Event('resize'));
}
for(const b of document.querySelectorAll('[data-reflection-tab]'))b.onclick=()=>selectReflection(b.dataset.reflectionTab);
window.addEventListener('reflection-open',()=>{if(requestedReturn())selectReflection('video');});
window.addEventListener('hashchange',()=>{if(['#records','#memory','#experiment'].includes(location.hash))selectReflection('records');else if(location.hash.startsWith('#reflection'))selectReflection('video');});
selectReflection(['#records','#memory','#experiment'].includes(location.hash)?'records':'video');
document.addEventListener('click',e=>{if(e.target.closest('#returnPracticeVideo'))selectReflection('video');});
const tabs=document.createElement('div');tabs.className='clean-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','挑战类型');
tabs.innerHTML='<button id="challengePoseTab" type="button" role="tab" aria-selected="true" aria-controls="judgmentRoot" data-challenge-tab="pose">辨认坐姿</button><button id="challengeRoomTab" type="button" role="tab" aria-selected="false" aria-controls="learningTask" data-challenge-tab="room">整理桌面</button>';
$('[data-screen=judgment] .screen-head').after(tabs);
function selectChallenge(name){
 for(const b of tabs.children){const on=b.dataset.challengeTab===name;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;}
 $('#judgmentRoot').hidden=name!=='pose';$('#learningTask').hidden=name!=='room';
 window.dispatchEvent(new Event('hv-challenge-tab'));window.dispatchEvent(new Event('resize'));
}
for(const b of tabs.children)b.onclick=()=>selectChallenge(b.dataset.challengeTab);
function matchLayoutTask(){
 const activity=currentContext('judgment').id;
 const deskTask=['writing','computer'].includes(activity);
 if(!deskTask && $('#challengeRoomTab').getAttribute('aria-selected')==='true')selectChallenge('pose');
 tabs.hidden=!deskTask;
}
window.addEventListener('hv-context-change',event=>{if(event.detail.kind==='judgment')matchLayoutTask();});
window.addEventListener('judgment-open',matchLayoutTask);
for(const group of document.querySelectorAll('.clean-tabs')){
 group.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  const buttons=[...group.querySelectorAll('[role=tab]')],i=buttons.indexOf(document.activeElement);if(i<0)return;
  const n=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
  e.preventDefault();buttons[n].click();buttons[n].focus();
 });
}
selectChallenge('pose');
matchLayoutTask();

// Keep the address consistent with the visible page. replaceState avoids a second
// navigation, video seek or camera reset when entering/returning from practice.
let reflectionAddress=['#reflection-example','#records','#memory','#experiment'].includes(location.hash)?location.hash:'#reflection';
window.addEventListener('hashchange',()=>{if(['#reflection','#reflection-example','#records','#memory','#experiment'].includes(location.hash))reflectionAddress=location.hash;});
const syncAddress=()=>{
 const screen=document.querySelector('.view.active')?.dataset.screen;
 const hash={sense:'#sense',body:reflectionAddress,studio:document.querySelector('[data-screen=studio]').classList.contains('show-growth')?'#studio-growth':'#studio',judgment:'#judgment',demonstration:'#demonstration',firstperson:'#firstperson'}[screen];
 if(hash&&location.hash!==hash)history.replaceState(history.state,'',location.pathname+location.search+hash);
};
const addressObserver=new MutationObserver(syncAddress);
document.querySelectorAll('.view').forEach(view=>addressObserver.observe(view,{attributes:true,attributeFilter:['class']}));

