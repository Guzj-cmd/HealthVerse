import {speakFairy,stopFairyVoice,prepareFairyVoice} from './fairy-speech.mjs?v=reference3';
import {createDemonstrationScene} from './demonstration-scene.mjs?v=reference3';

const page=document.querySelector('[data-screen=demonstration]'),root=document.getElementById('postureDemo');
const tasks=[
 {id:'tidy',icon:'◇',title:'整理桌面',sub:'常用物品放在方便够到的位置',duration:5,focus:'space',titleEnd:'常用的东西，就放近一点',say:'先给学习腾出小空间！屏幕和作业放在正前方，常用物品放近一点，水杯留在旁边。这样就不用总扭着身体啦。'},
 {id:'sit',icon:'↓',title:'坐上椅子',sub:'双脚稳定 · 慢慢坐下',duration:12,focus:'seat',titleEnd:'慢慢坐下，让椅子接住你',say:'先站稳，确认椅子就在身后。慢慢弯膝坐下，让座位托住身体。坐稳以后，再检查脚有没有支撑哦。'},
 {id:'break',icon:'↑',title:'起身休息',sub:'放下手边的事 · 平稳起身',duration:32,focus:'feet',titleEnd:'先收回双手，再稳稳站起来',say:'休息一下吧！先放下手里的东西，把脚放稳，身体稍微向前，再慢慢站起来。不用比谁站得快哦。'},
 {id:'computer',icon:'⌨',title:'使用电脑',sub:'坐下 · 找到支撑 · 敲键盘',duration:32,focus:'hands',titleEnd:'轻轻敲键盘，肩膀不用帮忙',say:'看这里呀！键盘靠近一点，肩膀放轻松，手腕顺着前臂。轻轻敲就好，不用把肩膀耸起来哦。'},
 {id:'reading',icon:'▤',title:'读书',sub:'放好书本 · 自然看向页面',duration:32,focus:'head',titleEnd:'把书放好，再自然地看',say:'书本放在正前方啦！眼睛自然看向书页，不用一直把头伸过去。看久了，也记得换换姿势哦。'},
 {id:'writing',icon:'✎',title:'写字',sub:'扶好纸张 · 手臂有支撑',duration:32,focus:'hands',titleEnd:'一只手扶纸，一只手轻轻写',say:'我们慢慢写。左手轻轻扶住纸，右手握笔，前臂靠在桌面上。别为了看清字，把身体越凑越近呀。'}
];
let task=tasks.find(item=>item.id==='sit'),time=0,playing=false,ready=false,loading=false,scene=null,raf=0,last=0,activeCue=null,visited=new Set(),voice=true,speed=1,utterance=null,run=0;
const common=[
 {at:4.8,focus:'space',title:'先整理一个方便操作的小空间',text:'屏幕与常用物品放在正前方，给前臂和腿留下空间。',say:'你好呀，我是小伴！先把常用物品放到方便够到的位置。桌上留出手臂的空间，桌下也别挡住双脚哦。'},
 {at:11,focus:'seat',title:'坐稳以后，先检查支撑',text:'座位托住身体，双脚有支撑；身高不同，椅子也要跟着调整。',say:'坐稳啦！让座位托住身体，双脚稳稳落地。如果脚够不到，别踮着脚，可以调整座椅或增加合适的脚踏。'},
 {at:17,focus:'hands',title:'让工作区靠近你',text:'肩膀放松，手肘留在身体附近，前臂自然靠近桌面。',say:'看我的手臂！不用向前伸得很远，也不用耸肩。让工作区靠近身体，手臂就能轻松一点啦。'}
];
const activityLessons={
 computer:{at:17,focus:'screen',title:'看屏幕，不用伸着脖子找画面',text:'屏幕正对身体，视线自然落向画面；头颈保持舒展，再检查键盘是不是够得着。',say:'屏幕放在正前方，视线自然落下，别伸着脖子找画面哦。'},
 reading:{at:17,focus:'reading',title:'调整书本，让视线和脖子都轻松',text:'把书放在正前方，按需要用书架调整倾角。眼睛可以向下看，脖子不用持续前伸。',say:'把书稍微抬高一点。眼睛看向书页，脖子不用一直往前伸哦。'},
 writing:{at:17,focus:'hands',title:'扶纸、握笔，各有自己的位置',text:'一只手稳定纸张，另一只手握笔。前臂有支撑，手腕顺着前臂，不用耸肩用力。',say:'一只手扶纸，一只手握笔。手臂有支撑，肩膀就不用耸起来啦。'}
};
function cues(){const c=common.filter(c=>c.at<task.duration-.1).map(c=>({...c}));if(activityLessons[task.id])c[2]={...activityLessons[task.id]};if(task.id==='tidy')c.splice(0,c.length);if(task.id==='sit')c.splice(1);c.push({at:task.id==='tidy'?4.5:task.id==='sit'?11:task.id==='break'?28:24,focus:task.id==='writing'?'head':task.focus,title:task.id==='writing'?'写着写着，也别越凑越近':task.titleEnd,text:task.say,say:task.say});return c;}
root.innerHTML=`
 <div class="demo-taskbar" role="group" aria-label="让角色做什么">${tasks.map((t,i)=>`<button type="button" data-demo-task="${t.id}" aria-pressed="${i===0}"><i aria-hidden="true">${t.icon}</i><span><b>${t.title}</b><small>${t.sub}</small></span></button>`).join('')}</div>
 <div class="demo-workspace">
  <article class="demo-stage-card">
   <header class="demo-stage-head"><div><span class="demo-kicker">小伴的动作课堂</span><h2 id="demoTaskTitle">使用电脑</h2></div><span id="demoState" role="status">正在准备角色</span></header>
   <div class="demo-viewport" id="demoViewport"><div id="demoLoading" role="status">正在准备立体角色与学习空间…</div>
    <div class="demo-camera" role="group" aria-label="示范视角"><button type="button" data-demo-view="front">正面</button><button type="button" data-demo-view="side">侧面</button><button type="button" data-demo-view="oblique" aria-pressed="true">斜侧面</button><button type="button" id="demoWhole">看完整场景</button></div>
    <div class="demo-caption" id="demoActionLabel">准备工作区</div>
   </div>
   <div class="demo-transport"><button type="button" id="demoPlay" class="demo-primary" disabled>开始示范</button><button type="button" id="demoRestart" disabled>从头再看</button><label>速度 <select id="demoSpeed" aria-label="示范播放速度"><option value="0.5">0.5× 慢放</option><option value="1" selected>1× 正常</option></select></label><output id="demoTime">0:00 / 0:32</output></div>
   <input type="range" id="demoTimeline" aria-label="示范时间轴" min="0" max="32" step="0.05" value="0" disabled>
   <p class="demo-timeline-note">关键节点会停下来讲解，点“继续示范”再往下看。</p>
  </article>
  <aside class="demo-guide">
   <div class="demo-guide-heading"><span class="demo-kicker">一起看，一起试</span><h2>这一段，跟小伴学</h2></div>
   <div class="demo-bubble" id="demoBubble" aria-live="polite"><span class="demo-bubble-tag">小精灵 · 小伴</span><h3 id="demoCueTitle">你想让我做什么？</h3><p id="demoCueText">选一种活动，再点击“开始示范”。到了关键动作，我会出现，带你放大看清楚。</p><div class="demo-bubble-actions"><button type="button" id="demoContinue" class="demo-primary" hidden>看懂了，继续示范</button></div><span id="demoVoiceStatus" class="demo-voice-note" hidden>静音讲解</span></div>
   <ol class="demo-chapters" id="demoChapters" aria-label="示范关键节点"></ol>
   <div class="demo-next"><p>看懂了，就亲手试试看。</p><button type="button" id="demoPractice">去坐姿练习 →</button></div>
  </aside>
 </div>`;
