// Pure calculations shared by the workspace and its regression tests.
export const DEFAULT_PROFILE = Object.freeze({
  task:'screen', camera:'screen', screenWidth:null, screenHeight:null, bookLength:null, bookWidth:null, referenceLength:null,
  headWidth:null, baselineDistance:null, cameraFov:null,
  screenMin:40, screenMax:80, bookMin:25, bookMax:45,
  workMinutes:40, restMinutes:2, dailyGoal:20, postureDelay:5
});
export const PROFILE_RANGES = Object.freeze({screenWidth:[5,200],screenHeight:[5,100],bookLength:[5,60],bookWidth:[5,60],referenceLength:[5,100],headWidth:[8,25],baselineDistance:[15,200],cameraFov:[20,120],screenMin:[15,150],screenMax:[20,200],bookMin:[10,100],bookMax:[15,150],workMinutes:[1,120],restMinutes:[1,30],dailyGoal:[1,120],postureDelay:[3,30]});
export const INTEGER_FIELDS = Object.freeze(['workMinutes','restMinutes','dailyGoal','postureDelay']);
export function validateProfile(raw) {
  raw=raw&&typeof raw==='object'?raw:{};
  const p = {...DEFAULT_PROFILE}, errors = {};
  const skipped=new Set(Array.isArray(raw.skipped)?raw.skipped.filter(key=>Object.hasOwn(DEFAULT_PROFILE,key)):[]);
  // A declined measurement must never survive as a hidden old answer.
  for(const key of Object.keys(DEFAULT_PROFILE))if(!skipped.has(key)&&raw[key]!==''&&raw[key]!=null)p[key]=raw[key];
  p.skipped=[...skipped];
  for (const [key,[min,max]] of Object.entries(PROFILE_RANGES)) {
    if(p[key]==null)continue;
    p[key] = Number(p[key]);
    if (!Number.isFinite(p[key]) || p[key] < min || p[key] > max) errors[key] = `请输入 ${min}–${max} 之间的数值`;
    else if(INTEGER_FIELDS.includes(key)&&!Number.isInteger(p[key]))errors[key]='请输入整数';
  }
  for(const target of ['screen','book']){
    const min=target+'Min',max=target+'Max';
    if(p[min]>=p[max])errors[skipped.has(max)?min:max]=`最大距离要大于最小距离；当前为 ${p[min]}–${p[max]} 厘米，跳过的项目使用默认值。`;
  }
  if (!['screen','book','both'].includes(p.task)) errors.task = '请选择使用场景';
  if (!['screen','side','other'].includes(p.camera)) errors.camera = '请选择摄像头位置';
  return {profile:p, errors};
}
export function preferredReference(profile,target='screen') {
  const keys=target==='screen'?['screenHeight','screenWidth','referenceLength']:target==='book'?['bookLength','bookWidth','referenceLength']:['referenceLength','screenHeight','screenWidth','bookLength','bookWidth'];
  return keys.find(key=>profile[key]>0)||'referenceLength';
}
export const localDay = stamp => {const d=new Date(stamp);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
export function faceMeasure(mesh, width, height) {
  if (!mesh || mesh.length < 455 || !(width>0 && height>0)) return null;
  const keys=[33,263,1,10,152,234,454];
  if (keys.some(i=>!mesh[i] || !Number.isFinite(mesh[i].x) || !Number.isFinite(mesh[i].y) || mesh[i].x<.02 || mesh[i].x>.98 || mesh[i].y<.02 || mesh[i].y>.98)) return null;
  const a=mesh[33],b=mesh[263],nose=mesh[1];
  const dx=(b.x-a.x)*width,dy=(b.y-a.y)*height,span=Math.hypot(dx,dy);
  if (span<35 || Math.abs(dy)>Math.abs(dx)*.3) return null;
  const yaw=Math.abs(((nose.x-a.x)*width*dx+(nose.y-a.y)*height*dy)/(span*span)-.5);
  const faceHeight=(mesh[152].y-mesh[10].y)*height;
  const pitch=((nose.y-mesh[10].y)*height)/faceHeight;
  if (yaw>.16 || faceHeight<60 || pitch<.38 || pitch>.72) return null;
  const headSpan=Math.hypot((mesh[454].x-mesh[234].x)*width,(mesh[454].y-mesh[234].y)*height)/width;
  return {span:span/width,headSpan,yaw,pitch,center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
}
export function calibrateFace(samples, cm) {
  if (!Number.isFinite(cm) || cm<15 || cm>200 || samples.length<12) return null;
  if(samples.some(s=>!Number.isFinite(s.span)||s.span<=0||!Number.isFinite(s.pitch)))return null;
  const sorted=samples.map(s=>s.span).sort((a,b)=>a-b), median=sorted[Math.floor(sorted.length/2)];
  if ((sorted.at(-1)-sorted[0])/median>.08) return null;
  return {span:median,cm,pitch:samples.reduce((s,p)=>s+p.pitch,0)/samples.length};
}
// Pinhole approximation using the horizontal FOV of the actual video stream.
// Face contour and lens distortion make this a coarse alternative to measured calibration.
export function calibrateFaceFromWidth(samples, headWidth, horizontalFov) {
  if(!Number.isFinite(headWidth)||headWidth<8||headWidth>25||!Number.isFinite(horizontalFov)||horizontalFov<20||horizontalFov>120)return null;
  const mapped=samples.map(s=>({...s,span:s.headSpan}));
  const stable=calibrateFace(mapped,60);if(!stable)return null;
  const cm=headWidth/(2*Math.tan(horizontalFov*Math.PI/360)*stable.span);
  return cm>=15&&cm<=200?{...stable,cm,spanKey:'headSpan',method:'dimensions'}:null;
}
export function screenDistance(measure, calibration) {
  if (!measure || !calibration || Math.abs(measure.pitch-calibration.pitch)>.08) return null;
  const cm=calibration.cm*calibration.span/measure[calibration.spanKey||'span'];
  return cm>=15 && cm<=200 ? cm : null;
}
export function planeDistance(eye, markers, referenceCm, width, height) {
  if (!eye || markers.length!==3 || !(referenceCm>0) || !(width>0 && height>0)) return null;
  if ([eye,...markers].some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1)) return null;
  const distance=(a,b)=>Math.hypot((a.x-b.x)*width,(a.y-b.y)*height);
  const span=distance(markers[0],markers[1]);
  if (span<Math.max(30,width*.04)) return null;
  const cm=distance(eye,markers[2])*referenceCm/span;
  return cm>=5 && cm<=250 ? cm : null;
}
export function distanceBand(cm,min,max) {return cm==null?'unknown':cm<min?'near':cm>max?'far':'within';}
export function evidenceDelta(previous, current, maxGap=1.5) {
  if (previous==null || !Number.isFinite(current)) return 0;
  const delta=current-previous;
  return delta>0 && delta<=maxGap ? delta : 0;
}
export function addSample(record, {time, valid, neutral=false, cm=null, band=null}) {
  const delta=valid && record.previousValid ? evidenceDelta(record.previousTime,time) : 0;
  record.previousTime=time; record.previousValid=valid;
  if (!valid) return record;
  record.seconds+=delta;
  if (neutral) record.neutralSeconds+=delta;
  if (Number.isFinite(cm)) {record.distanceSum+=cm*delta;record.distanceSeconds+=delta;if(band==='near')record.nearSeconds+=delta;}
  return record;
}
export function blankRecord(id, module, source, now=Date.now()) {
  return {id,module,source,startedAt:now,endedAt:now,day:localDay(now),seconds:0,neutralSeconds:0,distanceSum:0,distanceSeconds:0,nearSeconds:0,previousTime:null,previousValid:false};
}
export function summarize(records) {
  const out={postureSeconds:0,distanceSeconds:0,neutralSeconds:0,distanceSum:0,nearSeconds:0,workSeconds:0,breaks:0,liveSeconds:0,sessions:0};
  for(const r of records){
    if(r.module==='posture'){out.postureSeconds+=r.seconds;out.neutralSeconds+=r.neutralSeconds||0;}
    if(r.module==='distance'){out.distanceSeconds+=r.distanceSeconds||0;out.distanceSum+=r.distanceSum||0;out.nearSeconds+=r.nearSeconds||0;}
    if(r.module==='work')out.workSeconds+=r.seconds;
    if(r.module==='break' && r.completed)out.breaks++;
    if(['posture','distance'].includes(r.module)){out.sessions++;if(r.source==='camera')out.liveSeconds+=r.seconds;}
  }
  return out;
}
export function dailyRanking(records, goal=20) {
  const groups=new Map();
  records.filter(r=>r.source!=='file').forEach(r=>{if(!groups.has(r.day))groups.set(r.day,[]);groups.get(r.day).push(r);});
  return [...groups].map(([day,items])=>{const s=summarize(items);return {day,...s,score:Math.round(Math.min(60,s.liveSeconds/(goal*60)*60)+Math.min(40,s.breaks*10))};})
    .sort((a,b)=>b.score-a.score||b.day.localeCompare(a.day));
}
export function createTimer(profile, now=Date.now(), id=String(now)) {
  return {id,phase:'work',workMs:profile.workMinutes*60000,restMs:profile.restMinutes*60000,remainingMs:profile.workMinutes*60000,lastAt:now,startedAt:now,workLogged:false};
}
export function advanceTimer(current, now=Date.now()) {
  if (!current) return {timer:null,events:[]};
  const t={...current},events=[];
  if (!['work','rest'].includes(t.phase)) return {timer:t,events};
  const elapsed=Math.max(0,now-t.lastAt), spent=Math.min(elapsed,t.remainingMs), finishAt=t.lastAt+spent;
  t.remainingMs-=spent;t.lastAt=now;
  if(t.remainingMs<=0){
    if(t.phase==='work') {t.phase='due';t.workLogged=true;events.push({id:t.id+'-work',module:'work',source:'timer',seconds:t.workMs/1000,endedAt:finishAt,day:localDay(finishAt)});}
    else {t.phase='complete';events.push({id:t.id+'-break',module:'break',source:'timer',seconds:t.restMs/1000,completed:true,endedAt:finishAt,day:localDay(finishAt)});}
  }
  return {timer:t,events};
}
export function pauseTimer(t, now=Date.now()) {const r=advanceTimer(t,now);if(['work','rest'].includes(r.timer?.phase)){r.timer.resumePhase=r.timer.phase;r.timer.phase='paused';}return r;}
export function resumeTimer(t,now=Date.now()) {return t?.phase==='paused'?{...t,phase:t.resumePhase,lastAt:now}:t;}
export function restTimer(t,now=Date.now()) {return t?.phase==='due'?{...t,phase:'rest',remainingMs:t.restMs,lastAt:now}:t;}
export function finishTimer(t,now=Date.now()) {
  const r=advanceTimer(t,now);
  if(r.timer && !r.timer.workLogged && (r.timer.phase==='work'||r.timer.resumePhase==='work')){
    const seconds=(r.timer.workMs-r.timer.remainingMs)/1000;
    if(seconds>=1)r.events.push({id:r.timer.id+'-work',module:'work',source:'timer',seconds,endedAt:now,day:localDay(now)});
  }
  return {timer:null,events:r.events};
}
