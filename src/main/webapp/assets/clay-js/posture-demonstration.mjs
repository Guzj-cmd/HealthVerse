import {lessons} from './demo-lessons.mjs';
import {createLessonVoice} from './demo-voice.mjs';
import {followSpeaker} from './entrance-dialogue.mjs?v=speech90';
import {createDemonstrationScene} from './demonstration-scene.mjs?v=single92';
import {activities,activityFromEvent} from './learning-activities.mjs?v=follow90';

const page=document.querySelector('[data-screen=demonstration]'),root=document.getElementById('postureDemo');
const tasks=[
 {id:'tidy',icon:'◇',title:'整理桌面',sub:'常用物品放在方便够到的位置',duration:5,focus:'space',titleEnd:'常用的东西，就放近一点',say:'先给学习腾出小空间！先看看这项活动会用到什么，把常用物品放近一点，水杯留在旁边。这样就不用总扭着身体啦。'},
 {id:'sit',icon:'↓',title:'坐上椅子',sub:'双脚稳定 · 慢慢坐下',duration:12,focus:'seat',titleEnd:'慢慢坐下，让椅子接住你',say:'先站稳，确认椅子就在身后。慢慢弯膝坐下，让座位托住身体。坐稳以后，再检查脚有没有支撑哦。'},
 {id:'break',icon:'↑',title:'起身休息',sub:'放下手边的事 · 平稳起身',duration:32,focus:'feet',titleEnd:'先收回双手，再稳稳站起来',say:'休息一下吧！先放下手里的东西，把脚放稳，身体稍微向前，再慢慢站起来。不用比谁站得快哦。'},
 {id:'computer',icon:'⌨',title:'使用电脑',sub:'坐下 · 找到支撑 · 敲键盘',duration:32,focus:'hands',titleEnd:'轻轻敲键盘，肩膀不用帮忙',say:'看这里呀！键盘靠近一点，肩膀放轻松，手腕顺着前臂。轻轻敲就好，不用把肩膀耸起来哦。'},
 {id:'reading',icon:'▤',title:'阅读书籍',sub:'放好书本 · 自然看向页面',duration:32,focus:'head',titleEnd:'把书放好，再自然地看',say:'书本放在正前方啦！眼睛自然看向书页，不用一直把头伸过去。看久了，也记得换换姿势哦。'},
 {id:'writing',icon:'✎',title:'写作业',sub:'扶好纸张 · 手臂有支撑',duration:32,focus:'hands',titleEnd:'一只手扶纸，一只手轻轻写',say:'我们慢慢写。左手轻轻扶住纸，右手握笔，前臂靠在桌面上。别为了看清字，把身体越凑越近呀。'}
];
for(const [id,icon] of Object.entries({phone:'▯',classroom:'▱',eating:'◡',chat:'◌',rest:'☾'})){
 const a=activities[id];
 tasks.push({id,icon,title:a.name,sub:a.form,duration:32,focus:a.focus,titleEnd:a.action,say:a.support});
}
let task=tasks.find(item=>item.id==='sit'),time=0,playing=false,ready=false,loading=false,scene=null,raf=0,last=0,activeCue=null,visited=new Set(),speed=1;
// Expose the activity itself on the timeline. Preparation movements have separate cards.
const clips = {tidy:[0,5], sit:[5,12], break:[19,32]};
for (const item of tasks) {
  const [start,end] = clips[item.id] || [18,32];
  item.start = start;
  item.duration = end - start;
}
function cues() {
  const lines=lessons[task.id];
  return lines.map(([focus,title,text], index) => ({
    focus,title,text,at:task.duration*index/lines.length
  }));
}
function applyPose() { scene?.update(task.start+time,task.id); }
root.innerHTML=`
 <div class="demo-taskbar" role="group" aria-label="让角色做什么">${tasks.map((t,i)=>`<button type="button" data-demo-task="${t.id}" aria-pressed="${i===0}"><i aria-hidden="true">${t.icon}</i><span><b>${t.title}</b><small>${t.sub}</small></span></button>`).join('')}</div>
 <div class="demo-workspace">
  <article class="demo-stage-card"><div class="demo-sculpture-shell">
   <header class="demo-stage-head"><div><span class="demo-kicker">小伴的动作课堂</span><h2 id="demoTaskTitle">使用电脑</h2></div><span id="demoState" role="status">正在准备角色</span></header>
   <div class="demo-viewport" id="demoViewport"><div id="demoLoading" role="status">正在准备立体角色与学习空间…</div>
    <div class="demo-camera" role="group" aria-label="示范视角"><button type="button" data-demo-view="front">正面</button><button type="button" data-demo-view="side">侧面</button><button type="button" data-demo-view="oblique" aria-pressed="true">斜侧面</button><button type="button" id="demoWhole">看完整场景</button><button type="button" id="demoQuickPlay" disabled>播放</button><button type="button" id="demoSound">讲解静音</button></div>
   </div></div>
   <div class="demo-transport"><span class="demo-action-description" id="demoActionLabel">准备工作区</span><button type="button" id="demoPlay" class="demo-primary" disabled>开始示范</button><button type="button" id="demoRestart" disabled>从头再看</button><label>速度 <select id="demoSpeed" aria-label="示范播放速度"><option value="0.5">0.5× 慢放</option><option value="1" selected>1× 正常</option></select></label><output id="demoTime">0:00 / 0:32</output></div>
   <input type="range" id="demoTimeline" aria-label="示范时间轴" min="0" max="32" step="0.05" value="0" disabled>
   <p class="demo-timeline-note">点选讲解节点可暂停观察，再点“继续示范”恢复播放。</p>
  </article>
  <aside class="demo-guide">
   <div class="demo-guide-heading"><span class="demo-kicker">一起看，一起试</span><h2>这一段，跟小伴学</h2></div>
   <div class="demo-bubble" id="demoBubble" aria-live="polite"><span class="demo-bubble-tag">小精灵 · 小伴</span><h3 id="demoCueTitle">你想让我做什么？</h3><p id="demoCueText">选中活动即可观看。点选讲解节点可以近看一个动作。</p><div class="demo-bubble-actions"><button type="button" id="demoContinue" class="demo-primary" hidden>看懂了，继续示范</button></div><span id="demoVoiceStatus" class="demo-voice-note" hidden>静音讲解</span></div>
   <ol class="demo-chapters" id="demoChapters" aria-label="示范关键节点"></ol>
   <div class="demo-next"><p>看懂了，就亲手试试看。</p><button type="button" id="demoPractice">去坐姿练习 →</button></div>
  </aside>
 </div>`;
