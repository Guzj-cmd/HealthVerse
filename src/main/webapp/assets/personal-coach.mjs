import {config,profile,profileKey,save,setup,notify} from './pose-setup.mjs?v=scene1';
import {scenes,setScene} from './camera-scene.mjs';
import {goals,patterns,delayFor} from './pose-profile.mjs';
import {names,advice} from './live-evidence.mjs?v=personal1';
const $=id=>document.getElementById(id);
const btn=(id,label)=>`<button type="button" id="${id}">${label}</button>`;
const opts=(items,val)=>items.map(([v,n])=>`<option value="${v}" ${v===val?'selected':''}>${n}</option>`).join('');
const sections=['摄像头','坐姿检测','坐姿校准','地点','小伴','屏幕效果','声音','休息提醒','监测提醒','目标与连续天数','外观','系统','帮助','账号'];
const headers={0:'监测',4:'警示与提醒',7:'休息与监测提醒',9:'进度',10:'通用'};
const defaults={standing:false,skipIntro:false,startup:false,taskbar:true,tray:true,keepWindow:true,globalKeys:false,places:['我的办公桌','第二个座位','站立办公'],effect:true,pulse:false,peek:false,mark:true,review:true,meeting:false,
  duration:6,tone:'鼓励',scale:1,volume:30,correct:false,repeat:false,speaker:'',pitch:660,theme:'浅色',motion:true,continuous:false,
  days:[1,2,3,4,5],ask:false,scheduled:'',forget:false,from:'09:00',until:'17:00',repeatMin:60,perDay:1,watchMove:true,turn:false,hotkey:true,dot:true,
  breakLength:2,appearance:'弹出',praise:true,style:'助手',pace:5,ignored:[]};
for(const [k,v] of Object.entries(defaults))config[k]??=v;
const places=config.places;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const control=(label,k,values,help='')=>{
  const v=config[k],attr=`data-pref="${k}" aria-label="${label}"`;
  const input=typeof v==='boolean'?`<input type="checkbox" role="switch" ${attr} ${v?'checked':''}>`:
    Array.isArray(values)?`<select ${attr}>${opts(values.map(n=>Array.isArray(n)?n:[n,n]),v)}</select>`:
    `<input type="${values}" ${attr} value="${esc(v)}" ${k==='volume'?'min="0" max="100"':''}>`;
  return `<label><span>${label}<small>${help}</small></span>${input}</label>`;
};
const choose=(id,title,items,val)=>`<label>${title}<select id="${id}">${opts(items,val)}</select></label>`;
const timeOptions=arr=>arr.map(n=>[n,n+' 分钟']);
const check=(t,k,help)=>control(t,k,null,help);
const minutes=arr=>arr.map(v=>[v,v?v+' 分钟':'不限时']);
const video=$('visionVideo'),cam=$('startCameraBtn');
const modal=$('hvPopup');
document.querySelector('.shoot-tips h2').insertAdjacentHTML('afterend',btn('hvCal','校准坐姿'));
// Keep the day and night previews in sync with the workspace sky.
function skyPreview(index){
  const sky = (night)=>`<g>
    <rect width="216" height="114" fill="url(#sky${index}-${night})"/>
    ${night?`<path fill="#ffe7a6" d="M157 16a20 20 0 1 0 21 28 21 21 0 0 1-21-28"/>
      <path fill="#fff4c6" d="M35 23l2 6 6 2-6 2-2 6-2-6-6-2 6-2zm79 13 1 4 4 1-4 1-1 4-1-4-4-1 4-1zm76-21 1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>
      <g fill="white"><circle cx="68" cy="17" r="1.6"/><circle cx="95" cy="42" r="1.5"/><circle cx="137" cy="19" r="1.4"/><circle cx="193" cy="49" r="1.5"/></g>`:
      `<circle cx="53" cy="36" r="24" fill="#fff7c6" opacity=".34"/><circle cx="53" cy="36" r="17" fill="#ffda73"/>
      <path fill="#fff" opacity=".91" d="M117 42a10 10 0 0 1 11-12 16 16 0 0 1 31 0 10 10 0 0 1 13 12zM15 60a8 8 0 0 1 11-10 12 12 0 0 1 23 1 8 8 0 0 1 11 9z"/>`}
    <path fill="${night?'#526db0':'#80cdbd'}" d="M0 83Q38 50 104 80T216 76V114H0Z"/>
    <path fill="${night?'#395693':'#6db2dd'}" d="M0 99C113 112 137 43 216 74V114H0Z"/>
    <path fill="${night?'#233f74':'#43b09c'}" d="M0 86Q63 76 142 98T216 96V114H0Z"/>
    <g transform="translate(86,52)"><path fill="${night?'#bccdf1':'#fff4da'}" d="M2 37 6 13h16l5 27z"/><path fill="#ff886a" d="m0 14 14-13 13 13z"/><path stroke="#4570a9" stroke-width="5" d="M14 38v-7"/>
    <path stroke="white" stroke-width="4" stroke-linecap="round" d="M2 0 26 24M2 24 26 0"/><circle cx="14" cy="12" r="3.5" fill="#f9b342"/></g>
  </g>`;
  return `<svg viewBox="0 0 216 114" aria-hidden="true">
    <defs><linearGradient id="sky${index}-false" x2="0" y2="1"><stop stop-color="#70bcff"/><stop offset="1" stop-color="#e6f8ff"/></linearGradient>
    <linearGradient id="sky${index}-true" x2="0" y2="1"><stop stop-color="#1a3460"/><stop offset="1" stop-color="#859ddf"/></linearGradient>
    <clipPath id="half${index}"><rect x="108" width="108" height="114"/></clipPath></defs>
    ${sky(index===1)}${index===2?`<g clip-path="url(#half${index})">${sky(true)}</g>`:''}</svg>`;
}
const themePicker=`<fieldset class="hvThemes"><legend>主题</legend><div>
  ${['浅色','深色','跟随系统'].map((name,i)=>`<label>
    <input name="workspaceTheme" type="radio" value="${name}" data-pref="theme" ${config.theme===name?'checked':''}>
    ${skyPreview(i)}<span>${name}</span></label>`).join('')}
  </div></fieldset>`;