const $=id=>document.getElementById(id),format=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
let voiceToken=0;
 function stopVoice(){voiceToken++;stopFairyVoice();}
 async function speak(text){const token=++voiceToken;const result=await speakFairy(text,'demonstration',message=>{if(token===voiceToken)$('demoVoiceStatus').textContent=message;});if(result==='ended'&&token===voiceToken){dismiss();}}
 const bubble=$('demoBubble'),viewport=$('demoViewport');
const intro=document.createElement('p');intro.className='demo-guide-intro';intro.textContent='到关键动作时，小伴会在场景里停下来讲解。点气泡里的“继续示范”再往下看。';bubble.replaceWith(intro);viewport.append(bubble);bubble.hidden=true;
const ns='http://www.w3.org/2000/svg',tail=document.createElementNS(ns,'svg'),tailPath=document.createElementNS(ns,'path');tail.classList.add('demo-speech-tail');tail.setAttribute('aria-hidden','true');tail.append(tailPath);viewport.append(tail);tail.hidden=true;
bubble.addEventListener('pointerdown',e=>e.stopPropagation());
function positionBubble(){const anchor=scene?.guideAnchor();bubble.hidden=!anchor;tail.style.display=anchor?'block':'none';if(!anchor)return;const w=viewport.clientWidth,h=viewport.clientHeight,bw=bubble.offsetWidth,bh=bubble.offsetHeight,m=anchor.mouth;let x,y;
 if(w<600){x=(w-bw)/2;y=60;}else{x=Math.min(w-bw-12,Math.max(12,m.x+32));y=Math.min(h-bh-48,Math.max(66,m.y-bh*.35));}
 bubble.style.left=x+'px';bubble.style.top=y+'px';
 const nearest={x:Math.max(x+16,Math.min(x+bw-16,m.x)),y:Math.max(y+16,Math.min(y+bh-16,m.y))};
 const horizontal=m.x<x||m.x>x+bw;if(horizontal){nearest.x=m.x<x?x:x+bw;}else{nearest.y=m.y<y?y:y+bh;}
 const a=horizontal?{x:nearest.x,y:nearest.y-8}:{x:nearest.x-8,y:nearest.y},b=horizontal?{x:nearest.x,y:nearest.y+8}:{x:nearest.x+8,y:nearest.y};
 tail.setAttribute('viewBox',`0 0 ${w} ${h}`);tailPath.setAttribute('d',`M ${a.x} ${a.y} Q ${(a.x+m.x)/2} ${m.y} ${m.x} ${m.y} Q ${(b.x+m.x)/2} ${m.y+3} ${b.x} ${b.y} Z`);
}
function chapters(){const all=cues();$('demoChapters').innerHTML=all.map((c,i)=>`<li><button type="button" data-demo-cue="${i}" aria-current="false"><span>${String(i+1).padStart(2,'0')}</span><b>${c.title}</b><small>${format(c.at)}</small></button></li>`).join('');}
function setPlaying(on){playing=on&&ready;last=0;$('demoPlay').textContent=playing?'暂停示范':time>=task.duration?'重新播放':time>0?'继续播放':'开始示范';$('demoPlay').setAttribute('aria-pressed',String(playing));$('demoState').textContent=playing?'正在示范':activeCue?'暂停观察':time>=task.duration?'本次示范完成':ready?'准备好了':'正在准备角色';}
function renderTime(){root.dataset.task=task.id;root.dataset.time=time.toFixed(2);$('demoTimeline').value=time;$('demoTime').textContent=format(time)+' / '+format(task.duration);$('demoActionLabel').textContent=time<5?'整理学习空间':time<11?'双脚站稳，慢慢坐下':time<18?'让手臂找到自然支撑':task.id==='break'?'放下手边的事，平稳起身':task.title;}
function showCue(c,index){setPlaying(false);activeCue=c;visited.add(index);scene?.update(time,task.id);scene?.teach(c.focus);$('demoCueTitle').textContent=c.title;$('demoCueText').textContent=c.text;$('demoContinue').hidden=false;$('demoState').textContent='暂停观察';root.dataset.teaching='true';bubble.hidden=false;$('demoChapters').querySelectorAll('button').forEach((b,i)=>{b.setAttribute('aria-current',String(i===index));b.classList.toggle('seen',visited.has(i));});speak(c.say);}
function dismiss(){activeCue=null;bubble.hidden=true;tail.style.display='none';root.dataset.teaching='false';scene?.teach(null);scene?.view('oblique');$('demoContinue').hidden=true;stopVoice();}
function startTask(id,autoplay=false){task=tasks.find(t=>t.id===id)||tasks[0];run++;dismiss();time=0;visited=new Set();$('demoTaskTitle').textContent=task.title;$('demoTimeline').max=task.duration;root.querySelectorAll('[data-demo-task]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.demoTask===id)));$('demoCueTitle').textContent='来看看怎样'+task.title;$('demoCueText').textContent='小伴会在关键节点暂停并放大讲解。你可以拖动场景换个角度，也可以直接选择下面的节点。';chapters();scene?.update(0,id);renderTime();setPlaying(autoplay);}
function tick(now){raf=0;if(!page.classList.contains('active')||document.hidden){setPlaying(false);return;}if(playing){const delta=last?Math.min(.1,(now-last)/1000)*speed:0;const next=Math.min(task.duration,time+delta);const i=cues().findIndex((c,i)=>!visited.has(i)&&c.at>time-0.0001&&c.at<=next);if(i>=0){time=cues()[i].at;showCue(cues()[i],i);}else time=next;scene.update(time,task.id);renderTime();if(time>=task.duration){setPlaying(false);$('demoCueTitle').textContent='这一遍，你已经看完啦';$('demoCueText').textContent='可以换一种活动继续观察，也可以到坐姿练习中亲手调整。看完示范不等于实际姿势已经达标。';}}last=now;scene?.render(now);positionBubble();raf=requestAnimationFrame(tick);}
async function activate(){if(!page.classList.contains('active')){setPlaying(false);stopVoice();cancelAnimationFrame(raf);raf=0;return;}if(!ready&&!loading){loading=true;try{scene=await createDemonstrationScene($('demoViewport'));ready=true;$('demoLoading').hidden=true;root.dataset.ready='true';for(const id of ['demoPlay','demoRestart','demoTimeline'])$(id).disabled=false;scene.update(time,task.id);setPlaying(false);}catch(e){$('demoLoading').innerHTML='角色未能完整载入。<button type="button" id="demoRetry">重新载入</button>';$('demoRetry').onclick=activate;console.error('Demonstration',e);}finally{loading=false;}}if(ready&&!raf&&page.classList.contains('active'))raf=requestAnimationFrame(tick);}
new MutationObserver(activate).observe(page,{attributes:true,attributeFilter:['class']});document.addEventListener('visibilitychange',()=>{if(document.hidden){setPlaying(false);stopVoice();}else activate();});
root.addEventListener('click',e=>{const taskButton=e.target.closest('[data-demo-task]');if(taskButton){startTask(taskButton.dataset.demoTask,true);return;}const step=e.target.closest('[data-demo-cue]');if(step&&ready){const i=Number(step.dataset.demoCue);time=cues()[i].at;renderTime();showCue(cues()[i],i);return;}const view=e.target.closest('[data-demo-view]');if(view){scene?.view(view.dataset.demoView,activeCue?.focus||'whole');root.querySelectorAll('[data-demo-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===view)));}});
$('demoPlay').onclick=()=>{if(time>=task.duration){startTask(task.id,true);return;}if(activeCue)dismiss();setPlaying(!playing);};
$('demoRestart').onclick=()=>startTask(task.id,true);$('demoContinue').onclick=()=>{dismiss();setPlaying(true);};
$('demoWhole').onclick=()=>scene?.view('oblique','whole');$('demoSpeed').onchange=e=>speed=Number(e.target.value);
$('demoTimeline').oninput=e=>{dismiss();setPlaying(false);time=Number(e.target.value);visited=new Set(cues().flatMap((c,i)=>c.at<=time?[i]:[]));scene?.update(time,task.id);renderTime();$('demoCueTitle').textContent='在这里慢慢观察';$('demoCueText').textContent='点击节点可以重听这一段讲解，或继续播放动作。';};
$('demoPractice').onclick=()=>{setPlaying(false);stopVoice();document.querySelector('[data-view=studio]').click();};
for(const c of common)prepareFairyVoice(c.say,true).catch(()=>{});
 startTask(task.id);activate();
// Read-only inspection for playback/contact regression checks; no editing API.
window.HealthVerseDemonstration=Object.freeze({snapshot:()=>({task:task.id,time,playing,ready,teaching:Boolean(activeCue),...scene?.inspect()})});
