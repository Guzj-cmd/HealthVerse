const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const mix=(a,b,t)=>a+(b-a)*t;
const norm=v=>{const len=Math.hypot(...v);return len>.0001?v.map(n=>n/len):null;};
function visible(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1?p.visibility||0:0;}
function observation(frame,side){
  const image=frame.landmarks,world=frame.worldLandmarks,h=23+side,k=h+2,a=k+2;
  if(!world?.length||!image?.length||frame.subjectVisible===false)return null;
  const metric=i=>[world[i]?.x,world[i]?.y,world[i]?.z].every(Number.isFinite);
  if(!metric(11)||!metric(12))return null;
  const axis=norm([world[11].x-world[12].x,0,world[12].z-world[11].z]);
  if(!axis)return null;
  function segment(i,j,minLength=.13){
    const vis=Math.min(visible(image[i]),visible(image[j]));
    if(vis<=.48||!metric(i)||!metric(j))return null;
    const dx=world[j].x-world[i].x,dy=world[j].y-world[i].y,dz=world[j].z-world[i].z;
    const len=Math.hypot(dx,dy,dz);
    if(len<minLength||len>.69)return null;
    const x=(image[j].x-image[i].x)*(frame.aspect||1),y=image[j].y-image[i].y;
    const divisor=Math.hypot(x,y)*Math.hypot(dx,dy);
    const agreement=divisor>.0003?clamp(((x*dx+y*dy)/divisor+.1)/.85):.55;
    const weight=clamp((vis-.48)/.28)*agreement;
    return weight>.06?{xyz:[(dx*axis[0]-dz*axis[2])/len,-dy/len,(-dx*axis[2]-dz*axis[0])/len],weight}:null;
  }
  const upper=segment(h,k),lower=segment(k,a),toe=segment(a,31+side,.055);
  if(!upper || upper.weight<.32)return null;
  const opposite=27+1-side;
  const ankleSeparation=metric(a) && metric(opposite) && visible(image[a])>.57 && visible(image[opposite])>.57
    && Math.sign(image[opposite].y-image[a].y)===Math.sign(world[opposite].y-world[a].y)
    ? clamp(world[opposite].y-world[a].y-.02,0,.45) : 0;
  return {upper,lower,toe,ankleSeparation};
}
function blendSegment(a,b,t){
  if(!a&&!b)return null;
  const xyz=a&&b?norm(a.xyz.map((v,i)=>mix(v,b.xyz[i],t))):Array.from((a||b).xyz);
  return xyz?{xyz,weight:mix(a?.weight||0,b?.weight||0,t)}:null;
}
function blendLeg(a,b,t){
  if(!a&&!b)return null;
  return {upper:blendSegment(a?.upper,b?.upper,t),lower:blendSegment(a?.lower,b?.lower,t),
    toe:blendSegment(a?.toe,b?.toe,t),ankleSeparation:mix(a?.ankleSeparation||0,b?.ankleSeparation||0,t)};
}
export function blendLegEvidence(a,b,t){
  return [0,1].map(i=>blendLeg(a?.[i],b?.[i],t));
}
export function prepareLegEvidence(frames){
  for(const f of frames)f.legEvidence=[null,null];
  for(let side=0;side<2;side++){
    const raw=frames.map(f=>observation(f,side));
    for(let i=0;i<frames.length;i++){
      const f=frames[i];if(f.subjectVisible===false)continue;
      let back=i,front=i;
      while(back>=0&&!raw[back]&&frames[back].subjectVisible!==false&&f.t-frames[back].t<=.40)back--;
      while(front<frames.length&&!raw[front]&&frames[front].subjectVisible!==false&&frames[front].t-f.t<=.40)front++;
      const a=back>=0&&f.t-frames[back].t<=.40?raw[back]:null,b=front<frames.length&&frames[front].t-f.t<=.40?raw[front]:null;
      if(!a&&!b)continue;
      if(a&&b){
        const dt=frames[front].t-frames[back].t;
        if(dt<=.52)f.legEvidence[side]=blendLeg(a,b,dt?(f.t-frames[back].t)/dt:0);
      }
      if(!f.legEvidence[side]){
        const useLeft=a&&(!b||f.t-frames[back].t<=frames[front].t-f.t);
        const gap=Math.abs(f.t-frames[useLeft?back:front].t);
        if(gap<.20)f.legEvidence[side]=blendLeg(null,useLeft?a:b,1-gap/.20);
      }
    }
    // Low-pass within a short time window. Never carry evidence through a shot or an absent person.
    const track=frames.map(f=>f.legEvidence[side]);
    for(let i=1;i<frames.length-1;i++){
      if(!track[i]||!track[i-1]||!track[i+1])continue;
      if(frames[i+1].t-frames[i-1].t<.22)
        frames[i].legEvidence[side]=blendLeg(track[i],blendLeg(track[i-1],track[i+1],.5),.36);
    }
  }
}
