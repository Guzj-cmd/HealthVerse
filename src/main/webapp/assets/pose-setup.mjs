import {goals,patterns,validFeature,compare,features,Capture,checkExample,distance,compatible} from './pose-profile.mjs';
import {readCoach,writeCoach} from './coach-storage.mjs';
import {scenes} from './camera-scene.mjs';
const $=id=>document.getElementById(id);
const owner=document.body.dataset.member||'guest';
const defaults={place:0,profiles:{},level:5,delay:null,goal:null,rest:0,limit:0,nudge:true,brief:false,corner:'right',sound:false,device:''};
export const config={...defaults,...readCoach(owner)};
if(!Object.hasOwn(scenes,config.cameraScene))config.cameraScene='auto';
if(!Object.hasOwn(goals,config.goal))config.goal=null;
if(!config.profiles||typeof config.profiles!=='object')config.profiles={};
export function profileKey(){
  const key=config.standing ? config.place+':stand' : config.place;
  return config.cameraScene==='auto'?key:key+':'+config.cameraScene;
}
export function profile(){
  const p=config.profiles[profileKey()];
  if(p?.device!=null&&p.device!==config.device)return null;
  return validFeature(p?.base)&&Array.isArray(p.examples)&&p.examples.length&&p.examples.every(f=>validFeature(f)&&Object.hasOwn(patterns,f.label))&&Array.isArray(p.more)&&p.more.every(validFeature)?p:null;
}
let toastTimer;
export function notify(msg){
  const box=$('hvNotice');
  clearTimeout(toastTimer);
  box.hidden=false;box.textContent=msg;
  toastTimer=setTimeout(()=>box.hidden=true,5000);
}
export function save(){
  if(!writeCoach(owner,config))notify('浏览器无法长期保存设置，关闭标签页后更改可能丢失。');
  window.dispatchEvent(new Event('hv-preferences'));
}
const dlg=$('hvSetup'),preview=$('hvPreview'),feed=$('hvFeed'),mesh=$('hvMesh');
const ctx=mesh.getContext('2d');

