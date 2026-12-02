import * as T from 'three';
const clamp=T.MathUtils.clamp,deg=T.MathUtils.radToDeg;
export function estimateSourcePose(frame,time){
  const result={values:{},arms:{},legs:{},face:null,observed:[],estimated:[],time:frame?.t,mode:'none'};
  if(!frame||Math.abs(time-frame.t)>.3||frame.coverageGap||frame.subjectVisible===false){result.estimated.push('当前帧缺少可靠人体观测');return result;}
  const lm=frame.landmarks||[],wm=frame.worldLandmarks||[];
  const valid=ids=>ids.every(i=>lm[i]?.visibility>=.7&&Number.isFinite(lm[i].x)&&Number.isFinite(lm[i].y));
  const world=wm.length===33&&wm.every(p=>[p.x,p.y,p.z].every(Number.isFinite));
  if(!world||!valid([11,12,23,24])){
    result.estimated.push('缺少可靠三维躯干关键点，保留参考姿态');return result;
  }
  const raw=i=>new T.Vector3(wm[i].x,-wm[i].y,-wm[i].z),up=new T.Vector3(0,1,0);
  const lateral=raw(11).sub(raw(12));lateral.y=0;
  if(lateral.length()<.08){result.estimated.push('当前视角无法稳定确定身体朝向');return result;}
  lateral.normalize();const forward=lateral.clone().cross(up).normalize();
  const local=d=>new T.Vector3(d.dot(lateral),d.y,d.dot(forward));
  const segment=(a,b)=>local(raw(b).sub(raw(a))).normalize();
  const hips=raw(23).add(raw(24)).multiplyScalar(.5),shoulders=raw(11).add(raw(12)).multiplyScalar(.5);
  const torso=local(shoulders.clone().sub(hips));
  result.values.trunk=clamp(deg(Math.atan2(torso.z,torso.y)),-30,42);
  result.values.lean=clamp(deg(Math.atan2(torso.x,torso.y)),-25,25);
  result.values.back=Math.min(0,result.values.trunk);
  result.observed.push('躯干倾斜');result.mode='world-landmarks';
  if(valid([0,7,8])){
    const ears=raw(7).add(raw(8)).multiplyScalar(.5),neck=local(ears.clone().sub(shoulders));
    result.values.neck=clamp(deg(Math.atan2(neck.z,neck.y))-result.values.trunk,-15,45);
    const face=local(raw(0).sub(ears));if(face.length()>.015)result.face=face.normalize().toArray();
    result.observed.push('头颈朝向');
  }else result.estimated.push('头颈');
  for(const [s,name,sh,el,wr,hip,knee,ankle] of [['L','左',11,13,15,23,25,27],['R','右',12,14,16,24,26,28]]){
    if(valid([sh,el,wr])){
      const upper=segment(sh,el),lower=segment(el,wr);
      const angle=deg(upper.clone().negate().angleTo(lower));
      result.arms[s]={upper:upper.toArray(),lower:lower.toArray(),angle};
      result.values[s+'Elbow']=clamp(angle,55,160);result.observed.push(name+'臂');
    }else result.estimated.push(name+'臂');
    if(valid([hip,knee,ankle])&&frame.posture?.lower?.confidence>=(frame.posture?.confidenceThreshold??.65)){
      const upper=segment(hip,knee),lower=segment(knee,ankle),angle=deg(upper.clone().negate().angleTo(lower));
      result.legs[s]={upper:upper.toArray(),lower:lower.toArray(),angle};result.values[s+'Knee']=clamp(angle,65,150);result.observed.push(name+'腿');
    }else result.estimated.push(name+'腿与脚');
  }
  result.estimated.push('手指细节','桌椅位置与椅背角度');
  return result;
}