const cameraGuide=`<div class="hvCamStage">
  <div class="hvCamTips">
    <svg viewBox="0 0 240 166" aria-hidden="true">
      <defs><linearGradient id="hvJumper" x2=".3" y2="1"><stop stop-color="#ffe694"/><stop offset="1" stop-color="#ffad3f"/></linearGradient></defs>
      <circle cx="120" cy="81" r="77" fill="#85c7fa" opacity=".24"/>
      <path fill="#5ca7ff" d="M66 150V93Q66 77 82 77h76q16 0 16 16v57"/>
      <path fill="url(#hvJumper)" d="M47 153Q54 111 97 111Q120 124 143 111Q186 111 193 153Z"/>
      <path fill="#ed9f75" d="M106 99h28v15q-14 20-28 0z"/>
      <circle cx="120" cy="65" r="46" fill="#50333d"/>
      <g fill="#ffbc8f"><circle cx="78" cy="76" r="10"/><circle cx="162" cy="76" r="10"/><path d="M80 62Q104 55 114 42Q109 53 107 54Q134 57 146 40L160 63V78A40 38 0 0 1 80 78Z"/></g>
      <g fill="none" stroke="#203e66" stroke-width="4.5"><circle cx="101" cy="73" r="17"/><circle cx="139" cy="73" r="17"/><path d="M118 73h4M84 70l-7-2M156 70l7-2"/></g>
      <path stroke="#382739" stroke-linecap="round" stroke-width="5" d="M102 71v5m36-5v5"/>
      <path fill="none" stroke="#994735" stroke-linecap="round" stroke-width="3" d="M112 95q8 7 16 0"/>
      <path fill="none" stroke="#4898ed" stroke-width="4" stroke-linecap="round" d="M22 43V24q0-7 7-7h19m144 0h19q7 0 7 7v19m0 80v19q0 7-7 7h-19M48 149H29q-7 0-7-7v-19"/>
    </svg>
    <div><strong id="hvFrameTitle"></strong><p id="hvFrameGuide"></p></div>
  </div>
  <video id="hvCamera" muted playsinline hidden></video>
  ${btn('hvPreviewBtn','预览摄像头')}
</div>`;
const content=[
  choose('hvScene','使用场景',Object.entries(scenes).map(([key,s])=>[key,s.label]),config.cameraScene)+
  `<label>所选摄像头<select id="hvDevice"><option value="">系统默认</option></select></label>${cameraGuide}`,
  choose('hvDelay','驼背检测延迟',[['auto','跟随目标'],...[0,3,5,8,12,20,30].map(n=>[n,n?n+' 秒':'不延迟'])],config.delay??'auto')+
  `<label><span>检测灵敏度 <output id="hvLevelText"></output><small>从宽松到严格，影响个人样本匹配</small></span><input type="range" id="hvLevel" min="1" max="10" value="${config.level}"></label>`+
  check('工作环境变化时暂停个人提醒','watchMove','画面比例变化较大时建议重新校准')+check('转头时也提醒我','turn','正面校准后，转头时也保留可判断的通用动作'),
  `<div class="hvTraining"><span aria-hidden="true" class="hvBot"></span>
    <div><strong id="hvTrainingTitle"></strong><small id="hvDeviceLabel"></small></div>
    <div class="hvMode" role="group" aria-label="升降桌模式">${btn('hvSit','坐姿')}${btn('hvStand','站姿')}</div></div>
    <div class="hvTrainingGrid"><div><h3>快速添加</h3><p id="hvSampleHelp"></p>
      ${btn('hvQuickGood','＋ 添加舒适姿势')}${btn('hvQuickBad','＋ 添加驼背姿势')}</div>
    <div><h3>完整校准</h3><p>换机位后重新记录。完成前保留原有样本。</p>
      ${btn('hvTrain','开始校准')}${check('跳过介绍','skipIntro','')}</div></div>
    <div class="hvTrainingFoot"><strong id="hvState"></strong>${btn('hvManage','管理样本')}${btn('hvAgain','重做引导设置')}</div>
    <small>升降桌模式分别保存样本。开启快捷键后，按 Alt + Shift + S 切换。</small>`,
  `<p>为每个地点分别保存校准样本。使用升降桌时可以为站立状态单独校准。</p><label>当前位置<select id="hvPlace"></select></label><div class="hvActions">${btn('hvRename','重命名地点')}${btn('hvAddPlace','添加新地点')}${btn('hvPlaceTrain','改进校准')}</div>`,
  control('小伴提醒模式','style',['助手','极简','关闭'])+
  choose('hvCorner','位置',[['left','左上'],['center','顶部中间'],['right','右上'],['bottomLeft','左下'],['bottom','底部中间'],['bottomRight','右下']],config.corner)+
  `<label>坐姿提醒<input type="checkbox" role="switch" id="hvNudge" ${config.nudge?'checked':''}></label>`+
  control('提醒显示时长','duration',[[3,'3 秒'],[6,'6 秒'],[12,'12 秒'],[0,'直到调整']])+control('小伴出场方式','appearance',['弹出','滑入','直接显示'])+
  control('指导节奏','pace',[[2,'积极'],[5,'均衡'],[12,'宽松']],'控制相邻角落提醒的最短间隔')+
  `<details><summary>留意哪些姿势</summary><div id="hvKinds"></div></details>
  <label>简洁措辞<input type="checkbox" role="switch" id="hvBrief" ${config.brief?'checked':''}></label>`+control('提醒语气','tone',['鼓励','直接'])+check('调整后给予鼓励','praise')+control('提醒大小','scale',[[.85,'小'],[1,'标准'],[1.15,'大']]),
  check('警示遮罩','effect','在网页边缘显示暖色提示')+check('屏幕闪烁','pulse','只在网页边缘轻闪一次')+check('坐姿预览','peek','提醒时在角落显示摄像头画面')+check('提醒预览','mark','在预览里标注头肩位置')+check('复查误报警示','review','显示识别错误、任务需要和本次静音按钮')+check('演示时暂停','meeting','网页进入全屏时暂停监测提醒'),
  `<label>启用警示音<input type="checkbox" role="switch" id="hvSound" ${config.sound?'checked':''}></label>`+control('警示音','pitch',[[440,'柔和'],[660,'清亮'],[880,'高音']])+check('纠正提示音','correct')+check('持续偏离时重复播放','repeat','每 10 秒一次')+control('音量','volume','range')+`<label>音频输出<select id="hvSpeaker"><option value="">系统默认</option></select></label>${btn('hvPlayTone','试听')}`,
  choose('hvBreak','休息提醒间隔',[[0,'关闭'],...minutes([15,20,30,45,60])],config.rest)+control('每次休息时长','breakLength',timeOptions([2,3,5,10]),'排行榜仍按原有任务规则计分')+'<div id="hvRestArea"></div>',
  check('坐下时问我','ask','在提醒时段打开页面时询问，不会自动开启摄像头')+control('我的落座时间','scheduled','time')+
  check('忘记监测时提醒我','forget')+control('开始时间','from','time')+control('结束时间','until','time')+control('提醒间隔','repeatMin',timeOptions([15,30,60,90]))+control('每天提醒次数','perDay',[1,2,3,4])+btn('hvReminder','预览通知'),
  `<p id="hvAim"></p>${btn('hvGoal','修改目标')}${check('连续监测模式','continuous','不因达到设定时长而停止')}${choose('hvLimit','监测时长',minutes([0,10,25,40,60]),config.limit)}<p>连续天数计入日</p><div id="hvDays"></div><p id="hvStreak"></p><div id="hvProgressArea"></div>`,
  themePicker+check('视觉效果','motion','控制空间动效和提醒动画'),
  `<p>语言 · 简体中文</p>${check('启用页面快捷键','hotkey')}${check('页面标题显示监测状态','dot')}<h3>独立 App</h3><p id="hvNative"></p>${check('开机时启动','startup')}${check('在任务栏中显示','taskbar')}${check('托盘图标上的姿势圆点','tray')}${check('监测时保留主窗口','keepWindow','关闭后，开始监测时自动最小化')}${check('全局快捷键','globalKeys','Ctrl + Alt + Shift + H')}`,
  `<p>重看校准引导，了解个人坐姿样本如何影响提示。</p>${btn('hvTutorial','重看教程')}<h3>快捷键</h3><p>Ctrl + Alt + Shift + H　开始或暂停监测</p><p>校准数据仅保存在本浏览器。机位变化后请重新校准。</p>${btn('hvSupport','反馈与支持')}`,
  '<div id="hvAccountArea"></div><p>校准和提醒偏好按当前浏览器和账号分别保存。访客也能使用。</p>'
];
const mine=document.querySelector('[data-screen=mine]'),progress=mine.querySelector('.mine-progress');
mine.querySelector('.mine-profile').insertAdjacentHTML('beforebegin',`<article class="panel" id="hvPersonal">
  <div id="hvMenu"><div class="hvMenuHead">
    <h2>设置</h2>
    <label><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><circle cx="10" cy="10" r="6.7"/><path d="m15 15 6 6"/></svg>
    <input type="search" id="hvSearch" placeholder="搜索设置" aria-label="搜索设置"></label>
  </div>
  ${sections.map((s,i)=>`${headers[i]?'<small>'+headers[i]+'</small>':''}<button data-section="${i}"><b aria-hidden="true">${['◉','☷','◎','⌖','◈','▣','♫','♨','◷','☆','◐','⚙','?','♙'][i]}</b> ${s}</button>`).join('')}</div>
  <div id="hvOptions">${content.map((c,i)=>`<section hidden><h2>${sections[i]}</h2>${c}</section>`).join('')}<p id="hvEmpty" hidden>没有找到相关设置</p><footer>${btn('hvTry','预览驼背警示')}</footer></div></article>`);
