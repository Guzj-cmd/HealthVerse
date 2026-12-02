// Estimate chair contact and image-plane travel within one uninterrupted camera shot.
// Image-plane travel does not establish an absolute distance from the camera.
const seats = new Set(['chair', 'couch', 'bed']);
const reliable = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.visibility ?? 1) >= .55;
const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
const median = xs => xs.length ? [...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)] : null;

function hipCenter(frame) {
  const points = [23,24].map(k=>frame.landmarks?.[k]).filter(reliable);
  return points.length ? {x:points.reduce((s,p)=>s+p.x,0)/points.length,
    y:points.reduce((s,p)=>s+p.y,0)/points.length} : null;
}

export function seatCue(frame) {
  const hip = hipCenter(frame);
  if (!hip) return null;
  const boxes = (frame.detections || []).filter(d=>seats.has(d.type)).map(d=>d.boundingBox || d.box).filter(Boolean);
  const close = boxes.filter(b=>{
    const x=b.originX??b.x, y=b.originY??b.y;
    return hip.x>=x-b.width*.08 && hip.x<=x+b.width*1.08 && hip.y>=y-b.height*.12 && hip.y<=y+b.height*1.04;
  });
  // In a frontal view a person can stand immediately in front of the chair.
  // Require a visibly extended leg and a raised hip before clearing that contact.
  const raised = close.every(b=>hip.y < (b.originY??b.y)+b.height*.27);
  const ratio=frame.aspect || 1;
  for(let side=0;side<2;side++){
    const [s,h,k,a]=[11,23,25,27].map(i=>frame.landmarks?.[i+side]);
    if (![s,h,k,a].every(reliable)) continue;
    const legDrop=a.y-h.y, trunkDrop=h.y-s.y;
    if(trunkDrop>.035 && legDrop>trunkDrop*.85 && k.y>h.y+legDrop*.23 &&
       a.y>k.y+legDrop*.20 && Math.abs((a.x-h.x)*ratio)<legDrop*.66 && raised) return false;
  }
  if(close.length) return true;
  return boxes.length ? false : null;
}

// A chair can still overlap the pelvis during the beginning of a rise.
// Backdate a confirmed standing transition only while the *same take* shows
// the head rising and the detected person becoming taller than at rest.
export function refineRisingTransitions(frames) {
  for(let i=1;i<frames.length;i++){
    if(frames[i-1].seatedPreview!==true||frames[i].seatedPreview!==false)continue;
    const t=frames[i].t, baseline=[];
    for(let j=i-1;j>=0&&t-frames[j].t<4;j--){
      const f=frames[j];
      if(t-f.t>1 && f.seatedPreview && f.personBox && reliable(f.landmarks?.[0]))baseline.push(f);
    }
    if(baseline.length<3)continue;
    const height=median(baseline.map(f=>f.personBox.height));
    const headY=median(baseline.map(f=>f.landmarks[0].y));
    for(let j=i-1;j>=0 && t-frames[j].t<=.65;j--){
      const f=frames[j];
      if(!f.seatedPreview || !f.personBox || f.personBox.height<height*1.32)break;
      const head=f.landmarks?.[0];
      if(!reliable(head)||head.y>headY-Math.max(.06,height*.30))break;
      f.seatedPreview=false;
    }
  }
}

