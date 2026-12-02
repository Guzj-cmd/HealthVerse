import {activities, activityFromEvent, usesWorkSurface} from './learning-activities.mjs?v=follow90';
import {createStudioFeedback} from './studio-feedback.mjs?v=reference3';
import {createStudioResults} from './studio-results.mjs?v=scenes91';

const $=id=>document.getElementById(id);
const advice={
 neck:['neck','调整头颈，让视线更自然地落到屏幕上，也可以配合调整显示器高度。'],
 trunk:['trunk','小幅调整躯干前后角度，让身体更容易获得支撑。'],
 lean:['lean','把躯干向座位中央移回一些，再检查工作区是否在正前方。'],
 screen:['screen','小幅调整显示器高度，比较屏幕与眼睛的位置。'],
 reach:['deskDistance','让键盘更靠近方便够到的位置，可以移动桌子或椅子。'],
 alignment:['deskX','横向移动工作区或椅子，让身体面向操作区域。'],
 feet:['seat','先调整座椅高度，再看双脚能否稳定落地；必要时微调腿部。'],
 desk:['desk','调整桌面高度，使手肘与操作区域更协调。'],
 arms:['LElbow','分别检查左右手臂，小幅调整肘部，避免勉强伸展。'],
 solid:['chairZ','查看碰撞提示，撤销最近一步，或将相碰的人体与家具稍微分开。']
};
const generic=[
 {id:'screen',activity:'computer',name:'01 · 看屏幕总要低头',text:'同学在屏幕前做阅读作业，屏幕放得偏低，头颈一直向前俯。用两次调整，让他更方便地看屏幕。',budget:2,delta:{neck:26,screen:-10},goals:['neck','screen'],allowed:['neck','screen','seat'],hint:'先看屏幕与眼睛的关系，再看头颈。不必把角度调整到某个唯一数值。'},
 {id:'reach',activity:'computer',name:'02 · 键盘够得费劲',text:'键盘离身体较远，保持当前坐姿时不方便操作。最多两步，调整人与工作区的距离，让键盘容易够到。',budget:2,delta:{deskDistance:28},goals:['reach'],allowed:['trunk','deskDistance','chairZ','desk','LElbow','RElbow'],hint:'桌子和椅子都能改变够取距离。调整时也要保留脚部支撑。'},
 {id:'align',activity:'writing',name:'03 · 作业区偏在一边',text:'工作区偏到一侧，同学侧着身体操作。最多三步，让身体与工作区重新对齐。',budget:3,delta:{lean:16,deskX:28,LElbow:-20},goals:['lean','alignment'],allowed:['lean','deskX','chairX','screenX'],hint:'可以移动工作区，也可以移动座椅；移动椅子时人物会一起移动。'},
 {id:'feet',activity:'computer',name:'04 · 椅子和桌面都偏高',text:'这套桌椅对同学偏高，双脚缺少支撑。最多三步，协调座椅和桌面，让双脚获得支撑、上肢操作仍然方便。',budget:3,delta:{seat:8,desk:8},goals:['feet','desk'],allowed:['seat','desk','screen','LKnee','RKnee'],hint:'降椅子能改善脚部支撑，但别忘记检查桌面相对手肘的位置。'}
];
for(const [activity,name,delta,goals,allowed] of [
 ['reading','把书摆在容易阅读的位置',{deskX:27},['alignment'],['deskX','chairX']],
 ['phone','让手机和手臂都靠近桌边',{deskX:-25},['alignment'],['deskX','chairX']],
 ['classroom','听讲时给双脚找支撑',{seat:8},['feet'],['seat','LKnee','RKnee']],
 ['eating','把餐碗移到身体前方',{deskX:25},['alignment'],['deskX','chairX']],
 ['chat','换个朝向与同伴聊天',{lean:21},['lean'],['lean','chairX']],
 ['rest','休息时找个有支撑的位置',{seat:8,back:-12,trunk:-8},['feet'],['seat','back','trunk']]
]){
 const a=activities[activity];
 generic.push({id:activity,activity,name:a.name+' · '+name,text:a.intro+' '+a.support,budget:4,delta,goals,allowed,hint:a.support});
}
export function lessonChecks(m,b,activity='computer'){
 const a=activities[activity]||activities.computer;
 const deskWork=usesWorkSurface(activity), computer=activity==='computer';
 const inclination=m.trunk-b.trunk;
 const neckFlex=m.neck-b.neck-inclination;
 const checks=[
  ['neck','头颈能自然转向活动目标',neckFlex<=a.neck&&neckFlex>=-25],
  ['trunk','躯干位置与当前活动协调',inclination<=a.forward&&inclination>=-33],
  ['lean','身体没有明显偏向一侧',Math.abs(m.lean-b.lean)<=(activity==='chat'?15:10)],
  ['feet','双脚与支撑面的关系稳定',m.feet.every((f,i)=>f.every((v,j)=>v>=-.016&&v<=Math.max(.025,b.feet[i][j]+.015)))],
  ['solid','人体与家具保持实体边界',m.collisions.length===0]
 ];
 // A screen can be low relative to the eyes. Its actual lower edge is irrelevant here.
 if(computer)checks.push(['screen','屏幕上缘便于观看',m.screen-b.screen>=-.085 && m.screen-b.screen<=.075],
   ['reach','双手能方便地够到键盘',Math.abs(m.reach-b.reach)<=.12]);
 if(deskWork)checks.push(['alignment','工作物品位于身体前方',Math.abs(m.alignment)<=.14],
   ['desk','前臂附近有可用的桌面',Math.abs(m.desk-b.desk)<=.085]);
 return checks.map(([id,label,ok])=>({id,label,ok}));
}
export function installStudioLessons(api){
 generic.forEach(q=>{q.suggested=q.suggested||q.allowed;q.allowed=api.keys;});
 const page=document.querySelector('[data-screen=studio]'),feedback=createStudioFeedback(page),results=createStudioResults(page);
 const bar=document.createElement('section');bar.id='studioLesson';bar.className='studio-lesson';
 bar.innerHTML='<div class="lesson-heading"><div><span>场景坐姿练习</span><h2 id="lessonTitle"></h2></div><label>选择关卡<select id="lessonSelect" aria-label="选择活动关卡"></select></label></div><p id="lessonPrompt"></p><div class="lesson-footer"><strong id="lessonSteps"></strong><span>拖动松开算一步 · 旋转视角不计步 · 撤销返还一步</span></div>';
 page.querySelector('.screen-head').after(bar);
 const prompt=$('lessonPrompt');prompt.hidden=true;
 const goalButton=document.createElement('button');goalButton.type='button';goalButton.id='lessonGoal';goalButton.textContent='小伴，讲讲任务';
 bar.querySelector('.lesson-footer').append(goalButton);
 goalButton.onclick=()=>feedback.show({type:'info',title:$('lessonTitle').textContent,text:prompt.textContent,actions:[{id:'begin',label:'明白了，开始调整'}]});
 const result=document.createElement('section');result.id='lessonResult';result.className='lesson-result';
 result.innerHTML='<div class="studio-actions"><button id="lessonSubmit" type="button">检查当前方案</button><button id="lessonRetry" type="button">重新挑战</button><button id="lessonHint" type="button">给我一点提示</button></div>';
 page.querySelectorAll('.studio-card')[1].append(result);
 const select=$('lessonSelect');generic.forEach(q=>select.add(new Option(q.name,q.id)));
 let lesson=null,used=0,loading=false,fromVideo=false,sourceSnapshot=null,sourceLesson=null,attempt=null,completedRun=false,recordingAttempt=null;
 const baseline=api.referenceMetrics,current=()=>api.metrics();
 const related={neck:'neck',trunk:'trunk',lean:'lean',screen:'screen',deskDistance:'reach',chairZ:'reach',deskX:'alignment',chairX:'alignment',seat:'feet',desk:'desk',LElbow:'arms',RElbow:'arms',LKnee:'feet',RKnee:'feet',back:'trunk'};
 const tips={neck:'调整活动目标的位置，再看看头颈是否更轻松。',trunk:'调整身体或物品，试试更容易获得支撑的位置。',lean:'身体还在侧倾，向座位中央调。',screen:'屏幕高度不合适，向视线高度调。',reach:'键盘距离不合适，调整桌椅间距。',alignment:'工作区偏在一边，向身体正前方移。',feet:'双脚支撑不稳，调整椅子或腿部。',desk:'桌面高度不合适，向手肘高度调。',arms:'手臂角度不自然，往回调一点。',solid:'碰到物体了，往回移一点。'};
 const next=()=>{const q=generic[(generic.findIndex(q=>q.id===lesson.id)+1)%generic.length];start(q);window.HVPostureContext?.selectActivity(q.activity);};
 const continueAction=()=>({id:'continue',label:'继续调整'});
 const undoAction=()=>({id:'undo',label:'撤销这步',run:()=>$('studioUndo').click()});
 const retryAction=()=>({id:'retry',label:'重新挑战',run:()=>start(lesson,fromVideo)});
 function recordAttempt(type,title,text){
  if(!recordingAttempt)return;results.record({type,title,text,action:recordingAttempt.label||[...$('studioPart').options].find(o=>o.value===recordingAttempt.key)?.textContent||'姿态调整',kind:recordingAttempt.kind,key:recordingAttempt.key,steps:used,frame:api.captureFrame()});recordingAttempt=null;
 }
 function card(type,title,text,actions){
  recordAttempt(type,title,text);
  result.dataset.outcome=type;result.dataset.passed=String(type==='complete');
  const reasons={neck:'看看耳朵与肩膀的位置，先小幅调整头颈，再观察是否更容易看清屏幕。不要为了抬头而把肩膀耸起来。',screen:'屏幕位置会影响你看东西时的头颈方向。先小幅移动屏幕，再从侧面观察，不需要一下调到最高。',trunk:'看看肩膀和髋部的相对位置。试着让身体回到有支撑的位置，再确认双脚和前臂是否也有支撑。',lean:'从正面看看两侧肩膀，试着把重心移回座位中央。只转动视角不会改变姿势，也不会消耗步数。',feet:'看看脚底有没有得到支撑，再调整座椅高度或腿部位置。不要为了让脚碰地，把身体从椅子上滑出去。',reach:'先看键盘离身体有多远，再调整桌椅距离。让手更容易够到操作区，同时给腿部留下空间。'};
  const narration=type==='complete'?title+' '+text+'你可以看看调整前后的变化，再回想这次哪一步帮助最大。准备好以后，再挑战下一关。':title+' '+text+' '+(reasons[related[$('studioPart').value]]||'每次只做小幅调整，再从另一个视角观察。如果方向不合适，可以撤销后重试。');
  feedback.show({type,title,text,narration,steps:used,budget:lesson.budget,actions:actions||[continueAction(),...(!$('studioUndo').disabled?[undoAction()]:[])]});
 }
 function checks(m){const all=lessonChecks(m,baseline,lesson.activity);return fromVideo?all.filter(c=>lesson.goals.includes(c.id)||!lesson.initialFailed.includes(c.id)||c.id==='solid'):all;}
 function complete(){
  if(!completedRun){completedRun=true;try{const k='healthverse.studio.lessons.v1',data=JSON.parse(localStorage.getItem(k)||'{}');data[lesson.id]={steps:used,completedAt:Date.now()};localStorage.setItem(k,JSON.stringify(data));window.dispatchEvent(new Event('hv-lesson-completed'));}catch{}}
  const primary=fromVideo?{id:'return',label:'返回原片',run:()=>$('returnPracticeVideo')?.click()}:{id:'next',label:'下一关',run:next};
  card('complete','恭喜你，通关成功！',used+' 步完成了本关目标，做得好！',[primary,{id:'stay',label:'看看我的成果',run:()=>results.show()}]);
 }
 function budget(extra=''){card('budget','超过本关步数了','本关限 '+lesson.budget+' 步，你用了 '+used+' 步。'+(extra||'撤销一步，或重新挑战。'),[...(!$('studioUndo').disabled?[undoAction()]:[]),retryAction()]);}
 function distance(m,id){
  if(id==='alignment')return Math.abs(m.alignment);
  if(id==='feet')return m.feet.flat().reduce((n,v,i)=>n+Math.max(0,v-Math.max(.018,baseline.feet.flat()[i]+.012),-.016-v),0);
  if(id==='arms')return m.elbows.reduce((n,v,i)=>n+Math.abs(v-baseline.elbows[i]),0);
  return Math.abs(m[id]-baseline[id]);
 }
 function beginAttempt(force=false,kind='adjust'){
  if(loading||(!force&&attempt))return;
  feedback.close();attempt={kind,key:$('studioPart').value,metrics:current(),values:JSON.stringify(api.snapshot().pose.values),contact:false};
 }
 function finishAttempt(){
  const a=attempt;if(!a)return;attempt=null;recordingAttempt=a;
  const m=current(),all=checks(m),failed=all.filter(c=>!c.ok),id=related[a.key],check=all.find(c=>c.id===id);
  // Undo restores history; it is not a new corrective attempt or a new completion.
  if(a.kind==='undo'){
   recordAttempt('undo','撤销了上一步','回到前一个姿态，换个方向再试试。');
   feedback.close();result.dataset.outcome='idle';result.dataset.passed='false';
   return;
  }
  if(used>lesson.budget){budget(a.contact?'这次移动也碰到了物体，请先撤销。':'');return;}
  if(a.contact){card('wrong','这一步碰到了边界',a.contactText?a.contactText+'发生接触，试着往回调一点。':tips.solid);return;}
  if(a.pose?a.pose===JSON.stringify(api.snapshot().pose):a.values===JSON.stringify(api.snapshot().pose.values)){const r=$('studioRange'),edge=+r.value===+r.min||+r.value===+r.max;card(edge?'wrong':'info',edge?'这个方向不能再调了':'位置没有变化',edge?'已到调整范围，试试反方向。':'试着移动滑杆，或点一次小幅调整。',[continueAction()]);return;}
  if(!failed.length&&used>0){complete();return;}
  // Raising the head can temporarily expose the other lesson goal (a low screen).
  // Accept progress on one goal without calling the whole coordinated step wrong.
  // New collisions and issues outside the lesson goals are still rejected.
  const advancingGoal=id&&lesson.goals.includes(id)&&distance(m,id)<distance(a.metrics,id)-.0001;
  const before=checks(a.metrics),newIssue=all.find(c=>!c.ok&&before.find(b=>b.id===c.id)?.ok&&!(advancingGoal&&lesson.goals.includes(c.id)));
  if(newIssue){card('wrong','这一步需要改一下',tips[newIssue.id]);return;}
  if(check&&!check.ok){
   const change=distance(m,id)-distance(a.metrics,id);
   if(change>.0001){card('wrong','这一步方向反了','往回调一点。'+tips[id]);return;}
   if(change<-.0001){card('correct','方向对了！','已经更接近目标，再小幅调整一点。',[continueAction()]);return;}
   card('info','还需要调整',tips[id],[continueAction()]);return;
  }
  const improved=all.some(c=>c.ok&&!before.find(b=>b.id===c.id)?.ok);
  card(improved?'correct':'info',improved?'这一步调对了！':'这一步已调整',failed.length?'接下来：'+tips[failed[0].id]:'先试着完成本关目标。',[continueAction()]);
 }
 const finishSoon=()=>setTimeout(()=>setTimeout(finishAttempt,0),0);
 page.addEventListener('input',e=>{if(e.target.id==='studioRange')beginAttempt();},true);
 page.addEventListener('change',e=>{if(e.target.id==='studioRange')finishSoon();},true);
 let pointerStart=null;
 page.addEventListener('pointerdown',e=>{if(e.button===0&&e.target.tagName==='CANVAS'){pointerStart={x:e.clientX,y:e.clientY};beginAttempt(true);}},true);
 window.addEventListener('pointerup',e=>{if(!pointerStart)return;const moved=Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>4;pointerStart=null;if(!moved){attempt=null;return;}if(attempt)attempt.key=$('studioPart').value;if(attempt&&attempt.values===JSON.stringify(api.snapshot().pose.values)&&!attempt.contact){attempt=null;return;}finishSoon();});
 const cancel=()=>{pointerStart=null;attempt=null;};window.addEventListener('pointercancel',cancel);window.addEventListener('blur',cancel);
 page.addEventListener('click',e=>{const b=e.target.closest('#studioUndo,#studioRedo');if(b&&!b.disabled){beginAttempt(true,b.id==='studioUndo'?'undo':'redo');finishSoon();}},true);
 window.addEventListener('keydown',e=>{if(!page.classList.contains('active')||page.classList.contains('show-growth')||$('studioFeedbackCard').open||!(e.ctrlKey||e.metaKey)||e.altKey||e.target.isContentEditable||e.target.closest('textarea,input:not([type="range"]):not([type="checkbox"])'))return;const key=e.key.toLowerCase();if(!['z','y'].includes(key))return;const redo=key==='y'||e.shiftKey;if(!$(redo?'studioRedo':'studioUndo').disabled){beginAttempt(true,redo?'redo':'undo');finishSoon();}},true);
 window.addEventListener('hv-studio-blocked',e=>{if(attempt){attempt.contact=true;attempt.contactText=e.detail?.text;}});
 window.addEventListener('hv-studio-missed',()=>card('info','还没有选中对象','点选人体、家具，或使用右侧部位按钮。',[continueAction()]));
 function steps(){$('lessonSteps').textContent='已用 '+used+' / '+lesson.budget+' 步';}
 function populate(){
  recordingAttempt=null;cancel();feedback.close();results.close();result.dataset.outcome='idle';result.dataset.passed='false';
  $('lessonTitle').textContent=lesson.name;$('lessonPrompt').textContent=lesson.text;steps();
  for(const option of $('studioPart').options){option.hidden=!lesson.allowed.includes(option.value);option.disabled=option.hidden;}
  api.select(lesson.suggested?.[0]||lesson.allowed[0]);api.showMarkers(lesson.allowed);
 }
 function start(q,source=false){
  loading=true;fromVideo=source;lesson=q;used=0;completedRun=false;select.value=q.id;
  api.setActivity(q.activity);
  if(source)api.restore(sourceSnapshot);else api.load(q.delta);
  api.resetHistory(source?'原片中的练习初始状态':'本关初始情境');populate();loading=false;results.start({name:q.name,lesson:q.id,budget:q.budget,initial:api.captureFrame()});
  $('studioReset').textContent='重新开始本关';
  const origin=$('studioPracticeOrigin');if(origin)origin.hidden=!source;
  window.dispatchEvent(new CustomEvent('hv-lesson-start',{detail:{fromSource:source,id:q.id}}));
 }
 function beginSource(){
  sourceSnapshot=api.snapshot();const s=api.source(),activity=Object.hasOwn(activities,s?.activity)?s.activity:activityFromEvent()||'computer',failed=lessonChecks(current(),baseline,activity).filter(c=>!c.ok&&c.id!=='solid').map(c=>c.id);
  const selected=/左|右/.test(s?.title||'')?'lean':/颈|头/.test(s?.title||'')?'neck':'trunk';
  sourceLesson={id:'source',activity,name:'调整原片中的活动',text:'原片 '+Number(s?.time||0).toFixed(1)+' 秒出现了'+(s?.title||'姿态偏移')+'。请在四步内调整人体或桌椅，找到更有支撑的姿势。',budget:4,goals:[selected],allowed:api.keys,hint:'围绕原片提示，先调整对应身体部位。',initialFailed:failed};
  if(![...select.options].some(o=>o.value==='source'))select.add(new Option('我的视频 · 活动练习','source'));
  start(sourceLesson,true);
 }
 select.onchange=()=>{if(select.value==='source')start(sourceLesson,true);else {const q=generic.find(q=>q.id===select.value);start(q);window.HVPostureContext?.selectActivity(q.activity);}};
 $('lessonRetry').onclick=()=>start(lesson,fromVideo);$('studioReset').onclick=$('lessonRetry').onclick;
 $('lessonHint').onclick=()=>card('info','试试这样调整',lesson.hint,[continueAction()]);
 $('lessonSubmit').onclick=()=>{
  const failed=checks(current()).filter(c=>!c.ok);
  if(used>lesson.budget){budget();return;}
  if(used===0&&!failed.length){complete();return;}
  if(used===0){card('info','先试着调整一下',failed.length?tips[failed[0].id]:'选中一个对象，试着调整。',[continueAction()]);return;}
  if(!failed.length){complete();return;}
  const key=advice[failed[0].id][0];
  card('wrong','还有 '+failed.length+' 处需要调整',tips[failed[0].id],[{id:'fix',label:'去调整',run:()=>{api.select(key);$('studioRange').scrollIntoView({block:'nearest'});$('studioRange').focus({preventScroll:true});}},...(!$('studioUndo').disabled?[undoAction()]:[])]);
 };
 function changed(n){if(loading||!lesson||n===used)return;used=n;steps();result.dataset.outcome='idle';result.dataset.passed='false';}
 window.addEventListener('hv-studio-history',e=>changed(e.detail.steps));
 window.addEventListener('hv-source-pose-ready',()=>{if(!loading)beginSource();});
 window.addEventListener('hv-context-change',e=>{
  const id=activityFromEvent(e);
  if(e.detail?.kind==='studio'&&id&&lesson?.activity!==id)start(generic.find(q=>q.activity===id));
 });
 if(api.source())beginSource();else start(generic.find(q=>q.activity===activityFromEvent())||generic[0]);
 return {active:()=>lesson,fromVideo:()=>fromVideo,
  beginKeyboard(key,label){beginAttempt(true);if(attempt){attempt.key=key;attempt.label=label;attempt.pose=JSON.stringify(api.snapshot().pose);}},
  finishKeyboard(){finishAttempt();}
 };
}
