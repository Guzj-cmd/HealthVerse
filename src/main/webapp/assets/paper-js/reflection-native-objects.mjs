import {betweenMotionFrames} from './reflection-motion.mjs?v=sourcealign5';

const cache=new WeakMap(), depthMeasurements=new WeakMap();
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mid=values=>values.length ? values.sort((a,b)=>a-b)[Math.floor(values.length/2)] : 0;
const rigid=new Set(['window','mirror','cabinet','air_conditioner','table','screen']);
function box(item){
  const b=item?.boundingBox||item?.box;
  if(!b)return null;
  const left=b.originX??b.x,top=b.originY??b.y;
  if(![left,top,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)return null;
  return {x:left+b.width*.5,y:top+b.height*.5,w:b.width,h:b.height};
}
function match(a,b){
  const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
  const iw=Math.max(0,Math.min(a.x+a.w/2,b.x+b.w/2)-Math.max(a.x-a.w/2,b.x-b.w/2));
  const ih=Math.max(0,Math.min(a.y+a.h/2,b.y+b.h/2)-Math.max(a.y-a.h/2,b.y-b.h/2));
  const iou=iw*ih/(a.w*a.h+b.w*b.h-iw*ih);
  const size=Math.min(a.w/b.w,b.w/a.w,a.h/b.h,b.h/a.h);
  return .7*iou+.3*size*Math.max(0,1-Math.hypot(dx,dy)/.20);
}

// Assign same-class detections one-to-one so crossing screens or cups do not
// collapse into one object. The frame's room reference changes at camera cuts.
function imageTracks(frames){
  const rows=[];
  let room,tracks;
  for(const f of frames){
    if(f.teachingRoom!==room){
      room=f.teachingRoom;
      tracks=(room?.placements||[]).map(p=>({item:p,base:box(p),last:box(p),lastTime:-Infinity})).filter(p=>p.base);
    }
    const detections=[...(f.detections||[]),...(f.sceneObservation?.detections||[])].map(d=>({type:d.type,b:box(d)})).filter(d=>d.b);
    const pairs=[];
    for(const tr of tracks)for(const d of detections){
      if(tr.item.type!==d.type)continue;
      const score=match(f.t-tr.lastTime<1.5?tr.last:tr.base,d.b);
      if(score>.21)pairs.push({tr,d,score});
    }
    const used=new Set(),assigned=new Set();
    for(const {tr,d} of pairs.sort((a,b)=>b.score-a.score)){
      if(used.has(tr)||assigned.has(d))continue;
      tr.last=d.b;tr.lastTime=f.t;used.add(tr);assigned.add(d);
    }
    const fixed=[...used].filter(tr=>rigid.has(tr.item.type));
    const driftX=fixed.length>=3?mid(fixed.map(tr=>tr.last.x-tr.base.x)):0;
    const driftY=fixed.length>=3?mid(fixed.map(tr=>tr.last.y-tr.base.y)):0;
    rows.push(tracks.map(tr=>{
      const recent=f.t-tr.lastTime<=1.5;
      const b=recent?tr.last:tr.base;
      return {id:tr.item.id,type:tr.item.type,b,recent,
        dx:recent?b.x-tr.base.x-driftX:0,dy:recent?b.y-tr.base.y-driftY:0};
    }));
  }
  return rows;
}

// Measure the observed front region only. Background pixels inside a detection
// box can still influence the interval; it is not a measured back surface.
function depthStats(grid,b){
  if(!grid?.depth||grid.depth.length!==grid.width*grid.height)return null;
  const {width:w,height:h,depth}=grid;
  const x0=clamp(Math.floor((b.x-b.w*.36)*w),0,w),x1=clamp(Math.ceil((b.x+b.w*.36)*w),0,w);
  const y0=clamp(Math.floor((b.y-b.h*.36)*h),0,h),y1=clamp(Math.ceil((b.y+b.h*.36)*h),0,h);
  const n=(x1-x0)*(y1-y0);if(n<=0)return null;
  const bins=new Uint32Array(256);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)bins[depth[y*w+x]>>>8]++;
  let total=0,low,center;
  for(let i=0;i<256;i++){
    total+=bins[i];
    if(low==null&&total>=n*.15)low=i/255;
    if(center==null&&total>=n*.5)center=i/255;
    if(total>=n*.85)return {low,center,high:i/255,pixels:n};
  }
}
export function frameAtSceneTime(frames,t,grid){
  if(!frames?.length)return null;
  let rows=cache.get(frames);
  if(!rows){rows={tracks:imageTracks(frames),interval:-1,blend:null};cache.set(frames,rows);}
  let lo=0,hi=frames.length-1;
  while(lo<hi){const m=Math.ceil((lo+hi)/2);if(frames[m].t<=t+.000001)lo=m;else hi=m-1;}
  const a=frames[lo],b=frames[lo+1];
  const ratio=b?clamp((t-a.t)/(b.t-a.t||1),0,1):0;
  if(rows.interval!==lo){
    rows.interval=lo;
    rows.blend=b?betweenMotionFrames(a,b,frames[lo-1],frames[lo+2]):null;
  }
  const f=rows.blend&&ratio>.001?rows.blend(ratio):a;
  const objects=new Map();
  let stats=grid?.depth && depthMeasurements.get(grid.depth);
  if(grid?.depth && !stats){stats=new Map();depthMeasurements.set(grid.depth,stats);}
  const current=rows.tracks[lo],upcoming=a.teachingRoom===b?.teachingRoom?rows.tracks[lo+1]:null;
  for(const [i,entry] of current.entries()){
    if(stats && !stats.has(entry.id))stats.set(entry.id,depthStats(grid,entry.b));
    const next=upcoming?.[i];
    let dx=entry.dx,dy=entry.dy,recent=entry.recent;
    if(next?.id===entry.id && ratio>0){
      dx+=(next.dx-dx)*ratio;dy+=(next.dy-dy)*ratio;
      recent=recent||next.recent;
    }
    objects.set(entry.id,{...entry,dx,dy,recent,depth:stats?.get(entry.id)});
  }
  return {...f,t,nativeObjects:objects};
}