const $=id=>document.getElementById(id),format=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
const voice=createLessonVoice($('demoSound'));
let shownIndex=-1;
const bubble=$('demoBubble'),viewport=$('demoViewport');
const intro=document.createElement('p');intro.className='demo-guide-intro';intro.textContent='小伴会边示范边讲解。点下面的节点，可以暂停动作、重听这一段。';bubble.replaceWith(intro);viewport.append(bubble);bubble.hidden=true;
const ns='http://www.w3.org/2000/svg',tail=document.createElementNS(ns,'svg'),tailPath=document.createElementNS(ns,'path');tail.classList.add('demo-speech-tail');tail.setAttribute('aria-hidden','true');tail.append(tailPath);viewport.append(tail);tail.hidden=true;
bubble.addEventListener('pointerdown',e=>e.stopPropagation());
const followGuide=followSpeaker();
function positionBubble(){const anchor=scene?.guideAnchor();bubble.hidden=!anchor;tail.style.display=anchor?'block':'none';if(!anchor)return;const w=viewport.clientWidth,h=viewport.clientHeight,bw=bubble.offsetWidth,m=anchor.mouth;
 const rect=viewport.getBoundingClientRect();
 let top=8,bottom=h-8;
 const toolbar=page.querySelector('.context-toolbar');
 for(const controls of [viewport.querySelector('.demo-camera'),toolbar]){
   if(!controls)continue;
   const r=controls.getBoundingClientRect();
   if(!r.height||r.bottom<=rect.top||r.top>=rect.bottom)continue;
   if(r.top < rect.top+h/2)top=Math.max(top,r.bottom-rect.top+8);
   else bottom=Math.min(bottom,r.top-rect.top-8);
 }
 bubble.style.maxHeight=Math.max(32,bottom-top)+'px';
 const bh=bubble.offsetHeight,{x,y}=followGuide(m,w,h,bw,bh,top,bottom);
 bubble.style.left=x+'px';bubble.style.top=y+'px';
 const nearest={x:Math.max(x+16,Math.min(x+bw-16,m.x)),y:Math.max(y+16,Math.min(y+bh-16,m.y))};
 const horizontal=m.x<x||m.x>x+bw;if(horizontal){nearest.x=m.x<x?x:x+bw;}else{nearest.y=m.y<y?y:y+bh;}
 const a=horizontal?{x:nearest.x,y:nearest.y-8}:{x:nearest.x-8,y:nearest.y},b=horizontal?{x:nearest.x,y:nearest.y+8}:{x:nearest.x+8,y:nearest.y};
 tail.setAttribute('viewBox',`0 0 ${w} ${h}`);tailPath.setAttribute('d',`M ${a.x} ${a.y} Q ${(a.x+m.x)/2} ${m.y} ${m.x} ${m.y} Q ${(b.x+m.x)/2} ${m.y+3} ${b.x} ${b.y} Z`);
}
function chapters(){const all=cues();$('demoChapters').innerHTML=all.map((c,i)=>`<li><button type="button" data-demo-cue="${i}" aria-current="false"><span>${String(i+1).padStart(2,'0')}</span><b>${c.title}</b><small>${format(c.at)}</small></button></li>`).join('');}
let requested=false, wasActive=false;
function syncPlayback() {
  const previous=playing;
  playing=Boolean(requested && ready && page.classList.contains('active') && !document.hidden &&
    document.documentElement.dataset.roomIntro!=='true');
  if(!playing && previous)voice.pause();
  if(playing && !previous && shownIndex===currentIndex() && !activeCue){
    voice.select(task.id,shownIndex,time-cues()[shownIndex].at);voice.play();
  }
  last=0;
  const label=playing?'暂停示范':time>=task.duration?'重新播放':time>0?'继续播放':'播放示范';
  for(const button of [$('demoPlay'),$('demoQuickPlay')]){
    button.textContent=label;button.setAttribute('aria-pressed',String(playing));
  }
  $('demoState').textContent=playing?'正在示范':activeCue?'暂停观察':time>=task.duration?'本次示范完成':ready?'已暂停':'正在准备角色';
}
function setPlaying(on){requested=on;syncPlayback();}
function renderTime(){
  root.dataset.task=task.id;root.dataset.time=time.toFixed(2);$('demoTimeline').value=time;
  $('demoTime').textContent=format(time)+' / '+format(task.duration);
  const points=cues();
  $('demoActionLabel').textContent=points[currentIndex()].title;
}
function presentCue(index, closeUp, sound=true) {
  const c=cues()[index];
  shownIndex=index;
  visited.add(index);
  scene.teach(c.focus,closeUp);
  $('demoCueTitle').textContent=c.title;
  $('demoCueText').textContent=c.text;
  $('demoContinue').hidden=!closeUp;
  bubble.hidden=false;
  root.dataset.teaching=String(closeUp);
  root.dataset.narration=String(index);
  $('demoChapters').querySelectorAll('button').forEach((button,i)=>{
    button.setAttribute('aria-current',String(i===index));
    button.classList.toggle('seen',visited.has(i));
  });
  voice.select(task.id,index,closeUp ? 0 : time-c.at);
  if(sound)voice.play();
}
function currentIndex(){return Math.max(0,cues().findLastIndex(c=>time>=c.at));}
function showCue(c,index){
  setPlaying(false);activeCue=c;applyPose();presentCue(index,true);
  $('demoState').textContent='暂停观察';
}
function dismiss(){
  const wasTeaching=Boolean(activeCue);
  activeCue=null;shownIndex=-1;delete root.dataset.narration;
  bubble.hidden=true;tail.style.display='none';root.dataset.teaching='false';
  scene?.teach(null);voice.clear();
  if(wasTeaching)scene?.view(root.querySelector('[data-demo-view][aria-pressed=true]')?.dataset.demoView||'oblique');
  $('demoContinue').hidden=true;
}
function revealTask(){
 const bar=root.querySelector('.demo-taskbar'),active=bar.querySelector('[aria-pressed=true]');
 if(!active||!bar.clientWidth)return;
 const b=bar.getBoundingClientRect(),a=active.getBoundingClientRect();
 if(a.left<b.left||a.right>b.right)bar.scrollLeft+=a.left-b.left-8;
}
function startTask(id,autoplay=true){task=tasks.find(t=>t.id===id)||tasks[0];dismiss();time=0;visited=new Set();$('demoTaskTitle').textContent=task.title;$('demoTimeline').max=task.duration;root.querySelectorAll('[data-demo-task]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.demoTask===id)));revealTask();$('demoCueTitle').textContent='来看看怎样'+task.title;$('demoCueText').textContent='观看连续示范，或点选节点查看动作细节。';chapters();applyPose();renderTime();setPlaying(autoplay);}
function tick(now){
  raf=0;
  if(!page.classList.contains('active')||document.hidden)return;
  if(playing){
    if(last)time=Math.min(task.duration,time+(now-last)/1000*speed);
    applyPose(); renderTime();
    if(shownIndex!==currentIndex())presentCue(currentIndex(),false);
    if(time>=task.duration)setPlaying(false);
  }
  last=now;
  scene?.render(now);positionBubble();raf=requestAnimationFrame(tick);
}
async function activate(){
  if(!page.classList.contains('active')){
    wasActive=false;setPlaying(false);voice.pause();cancelAnimationFrame(raf);raf=0;return;
  }
  if(!wasActive){
    wasActive=true;
    startTask(activityFromEvent()||task.id,true);
  }
  if(!ready&&!loading){
    loading=true;
    try{
      scene=await createDemonstrationScene($('demoViewport'));
      ready=true;$('demoLoading').hidden=true;root.dataset.ready='true';
      for(const id of ['demoQuickPlay','demoPlay','demoRestart','demoTimeline'])$(id).disabled=false;
      applyPose();syncPlayback();
    }catch(e){
      $('demoLoading').innerHTML='角色未能完整载入。<button type="button" id="demoRetry">重新载入</button>';
      $('demoRetry').onclick=activate;console.error('Demonstration',e);
    }finally{loading=false;}
  }
  if(ready&&!raf&&!document.hidden&&page.classList.contains('active')){
    revealTask();raf=requestAnimationFrame(tick);
  }
}
new MutationObserver(activate).observe(page,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',()=>{
  syncPlayback();
  if(document.hidden){voice.pause();cancelAnimationFrame(raf);raf=0;}else activate();
});
window.addEventListener('hv-room-intro',syncPlayback);
root.addEventListener('click',e=>{const taskButton=e.target.closest('[data-demo-task]');if(taskButton){const id=taskButton.dataset.demoTask;if(activities[id]&&window.HVPostureContext&&window.HVPostureContext.currentActivity()!==id)window.HVPostureContext.selectActivity(id);else startTask(id,true);return;}const step=e.target.closest('[data-demo-cue]');if(step&&ready){const i=Number(step.dataset.demoCue);time=cues()[i].at;renderTime();showCue(cues()[i],i);return;}const view=e.target.closest('[data-demo-view]');if(view){scene?.view(view.dataset.demoView,activeCue?.focus||'whole');root.querySelectorAll('[data-demo-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===view)));}});
$('demoQuickPlay').onclick=$('demoPlay').onclick=()=>{if(time>=task.duration){startTask(task.id,true);return;}if(activeCue)dismiss();setPlaying(!playing);};
$('demoRestart').onclick=()=>startTask(task.id,true);$('demoContinue').onclick=()=>{dismiss();setPlaying(true);};
$('demoWhole').onclick=()=>scene?.view('oblique','whole');$('demoSpeed').onchange=e=>{speed=Number(e.target.value);voice.setSpeed(speed);};
$('demoTimeline').oninput=e=>{dismiss();setPlaying(false);time=Number(e.target.value);visited=new Set(cues().flatMap((c,i)=>c.at<=time?[i]:[]));applyPose();renderTime();if(ready)presentCue(currentIndex(),false,false);};
$('demoPractice').onclick=()=>{setPlaying(false);voice.pause();document.querySelector('[data-view=studio]').click();};

 window.addEventListener('hv-context-change',e=>{
  const id=activityFromEvent(e);
  if(e.detail?.kind==='demonstration'&&id&&task.id!==id)startTask(id);
 });
 startTask(activityFromEvent()||task.id);activate();
// Read-only inspection for playback/contact regression checks; no editing API.
window.HealthVerseDemonstration=Object.freeze({snapshot:()=>({task:task.id,time,playing,ready,teaching:Boolean(activeCue),...scene?.inspect()})});