export function trackSubject(frames) {
  const hips=frames.map(hipCenter);
  const occupied=frames.map((f,i)=>!!(hips[i] || f.personBox ||
    [0,11,12].some(j=>reliable(f.landmarks?.[j]))));
  const nearBefore=[],nearAfter=[];
  let last=-1;
  for(let i=0;i<frames.length;i++){if(occupied[i]) last=i; nearBefore[i]=last;}
  last=-1;
  for(let i=frames.length-1;i>=0;i--){if(occupied[i]) last=i;nearAfter[i]=last;}
  const centers=frames.map((f,i)=>f.personBox ? {
    x:f.personBox.x+f.personBox.width/2,y:f.personBox.y+f.personBox.height/2,
    width:f.personBox.width,height:f.personBox.height
  } : hips[i]);
  const interior=c=>c && c.x>.12 && c.x<.88 && c.y>.12 && c.y<.88;
  // A clipped box moving outward supports a real exit; a cropped stationary
  // sitter can remain at the same edge for the whole video.
  const crossedEdge=(index,direction)=>{
    const cur=centers[index];
    if(!cur)return false;
    let j=index;
    while(j+direction>=0 && j+direction<frames.length &&
      Math.abs(frames[j+direction].t-frames[index].t)<=.65)j+=direction;
    const prev=centers[j];
    if(!prev)return false;
    const hw=(cur.width||0)/2,hh=(cur.height||0)/2;
    return (cur.x-hw<.035 && prev.x-cur.x>.06)||(cur.x+hw>.965 && cur.x-prev.x>.06)||
      (cur.y-hh<.035 && prev.y-cur.y>.08)||(cur.y+hh>.965 && cur.y-prev.y>.08);
  };
  const smooth=t=>{const v=clamp(t,0,1);return v*v*(3-2*v);};
  const x=frames.map((f,i)=>hips[i]?.x ?? (f.personBox ? f.personBox.x+f.personBox.width/2 : null));
  const base=median(x.filter((v,i)=>v!=null&&frames[i].seatedPreview)) ?? x.find(v=>v!=null) ?? .5;
  let previous=base, lastHeading=null;
  frames.forEach((f,i)=>{
    const left=nearBefore[i],right=nearAfter[i];
    const since=left>=0 ? f.t-frames[left].t : Infinity;
    const until=right>=0 ? frames[right].t-f.t : Infinity;
    const before=centers[left],after=centers[right],gap=since+until;
    // A gap bounded by the same position in the room is consistent with occlusion.
    // Across a shot boundary this function starts with fresh tracks.
    const exit=!occupied[i] && left>=0 && crossedEdge(left,-1);
    const entrance=!occupied[i] && right>=0 && crossedEdge(right,1);
    const stationaryGap=!exit && !entrance && interior(before) && interior(after) &&
      Math.hypot(before.x-after.x,before.y-after.y)<=Math.max(.10,.38*Math.min(before.height||.3,after.height||.3));
    const bridged=!occupied[i] && left>=0 && right>=0 && ((gap<=1.5 && !(exit && entrance)) || stationaryGap);
    const nearest=Math.min(since,until), nearPoint=since<=until?before:after;
    const linger=interior(nearPoint) ? 1.25 : .35;
    const crossing=since<=until?exit:entrance;
    const opacity=occupied[i] || bridged ? 1 : 1-smooth(crossing?(nearest-.055)/.32:(nearest-linger)/.85);
    f.subjectOpacity=opacity;
    f.subjectVisible=opacity>.001;
    f.subjectVisibilityNote=occupied[i]?'':bridged?'人物短时遮挡 · 用邻帧连续补全':
      f.subjectVisible?(crossing?'人物经过画面边缘':'人物观测中断 · 位置为估计'):'';
    const here=x[i];
    if(here!=null){
      const neighbors=[here];
      for(const j of [i-1,i+1]){
        if(x[j]!=null && Math.abs(frames[j].t-f.t)<=.35) neighbors.push(x[j]);
      }
      previous=neighbors.length===3?median(neighbors):here;
    }
    const world=Array.isArray(f.worldLandmarks) && f.worldLandmarks.length===33;
    const pair=world ? f.worldLandmarks : f.landmarks;
    const l=pair?.[11],r=pair?.[12];
    if(reliable(l)&&reliable(r)&&Number.isFinite(l.z)&&Number.isFinite(r.z)){
      const sideX=l.x-r.x,sideZ=r.z-l.z;
      if(Math.hypot(sideX,sideZ)>(world ? .09 : .035)){
        lastHeading=Math.atan2(-sideZ,sideX);
      }
    }
    f.cameraHeading=lastHeading;
    const seated=f.seatBlend||0;
    const offset=(previous-base)*4.5;
    f.lateralOffset=(1-seated)*clamp(offset,-2.4,2.4)+seated*clamp(offset,-.105,.105);
  });
  fitBodyTravel(frames);
}

