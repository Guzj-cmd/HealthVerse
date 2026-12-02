
import {CoachTracker,POSTURE} from './coach-posture.mjs?v=reference3';
const $=id=>document.getElementById(id),KEY='healthverse.study.coach.v1';
const defaults={preset:'quiet',delay:15,sensitivity:.14,sound:false,volume:.25,eyes:0,move:0,water:0};
const presets={quiet:{delay:15,sensitivity:.14},gentle:{delay:30,sensitivity:.20},observe:{delay:15,sensitivity:.14}};
const day=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
function read(){
 try{const d=JSON.parse(localStorage.getItem(KEY)||'{}');return {settings:{...defaults,...d.settings},days:Array.isArray(d.days)?d.days:[]};}catch{return {settings:{...defaults},days:[]};}
}
let saved=read(),settings=saved.settings;
// Validate settings saved by older versions. Intervals are user preferences, not prescriptions.
settings.preset=presets[settings.preset]?settings.preset:'quiet';
settings.delay=[5,15,30].includes(+settings.delay)?+settings.delay:15;
settings.sensitivity=[.10,.14,.20].includes(+settings.sensitivity)?+settings.sensitivity:.14;
settings.volume=Math.max(0,Math.min(1,Number(settings.volume)||.25));
for(const k of ['eyes','move','water'])settings[k]=[0,20,40,60,120].includes(+settings[k])?+settings[k]:0;
saved.days=saved.days.filter(d=>d&&typeof d.date==='string'&&Number.isFinite(d.observedMs)&&Array.isArray(d.events)).slice(-7);
const tracker=new CoachTracker();
let running=false,source=null,latest=null,lastStamp=0,mutedUntil=0,wasMuted=false,tip=null,tipSeq=0,recordingId=null,activeMs=0,lastSave=0,room=null,roomPromise=null,audio=null;
const due={eyes:0,move:0,water:0};
const title={forward:'头颈位置低于参考','lean-left':'左肩相对参考下降','lean-right':'右肩相对参考下降',eyes:'给眼睛换一个关注点',move:'换个姿势，活动一下',water:'要不要喝一点水？'};
const explanation={
 forward:'画面中鼻子相对双肩的位置持续低于你的参考。先确认是否正在看书或拿东西；如果操作屏幕不方便，可以尝试调整屏幕或座椅。',
 'lean-left':'左肩与右肩的相对高度持续偏离参考。先确认这是任务需要，还是工作区偏到了一边。',
 'lean-right':'右肩与左肩的相对高度持续偏离参考。先确认这是任务需要，还是工作区偏到了一边。',
 eyes:'这是你设置的休息提醒。方便时把目光从近处屏幕移开，看看远处；是否完成由你自己确认。',
 move:'这是你设置的活动提醒。可以舒适地变换姿势或暂时离开座位；不需要一直维持一个固定姿势。',
 water:'这是你设置的饮水提醒。按自己的需要决定是否喝水，也可以稍后处理。'
};
const panel=document.createElement('section');panel.id='studyCoach';panel.className='study-coach';
panel.innerHTML='<div class="coach-heading"><div><h2>我的学习提醒</h2><p id="coachStatus" role="status">未开启 · 先选择摄像头或视频，再记录自己的参考姿态</p></div><div class="coach-actions"><button id="coachStart" type="button">开启并校准</button><button id="coachStop" type="button" hidden>结束提醒</button></div></div>'+
 '<details id="coachSettings"><summary>提醒设置与参考姿态</summary><p>① 选择真实输入　② 自己坐得舒适，正面露出头肩，保持约 5 秒　③ 持续变化时再提醒</p>'+
 '<div class="coach-settings"><label>提醒方式<select id="coachPreset"><option value="quiet">专注学习 · 少打扰</option><option value="gentle">宽松提醒 · 多等一会儿</option><option value="observe">只观察 · 不主动提醒</option></select></label>'+
 '<label>持续多久再提示<select id="coachDelay"><option value="5">5 秒</option><option value="15">15 秒</option><option value="30">30 秒</option></select></label>'+
 '<label>变化灵敏度<select id="coachSensitivity"><option value="0.1">较灵敏</option><option value="0.14">适中</option><option value="0.2">较宽松</option></select></label>'+
 '<label>看看远处<select id="coachEyes"><option value="0">关闭</option><option value="20">累计 20 分钟</option><option value="40">累计 40 分钟</option></select></label>'+
 '<label>变换姿势<select id="coachMove"><option value="0">关闭</option><option value="40">累计 40 分钟</option><option value="60">累计 60 分钟</option></select></label>'+
 '<label>饮水提示<select id="coachWater"><option value="0">关闭</option><option value="60">累计 60 分钟</option><option value="120">累计 120 分钟</option></select></label></div>'+
 '<div class="coach-actions"><label><input id="coachSound" type="checkbox">轻提示音</label><label>音量<input id="coachVolume" type="range" min="0" max="1" step=".05" aria-label="提示音音量"></label><button id="coachTestSound" type="button">试听</button><button id="coachRecalibrate" type="button">重新记录参考</button></div>'+
 '<p class="coach-small">参考是你选择的舒适位置，不是“标准坐姿”。仅比较正面头肩的相对变化；看不清、暂停或切到其他页面时停止累计。视频导入属于演练，不计入个人学习统计。提醒间隔由你选择。</p></details>'+
 '<div id="coachTip" class="coach-tip" hidden><div><small id="coachTipSource"></small><h3 id="coachTipTitle"></h3><p id="coachTipText"></p><p id="coachTipOutcome" role="status"></p></div><div class="coach-actions"><button id="coachPractice" type="button">在 3D 中练习调整</button><button id="coachDone" type="button">我已调整</button><button id="coachTask" type="button">这是任务需要</button><button id="coachSnooze" type="button">5 分钟后再提醒</button></div></div>'+
 '<details id="coachRoomPanel"><summary>打开我的休息小站 · 3D 物件互动</summary><p>点显示器、座椅或水杯，选择一次小休息。按钮与三维物件功能相同。</p><div id="coachRoom" class="hv-room-stage"></div><div class="coach-actions"><button type="button" data-break="eyes">显示器 · 看看远处</button><button type="button" data-break="move">座椅 · 换个姿势</button><button type="button" data-break="water">水杯 · 喝一点水</button></div><button id="coachRoomHome" type="button">看整个休息小站</button><p id="coachRoomStatus"></p></details>';
