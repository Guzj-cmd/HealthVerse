import {contexts,currentContext,chooseContext} from './context-scenes.mjs?v=1';
import {playRoomEntrance} from './scene-entrance.mjs?v=controls2';
const names={studio:'坐姿练习',judgment:'判断挑战',demonstration:'标准动作示范',firstperson:'第一人称体验'};
function randomize(kind){const choices=contexts.filter(c=>c.id!==currentContext(kind).id);const c=choices[crypto.getRandomValues(new Uint32Array(1))[0]%choices.length];chooseContext(kind,c.id);return c;}
if(document.body.dataset.firstPerson==='true'){
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent)return;if(e.data?.type==='hv-context-selection')chooseContext('firstperson',e.data.id);});
}else{
 let active=null,opening=null,goalObserver=null;
 function leave(){opening?.();opening=null;goalObserver?.disconnect();document.body.classList.remove('context-immersed');if(active){active.classList.remove('context-fullscreen');active.querySelector('.context-toolbar')?.remove();active=null;}if(document.fullscreenElement&&!document.getElementById('firstPersonStage')?.matches(':fullscreen'))document.exitFullscreen().catch(()=>{});}
 document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&active)leave();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active)leave();});
 for(const kind of Object.keys(names)){
  const page=document.querySelector('[data-screen="'+kind+'"]'),nav=document.querySelector('[data-view="'+kind+'"]');if(!page||!nav)continue;let entered=false;
  nav.addEventListener('click',()=>{
   opening?.();opening=null;goalObserver?.disconnect();if(active&&active!==page){active.classList.remove('context-fullscreen');active.querySelector('.context-toolbar')?.remove();}active=null;
   const c=randomize(kind),stage=kind==='firstperson'?document.getElementById('firstPersonStage'):page;
   if(kind==='firstperson'){document.body.classList.remove('context-immersed');stage.querySelector('iframe')?.contentWindow?.postMessage({type:'hv-context-selection',id:c.id},location.origin);}
   else{
    entered=page.classList.contains('active');active=page;document.body.classList.add('context-immersed');page.classList.remove('context-tools-open');page.classList.add('context-fullscreen');page.querySelector('.context-toolbar')?.remove();
    const bar=document.createElement('header');bar.className='context-toolbar';bar.innerHTML='<span>'+names[kind]+' <small>· '+c.name+'</small></span><div><button type="button" data-context-tools aria-expanded="false">'+(kind==='judgment'?'查看题目 / 作答':kind==='demonstration'?'选择活动 / 播放':'调整工具')+'</button><button type="button" data-context-exit>退出 ×</button></div>';bar.querySelector('[data-context-exit]').onclick=leave;bar.querySelector('[data-context-tools]').onclick=e=>{const open=page.classList.toggle('context-tools-open');e.currentTarget.setAttribute('aria-expanded',String(open));};page.prepend(bar);
    const task=document.createElement('small');task.className='context-task';bar.firstElementChild.append(task);
    function syncTask(){const title=page.querySelector(kind==='studio'?'#lessonTitle':kind==='demonstration'?'#demoTaskTitle':'.jq-sheet h3')?.textContent||'';const steps=kind==='studio'?page.querySelector('#lessonSteps')?.textContent||'':'';const text=(kind==='demonstration'?'观察示范：':kind==='judgment'?'观察任务：':'本关：')+title+(steps?' · '+steps:'');if(task.textContent!==text)task.textContent=text;}syncTask();goalObserver=new MutationObserver(syncTask);goalObserver.observe(page,{childList:true,subtree:true,characterData:true});
    if(document.fullscreenElement!==page)page.requestFullscreen?.().catch(()=>{});
   }
   opening=playRoomEntrance(stage,kind,c,()=>{page.scrollTop=0;});
  });
  new MutationObserver(()=>{if(page.classList.contains('active'))entered=true;else if(entered&&active===page)leave();}).observe(page,{attributes:true,attributeFilter:['class']});
 }
}