$('hvAccountArea').append(mine.querySelector('.mine-profile'));
$('hvRestArea').append($('restAction').closest('.mine-line'),$('restNotice'));
$('hvProgressArea').append(progress,mine.querySelector('.insight-history'));
const tabs=[...$('hvMenu').querySelectorAll('button')],panels=[...$('hvOptions').children].slice(0,sections.length);
function stopPreview(){
  const v=$('hvCamera');
  v.srcObject?.getTracks().forEach(t=>t.stop());v.srcObject=null;v.hidden=true;
  $('hvPreviewBtn').textContent='预览摄像头';
}
function section(i){
  stopPreview();
  tabs.forEach((b,j)=>{b.setAttribute('aria-pressed',i===j);panels[j].hidden=i!==j});
  $('hvTry').parentElement.hidden=![1,4,5,6].includes(i);
  $('hvEmpty').hidden=i!==-1;
  $('hvOptions').scrollTop=0;
  if(i>=0&&mine.classList.contains('active')){
    const menu=$('hvMenu'),rect=tabs[i].getBoundingClientRect(),area=menu.getBoundingClientRect();
    if(rect.bottom>area.bottom)menu.scrollTop+=rect.bottom-area.bottom+10;
    const top=menu.firstElementChild.getBoundingClientRect().bottom;
    if(rect.top<top)menu.scrollTop-=top-rect.top+6;
  }
}
tabs.forEach((b,i)=>b.onclick=()=>section(i));
$('hvSearch').oninput=e=>{
  $('hvMenu').scrollTop=0;
  const q=e.target.value.trim().toLowerCase();
  tabs.forEach((b,i)=>b.hidden=!panels[i].textContent.toLowerCase().includes(q));
  $('hvMenu').querySelectorAll('small').forEach(n=>n.hidden=!!q);
  section(tabs.findIndex(b=>!b.hidden));
};
section(0);
$('restTask').addEventListener('click',()=>goTo(7));
function goTo(i){$('hvSearch').value='';$('hvSearch').dispatchEvent(new Event('input'));section(i)}
$('hvPreviewBtn').onclick=async()=>{
  const v=$('hvCamera');
  if(v.srcObject)return stopPreview();
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:config.device?{deviceId:{exact:config.device}}:true,audio:false});
    if(!mine.classList.contains('active')||panels[0].hidden||document.hidden){stream.getTracks().forEach(t=>t.stop());return}
    v.srcObject=stream;v.hidden=false;await v.play();devices();$('hvPreviewBtn').textContent='关闭预览';
  }catch{stopPreview();notify('无法打开摄像头，请检查设备或网站权限。')}
};
window.addEventListener('hv-view-change',e=>{stopPreview();if(e.detail==='mine'&&$('restAction').textContent!=='开始休息')goTo(7)});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()});
window.addEventListener('pagehide',stopPreview);
const nudge=$('hvNudgeBox');
const owner=document.body.dataset.member||'guest';
const logKey='healthverse.alerts.v1:'+owner;
let counts={};
try{counts=JSON.parse(localStorage.getItem(logKey)||'{}')||{}}catch{}
const day=()=>window.HealthVerseStats.localDay(Date.now());
let recent;
function persist(){
  try{localStorage.setItem(logKey,JSON.stringify(counts))}catch{notify('当前提醒统计只在本页保留。')}
}
window.addEventListener('hv-posture-alert',({detail:k})=>{
  const d=day(), row=counts[d]??={};
  row[k]=(row[k]||0)+1;recent={d,k};
  persist();
});
window.addEventListener('hv-coach-feedback',()=>{
  if(recent){const {d,k}=recent;counts[d][k]=Math.max(0,counts[d][k]-1);recent=null;persist();}
});
window.addEventListener('hv-attempts-cleared',()=>{counts={};recent=null;persist()});
window.addEventListener('hv-stats-period',({detail:{start,end,stats}})=>{
  const totals={};
  for(const [d,row] of Object.entries(counts)){
    if(start&&(d<start||d>end))continue;
    for(const [k,n] of Object.entries(row)){
      if(Object.hasOwn(advice,k)&&Number.isFinite(n)&&n>0)totals[k]=(totals[k]||0)+n;
    }
  }
  const rows=Object.entries(totals).sort((a,b)=>b[1]-a[1]);
  const total=rows.reduce((n,r)=>n+r[1],0);
  const count=rows.filter(([k])=>!['NEAR','STILL'].includes(k)).reduce((n,r)=>n+r[1],0);
  $('hvSummary').textContent=({
    relax:`头颈、肩背相关提醒 ${count} 次。`,
    focus:`摄像头有效观测 ${Math.round(stats.liveSeconds/60)} 分钟，完成 ${stats.breaks} 次休息。`,
    habit:`累计 ${total} 次提醒，完成 ${stats.breaks} 次休息。`
  })[config.goal]||`本期收到 ${total} 次坐姿提醒。`;
  $('hvSummary').hidden=!rows.length;
  $('hvBars').innerHTML=rows.length?rows.map(([k,n])=>`<div><strong>${names[k]}</strong> · ${n} 次（${Math.round(100*n/total)}%）<progress max="${total}" value="${n}"></progress><p>${advice[k]}</p></div>`).join(''):'<div class="no-alerts"><span class="hvBot" aria-hidden="true"></span><strong>暂时没有持续动作提醒</strong><button type="button" class="hvNextLesson">去练习坐姿 →</button></div>';
  const practice=$('hvBars').querySelector('.hvNextLesson');
  if(practice)practice.onclick=()=>location.hash='reflection';
});