document.querySelector('[data-screen=sense] .screen-head').after(panel);
const records=document.createElement('section');records.id='coachProgress';records.className='coach-progress';
records.innerHTML='<div class="coach-heading"><div><h2>近 7 天 · 我的学习节奏</h2><p>只记录主动开启后的有效摄像头观察；不要求保持不动，也不把未识别算成正常。</p></div><button id="coachClear" type="button">清除提醒记录</button></div><div id="coachStats" class="coach-stats"></div><p id="coachMilestones"></p><details><summary>查看提醒与回应</summary><div id="coachEvents"></div></details><p id="coachStorageStatus" role="status"></p>';
$('reflectionRecordsPanel').prepend(records);
function persist(){
 saved.settings=settings;saved.days=saved.days.sort((a,b)=>a.date.localeCompare(b.date)).filter(d=>new Date(d.date+'T23:59:59').getTime()>=Date.now()-7*86400000).slice(-7);
 try{localStorage.setItem(KEY,JSON.stringify(saved));$('coachStorageStatus').textContent='仅在当前浏览器保存汇总和回应，不保存提醒模块的图像或关键点。';}catch{$('coachStorageStatus').textContent='本机存储不可用，这次记录只在当前页面保留。';}
}
function daily(){
 let d=saved.days.find(d=>d.date===day());if(!d){d={date:day(),observedMs:0,events:[],breaks:0};saved.days.push(d);}return d;
}
function summary(){
 const valid=saved.days.filter(d=>new Date(d.date+'T23:59:59').getTime()>=Date.now()-7*86400000),ms=valid.reduce((n,d)=>n+d.observedMs,0),events=valid.flatMap(d=>d.events),confirmed=events.filter(e=>['adjusted','break','task'].includes(e.outcome)).length;
 $('coachStats').replaceChildren(...[['有效观察',Math.floor(ms/60000)+' 分钟'],['提醒记录',events.length+' 次'],['自主回应',confirmed+' 次']].map(([a,b])=>{const e=document.createElement('div');const s=document.createElement('span'),strong=document.createElement('strong');s.textContent=a;strong.textContent=b;e.append(s,strong);return e;}));
 let lessons={};try{lessons=JSON.parse(localStorage.getItem('healthverse.studio.lessons.v1')||'{}');}catch{}
 const count=['screen','reach','align','feet'].filter(k=>lessons[k]).length;
 $('coachMilestones').textContent='练习进度：'+count+'/4 个情境完成'+(count?' · 每个情境可以有不同解决方案。':' · 完成一次 3D 情境纠错后，会在这里留下进度。');
 const outcome={adjusted:'自己确认已调整',break:'自己确认已休息',task:'任务需要',snoozed:'稍后处理',observed:'回到参考附近（视觉线索）',pending:'尚未回应',ended:'观察结束，结果未知'};
 $('coachEvents').replaceChildren();
 if(!events.length)$('coachEvents').textContent='还没有摄像头提醒记录。导入视频的演练不会计入这里。';
 for(const e of events.slice(-12).reverse()){
  const row=document.createElement('p');row.textContent=new Date(e.at).toLocaleString('zh-CN')+' · '+(title[e.kind]||'学习提醒')+' · '+(outcome[e.outcome]||'尚未回应');$('coachEvents').append(row);
 }
}
function settingsUI(){
 for(const [id,k]of Object.entries({coachPreset:'preset',coachDelay:'delay',coachSensitivity:'sensitivity',coachEyes:'eyes',coachMove:'move',coachWater:'water',coachVolume:'volume'}))$(id).value=String(settings[k]);
 $('coachSound').checked=!!settings.sound;
}
function resetTimers(){activeMs=0;for(const k in due)due[k]=settings[k]*60000;}
function mark(outcome){
 if(!tip)return;
 if(tip.eventId){const e=saved.days.flatMap(d=>d.events).find(e=>e.id===tip.eventId);if(e){e.outcome=outcome;persist();summary();}}
}
function closeObservation(){
 if(tip?.eventId){const e=saved.days.flatMap(d=>d.events).find(e=>e.id===tip.eventId);if(e?.outcome==='pending')mark('ended');}
 recordingId=null;
}
async function sound(){
 try{audio??=new (window.AudioContext||window.webkitAudioContext)();await audio.resume();const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='sine';o.frequency.value=660;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(settings.volume*.12,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.35);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.38);}catch{$('coachStatus').textContent='浏览器未能播放提示音，文字提醒仍然可用。';}
}
function showTip(kind,{automatic=false,observedMs=0}={}){
 if(automatic&&(settings.preset==='observe'||Date.now()<mutedUntil||(tip&&performance.now()-tip.shownAt<20000)))return false;
 closeObservation();
 const eventId=running&&source?.mode==='camera'?Date.now().toString(36)+'-'+(++tipSeq):null;
 tip={kind,eventId,shownAt:performance.now()};recordingId=eventId;
 if(eventId){const d=daily();d.events.push({id:eventId,kind,at:Date.now(),mediaTime:latest?.time??null,observedMs,outcome:'pending'});d.events=d.events.slice(-100);persist();summary();}
 $('coachTip').hidden=false;$('coachTipTitle').textContent=title[kind];$('coachTipText').textContent=(!automatic&&['eyes','move','water'].includes(kind)?'你主动选择了这次小休息。':'')+explanation[kind].replace(!automatic?'这是你设置的休息提醒。':'__unused','').replace(!automatic?'这是你设置的活动提醒。':'__unused','').replace(!automatic?'这是你设置的饮水提醒。':'__unused','');$('coachTipOutcome').textContent='';
 $('coachTipSource').textContent=(source?.mode==='file'?'视频演练 · 不计个人统计':running?'本次学习提醒':'自主休息')+(observedMs?' · 已连续观察 '+Math.round(observedMs/1000)+' 秒':'');
 const posture=[POSTURE.FORWARD,POSTURE.LEAN_LEFT,POSTURE.LEAN_RIGHT].includes(kind);
 $('coachPractice').hidden=!posture;$('coachTask').hidden=!posture;$('coachDone').textContent=posture?'我已调整':'我已完成这次休息';
 if(automatic&&settings.sound)sound();return true;
}
function resetSource(s){
 closeObservation();source=s;tracker.reset();resetTimers();mutedUntil=0;wasMuted=false;tip=null;$('coachTip').hidden=true;
 if(running)$('coachStatus').textContent='输入已切换，请重新记录参考姿态；不会沿用上一段视频的校准。';
}
function startCalibration(){
 if(!latest||performance.now()-lastStamp>1800||!visibleActive()){
  $('coachStatus').textContent='先在本页启用摄像头或播放视频，露出正面头肩，再开始校准。';return;
 }
 closeObservation();running=true;tracker.calibrate();resetTimers();mutedUntil=0;wasMuted=false;
 $('coachStart').hidden=true;$('coachStop').hidden=false;$('coachTip').hidden=true;tip=null;
 $('coachSettings').open=true;$('coachStatus').textContent='记录参考中：选择你觉得舒适的位置，正面露出头肩并保持约 5 秒。';
}
function visibleActive(){
 return !document.hidden&&document.querySelector('[data-screen=sense]')?.classList.contains('active')&&!$('visionVideo').paused&&!$('visionVideo').ended&&$('pauseBtn')?.getAttribute('aria-pressed')!=='true';
}
$('coachStart').onclick=startCalibration;$('coachRecalibrate').onclick=startCalibration;
$('coachStop').onclick=()=>{closeObservation();running=false;tracker.reset();$('coachStart').hidden=false;$('coachStop').hidden=true;$('coachStatus').textContent='提醒已结束 · 摄像头/视频可继续分析';persist();summary();};
for(const [id,k]of Object.entries({coachPreset:'preset',coachDelay:'delay',coachSensitivity:'sensitivity',coachEyes:'eyes',coachMove:'move',coachWater:'water',coachVolume:'volume',coachSound:'sound'})){
 $(id).addEventListener('change',()=>{
  settings[k]=k==='preset'?$(id).value:k==='sound'?$(id).checked:Number($(id).value);
  if(k==='preset')Object.assign(settings,presets[settings.preset]);
  tracker.interrupt();for(const key in due)due[key]=activeMs+settings[key]*60000;
  settingsUI();persist();if(running)$('coachStatus').textContent='设置已更新 · 新的持续时间从下一次观察开始';
 });
}
$('coachTestSound').onclick=sound;
$('coachDone').onclick=()=>{mark(['eyes','move','water'].includes(tip?.kind)?'break':'adjusted');$('coachTipOutcome').textContent=(tip?.eventId?'已记录你的确认。':'已确认本次体验，不计入个人学习统计。')+'提示保留，下一条提醒出现时才替换。';};
$('coachTask').onclick=()=>{mark('task');mutedUntil=Date.now()+5*60000;tracker.interrupt();$('coachTipOutcome').textContent='已标记为任务需要，5 分钟内不再主动打扰。';};
$('coachSnooze').onclick=()=>{mark('snoozed');mutedUntil=Date.now()+5*60000;tracker.interrupt();$('coachTipOutcome').textContent='已稍后处理，5 分钟内不再主动打扰。';};
$('coachPractice').onclick=async()=>{
 const id=tip?.kind===POSTURE.FORWARD?'screen':'align';document.querySelector('.nav-item[data-view=studio]')?.click();
 const deadline=performance.now()+20000;
 while(!$('lessonSelect')&&performance.now()<deadline)await new Promise(r=>setTimeout(r,100));
 if($('lessonSelect')){$('lessonSelect').value=id;$('lessonSelect').dispatchEvent(new Event('change'));$('lessonTitle')?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
};
window.addEventListener('hv-live-observation',e=>{
 const o=e.detail;lastStamp=performance.now();latest=o;
 if(!source||source.session!==o.session||source.mode!==o.mode)resetSource({session:o.session,mode:o.mode});
 if(!running||!visibleActive()){tracker.interrupt();return;}
 const result=tracker.step({...o,threshold:settings.sensitivity,delayMs:settings.delay*1000});
 if(result.reframe){closeObservation();$('coachStatus').textContent='画面位置或距离变化较大，请重新记录参考姿态。';return;}
 if(result.calibrated){$('coachStatus').textContent='参考姿态已记录 · 持续变化时才提醒';$('coachSettings').open=false;return;}
 if(tracker.calibrating){$('coachStatus').textContent=result.reason?result.reason:result.unstable?'参考还不稳定，请舒适地保持一会儿。':'记录参考 '+Math.floor(result.calibration*100)+'% · 需要正面、清晰且稳定的头肩';return;}
 if(!tracker.baseline){$('coachStatus').textContent='等待记录参考 · 点击“重新记录参考”后才开始比较';return;}
 const muted=Date.now()<mutedUntil;
 if(wasMuted&&!muted)tracker.interrupt();wasMuted=muted;
 if(result.kind===POSTURE.UNKNOWN){$('coachStatus').textContent='头肩证据不足 · 暂停累计，不代表姿态正常';return;}
 $('coachStatus').textContent=(o.mode==='file'?'视频演练':'学习观察')+' · '+(settings.preset==='observe'?'只观察，不主动提醒':muted?'稍后提醒中':result.kind===POSTURE.GOOD?'接近自己的参考位置':'观察到变化，等待持续确认')+' · 有效观察 '+Math.floor(activeMs/60000)+' 分钟';
 activeMs+=result.dt;
 if(o.mode==='camera')daily().observedMs+=result.dt;
 if(result.recovered&&recordingId&&tip?.eventId===recordingId){
  const event=saved.days.flatMap(d=>d.events).find(e=>e.id===recordingId);if(event?.outcome==='pending'){mark('observed');$('coachTipOutcome').textContent='视觉线索已回到参考附近；提示继续保留，供你判断原因。';}
 }
 if(result.alert)showTip(result.alert.kind,{automatic:true,observedMs:result.alert.observedMs});
 if(o.mode==='camera'&&!result.alert&&settings.preset!=='observe'&&!muted){
  const key=Object.keys(due).find(k=>settings[k]>0&&activeMs>=due[k]);
  if(key&&showTip(key,{automatic:true}))due[key]=activeMs+settings[key]*60000;
 }
 if(performance.now()-lastSave>10000){persist();summary();lastSave=performance.now();}
});
function pause(){tracker.interrupt();if(running)$('coachStatus').textContent='观察暂停 · 返回本页并继续播放后恢复累计';}
window.addEventListener('hv-vision-state',e=>{if(e.detail?.stopped){latest=null;source=null;closeObservation();tracker.reset();if(running)$('coachStatus').textContent='输入已停止，重新连接后需要再次记录参考。';}else pause();});
for(const name of ['pause','seeking','ended'])$('visionVideo').addEventListener(name,pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();persist();}});
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>{pause();room?.setActive(false);}));
setInterval(()=>{if(running&&performance.now()-lastStamp>1800){tracker.interrupt();$('coachStatus').textContent=$('visionVideo').ended?'本段观察已结束 · 没有继续累计时间':!source?'输入已停止 · 重新连接后需要再次记录参考':'等待新的视觉证据 · 暂停累计';}},1000);
window.addEventListener('pagehide',persist);
$('coachClear').onclick=()=>{
 saved.days=[];closeObservation();tip=null;$('coachTip').hidden=true;persist();summary();$('coachStorageStatus').textContent='提醒记录已清除；校准与设置保留。';
};
window.addEventListener('hv-attempts-cleared',()=>{
 running=false;source=null;latest=null;tracker.reset();saved={settings:{...defaults},days:[]};settings=saved.settings;tip=null;
 $('coachTip').hidden=true;$('coachStart').hidden=false;$('coachStop').hidden=true;settingsUI();summary();$('coachStatus').textContent='本机数据已清除，提醒未开启。';
});
window.addEventListener('hv-lesson-completed',summary);
$('reflectionRecordsTab').addEventListener('click',summary);
async function openRoom(){
 if(!$('coachRoomPanel').open){room?.setActive(false);return;}
 if(!roomPromise)roomPromise=Promise.all([import('./learning-room.mjs?v=reference3'),import('./learning-layout.mjs?v=reference3')]).then(([m,l])=>{
  room=m.createLearningRoom($('coachRoom'),{layout:{...l.defaults,screenX:0,chairX:0},coach:true,onSelect:id=>showTip({monitor:'eyes',chair:'move',cup:'water'}[id])});
  return room;
 }).catch(()=>{$('coachRoomStatus').textContent='三维场景暂时不可用，可以使用下方按钮完成相同操作。';roomPromise=null;return null;});
 const r=await roomPromise;r?.setActive($('coachRoomPanel').open&&document.querySelector('[data-screen=sense]').classList.contains('active'));
}
$('coachRoomPanel').addEventListener('toggle',openRoom);
$('coachRoomHome').onclick=()=>room?.home();
document.querySelector('.nav-item[data-view=sense]')?.addEventListener('click',()=>{if($('coachRoomPanel').open)openRoom();});
panel.querySelectorAll('[data-break]').forEach(b=>b.onclick=()=>showTip(b.dataset.break));
settingsUI();summary();

