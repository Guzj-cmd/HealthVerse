const pictures={
  user:'M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 20a7 6 0 0 1 14 0',
  camera:'M5 6h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M16 10l5-3v10l-5-3',
  play:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 9l5 3-5 3z',
  target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v5m0 10v5M2 12h5m10 0h5m-12 0 1.5 1.5L15 10',
  cup:'M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M8 3v2m5-2v2',
  computer:'M3 5h18v12H3zM12 17v3m-4 0h8',
  writing:'M4 16L16 4l4 4L8 20H4zM13 7l4 4m-4 9h8',
  reading:'M12 7Q7 4 2 6v13q5-2 10 1 5-3 10-1V6q-5-2-10 1v13',
  phone:'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m3 16h2',
  classroom:'M2 5h20M4 5v12h16V5M12 17v4m-4 0 4-4 4 4M8 13l3-3 2 2 3-3',
  rest:'M19 16a8 8 0 0 1-10-11 8 8 0 1 0 10 11M17 3v6m-3-3h6'
};
for(const item of document.querySelectorAll('[data-picture]')){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',pictures[item.dataset.picture]);
  svg.append(path);item.setAttribute('aria-hidden','true');item.append(svg);
}
for(const button of document.querySelectorAll('[data-destination]')){
  button.onclick=()=>{location.hash='#'+button.dataset.destination};
}
const $=id=>document.getElementById(id);
const dialog=$('memberDialog'),form=$('memberForm'),status=$('boardStatus');
const meta=document.querySelector('meta[name=hv-token]');
const signed=!!document.body.dataset.member;
let registering=false,joined=false,boardRevision=0;
const endpoint=document.querySelector('meta[name=app-context]').content+'/api/account';
async function request(action,params={}){
  const response=await fetch(endpoint,{method:'POST',headers:{'X-HV-Token':meta.content},
    body:new URLSearchParams({action,...params}),keepalive:action==='camera'});
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('账号服务暂时不可用。');
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'请稍后重试。');
  return data;
}
function message(e){return e instanceof TypeError?'连接失败，请检查网络后重试。':e.message;}
function setMode(register){
  registering=register;
  $('memberTitle').textContent=register?'注册 HealthVerse':'登录 HealthVerse';
  form.elements.password.autocomplete=register?'new-password':'current-password';
  $('optIn').hidden=!register;
  form.querySelector('[type=submit]').textContent=register?'注册并登录':'登录';
  $('memberMode').textContent=register?'已有账号？返回登录':'没有账号？立即注册';
  $('memberError').textContent='';
}
function open(){
  form.hidden=signed;
  $('signedIn').hidden=!signed;
  if(!signed)setMode(false);
  else $('memberTitle').textContent=$('memberBtn').textContent;
  dialog.showModal();
  if(!signed)form.elements.name.focus();
}
$('memberBtn').onclick=open;
$('memberClose').onclick=()=>dialog.close();
dialog.onclose=()=>{form.reset();$('memberError').textContent=''};
$('memberMode').onclick=()=>setMode(!registering);
async function authenticate(action,params){
  const buttons=dialog.querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  $('memberError').textContent='';
  try{
    await request(action,params);
    try{localStorage.setItem('healthverse.login-change',String(Date.now()))}catch{}
    location.reload();
  }catch(e){$('memberError').textContent=message(e);}
  finally{buttons.forEach(b=>b.disabled=false)}
}
window.addEventListener('storage',e=>{if(e.key==='healthverse.login-change')location.reload()});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
form.onsubmit=e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  authenticate(registering?'register':'login',data);
};
$('memberLogout').onclick=()=>authenticate('logout');
function renderRow([rank,name,score,me]){
  const li=document.createElement('li');
  if(me)li.className='my-rank';
  for(const [tag,text] of [['b',rank],['span',name+(me?'  ·  我':'')],['strong',score+' 分']]){
    const node=document.createElement(tag);
    node.textContent=text;
    li.append(node);
  }
  return li;
}
async function board(){
  if(!signed)return;
  const current=++boardRevision;
  try{
    const data=await request('board');
    if(current!==boardRevision)return;
    joined=data.joined;
    if(!joined){pending=stamp=0;lessonStart=null;stablePending=false;}
    tasks(data);
    $('memberBtn').textContent=data.name;
    $('refreshBoard').hidden=false;
    $('joinBoard').textContent=joined?'退出同学榜':'加入同学榜';
    $('joinBoard').classList.toggle('join-action',!joined);
    const me=data.rows.find(r=>r[3]);
    status.textContent=me?'我的排名  第 '+me[0]+' 名   ·   '+data.score+' 分   ·   共 '+data.rows.length+' 人参与':
      '加入后公开昵称和积分。仅同步观测时长、休息计时和任务进度，视频保留在本机。';
    $('boardRows').replaceChildren(...data.rows.map(renderRow));
  }catch(e){status.textContent=message(e);}
}
$('refreshBoard').onclick=board;
$('joinBoard').onclick=async()=>{
  if(!signed)return open();
  $('joinBoard').disabled=true;
  try{await request(joined?'leave':'join');await board()}
  catch(e){status.textContent=message(e)}
  finally{$('joinBoard').disabled=false}
};
let stableDone=false,lessonDone=false,lessonStart,stablePending=false;
function tasks(data){
  const yes=data.joined;
  if(yes){stableDone=data.steady;lessonDone=data.lesson;}
  $('profileName').textContent=data.name;
  $('profileScope').textContent=yes?'已加入同学榜 · 个人目标仅在本机生效':'个人目标和记录保存在此浏览器中';
  $('taskScore').textContent=yes?'今日 '+data.score+' / 120 分':'每日最多 120 分';
  const list=[
    ['watchTask',data.lesson,'从头看完任一动作','+10 分'],
    ['steadyTask',data.steady,'摄像头下躯干居中保持 5 秒','+10 分'],
    ['observeTask',data.liveMs>=1200000,yes?'已观测 '+Math.floor(data.liveMs/60000)+' 分 '+Math.floor(data.liveMs/1000%60)+' 秒 / 20 分钟 · 每分钟 3 分':'每分钟 3 分，累计 20 分钟','+60 分'],
    ['restTask',data.breaks>=4,yes?'已完成 '+data.breaks+' / 4 次 · 每次 2 分钟得 10 分':'每次 2 分钟得 10 分，最多 4 次','+40 分']
  ];
  for(const [id,done,progress,points] of list){
    const btn=$(id);
    btn.classList.toggle('done',!!(yes&&done));
    btn.querySelector('small').textContent=progress;
    btn.querySelector('b').textContent=yes&&done?'✓ 已完成':points;
  }
}
$('profileAccount').onclick=open;
if(signed)$('profileAccount').textContent='管理账号';
let pending=0,stamp=0;
let cameraQueue=Promise.resolve();
function flush(force=false){
  const now=Date.now();
  if(!signed||!joined||(!pending&&stamp)||(!force&&now-stamp<10000))return;
  const ms=stamp?Math.min(15000,Math.floor(pending*1000)):0;
  const stable=stablePending?'yes':'no';
  stamp=now;pending=0;stablePending=false;
  cameraQueue=cameraQueue.then(()=>request('camera',{ms,stable})).then(data=>{
    stableDone=data.steady;
    if(isRanking())board();
  }).catch(e=>status.textContent=message(e));
}
window.addEventListener('hv-live-seconds',e=>{
  if(!joined)return;
  pending+=e.detail;
  flush(stablePending&&pending>=5);
});
window.addEventListener('hv-stable',()=>{
  if(!joined||stableDone||stablePending)return;
  stablePending=true;
  if(pending>=5)flush(true);
});
window.addEventListener('hv-vision-state',()=>{flush(true);stamp=0;stablePending=false;});
window.addEventListener('hv-lesson-start',()=>{
  lessonStart=signed&&joined&&!lessonDone
    ? request('lessonStart').catch(e=>{status.textContent=message(e);return null;})
    : null;
});
window.addEventListener('hv-lesson-finish',async()=>{
  if(!signed||!joined||lessonDone||!(await lessonStart))return;
  try{const data=await request('lessonFinish');lessonDone=data.lesson;await board();}
  catch(e){status.textContent=message(e);}
});
window.addEventListener('hv-rest',async e=>{
  if(!signed||!joined)return;
  const type=e.detail;
  flush(true);stamp=0;
  try{await cameraQueue;await request(type);await board()}
  catch(err){status.textContent=message(err)}
});
const isRanking=()=>document.querySelector('[data-screen=ranking]').classList.contains('active');
window.addEventListener('hv-view-change',e=>{if(['ranking','mine'].includes(e.detail)){flush(true);board()}});
window.addEventListener('pagehide',()=>flush(true));
setInterval(()=>{if(!document.hidden&&isRanking())board()},30000);
board();