/*
 * Adapted from enkr1/posture-check posture.js (MIT, Jing Hui Pang, 2026).
 * Revision dc8faa49f00295ac007945630ca4f72643361ff4.
 * Full notice: ../vendor/posture-check/LICENSE. See docs/STUDY-COACH.md.
 * Changes: shoulder-relative coordinates, stable multi-frame calibration,
 * UNKNOWN for missing evidence, continuous observed-time episodes.
 */
export const POSTURE=Object.freeze({GOOD:'baseline',FORWARD:'forward',LEAN_LEFT:'lean-left',LEAN_RIGHT:'lean-right',UNKNOWN:'unknown'});
export const LATERAL_RATIO=.6;
export function computeDeltas(pose,baseline){
 return {fDelta:pose.nose.y-baseline.noseY,lDelta:(pose.leftShoulder.y-pose.rightShoulder.y)-baseline.shoulderTilt};
}
export function normalizePose(points){
 const [nose,left,right]=[points?.[0],points?.[11],points?.[12]];
 if(![nose,left,right].every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.visibility>=.65))return null;
 const span=Math.abs(left.x-right.x);
 // Side views and tiny detections are not suitable for a frontal calibration.
 if(span<.08||span>.8)return null;
 const midY=(left.y+right.y)/2,midX=(left.x+right.x)/2;
 return {nose:{y:(nose.y-midY)/span},leftShoulder:{y:(left.y-midY)/span},rightShoulder:{y:(right.y-midY)/span},span,midX,midY};
}
export function classifyPosture(pose,baseline,threshold=.14){
 if(!pose||!baseline)return POSTURE.UNKNOWN;
 const {fDelta,lDelta}=computeDeltas(pose,baseline);
 if(fDelta>threshold)return POSTURE.FORWARD;
 if(lDelta>threshold*LATERAL_RATIO)return POSTURE.LEAN_LEFT;
 if(lDelta<-threshold*LATERAL_RATIO)return POSTURE.LEAN_RIGHT;
 return POSTURE.GOOD;
}
const median=values=>{const a=values.slice().sort((a,b)=>a-b);return a[Math.floor(a.length/2)];};
const range=values=>Math.max(...values)-Math.min(...values);
export class CoachTracker{
 constructor(){this.reset();}
 reset(){this.baseline=null;this.calibrating=false;this.samples=[];this.last=null;this.pending=null;this.pendingMs=0;this.episode=null;this.recoveryMs=0;}
 calibrate(){this.reset();this.calibrating=true;}
 interrupt(){this.last=null;this.pending=null;this.pendingMs=0;this.episode=null;this.recoveryMs=0;if(this.calibrating)this.samples=[];}
 step({points,time,stamp,session,mode,threshold=.14,delayMs=10000}){
  const pose=normalizePose(points),last=this.last;
  const continuous=last&&last.session===session&&last.mode===mode&&stamp>last.stamp&&stamp-last.stamp<=1500&&time>last.time&&time-last.time<=1.5;
  const dt=continuous?Math.min(stamp-last.stamp,(time-last.time)*1000):0;
  if(!continuous)this.interrupt();
  this.last={time,stamp,session,mode};
  const base={kind:POSTURE.UNKNOWN,dt:0,calibration:0,alert:null,recovered:false};
  if(!pose){this.interrupt();return {...base,reason:'请让头部和双肩完整入镜，正面对准镜头，并避免遮挡。'};}
  if(this.calibrating){
   if(!dt)this.samples=[];
   this.samples.push({pose,stamp});
   const duration=stamp-this.samples[0].stamp;
   const ns=this.samples.map(s=>s.pose.nose.y),ts=this.samples.map(s=>s.pose.leftShoulder.y-s.pose.rightShoulder.y);
   if(range(ns)>.16||range(ts)>.10){this.samples=[{pose,stamp}];return {...base,unstable:true};}
   if(duration>=5000&&this.samples.length>=15){
    this.baseline={noseY:median(ns),shoulderTilt:median(ts),span:median(this.samples.map(s=>s.pose.span)),midX:median(this.samples.map(s=>s.pose.midX)),midY:median(this.samples.map(s=>s.pose.midY))};
    this.calibrating=false;this.samples=[];return {...base,calibrated:true,calibration:1,kind:POSTURE.GOOD};
   }
   return {...base,calibration:Math.min(1,duration/5000)};
  }
  if(!this.baseline)return base;
  // Large reframing requires a new reference, not an increasingly wrong score.
  if(Math.abs(pose.midX-this.baseline.midX)>.22||pose.span/this.baseline.span<.6||pose.span/this.baseline.span>1.65){
   this.reset();return {...base,reframe:true};
  }
  const kind=classifyPosture(pose,this.baseline,threshold);
  const result={...base,kind,dt,deltas:computeDeltas(pose,this.baseline)};
  if(kind===POSTURE.GOOD){
   this.pending=null;this.pendingMs=0;
   if(this.episode){this.recoveryMs+=dt;if(this.recoveryMs>=1500){result.recovered=true;this.episode=null;this.recoveryMs=0;}}
  }else{
   this.recoveryMs=0;
   if(this.pending!==kind){this.pending=kind;this.pendingMs=0;this.episode=null;}
   this.pendingMs+=dt;
   if(!this.episode&&this.pendingMs>=delayMs){
    this.episode={kind,stamp};result.alert={kind,observedMs:this.pendingMs};
   }
  }
  return result;
 }
}