// Estimate changes in camera distance from several observed bone projections.
// A body part turning toward the camera shortens its world XY projection too.
function fitBodyTravel(frames){
  const pairs=[[11,12],[11,23],[12,24],[23,24],[11,13],[12,14]];
  const within=p=>reliable(p) && p.visibility>=.72 && p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
  const fixed=new Set(['screen','table','window','cabinet','mirror','air_conditioner']);
  const references=(frames[0].teachingRoom?.placements||[]).filter(p=>fixed.has(p.type));
  const cameraMotion=frames.map(f=>{
    const matched=[],used=new Set();
    for(const d of f.detections||[]){
      const b=d.boundingBox,refs=references.filter(p=>p.type===d.type&&!used.has(p.id));
      if(!b||!refs.length)continue;
      const x=b.originX+b.width/2,y=b.originY+b.height/2;
      const nearest=refs.sort((a,c)=>Math.hypot(a.cx-x,a.cy-y)-Math.hypot(c.cx-x,c.cy-y))[0];
      const sx=b.width/nearest.width,sy=b.height/nearest.height;
      if(Math.hypot(x-nearest.cx,y-nearest.cy)>.17||Math.min(sx,sy)<.65||Math.max(sx,sy)>1.55||Math.abs(sx-sy)>.20)continue;
      used.add(nearest.id);matched.push({x:x-nearest.cx,scale:(sx+sy)/2});
    }
    return matched.length>=3?{x:median(matched.map(o=>o.x)),scale:median(matched.map(o=>o.scale))}:{x:0,scale:1};
  });
  const spans=frames.map((f,i)=>{
    const image=f.landmarks,world=f.worldLandmarks;
    if(!world?.length||!image?.length)return null;
    const ratios=[];
    for(const [a,b] of pairs){
      if(!within(image[a])||!within(image[b])||!world[a]||!world[b])continue;
      const pixels=Math.hypot((image[a].x-image[b].x)*(f.aspect||1),image[a].y-image[b].y);
      const physical=Math.hypot(world[a].x-world[b].x,world[a].y-world[b].y);
      if(pixels>.035&&physical>.075)ratios.push(physical/pixels);
    }
    return ratios.length>=3?median(ratios)*cameraMotion[i].scale:null;
  });
  const reference=median(spans.filter((s,i)=>s&&frames[i].t<=frames[0].t+1.5));
  for(let i=0;i<frames.length;i++){
    const f=frames[i];f.forwardOffset=0;f.pelvisHeightScale=null;
    if(f.subjectVisible===false)continue;
    f.lateralOffset-=cameraMotion[i].x*(1-.9*(f.seatBlend||0))*4.5;
    const nearby=[];
    for(let j=i-1;j>=0&&f.t-frames[j].t<=.18;j--)if(spans[j])nearby.push(spans[j]);
    for(let j=i;j<frames.length&&frames[j].t-f.t<=.18;j++)if(spans[j])nearby.push(spans[j]);
    if(reference && nearby.length>=2){
      const change=(reference-median(nearby))*.86;
      const z=Math.sign(change)*Math.max(0,Math.abs(change)-.045);
      const seated=f.seatBlend||0;
      f.forwardOffset=(1-seated)*clamp(z,-1.2,1.2)+seated*clamp(z,-.10,.10);
    }
    const ratios=[];
    for(const [hip,knee,ankle] of [[23,25,27],[24,26,28]]){
      if(![hip,knee,ankle].every(k=>within(f.landmarks?.[k])&&f.worldLandmarks?.[k]))continue;
      const [h,k,a]=[hip,knee,ankle].map(id=>f.worldLandmarks[id]);
      const length=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y,u.z-v.z);
      const chain=length(h,k)+length(k,a);
      if(chain>.3)ratios.push((a.y-h.y)/chain);
    }
    if(ratios.length)f.pelvisHeightScale=clamp(Math.max(...ratios),.35,1);
  }
}

