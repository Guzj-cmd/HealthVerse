import {prepareHandContact,mixHandContact} from './reflection-hand-contact.mjs?v=reference3';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const mix=(a,b,t)=>a+(b-a)*t;
const sub=(a,b)=>a.map((v,k)=>v-b[k]);
const blend=(a,b,t)=>a.map((v,k)=>mix(v,b[k],t));
const dot=(a,b)=>a.reduce((sum,x,k)=>sum+x*b[k],0);
const length=a=>Math.hypot(...a);
const unit=a=>a.map(v=>v/(length(a)||1));
const radians=n=>n*Math.PI/180;
const channels=['head','leftHand','rightHand'];

// Express image- or meter-space geometry in a shoulder-relative system. Keep
// image visibility authoritative even when metric predictions are available.
function observe(frame) {
  const p=frame.sourceLandmarks??frame.landmarks;
  const world=frame.sourceWorldLandmarks??frame.worldLandmarks;
  const metric=world?.length===33 && world.every(v=>v && [v.x,v.y,v.z].every(Number.isFinite));
  const a=frame.sourceAspect??frame.aspect??1;
  const out={};
  if (!p?.length || frame.subjectVisible===false) return out;
  function trust(ids,low,high) {
    const c=Math.min(...ids.map(i=>{
      const v=p[i];
      return v && [v.x,v.y,v.z].every(Number.isFinite) && v.x>=0 && v.x<=1 && v.y>=0 && v.y<=1
        ? Math.min(v.visibility??0,metric?(world[i].visibility??1):1):0;
    }));
    return clamp((c-low)/(high-low),0,1);
  }
  if(!trust([11,12],.57,.85))return out;
  function camera(i){
    const v=metric?world[i]:p[i];
    return metric?[v.x,-v.y,-v.z]:[v.x*a,-v.y,-v.z*a*.65];
  }
  const sh=sub(camera(11),camera(12)),width=Math.hypot(sh[0],sh[2]);
  if(width<(metric?.085:.022) || Math.abs(sh[1])>width*.85)return out;
  const local=i=>{
    const [x,y,z]=camera(i),sx=sh[0]/width, sz=sh[2]/width;
    return [x*sx+z*sz,y,z*sx-x*sz];
  };
  const headTrust=trust([0,2,5,7,8],.58,.86);
  if(headTrust){
    const ears=sub(local(7),local(8)),earMid=blend(local(7),local(8),.5);
    const face=sub(local(0),earMid),eyes=sub(blend(local(2),local(5),.5),earMid);
    const horizontal=Math.hypot(ears[0],ears[2]),eyeDepth=Math.hypot(eyes[0],eyes[2]);
    const yaw=Math.atan2(-ears[2],ears[0]);
    const forwardDot=(face[0]*Math.sin(yaw)+face[2]*Math.cos(yaw))/(length(face)||1);
    if(horizontal>width*.14 && horizontal<width*.95 && eyeDepth>width*.035 &&
      Math.abs(yaw)<radians(90) && forwardDot>.18){
      const pitch=-Math.atan2(eyes[1],eyeDepth);
      const roll=Math.atan2(ears[1],horizontal);
      out.head={values:[clamp(pitch,-.57,.65),clamp(yaw,-1.15,1.15),clamp(roll,-.44,.44)],
        weight:headTrust*(metric?1:.70)};
    }
  }
  for(const [i,key] of ['leftHand','rightHand'].entries()){
    const ids=[13,15,17,19,21].map(k=>k+i);
    const weight=trust(ids,.57,.84);
    if(!weight)continue;
    const [elbow,wrist,pinky,index,thumb]=ids.map(local);
    const fore=sub(wrist,elbow),forward=sub(blend(index,pinky,.5),wrist),across=sub(index,pinky);
    const f=unit(forward),s=unit(across);
    if(length(forward)<width*.065 || length(forward)>width*.80 ||
       length(across)<width*.022 || length(across)>width*.45 ||
       Math.abs(dot(f,s))>.90 || dot(f,unit(fore))<.23)continue;
    // The thumb must agree with which edge of the palm the index represents.
    // At this resolution we can infer the palm plane, not individual knuckles.
    const thumbDirection=sub(thumb,pinky);
    if(dot(s,thumbDirection)<0)continue;
    out[key]={values:[...f,...s],weight:weight*(metric?1:.67)};
  }
  return out;
}
function between(a,b,t) {
  if(!a&&!b)return null;
  if(!a||!b){const v=a||b;return {values:v.values.slice(),weight:v.weight*(a?1-t:t)};}
  return {values:blend(a.values,b.values,t),weight:mix(a.weight,b.weight,t)};
}
export function blendAvatarDetails(a,b,t) {
  if(!a&&!b)return null;
  return {...Object.fromEntries(channels.map(k=>[k,between(a?.[k],b?.[k],t)])),contacts:mixHandContact(a?.contacts,b?.contacts,t)};
}
export function prepareAvatarDetails(frames) {
  const observations=frames.map(observe);
  for (const f of frames)f.avatarDetail={};
  for(const key of channels){
    const samples=observations.map(o=>o[key]);
    const filtered=samples.map((value,i)=>{
      if(!value)return null;
      const sides=[samples[i-1],samples[i+1]];
      let center=value;
      if(sides.every(Boolean) && frames[i+1].t-frames[i-1].t<=.6){
        const mid=between(sides[0],sides[1],.5);
        const radius=key==='head'?.57:1.15;
        // Suppress one-frame flips when the two neighbouring poses agree.
        if(length(sub(sides[0].values,sides[1].values))<radius*.7 &&
           length(sub(mid.values,value.values))>radius)center=mid;
      }
      let sum=1,values=center.values.slice();
      for(const sign of [-1,1]){
        for(let j=i+sign;j>=0 && j<frames.length;j+=sign){
          const dt=Math.abs(frames[j].t-frames[i].t);
          if(dt>=.33)break;
          if(!samples[j])continue;
          const w=(1-dt/.33)*samples[j].weight;
          values=values.map((x,k)=>x+w*samples[j].values[k]);sum+=w;
        }
      }
      return {values:values.map(x=>x/sum),weight:center.weight};
    });
    let prev=-1,next=0;
    for(let i=0;i<frames.length;i++){
      if(filtered[i])prev=i;
      next=Math.max(i,next);
      while(next<frames.length&&!filtered[next])next++;
      let v=filtered[i];
      const dtLeft=prev<0?Infinity:frames[i].t-frames[prev].t;
      const dtRight=next===frames.length?Infinity:frames[next].t-frames[i].t;
      if(!v && dtLeft+dtRight<=.4)v=between(filtered[prev],filtered[next],dtLeft/(dtLeft+dtRight));
      else if(!v && dtLeft<.24)v=between(filtered[prev],null,dtLeft/.24);
      else if(!v && dtRight<.24)v=between(null,filtered[next],1-dtRight/.24);
      frames[i].avatarDetail[key]=v;
    }
  }
  prepareHandContact(frames);
  return frames;
}