const paths=['M3 13h4l3-8 4 14 3-8 2 2h2','M4 5v15h16M7 14l4-4 3 3 6-7m-5 0h5v5','M12 3a9 9 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0','M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M9 10a3 3 0 1 1 4 2.8l-1 1.5m0 2v.2'];
const button=(id,label,primary=false)=>`<button type="button" id="${id}" class="${primary?'hvPrimary':''}">${label}</button>`;
let stream,detector,token=0,raf,stage,draft,selected,capture,ready,autoAt,testAt,variant,chosen;
const stopStream=()=>{token++;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());stream=null;feed.srcObject=null;preview.hidden=true;capture=null;};
function release(){stopStream();detector?.close();detector=null;draft=null;}
function finish(){
  release();dlg.close();
  if(!config.seen){config.seen=true;save();}
}
dlg.oncancel=e=>{e.preventDefault();finish()};
window.addEventListener('pagehide',release);
window.addEventListener('hashchange',()=>{if(dlg.open)finish()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&dlg.open&&stage==='captured')stopStream();
  if(document.hidden&&dlg.open&&['base','example','test','opening'].includes(stage)){
    stopStream();screen('retry','预览已暂停','回到页面后，重新打开摄像头。','',button('resumeCam','重新开启',true));
    $('resumeCam').onclick=()=>openCamera(resumeStep);
  }
});
function screen(type,title,desc,content,actions,step=1){
  if(config.standing){
    const upright=text=>text.replaceAll('舒适坐姿','舒适站姿').replaceAll('坐直，保持放松','自然站立，保持放松')
      .replaceAll('坐得舒服','站得舒服').replaceAll('你平时会怎么坐？','站立时想提醒哪种动作？');
    title=upright(title);desc=upright(desc);content=upright(content);actions=upright(actions);
  }
  stage=type;capture=null;autoAt=testAt=null;ready=false;
  preview.hidden=true;dlg.after(preview);
  dlg.innerHTML=`<div class="hvLine"><small>第 ${step} 步 / 共 4 步</small>
    <div class="hvSteps">${['设置','训练','体验','就绪'].map((n,i)=>`<span class="${step===i+1?'current':''}">${n}</span>`).join('')}</div>
    ${button('hvSkip',type==='goal'?'暂时跳过':'退出设置')}</div>
    <h2 id="hvTitle" tabindex="-1">${title}</h2><p>${desc}</p>
    ${content}<div class="hvActions">${actions}</div>`;
  $('hvSkip').onclick=finish;
  if(!dlg.open)dlg.showModal();
  dlg.scrollTop=0;$('hvTitle').focus({preventScroll:true});
}
export function setup(mode='goal'){
  if(! $('stopSourceBtn').disabled && mode!=='goal'){notify('请先结束当前分析，再进行校准。');return;}
  variant=mode;
  draft=(mode.startsWith('add')||mode==='try')&&profile()?structuredClone(profile()):{base:null,examples:[],more:[]};
  chosen=mode==='addBad'?'SLUMP':'OTHER';
  if(mode==='train'&&config.skipIntro)return openCamera('base');
  if(!['goal','guide'].includes(mode))return permission();
  selected=config.goal;
  screen('goal','你想让 <span class="hvWordmark" lang="en">Health<span>Verse</span></span> <span class="hvQuestion">帮你做什么？</span>','小伴会根据你的目标调整提醒和总结。之后可以在「设置」里更改。',
  `<div class="hvChoices">${Object.entries(goals).map(([id,[label,desc]],i)=>`<label>
  <input type="radio" name="purpose" value="${id}" ${selected===id?'checked':''}>
  <i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${paths[i]}"/></svg></i>
  <span><b>${label}</b><small>${desc}</small></span></label>`).join('')}</div>`,
  button('hvNext',config.seen&&mode!=='guide'?'保存目标':'继续 →',true));
  $('hvNext').disabled=!selected;
  dlg.querySelectorAll('[name=purpose]').forEach(r=>r.onchange=()=>{selected=r.value;$('hvNext').disabled=false;});
  $('hvNext').onclick=()=>{
    const first=!config.seen||mode==='guide';
    config.goal=selected;config.delay=null;config.seen=true;save();
    if(!first||!$('stopSourceBtn').disabled)finish();else permission();
  };
}
function permission(){
  stopStream();
  const intro={addGood:'增加一种舒适的姿势，原来的样本会保留。',addBad:'示范希望得到提醒的动作，可以切换动作类型。',try:'用刚才记录的姿势试试识别效果。'};
  screen('permission','让坐姿助手小伴认识你',intro[variant]||'先记录你的舒适姿势，再示范一个希望得到提醒的动作。',
    `<div class="hvPrivacy"><span class="hvBot"></span><h3>只在这台设备上校准</h3>
    <p>点击下方按钮才会请求摄像头权限。校准时不录像、不上传图像，只在此浏览器保存姿势特征。</p>
    <p>${config.cameraScene==='wide'?'个人样本需要正面拍摄。拍全坐姿时，也要让脸和双肩清晰可见。侧拍可直接使用通用检测。':'把摄像头放在正前方，让脸和双肩完整入镜。换机位后请重新校准。'}</p></div>`,
    button('hvLater','以后再说')+button('hvAllow','开启摄像头 →',true));
  $('hvLater').onclick=finish;
  $('hvAllow').onclick=()=>openCamera(variant==='addBad'?'example':variant==='try'?'test':'base');
}
let resumeStep;
async function openCamera(step){
  stopStream();resumeStep=step;
  const run=token;
  screen('opening','正在准备摄像头','请允许摄像头访问，等待本地模型就绪。','<div class="hvPrivacy"><span class="hvBot"></span></div>','',2);
  try{
    const media=await navigator.mediaDevices.getUserMedia({video:{...(config.device?{deviceId:{exact:config.device}}:{facingMode:'user'}),width:{ideal:1280},height:{ideal:720}},audio:false});
    if(run!==token){media.getTracks().forEach(t=>t.stop());return}
    stream=media;feed.srcObject=stream;
    await feed.play();
    if(run!==token)return;
    if(!detector){
      const V=await import('./vendor/vision/vision_bundle.mjs');
      const files=await V.FilesetResolver.forVisionTasks(new URL('./vendor/vision/wasm',import.meta.url).href);
      if(run!==token)return;
      const pose=await V.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('./models/mediapipe/pose_landmarker_full.task',import.meta.url).href},runningMode:'IMAGE',minPoseDetectionConfidence:.35,minPosePresenceConfidence:.45});
      if(run!==token){pose.close();return}
      detector=pose;
    }
    if(run!==token)return;
    cameraStep(step);
    let last=-1;
    const frame=()=>{
      if(run!==token)return;
      if(!stream.active)return fail('摄像头连接已中断。');
      if(!preview.hidden&&feed.readyState>=2&&feed.currentTime-last>.095){
        last=feed.currentTime;
        try{sample(detector.detect(feed).landmarks[0]||[],last);}
        catch(e){console.error(e);fail('姿势分析中断，请重试。');return;}
      }
      if(run===token)raf=requestAnimationFrame(frame);
    };
    frame();
  }catch(e){
    if(run!==token)return;
    fail(stream?'本地姿势模型加载失败，请检查网站资源后重试。':
      e.name==='NotAllowedError'?'摄像头访问未获允许。请在浏览器的网站权限中开启。':
      '未找到可用摄像头，请检查设备、浏览器权限或摄像头是否被占用。');
  }
}
function fail(msg){
  stopStream();
  screen('error','暂时无法校准',msg,'',button('hvLater','先跳过')+button('hvRetry','重试',true),2);
  $('hvLater').onclick=finish;$('hvRetry').onclick=()=>openCamera(resumeStep);
}
function picture(k){
  const [x,y,bend]=({REACH:[75,24,18],ROUND:[64,29,8],SLUMP:[79,39,14],LEAN:[34,23,-10]})[k];
  return `<svg viewBox="0 0 120 83" aria-hidden="true"><path d="M29 39v37h52M88 54h27" fill="none" stroke="#88b9ea" stroke-width="7" stroke-linecap="round"/>
  <path d="M49 69Q${k==='ROUND'?25:43} 40 ${x-5} ${y+10}" fill="none" stroke="#4589ee" stroke-width="21" stroke-linecap="round"/>
  <path d="M${x-9} ${y+14} 71 56H95" stroke="#ff994b" fill="none" stroke-width="9" stroke-linecap="round"/>
  <g transform="translate(${x},${y}) rotate(${bend})"><circle r="14" fill="#ffce96"/><path d="M-12 8Q-24-14 0-16Q16-16 15-6L-4-5Z" fill="#344775"/><circle cx="8" r="2" fill="#17365f"/></g></svg>`;
}
function cameraStep(type){
  if(!stream)return openCamera(type);
  resumeStep=type;
  const base=type==='base',test=type==='test';
  const title=base?'坐直，保持放松':test?'试试坐姿助手':'你平时会怎么坐？';
  const desc=base?'调整到你工作或学习时想保持的舒适姿势。':test?'先回到舒适坐姿，再试着做刚才记录的动作。':'选择一个想提醒的动作，或按自己的习惯来。不舒服就停下。';
  screen(type,title,desc,`<div class="hvPair"><div id="hvSlot"></div><div>${base?
    '<ol class="hvTips"><li>坐得舒服，双肩放松</li><li>脸和双肩留在画面内</li><li>可以自然呼吸和眨眼</li></ol>':test?
    '<div class="hvPrivacy"><span class="hvBot"></span><h3 id="testHint">先回到舒适坐姿</h3><p>体验时只需保持片刻，不计入正式监测。</p></div>':
    `<div class="hvPoses">${Object.keys(patterns).map(k=>`<button data-kind="${k}" aria-pressed="${chosen===k}">${k==='OTHER'?'':picture(k)}${patterns[k][0]}</button>`).join('')}</div>`}
    </div></div><p id="hvInfo" role="status">${base?'准备好后，点击记录并保持 3 秒。':test?'正在寻找舒适坐姿…':'检测到明显变化会自动倒计时，也可以手动记录。'}</p>`,
    button('hvRedo','重新开始')+(test?button('hvTestEnd','跳过体验'):button('hvCapture',base?'记录舒适坐姿':'立即记录姿势',true)),test?3:2);
  $('hvSlot').append(preview);preview.hidden=false;feed.play().catch(()=>{if(dlg.open&&stream)fail('请重新开启预览。')});$('hvCount').textContent='';$('hvTrack').textContent='正在检查…';
  $('hvRedo').onclick=()=>{variant='redo';draft={base:null,examples:[],more:[]};cameraStep('base')};
  if(test){
    $('hvTestEnd').onclick=()=>done(false);
    return;
  }
  $('hvCapture').disabled=true;
  $('hvCapture').onclick=()=>begin();
  for(const b of dlg.querySelectorAll('[data-kind]'))b.onclick=()=>{
    chosen=b.dataset.kind;
    for(const c of dlg.querySelectorAll('[data-kind]'))c.setAttribute('aria-pressed',c===b);
    autoAt=null;
  };
}
function begin(){
  capture=new Capture();
  $('hvCapture').disabled=true;$('hvCapture').textContent='正在记录…';
  $('hvInfo').textContent='保持刚才的姿势，等待倒计时结束。';
  dlg.querySelectorAll('[data-kind]').forEach(b=>b.disabled=true);
}
function draw(points,ok){
  const w=mesh.width=feed.videoWidth,h=mesh.height=feed.videoHeight;
  if(!ok)return;
  ctx.strokeStyle='#76ffd0';ctx.fillStyle='#fff';ctx.lineWidth=w*.003;ctx.shadowColor='#128877';ctx.shadowBlur=6;
  for(const ids of [[2,0,5],[11,12]]){
    ctx.beginPath();
    for(const i of ids)ctx.lineTo(points[i].x*w,points[i].y*h);
    ctx.stroke();
    for(const i of ids){ctx.beginPath();ctx.arc(points[i].x*w,points[i].y*h,w*.005,0,Math.PI*2);ctx.fill();ctx.stroke();}
  }
}
function sample(pts,time){
  const f=features(pts,feed.videoWidth,feed.videoHeight);
  draw(pts,f);
  $('hvTrack').textContent=f?'脸和双肩已入镜':'请正对镜头，让脸和双肩入镜';
  if(stage==='test'){
    const match=compare(draft,f,config.level);
    const target=ready===false?match==='BASE':ready===1?patterns[match]:match==='BASE';
    if(!target){testAt=null;return}
    testAt??=time;
    if(time-testAt<.7)return;
    testAt=null;
    if(!ready){ready=1;$('testHint').textContent='认出来了！再试试刚才的动作';$('hvInfo').textContent='自然做一次你想被提醒的动作。'}
    else if(ready===1){ready=2;$('testHint').textContent='注意到你在做「'+patterns[match][0]+'」';$('hvInfo').textContent='现在回到舒适姿势，提醒就会消失。';}
    else done(true);
    return;
  }
  if(!capture){
    $('hvCapture').disabled=!f;
    if(stage==='example'&&f&&!checkExample(draft.base,draft.examples,f)&&draft.more.every(b=>distance(b,f)>1.05)){
      autoAt??=time;
      if(time-autoAt>.85)begin();
    }else autoAt=null;
    return;
  }
  const result=capture.feed(time,f);
  $('hvCount').textContent=f?(result.remaining||''):'';
  if(!f){$('hvInfo').textContent='暂时看不清，重新入镜后会从 3 秒开始。';return}
  if(!result.done){$('hvInfo').textContent='保持放松，正在记录姿势特征…';return}
  const v=result.sample,base=stage==='base';
  let error=checkExample(draft.base,base?[]:draft.examples,v);
  if(base&&variant==='addGood'&&v){
    error=!compatible(draft.base,v)?'机位发生变化，请重新校准。':draft.examples.some(e=>distance(e,v)<.85)?'和想提醒的动作过于相似。':'';
  }
  if(!base&&!error&&draft.more.some(b=>distance(b,v)<1.05))error='和已有舒适姿势过于相似。';
  if(error){cameraStep(stage);$('hvInfo').textContent=error;return;}
  if(base){
    if(variant==='addGood')draft.more.push(v);
    else draft.base=v;
  }else draft.examples.push({...v,label:chosen});
  const next=base&&variant!=='addGood';
  screen('captured',base?'已记录舒适坐姿！':'已记录想提醒的姿势！','可以放松了，采样已经结束。',
    `<div class="hvPair"><div class="hvCheck">✓</div><div><span class="hvBot"></span><p>坐姿助手记住了</p><h3>${base?'你的舒适坐姿':patterns[chosen][0]}</h3></div></div>`,
    button('recapture','重录这次')+(next?button('badStart','训练姿势识别 →',true):
      (draft.examples.length<5?button('badMore','再加一个姿势'):'')+button('hvDone','完成训练 →',true)),2);
  $('recapture').onclick=()=>{
    if(base){if(variant==='addGood')draft.more.pop();else draft.base=null;}
    else draft.examples.pop();
    cameraStep(base?'base':'example');
  };
  if(next)$('badStart').onclick=()=>cameraStep('example');
  else{
    if($('badMore'))$('badMore').onclick=()=>{chosen='OTHER';cameraStep('example')};
    $('hvDone').onclick=()=>cameraStep('test');
  }
}
function done(tested){
  if(!draft?.examples.length)return;
  draft.device=config.device;
  config.profiles[profileKey()]=draft;save();stopStream();
  screen('done',tested?'已识别你的调整！':'校准已保存','换座位、移动摄像头或提醒不准时，可以重新校准。',
    `<div class="hvPrivacy"><span class="hvBot"></span><h3>${1+draft.more.length} 个舒适姿势 · ${draft.examples.length} 个提醒样本</h3>
    <label><input id="hvRestOpt" type="checkbox" ${config.rest?'checked':''}> 定时提醒我休息</label></div>`,
    button('hvExit','返回页面')+button('hvRun','开始监测 →',true),4);
  $('hvRestOpt').onchange=e=>{config.rest=e.target.checked?(config.rest||30):0;save()};
  $('hvExit').onclick=finish;
  $('hvRun').onclick=()=>{finish();location.hash='sense';$('startCameraBtn').click()};
}