$('hvRange').insertAdjacentHTML('afterend',btn('hvModeSwitch','切换模式'));
function deskMode(stand){
  if(config.standing===stand)return;
  config.standing=stand;save();
  notify((stand?'站姿':'坐姿')+(profile()?' · 已切换校准样本':' · 暂无个人样本，可在设置中校准'));
}
$('hvSit').onclick=()=>deskMode(false);
$('hvStand').onclick=()=>deskMode(true);
$('hvModeSwitch').onclick=()=>deskMode(!config.standing);
window.addEventListener('keydown',e=>{
  if(!config.hotkey||e.repeat||e.isComposing||!e.altKey||!e.shiftKey||e.ctrlKey||e.metaKey||e.code!=='KeyS'||
     document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return;
  e.preventDefault();deskMode(!config.standing);
});
function cameraLabel(){
  const device=$('hvDevice').selectedOptions[0]?.textContent||'系统默认';
  $('hvDeviceLabel').textContent=places[config.place]+' · '+(device==='系统默认'?'默认摄像头':device);
}
function update(){
  window.dispatchEvent(new Event("hv-progress-request"));
  quickControls();
  $('hvBreak').value=config.rest;
  $('hvDelay').value=config.delay??'auto';
  const p=profile();

  $('hvAim').textContent=config.goal?goals[config.goal][0]+' · '+(config.delay==null?goals[config.goal][1]:'自定义提醒延迟 '+config.delay+' 秒。'):'先选择目标，再按自己的习惯校准。';
  $('hvState').textContent=p?`${1+p.more.length} 个舒适姿势 · ${p.examples.length} 个提醒样本`:'还没有校准';
  const mode=config.standing?'站姿':'坐姿';
  cameraLabel();
  $('hvTrainingTitle').textContent='小伴 · '+mode+(p?'已校准':'待校准');
  $('hvSit').setAttribute('aria-pressed',!config.standing);
  $('hvStand').setAttribute('aria-pressed',config.standing);
  $('hvModeSwitch').textContent=mode+' ⇄';
  $('hvModeSwitch').title='切换为'+(config.standing?'坐姿':'站姿');
  $('hvCal').textContent=p?mode+'已校准 · 管理':'校准'+mode;
  $('hvSampleHelp').textContent=p?'补充不同姿势，保留已有样本。':'先完成一次校准，就能补充样本。';
  $('hvQuickGood').disabled=!p||p.more.length>=4;
  $('hvQuickBad').disabled=!p||p.examples.length>=5;
  $('hvTrain').textContent=(config.skipIntro?'开启摄像头并':'')+(p?'重新校准':'开始校准');
  $('hvManage').hidden=!p;
  $('hvLevelText').textContent=config.level+' / 10';
  const scene=scenes[config.cameraScene];
  $('hvFrameTitle').textContent=scene.title;
  $('hvFrameGuide').textContent=scene.tip+scene.detail;
  $('shootFrame').textContent=scene.title;
  $('shootDevice').textContent=config.cameraScene==='wide'?'在设置中选好对应摄像头':config.cameraScene==='laptop'?'无需拍到桌面和下半身':'近拍看头肩，全景看整体坐姿';
  cam.querySelector('span').textContent=scene.label+(p?' · 已校准':'');
  for(const label of $('hvKinds').children)label.hidden=config.cameraScene==='laptop'&&label.dataset.wide==='true';
}
window.addEventListener('hv-preferences',update);
function popup(title,content){
  modal.innerHTML=`<div class="hvLine"><h2>${title}</h2>${btn('hvClose','关闭')}</div>${content}`;
  $('hvClose').onclick=()=>modal.close();
  if(!modal.open)modal.showModal();
}
function manage(){
  const p=profile();
  if(!p)return setup('train');
  popup('管理坐姿样本',`<p>${esc(places[config.place])} · 可追加舒适姿势和最多 5 个提醒样本。</p>
    <div class="hvActions">${btn('hvPlus','＋ 舒适姿势')}${btn('hvPlusBad','＋ 提醒样本')}</div>
    <ol><li>舒适姿势 · 基准</li>${[...p.more,...p.examples].map(f=>`<li>${patterns[f.label]?.[0]||'舒适姿势'} <button data-remove>移除</button></li>`).join('')}</ol>
    <div class="hvActions">${btn('hvCheck','体验识别')}${btn('hvReset','重新校准')}${btn('hvRemove','清除本机位样本')}</div>`);
  $('hvPlusBad').disabled=p.examples.length>=5;
  $('hvPlus').disabled=p.more.length>=4;
  for(const [id,mode] of [['hvPlus','addGood'],['hvPlusBad','addBad'],['hvReset','train'],['hvCheck','try']]){
    $(id).onclick=()=>{modal.close();setup(mode)};
  }
  modal.querySelectorAll('[data-remove]').forEach((b,i)=>{
    const good=i<p.more.length;
    b.disabled=!good&&p.examples.length===1;
    b.onclick=()=>{if(good)p.more.splice(i,1);else p.examples.splice(i-p.more.length,1);save();manage()};
  });
  $('hvRemove').onclick=()=>{
    popup('确认清除当前机位？','<p>只清除当前位置的校准样本，其他位置和统计会保留。</p>'+btn('hvConfirm','确认清除'));
    $('hvConfirm').onclick=()=>{delete config.profiles[profileKey()];save();modal.close()};
  };
}
$('hvCal').onclick=$('hvManage').onclick=manage;
$('hvGoal').onclick=()=>setup();
$('hvQuickGood').onclick=()=>setup('addGood');
$('hvQuickBad').onclick=()=>setup('addBad');
$('hvTrain').onclick=()=>setup('train');
$('hvAgain').onclick=()=>setup('guide');
for(const [id,field] of Object.entries({hvDevice:'device',hvLimit:'limit',hvDelay:'delay',hvBreak:'rest',hvPlace:'place',hvLevel:'level',hvCorner:'corner',hvBrief:'brief',hvNudge:'nudge',hvSound:'sound'})){
  const input=$(id);
  input.onchange=()=>{
    if((field==='device'||field==='place')&&!$('stopSourceBtn').disabled){
      input.value=config[field];notify('结束本次分析后再切换机位。');return;
    }
    if(field==='device')stopPreview();
    config[field]=input.type==='checkbox'?input.checked:input.value==='auto'?null:
      ['corner','device'].includes(field)?input.value:Number(input.value);
    save();
  };
}
$('hvScene').onchange=()=>{
  if(!$('stopSourceBtn').disabled||cam.disabled){
    $('hvScene').value=config.cameraScene;
    notify('结束本次分析后再切换使用场景。');return;
  }
  stopPreview();
  setScene(config,$('hvScene').value);
  $('hvDevice').value=config.device;
  save();
  devices();
};
async function devices(){
  try{
    const items=await navigator.mediaDevices.enumerateDevices();
    const outputs=$('hvSpeaker');outputs.length=1;items.filter(d=>d.kind==='audiooutput'&&d.deviceId).forEach((d,i)=>outputs.add(new Option(d.label||'扬声器 '+(i+1),d.deviceId,false,config.speaker===d.deviceId)));
    const list=items.filter(d=>d.kind==='videoinput'&&d.deviceId);
    const select=$('hvDevice');select.length=1;
    list.forEach((d,i)=>select.add(new Option(d.label||'摄像头 '+(i+1),d.deviceId)));
    if(config.device&&!list.some(d=>d.deviceId===config.device))select.add(new Option('上次选择的摄像头',config.device));
    select.value=config.device;cameraLabel();
  }catch{}
}
devices();navigator.mediaDevices?.addEventListener('devicechange',devices);
window.addEventListener('hv-attempts-cleared',()=>{config.profiles={};config.goal=null;save()});
function sound(correct=false,preview=false){
  if(!config.volume||(!preview&&!(correct?config.correct:config.sound))||!window.AudioContext)return;
  const audio=new AudioContext(),osc=audio.createOscillator(),gain=audio.createGain();
  if(config.speaker&&audio.setSinkId)audio.setSinkId(config.speaker).catch(()=>notify('无法切换音频输出，已使用系统默认设备。'));
  osc.frequency.value=correct?980:config.pitch;
  gain.gain.value=Math.max(.001,config.volume*.002);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.32);
  osc.connect(gain).connect(audio.destination);osc.onended=()=>audio.close();osc.start();osc.stop(audio.currentTime+.33);
}
let hideTimer,nextTip=0,replay;
function hide(){
  clearTimeout(hideTimer);clearInterval(replay);nudge.hidden=true;nudge.replaceChildren();
  document.body.classList.remove('hvEdge','hvPulse');
}
function show(label,preview=false){
  hide();
  if(!preview&&(!config.nudge||config.ignored.includes(reminderGroup(label))||document.fullscreenElement&&config.meeting))return;
  document.body.classList.toggle('hvEdge',config.effect);
  document.body.classList.toggle('hvPulse',config.pulse);
  sound();
  if(config.repeat&&!preview)replay=setInterval(()=>sound(),10000);
  if(preview||config.nudge&&config.style!=='关闭'&&Date.now()>nextTip&&!config.ignored.includes(label)){
    nudge.className=config.corner;
    nudge.style.setProperty('--size',config.scale);
    nudge.dataset.appearance=config.appearance;
    nudge.innerHTML=`${config.style==='极简'?'':'<span class="hvBot"></span>'}<div><b>${names[label]}</b>${config.brief||config.style==='极简'?'':'<p>'+(config.tone==='鼓励'?'慢慢来，':'')+advice[label]+'</p>'}</div>`;
    nudge.hidden=false;
    if(!preview)window.healthVerseDesktop?.remind?.();
    if(!preview)nextTip=Date.now()+config.pace*1000;
    if(config.peek&&video.srcObject){
      const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;nudge.append(canvas);
      const ctx=canvas.getContext('2d');
      const mirror=()=>{if(!canvas.isConnected||!video.srcObject)return;
        ctx.drawImage(video,0,0,160,90);
        if(config.mark)ctx.drawImage($('visionCanvas'),0,0,160,90);
        requestAnimationFrame(mirror)};
      mirror();
    }
    if(config.duration)hideTimer=setTimeout(()=>{nudge.hidden=true;nudge.replaceChildren()},config.duration*1000);
  }
}
$('hvTry').onclick=()=>{show('HUNCH',true);setTimeout(()=>{if(!lastAlert)hide()},3500)};
let lastAlert=null,paused=false,deadline,restDue,resumeAt,remaining;
function quiet(){lastAlert=null;hide()}
function resetTimes(){
  quiet();resumeAt=0;remaining=config.limit*60;
  deadline=Date.now()+remaining*1000;restDue=Date.now()+config.rest*60000;
}
let activeLimit=config.limit,wasContinuous=config.continuous,restInterval=config.rest;
let cameraState='idle';
function refreshTitle(){
  const title=document.title.replace(/^(● 监测中|Ⅱ 已暂停) · /,'');
  document.title=config.dot&&cameraState!=='idle'?(cameraState==='paused'?'Ⅱ 已暂停':'● 监测中')+' · '+title:title;
}
function signal(next){
  cameraState=next;quickControls();refreshTitle();window.healthVerseDesktop?.state?.(next);
}
window.addEventListener('hv-view-change',refreshTitle);
window.addEventListener('hv-preferences',()=>{
  quiet();refreshTitle();
  if(activeLimit!==config.limit||wasContinuous!==config.continuous){
    activeLimit=config.limit;wasContinuous=config.continuous;
    remaining=activeLimit*60;deadline=Date.now()+remaining*1000;
  }
  if(restInterval!==config.rest){restInterval=config.rest;restDue=Date.now()+config.rest*60000;}
});
document.addEventListener('fullscreenchange',()=>{if(config.meeting)quiet()});
window.addEventListener('hv-summary-start',()=>{paused=false;resetTimes();signal(video.srcObject?'monitoring':'idle');$('hvNap').hidden=!video.srcObject});
window.addEventListener('hv-vision-state',({detail})=>{
  quiet();paused=!!detail.paused;
  signal(detail.stopped||!video.srcObject?'idle':paused?'paused':'monitoring');
  if(detail.stopped){$('hvNap').hidden=true;resumeAt=0;return}
  if(paused)remaining=(deadline-Date.now())/1000;
  else{resumeAt=0;deadline=Date.now()+remaining*1000;restDue=Date.now()+config.rest*60000;}
});
$('hvNap').onchange=e=>{
  const mins=Number(e.target.value);e.target.selectedIndex=0;
  if(!mins)return;
  if(!paused)$('pauseBtn').click();
  resumeAt=Date.now()+mins*60000;notify('暂停 '+mins+' 分钟，点「继续分析」可提前恢复。');
};
setInterval(()=>{
  if(!video.srcObject||$('stopSourceBtn').disabled)return;
  const now=Date.now();
  if(paused){if(resumeAt&&now>=resumeAt)$('pauseBtn').click();return}
  if(!config.continuous&&config.limit&&now>=deadline){$('stopSourceBtn').click();notify('本次定时监测已结束。');return}
  if(config.rest&&$('restAction').textContent==='开始休息'&&now>=restDue&&!document.querySelector('dialog[open]')){
    restDue=now+config.rest*60000;
    popup('换个姿势，休息一下','<p>暂时离开屏幕，活动一下。准备好后再继续。</p>'+btn('hvTakeBreak','暂停监测并休息 '+config.breakLength+' 分钟')+btn('hvSkipBreak','跳过这次'));
    $('hvSkipBreak').onclick=()=>modal.close();
    $('hvTakeBreak').onclick=()=>{
      modal.close();
      if(!paused)$('pauseBtn').click();
      if($('restAction').textContent==='开始休息')$('restAction').click();
      goTo(7);location.hash='mine';
    };
  }
},1000);
window.addEventListener('hv-summary-interrupt',quiet);
function reminderGroup(key){
  return ({SLUMP:'HUNCH',ROUND:'SHOULDER',REACH:'HEAD',LEAN:'SIDE',TLL:'SIDE',TLR:'SIDE'})[key]||key;
}
window.addEventListener('hv-personal-frame',({detail:r})=>{
  if(!r.alert){if(lastAlert&&r.recovery?.alert){if(config.praise)notify('已经调整了，保持放松！');sound(true)} if(lastAlert)quiet();if(!r.dismissed)recent=null;return;}
  if(!config.nudge||config.ignored.includes(reminderGroup(r.issue))||(config.meeting&&document.fullscreenElement))return;
  if(lastAlert===r.issue)return;
  lastAlert=r.issue;
  show(r.issue);
  window.dispatchEvent(new CustomEvent('hv-posture-alert',{detail:r.issue}));
});
function share(){
  window.dispatchEvent(new Event('hv-progress-request'));
  popup('分享我的进度',`<div id="hvShareCard"><h3>HealthVerse</h3><b>${goals[config.goal]?.[0]||'我的坐姿习惯'}</b><p>今日有效观测 ${$('liveAmount').textContent}</p><p>休息 ${$('breakAmount').textContent}</p></div><div class="hvActions">${btn('hvCopy','复制进度')}${btn('hvMail','电子邮件')}${btn('hvSaveCard','保存图片')}</div>`);
  const text=$('hvShareCard').innerText;
  $('hvCopy').onclick=async()=>{try{await navigator.clipboard.writeText(text);$('hvCopy').textContent='已复制'}catch{$('hvCopy').textContent='请选中文字复制'}};
  $('hvMail').onclick=()=>location.href='mailto:?subject=HealthVerse&body='+encodeURIComponent(text);
  $('hvSaveCard').onclick=()=>{
    const a=document.createElement('a'),c=document.createElement('canvas');c.width=920;c.height=480;
    const g=c.getContext('2d'),bg=g.createLinearGradient(0,0,800,500);bg.addColorStop(0,'#b2e1ff');bg.addColorStop(1,'#fff5cf');g.fillStyle=bg;g.fillRect(0,0,920,480);
    text.split('\n').filter(Boolean).forEach((t,i)=>{g.font=i?'36px sans-serif':'bold 58px sans-serif';g.fillStyle=i?'#143763':'#247bf5';g.fillText(t,72,110+90*i)});
    a.href=c.toDataURL();a.download='HealthVerse.png';a.click();
  };
}
$('weekShare').onclick=$('hvShare').onclick=$('hvStatsShare').onclick=share;
$('hvFeedback').onclick=()=>{
  popup('反馈与支持','<p>提醒不准确时，可以在校准管理里增加样本。需要反馈其他问题，可以把说明发给项目维护者。</p><textarea rows="4" id="hvMessage" placeholder="我遇到的问题或建议…" maxlength="800"></textarea>'+btn('hvSend','生成反馈邮件'));
  $('hvSend').onclick=()=>{const t=$('hvMessage').value.trim();if(t)location.href='mailto:?subject=HealthVerse&body='+encodeURIComponent(t)};
};
function rebuildPlaces(){
  $('hvPlace').replaceChildren(...places.map((name,i)=>new Option(name,i,false,i===config.place)));
}
rebuildPlaces();
function placeForm(add){
  popup(add?'添加新地点':'重命名地点','<label>地点名称 <input id="hvPlaceName" maxlength="20" placeholder="例如，图书馆"></label>'+btn('hvPlaceOK','保存'));
  if(!add)$('hvPlaceName').value=places[config.place];
  $('hvPlaceOK').onclick=()=>{
    const name=$('hvPlaceName').value.trim();if(!name)return;
    if(add){places.push(name);config.place=places.length-1}else places[config.place]=name;
    rebuildPlaces();save();modal.close();
  };
}
$('hvRename').onclick=()=>placeForm(false);
$('hvAddPlace').onclick=()=>{if(!$('stopSourceBtn').disabled)return notify('请先结束当前分析。');placeForm(true)};
$('hvPlaceTrain').onclick=manage;
$('hvTutorial').onclick=()=>setup('guide');
$('hvSupport').onclick=()=>$('hvFeedback').click();
const theme=matchMedia('(prefers-color-scheme: dark)');
function skin(){
  document.body.classList.toggle('hvNight',config.theme==='深色'||config.theme==='跟随系统'&&theme.matches);
  document.body.classList.toggle('hvStill',!config.motion);
  const b=document.querySelector('.chrome-actions .quiet-btn');
  if(b&&b.getAttribute('aria-pressed')===String(config.motion))b.click();
  if(b&&!b.dataset.synced){
    b.dataset.synced='true';
    b.addEventListener('click',()=>{
      const on=b.getAttribute('aria-pressed')!=='true';
      if(on===config.motion)return;
      config.motion=on;document.querySelector('[data-pref=motion]').checked=on;
      document.body.classList.toggle('hvStill',!on);save();
    });
  }
  $('hvLimit').disabled=config.continuous;
  const feedback=document.querySelector('[data-correction]').parentElement;
  feedback.classList.toggle('hvNoReview',!config.review);
}
theme.onchange=skin;
window.addEventListener('load',skin);
skin();
const desktopKeys=['startup','taskbar','tray','keepWindow','globalKeys'];
async function desktop(){
  const el=$('hvNative');
  if(!window.healthVerseDesktop?.applyPreferences){
    el.textContent='以下选项在 HealthVerse 桌面版中生效。网页只能保存偏好。';return;
  }
  try{
    const result=await window.healthVerseDesktop.applyPreferences(Object.fromEntries(desktopKeys.map(k=>[k,!!config[k]])));
    if(!result?.applied && config.globalKeys)notify('请检查系统快捷键是否已被其他应用占用。');
    el.textContent=result?.applied?'桌面 App 已应用设置。':'部分设置未应用，请检查桌面权限。';
  }catch{el.textContent='尚未应用，请检查桌面连接。'}
}
desktop();
for(const node of document.querySelectorAll('[data-pref]')){
  const k=node.dataset.pref;
  node.onchange=()=>{
    config[k]=node.type==='checkbox'?node.checked:typeof defaults[k]==='number'?Number(node.value):node.value;
    save();skin();if(desktopKeys.includes(k))desktop();
  };
}
for(const [k,label] of Object.entries({HUNCH:'疑似驼背',HEAD:'头部前伸',DOWN:'低头',SIDE:'侧倾',SHOULDER:'肩线倾斜',NEAR:'视距缩短',TLF:'躯干前倾',TLB:'躯干后倾',OTHER:'自选姿势',STILL:'保持同一姿势'})){
  const l=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';box.checked=!config.ignored.includes(k);
  box.onchange=()=>{config.ignored=config.ignored.filter(t=>t!==k);if(!box.checked)config.ignored.push(k);save()};
  l.dataset.wide=String(['HUNCH','HEAD','SIDE','TLF','TLB'].includes(k));
  l.append(label,box);$('hvKinds').append(l);
}
for(let i=1;i<=7;i++){
  const d=i%7,b=document.createElement('button');b.textContent='一二三四五六日'[i-1];b.setAttribute('aria-label','星期'+b.textContent);b.setAttribute('aria-pressed',config.days.includes(d));
  b.onclick=()=>{
    if(config.days.includes(d))config.days=config.days.filter(x=>x!==d);else config.days.push(d);
    b.setAttribute('aria-pressed',config.days.includes(d));save();
  };
  $('hvDays').append(b);
}
function streak(rows){
  const {localDay,dailyRanking}=window.HealthVerseStats;
  const totals=new Map(dailyRanking(rows,5).map(r=>[r.day,r.liveSeconds]));
  const date=new Date();let n=0;
  for(let i=0;config.days.length&&i<3650;i++,date.setDate(date.getDate()-1)){
    if(!config.days.includes(date.getDay()))continue;
    if(totals.get(localDay(date))>=300)n++;
    else if(i>0)break;
  }
  $('weekStreak').textContent='连续 '+n+' 天';
  $('hvStreak').textContent=`连续 ${n} 天 · 选中日有效监测满 5 分钟计入，其他日期不打断。`;
}
window.addEventListener('hv-progress',({detail})=>streak(detail));
$('hvSpeaker').onchange=e=>{config.speaker=e.target.value;save()};
$('hvPlayTone').onclick=()=>sound(false,true);
function remind(){
  popup('准备开始监测了吗？','<p>确认开始后才会开启摄像头。</p>'+btn('hvStartNow','开始监测')+btn('hvNotNow','稍后'));
  $('hvNotNow').onclick=()=>modal.close();
  $('hvStartNow').onclick=()=>{modal.close();stopPreview();location.hash='sense';cam.click()};
}
$('hvReminder').onclick=remind;
let idleSince=Date.now(),asked=false;
window.addEventListener('hv-vision-state',e=>{if(e.detail.stopped)idleSince=Date.now()});
setInterval(()=>{
  if(document.hidden||!$('stopSourceBtn').disabled||document.querySelector('dialog[open]')||$('hvCamera').srcObject)return;
  const now=new Date(),hhmm=now.toTimeString().slice(0,5);
  if(!config.days.includes(now.getDay()))return;
  const inHours=config.from<=config.until?hhmm>=config.from&&hhmm<config.until:hhmm>=config.from||hhmm<config.until;
  if(!inHours)return;
  const due=config.scheduled&&hhmm===config.scheduled;
  if(!((config.ask&&!asked)||due||(config.forget&&Date.now()-idleSince>=config.repeatMin*60000)))return;
  const k='healthverse.reminders.'+owner;
  try{
    const [d,num,last]=JSON.parse(localStorage.getItem(k)||'[]');
    if(d===day()&&(num>=config.perDay||last===hhmm))return;
    localStorage.setItem(k,JSON.stringify([day(),d===day()?num+1:1,hhmm]));
  }catch{if(asked)return}
  asked=true;idleSince=Date.now();remind();
},15000);
window.addEventListener('keydown',e=>{
  if(!config.hotkey||(config.globalKeys&&window.healthVerseDesktop)||e.repeat||!e.altKey||!e.ctrlKey||!e.shiftKey||e.code!=='KeyH'||document.querySelector('dialog[open]'))return;
  e.preventDefault();toggleCamera();
});
window.addEventListener('hv-desktop-toggle',toggleCamera);
function quickControls(){
  const live=video.srcObject&&cameraState!=='idle';
  const busy=!$('stopSourceBtn').disabled;
  $('limitShortcut').textContent='监测时长 · '+(config.continuous||!config.limit?'不限时':config.limit+' 分钟')+' ›';
  $('quickState').textContent=live?(cameraState==='paused'?'监测已暂停':'摄像头监测中'):busy?'视频分析中':
    (profile()?'已校准':'未校准')+' · '+(config.continuous||!config.limit?'不限时':config.limit+' 分钟');
  $('quickStart').textContent=live?(cameraState==='paused'?'继续监测':'暂停监测'):busy?'返回分析':'开启摄像头';
  $('quickTrain').textContent=live?'结束监测':(config.skipIntro?'开启摄像头校准':profile()?'重新校准后开始':'校准后开始');
  $('quickTrain').disabled=busy&&!live;
  $('quickRest').textContent=config.rest?'监测期间每 '+config.rest+' 分钟提醒一次':'休息提醒尚未开启';
}
window.addEventListener('hv-view-change',quickControls);
$('quickStart').onclick=()=>{
  if(!video.srcObject&&!$('stopSourceBtn').disabled)location.hash='sense';
  else toggleCamera();
};
$('quickTrain').onclick=()=>{
  if(video.srcObject)$('stopSourceBtn').click();
  else setup('train');
};
$('limitShortcut').onclick=()=>{location.hash='settings';goTo(9)};
$('quickBreak').onclick=()=>{location.hash='settings';goTo(7)};
function toggleCamera(){
  if(document.querySelector('dialog[open]'))return;
  if(video.srcObject)$('pauseBtn').click();
  else if($('stopSourceBtn').disabled){stopPreview();location.hash='sense';cam.click()}
}

window.dispatchEvent(new Event('hv-preferences'));
