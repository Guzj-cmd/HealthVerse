import {distanceControl} from './eye-distance.mjs?v=framing1';
import {config,profile} from './pose-setup.mjs?v=scene1';
import {scenes} from './camera-scene.mjs';
import {patterns,features,compare,delayFor} from './pose-profile.mjs';
import {dimensions,Observations} from './pose-observations.mjs?v=framing1';
import {Sequence,threshold,names,advice,anchors} from './live-evidence.mjs?v=framing1';
import {surface,pin,stroke,callout,blue,orange} from './pose-markers.mjs';

const el=id=>document.getElementById(id),video=el('visionVideo'),canvas=el('visionCanvas');
const buttons=[...document.querySelectorAll('[data-correction]')];
const text=(id,v)=>{const n=el(id);if(n&&n.textContent!==v)n.textContent=v;};
const emit=(key,detail)=>window.dispatchEvent(new CustomEvent(key,{detail}));
const observations=new Observations();
const measure=distanceControl(video);
const sequence=()=>new Sequence(label=>video.srcObject?delayFor(config,label):threshold);
let seq=sequence(),seconds=0,sample,layout={},paused=false;
const tenths=s=>(Math.floor(s*10)/10).toFixed(1);
function paint(){
  const layer=surface(canvas);
  if(!layer||!sample||!video.videoWidth)return;
  const {w,h,ctx}=layer,{a,gap,objects,result:r}=sample;
  const scale=Math.min(w/video.videoWidth,h/video.videoHeight);
  const width=scale*video.videoWidth,height=scale*video.videoHeight;
  const at=p=>p&&[(w-width)/2+p[0]*width,(h-height)/2+p[1]*height];
  const body=[a.head,a.shoulders,a.hips].map(at);
  const details=document.querySelector('.coach-detail').open;
  const m=sample.measures;
  const drawBody=!el('scene').classList.contains('hide-skeleton');
  if(details&&drawBody){
    if(m.arm)stroke(layer,[at(m.arm.from),at(m.arm.to)],blue,2);
    for(const p of m.foot)pin(layer,at(p),blue,4);
  }
  const showObjects=!el('scene').classList.contains('hide-objects');
  if(showObjects){
    const labels=new Set();
    for(const obj of objects){
      if(obj.score<.3||labels.has(obj.label)||labels.size>=3)continue;
      labels.add(obj.label);
      const [x,y]=at([obj.box.x,obj.box.y]);
      ctx.strokeStyle='#9cd8ff';ctx.lineWidth=1.5;
      ctx.strokeRect(x,y,width*obj.box.width,height*obj.box.height);
      ctx.font='bold 13px sans-serif';ctx.textBaseline='middle';
      const size=ctx.measureText(obj.label).width+12;
      ctx.fillStyle='#123c64dd';ctx.fillRect(x,y,size,21);
      ctx.fillStyle='white';ctx.fillText(obj.label,x+6,y+11);
    }
  }
  if(gap&&(showObjects||details||r.issue==='NEAR')){
    const end=at(gap.point),eyes=at(a.eyes);
    stroke(layer,[eyes,end],r.alert&&r.issue==='NEAR'?orange:'#167a88',2);pin(layer,end,'#167a88',4);
    if(!r.issue)callout(layer,end,gap.cm?'约 '+gap.cm+' cm':'画面间距 '+gap.pixels+' px',blue,body);
  }
  if(!drawBody)return;
  const color=r.alert?orange:blue;
  if(m.headOnly){
    const shoulders=sample.shoulders.map(at);
    stroke(layer,shoulders,color,3);
    shoulders.forEach(p=>pin(layer,p,color,4));
  }
  stroke(layer,body.slice(0,2),['HEAD','DOWN'].includes(r.issue)?color:blue);
  stroke(layer,body.slice(1),['DOWN','HEAD','NEAR'].includes(r.issue)?blue:color,3.5);
  body.forEach((p,i)=>pin(layer,p,i?color:blue));
  const label=r.recovery?'姿势已变化':r.issue&&!r.dismissed?names[r.issue]+(r.alert?' · 试着调整':' · '+tenths(r.elapsed)+' 秒'):'';
  const anchor=r.issue==='NEAR'?at(gap?.point):['HEAD','DOWN'].includes(r.issue)?body[0]:body[1];
  if(label)callout(layer,anchor,label,color,[body[0]&&[...body[0],52],body[1],body[2]],layout);
}
function render(){
  const r=sample?.result,cur=r?.snapshot.current,key=r?.issue;
  const active=key&&!r.dismissed,elapsed=cur?cur.durationMs/1000:0;
  const camera=sample?.source==='camera'||!!video.srcObject;
  const limited=camera&&!sample?.a.hips;
  const guide=camera?scenes[config.cameraScene].tip:'等待视频中的人物入镜。';
  let phase='等待观测',title='寻找画面中的人',tip=guide;
  if(sample&&!cur){
    const {a,measures:m,gap}=sample;
    if(a.shoulders||a.head){
      phase='分项观察';
      title=!a.hips?'正在观察上半身':'正在观察姿势变化';
      tip=[a.head&&a.shoulders?m.values.head:null,gap?'眼睛到'+gap.name+'的画面间距 '+gap.pixels+' px':m.arm?m.values.arm:null].filter(Boolean).join('，');
      tip=limited?guide+'暂不累计观测时间。':tip+(tip?'。':'')+(!a.hips?'让髋部入镜可补充躯干判断。':'分类还不稳定，暂不提醒。');
    }else if(sample.person){
      title='已找到人物轮廓';
    }
  }
  if(cur){
    if(r.dismissed){
      phase='已收到反馈';title=({mute:'本次不再提醒此动作',needed:'已了解任务需要',wrong:'已忽略这次识别'})[r.dismissed];
      tip='继续观察接下来的动作。';
    }else if(r.recovery){
      phase='动作变化';title=r.recovery.alert?'已经调整了！':'姿势已变化';
      tip='刚才的'+r.recovery.name+'已结束。'+(r.recovery.alert?'感受一下现在是否更舒服。':'短暂换姿势无需提醒。');
    }else if(cur.label==='BASE'){
      phase='个人校准';title=names.BASE;tip='当前动作接近你的舒适样本，可以自然活动。';
    }else if(cur.label==='FRONT'){
      phase='头肩观测';title='正在观察头部和双肩';
      tip=sample.measures.values.shoulders+'。'+(profile()?'正在与你的舒适坐姿对照。':'校准坐姿后，可以对照你自己的头肩位置。');
    }else if(cur.label==='OBS'){
      const m=sample.measures;
      phase='分项观察';title=m.profile?'侧面坐姿':'肩髋位置';
      tip=m.values.trunk+'。'+(sample.gap?'眼睛与'+sample.gap.name+'的画面间距 '+sample.gap.pixels+' px。':'可在判断依据里查看各部位。');
    }else if(key){
      phase=patterns[key]?'个人样本对照':r.alert?'调整建议':'正在观察';
      const name=sample.measures.headOnly&&patterns[key]?'头肩变化接近「'+names[key]+'」样本':names[key];
      title=name+(r.alert&&key!=='STILL'&&r.delay?' ≥ '+r.delay+' 秒':'');
      tip=r.alert?advice[key]:'短暂移动不用调整。连续观察满 '+r.delay+' 秒再给建议。';
    }else{
      phase='当前观察';title='躯干位置稳定';tip='可以继续当前活动，想换姿势时自然活动一下。';
    }
  }
  if(sample?.match==='MOVED'&&config.watchMove&&!key){
    phase='个人对照已暂停';title='画面比例变化较大';tip='回到原来的位置，或在「设置」里切换机位、重新校准。';
  }
  el('activeCoach').dataset.phase=r?.alert?'alert':r?.recovery?'recovery':active?'pending':'normal';
  text('coachPhase',video.ended?'分析完成':paused?'已暂停':phase);
  text('agentFinding',title);text('agentReason',tip);
  text('interruptReason',tip);
  text('taskDuration',cur?names[cur.label]+'持续 '+tenths(elapsed)+' 秒':'暂无连续观测');
  text('temporalMetric',cur?names[cur.label]+' '+tenths(elapsed)+' 秒':'等待有效姿态');
  text('sessionBehavior',cur?names[cur.label]+'累计 '+tenths(r.snapshot.totals[cur.label]/1000)+' 秒':'等待观测');
  const values=sample?.measures.values;
  for(const id of ['trunkReadout','hvBack','footReadout','supportReadout'])el(id).hidden=limited;
  el('armReadout').hidden=limited&&!sample?.measures.arm;
  el('objectMetric').hidden=el('relationMetric').hidden=limited&&!sample?.objects.length;
  el('confidenceBar').closest('.evidence-row').style.display=limited?'none':'';
  for(const [id,key,label] of [
    ['gapMetric','distance','视距'],['headOffset','head','头颈'],['armReadout','arm','前臂'],['trunkReadout','trunk','躯干'],
    ['hvBack','back','弓背'],['footReadout','feet','双脚'],['supportReadout','support','支撑'],['timeReadout','time','持续时间'],['shoulderReadout','shoulders','双肩']
  ])text(id,label+' · '+(values?.[key]||'等待观察'));
  text('meterName',r?.alert?'已持续':active?'持续观察':cur?'当前动作':'连续观察');
  text('meterTime',tenths(elapsed)+(active&&!r.alert?' / '+r.delay+' 秒':' 秒'));
  el('coachProgress').max=r?.delay||1;
  el('coachProgress').value=r?.alert?el('coachProgress').max:elapsed;
  for(const b of buttons){
    b.disabled=!active;
    const on=!!key&&r.dismissed===b.dataset.correction;
    b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
  }
  paint();
}
function interrupt(){
  seq.reset();observations.reset();sample=null;layout={};
  emit('hv-coach-evidence',seq.tracker.snapshot());
  render();
}
el('coachPause').onclick=()=>el(video.ended?'stopSourceBtn':'pauseBtn').click();
video.addEventListener('ended',()=>{text('coachPhase','分析完成');text('coachPause','结束本次分析');});
window.addEventListener('hv-summary-start',()=>{
  seconds=0;seq=sequence();paused=false;
  text('trackedTime','00:00');el('activeCoach').hidden=false;el('hvRange').hidden=false;
  text('coachPause','暂停查看');document.querySelector('.coach-detail').open=false;
  interrupt();
});
window.addEventListener('hv-vision-state',({detail})=>{
  paused=!!detail.paused;
  if(detail.stopped){interrupt();el('activeCoach').hidden=true;el('hvRange').hidden=true;return;}
  if(!paused&&sample?.source==='camera')interrupt();
  text('coachPause',paused?'继续分析':'暂停查看');render();
});
window.addEventListener('hv-summary-interrupt',interrupt);
window.addEventListener('hv-overlay-change',paint);
document.querySelector('.coach-detail').addEventListener('toggle',paint);
new ResizeObserver(paint).observe(canvas);
window.addEventListener('hv-preferences',()=>{if(sample?.source==='camera')interrupt();});
window.addEventListener('hv-coach-feedback',e=>{
  if(!sample)return;
  seq.feedback(e.detail);
  emit('hv-personal-frame',{alert:false});
  sample.result=seq.update(sample.time,sample.upper);render();
});
window.addEventListener('hv-coach-sample',({detail:{source,time,posture,points,objects,person,stamp}})=>{
  const headOnly=posture?.coverage==='head',partial=posture?.coverage==='partial';
  const fresh=headOnly||partial?[]:objects.filter(o=>stamp-o.lastSeenAt<850);
  const a=anchors(points);
  if(headOnly||partial)a.hips=null;
  if(headOnly)a.head=[points[0].x,points[0].y];
  const measures=dimensions(points,a,fresh,video.videoWidth,video.videoHeight);
  measures.headOnly=headOnly;
  if(headOnly)measures.values.distance='点击「校准视距」，用实测距离估算眼睛到屏幕的距离';
  else if(partial||!points.length)measures.values.distance='等待有效画面';
  measure(measures,points,partial?null:a.eyes,time);
  const extra=observations.read(measures,time);
  const previousCamera=sample?.source==='camera'&&(sample.measures.headOnly||sample.measures.tilt!=null);
  const classified=a.shoulders&&a.hips&&names[posture?.upper?.label]&&posture.upper.confidence>=(posture.confidenceThreshold??.8)?posture.upper:null;
  let upper=classified;
  if(measures.profile&&['TLL','TLR'].includes(upper?.label))
    upper=measures.tilt>20?{...upper,label:'SIDE'}:null;
  if(extra)upper={label:extra,confidence:null};
  if(!upper&&measures.tilt!=null)upper={label:'OBS',confidence:null};
  const personal=source==='camera'?profile():null;
  const f=personal&&features(points,video.videoWidth,video.videoHeight);
  const match=compare(personal,f,config.level);
  // Only replace the generic posture guess for a close match. Keep independent distance/time evidence.
  if((match==='BASE'||patterns[match])&&!['STILL','NEAR'].includes(extra))upper={label:match,confidence:null};
  if(personal&&((match==='MOVED'&&config.watchMove)||(!f&&!config.turn&&!measures.profile))&&!['STILL','NEAR','HUNCH'].includes(extra)){
    upper=measures.tilt!=null?{label:'OBS',confidence:null}:null;
  }
  if(partial)upper=null;
  if(headOnly&&!upper)upper={label:'FRONT',confidence:null};
  const result=seq.update(time,upper);
  if(source==='camera')emit('hv-personal-frame',result);
  if(sample?.result.issue!==result.issue)layout={};
  const shoulders=headOnly?[11,12].map(i=>[points[i].x,points[i].y]):null;
  sample={a,match,objects:fresh,source,time,upper,result,person,measures,shoulders,gap:measures.target};

  seconds+=result.delta;
  text('trackedTime',[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':'));
  emit('hv-coach-evidence',result.snapshot);
  if(measures.profile&&['TLR','TLL'].includes(posture?.upper?.label))
    text('modelEvidence','侧面拍摄，左右倾分类不参与本次提醒。');
  if(source==='camera'&&upper&&(headOnly||measures.tilt!=null)){
    emit('hv-live-seconds',previousCamera?result.delta:0);
    if(upper.label==='TUP'&&result.snapshot.current.durationMs>=5000)emit('hv-stable');
  }
  render();
});
