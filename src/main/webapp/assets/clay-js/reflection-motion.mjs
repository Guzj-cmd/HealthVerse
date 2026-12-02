import {blendLimbPlayback} from './reflection-limb-playback.mjs?v=reference3';
import {blendPlaybackPoints} from './reflection-continuity.mjs?v=reference3';
export {prepareMotionContinuity} from './reflection-continuity.mjs?v=reference3';
import {blendLegEvidence} from './reflection-leg-evidence.mjs?v=reference3';
import {blendAvatarDetails} from './reflection-avatar-detail.mjs?v=reference3';

// Display-only reconstruction. Original landmarks and classifier results are left intact.
const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
const mix = (a,b,t) => a+(b-a)*t;
const axes = ['x','y','z'];
const point=(x,y,z)=>({x,y,z,visibility:1});
function betweenFaces(a,b,t,span){
  const nearest=t<.5?a:b;
  if(!a?.head||!b?.head||span>.25)return nearest;
  const head={};
  for(const axis of ['right','up','forward']){
    const from=a.head[axis],to=b.head[axis];
    if(!Array.isArray(from)||!Array.isArray(to)||from.length!==3||to.length!==3)return nearest;
    const alignment=from.reduce((sum,x,i)=>sum+x*to[i],0);
    if(alignment<.5)return nearest;
    const v=from.map((x,i)=>mix(x,to[i],t)),length=Math.hypot(...v);
    head[axis]=v.map(x=>x/length);
  }
  const gaze=a.gaze && b.gaze ? {horizontal:mix(a.gaze.horizontal,b.gaze.horizontal,t),
    vertical:mix(a.gaze.vertical,b.gaze.vertical,t)} : null;
  return {...nearest,head,gaze};
}
export function prepareFacePlayback(frames){
  let previous=-1,next=0;
  for(let i=0;i<frames.length;i++){
    const frame=frames[i],observed=frame.faceObservation;
    if(observed?.head){previous=i;frame.facePlayback=observed;frame.faceWeight=1;continue;}
    next=Math.max(next,i+1);
    while(next<frames.length&&!frames[next].faceObservation?.head)next++;
    const a=frames[previous],b=frames[next];
    const left=a?frame.t-a.t:Infinity,right=b?b.t-frame.t:Infinity;
    const span=left+right;
    frame.facePlayback=null;frame.faceWeight=0;
    if(frame.subjectVisible===false)continue;
    if(span<.22){
      frame.facePlayback={...betweenFaces(a.faceObservation,b.faceObservation,left/span,span),gaze:null};
      frame.faceWeight=1;
    }else if(Math.min(left,right)<.25){
      const near=left<right?a:b;
      frame.facePlayback={...near.faceObservation,gaze:null};
      const u=1-Math.min(left,right)/.25;
      frame.faceWeight=u*u*(3-2*u);
    }
  }
}
const safe=p=>p && (p.visibility??1)>=.60 && axes.every(k=>Number.isFinite(p[k]));
const plus=(a,b)=>point(a.x+b.x,a.y+b.y,a.z+b.z);
const diff=(a,b)=>point(a.x-b.x,a.y-b.y,a.z-b.z);
const scale=(v,n)=>point(v.x*n,v.y*n,v.z*n);
const norm=v=>Math.hypot(v.x,v.y,v.z);
const unit=v=>scale(v,1/(norm(v)||1));
const blend=(a,b,t)=>point(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t));
const middle=(a,b)=>blend(a,b,.5);

// Body-relative directions; anatomical left is +x and the desk is +z.
// The same channel always describes a bone or an axis, never a free endpoint.
function reference(seat) {
  const neutral={trunk:point(0,1,.04), shoulderAxis:point(1,0,0), neck:point(0,1,.07)};
  for(let i=0;i<2;i++){
    const s=i?-1:1;
    neutral['upperArm'+i]=point(s*.12,-.92,mix(.13,.36,seat));
    neutral['forearm'+i]=point(-s*.09,mix(-.85,-.12,seat),mix(.38,1,seat));
    neutral['thigh'+i]=point(s*.04,mix(-1,-.10,seat),mix(.05,1,seat));
    neutral['shin'+i]=point(0,-1,mix(0,-.1,seat));
  }
  return neutral;
}

function normalized(frame,includeOccluded=false) {
  const metric=frame.worldLandmarks?.length===33;
  const p=metric ? frame.worldLandmarks : frame.landmarks||[], ratio=frame.aspect||1;
  // The hip can be partially occluded by the backrest even when both
  // shoulders are tracked. Use the metric trunk only with a person crop.
  const torsoPoint=i=>safe(p[i]) || (metric && frame.personBox && i>=23 &&
    (p[i]?.visibility??0)>=.35 && axes.every(k=>Number.isFinite(p[i]?.[k])));
  if(![11,12].every(torsoPoint))return {};
  const hasPelvis=[23,24].every(torsoPoint);
  if(!hasPelvis&&!metric)return {};
  const toWorld=metric ? q=>point(q.x,-q.y,-q.z) : q=>point(q.x*ratio,-q.y,-q.z*ratio*.65);
  const ls=toWorld(p[11]),rs=toWorld(p[12]);
  const chest=middle(ls,rs),shoulder=diff(ls,rs);
  const trunk=hasPelvis ? diff(chest,middle(toWorld(p[23]),toWorld(p[24]))) : null;
  const width=Math.hypot(shoulder.x,shoulder.z);
  const trunkLength=trunk?norm(trunk):width*1.65;
  // A back/side view often yields confident yet collapsed or inverted joints.
  // In that case the shoulder frame cannot support a seated/standing avatar.
  if(width<.02 || (trunk && (trunk.y<.027 || trunk.y/trunkLength<.38)) ||
     width/trunkLength<.18 || Math.abs(shoulder.y)>width*.86)return {};
  const sx=shoulder.x/width,sz=shoulder.z/width;
  const local=v=>point(v.x*sx+v.z*sz,v.y,v.z*sx-v.x*sz);
  const result={shoulderAxis:unit(local(shoulder))};
  if(trunk)result.trunk=unit(local(trunk));
  if(safe(p[7])&&safe(p[8])){
    const neck=diff(middle(toWorld(p[7]),toWorld(p[8])),chest);
    if(neck.y>0 && norm(neck)>trunkLength*.10)result.neck=unit(local(neck));
  }
  function bone(name,from,to) {
    const usable=k=>safe(p[k])||(includeOccluded&&metric&&(p[k]?.visibility??0)>=.22&&axes.every(a=>Number.isFinite(p[k]?.[a])));
    if(!usable(from)||!usable(to))return;
    if(!includeOccluded && frame.landmarks?.length && ![from,to].every(i=>{
      const q=frame.landmarks[i];return q && q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1&&(q.visibility??0)>=.6;
    }))return;
    const vector=diff(toWorld(p[to]),toWorld(p[from])), length=norm(vector)/trunkLength;
    if(length>.14&&length<1.65)result[name]=unit(local(vector));
  }
  for(let i=0;i<2;i++){
    bone('upperArm'+i,11+i,13+i); bone('forearm'+i,13+i,15+i);
    bone('thigh'+i,23+i,25+i); bone('shin'+i,25+i,27+i);
  }
  return result;
}

// Bound a measured direction about its support pose without normalizing
// nearly opposite vectors. A reversed local axis is unreliable evidence.
function limited(base,measured,degrees) {
  const a=unit(base);
  if(norm(measured)<.02)return a;
  const b=unit(measured);
  const cosine=clamp(a.x*b.x+a.y*b.y+a.z*b.z,-1,1);
  const angle=Math.acos(cosine),limit=degrees*Math.PI/180;
  if(angle<limit)return b;
  if(cosine<=-.96)return a;
  const tangent=unit(diff(b,scale(a,cosine)));
  const deflection=limit*smooth(clamp((cosine+.96)/.22,0,1));
  return plus(scale(a,Math.cos(deflection)),scale(tangent,Math.sin(deflection)));
}

const smooth=x=>x*x*(3-2*x);
const limits={trunk:23,shoulderAxis:10,neck:22,upperArm:54,forearm:67,thigh:35,shin:32};
function chain(directions,seat,metric=false) {
  const base=reference(seat);
  function direction(key){
    const limit=key==='trunk' ? mix(limits.trunk,48,Number(metric)) : limits[key.replace(/[01]$/,'')];
    return limited(base[key],directions[key],limit);
  }
  const chest=scale(direction('trunk'),.33),shoulder=direction('shoulderAxis');
  const head=plus(chest,scale(direction('neck'),.13));
  const points=Array.from({length:33},()=>({...head}));
  for(let i=0;i<2;i++){
    const s=i?-1:1;
    points[7+i]=plus(head,point(s*.06,0,0));
    points[11+i]=plus(chest,scale(shoulder,s*.145));
    points[23+i]=point(s*.095,0,0);
    points[13+i]=plus(points[11+i],scale(direction('upperArm'+i),.205));
    points[15+i]=plus(points[13+i],scale(direction('forearm'+i),.18));
    points[25+i]=plus(points[23+i],scale(direction('thigh'+i),.29));
    points[27+i]=plus(points[25+i],scale(direction('shin'+i),.29));
  }
  return points.map(p=>point(.5+p.x,.55-p.y,-p.z/.65));
}

const directionTrack = new WeakMap();
const adjacent={forearm:'upperArm',upperArm:'forearm',shin:'thigh',thigh:'shin'};
function completeFromPose(frames,observed,i,key,before,after){
  const side=key.slice(-1),proximal=adjacent[key.slice(0,-1)];
  if(!proximal)return null;
  const context=observed[i][proximal+side];
  if(!context)return null;
  const matches=[];
  for(const j of [before,after]){
    const candidate=observed[j]?.[proximal+side],target=observed[j]?.[key];
    if(!candidate || !target || Math.abs(frames[i].seatBlend-frames[j].seatBlend)>.2)continue;
    const dt=Math.abs(frames[i].t-frames[j].t);
    const dot=context.x*candidate.x+context.y*candidate.y+context.z*candidate.z;
    if(dt>5||dot<.90)continue;
    matches.push({target,w:(dot-.89)/(.12+dt)});
  }
  if(!matches.length)return null;
  const v=matches.reduce((s,m)=>plus(s,scale(m.target,m.w)),point(0,0,0));
  return norm(v)>.01?unit(v):null;
}
export function addMotionTrack(frames) {
  if(!frames.length)return frames;
  const observed=frames.map(f=>normalized(f));
  const predicted=frames.map(f=>f.worldLandmarks?.length===33?normalized(f,true):{});
  const first=frames.findIndex(f=>f.seatedPreview!=null);
  const initial=first<0 ? frames.some(f=>f.detections?.some(d=>['chair','couch'].includes(d.type))) : frames[first].seatedPreview;
  let last=initial;
  const supports=frames.map(f=>Number(last=f.seatedPreview??last));
  const tracks=frames.map((f,i)=>{
    f.seatedPreview=Boolean(supports[i]);
    let sum=supports[i],weight=1;
    const supportWindow=f.personBox && f.worldLandmarks?.length ? .60 : .9;
    for(const step of [-1,1]){
      for(let j=i+step;j>=0&&j<frames.length;j+=step){
        const dt=Math.abs(f.t-frames[j].t);
        if(dt>=supportWindow)break;
        const w=1-dt/supportWindow;sum+=supports[j]*w;weight+=w;
      }
    }
    f.seatBlend=sum/weight;
    f.motionSources={};
    const neutral=reference(f.seatBlend);
    f.motionStatus=!observed[i].shoulderAxis ? '关键点不足 · '+(f.seatedPreview?'参考坐姿':'参考站姿') :
      !observed[i].trunk?'上身跟随视频 · 骨盆遮挡':
      Object.keys(neutral).some(k=>!observed[i][k])?'遮挡部位已补全':'动作回放';
    return neutral;
  });
  const keys=Object.keys(tracks[0]);
  for(const key of keys){
    let before=-1,after=0;
    for(let i=0;i<frames.length;i++){
      if(observed[i][key])before=i;
      if(after<i)after=i;
      while(after<frames.length&&!observed[after][key])after++;
      const f=frames[i],base=tracks[i][key];
      const gap=before<0||after>=frames.length?Infinity:frames[after].t-frames[before].t;
      f.motionSources[key]=observed[i][key]?'画面观测':'姿态与支撑推断';
      if(gap<=.8){
        if(!observed[i][key])f.motionSources[key]='前后帧补间';
        const t=gap>0?(f.t-frames[before].t)/gap:0;
        tracks[i][key]=blend(observed[before][key],observed[after][key],t);
      }else{
        const contextual=completeFromPose(frames,observed,i,key,before,after);
        const model=predicted[i][key];
        let inferred=contextual?blend(base,contextual,.8):base;
        if(contextual)f.motionSources[key]='同镜头相邻肢段推断';
        if(model){
          inferred=blend(inferred,model,contextual?.35:.55);
          f.motionSources[key]='三维姿态模型推断';
        }
        tracks[i][key]=inferred;
        const fade=dt=>1-smooth(clamp(dt/.4,0,1));
        if(before>=0 && f.t-frames[before].t<.4)tracks[i][key]=blend(inferred,observed[before][key],fade(f.t-frames[before].t));
        else if(after<frames.length && frames[after].t-f.t<.4)tracks[i][key]=blend(inferred,observed[after][key],fade(frames[after].t-f.t));
      }
    }
  }
  frames.forEach((f,i)=>{
    // Blend in seconds rather than a fixed number of frames. The same
    // transition then has the same duration in 10 Hz and native-PTS archives.
    const smoothTrack={},near=[[i,1]];
    for(const step of [-1,1])for(let j=i+step;j>=0&&j<frames.length;j+=step){
      const dt=Math.abs(frames[j].t-f.t);if(dt>=.18)break;
      near.push([j,(1-dt/.18)**2]);
    }
    for(const key of keys){
      const sum=near.reduce((v,[j,w])=>plus(v,scale(tracks[j][key],w)),point(0,0,0));
      smoothTrack[key]=scale(sum,1/near.reduce((s,p)=>s+p[1],0));
    }
    directionTrack.set(f,smoothTrack);
    const mass=near.reduce((s,row)=>s+row[1],0);
    f.metricMotionWeight=near.reduce((s,[j,w])=>s+(frames[j].worldLandmarks?.length===33?w:0),0)/mass;
    f.displayPose=chain(smoothTrack,f.seatBlend,f.metricMotionWeight);
  });
  return frames;
}

function measuredBetween(start,end,t) {
  if(start?.length!==33 || end?.length!==33)return [];
  return start.map((a,i)=>{
    const b=end[i];
    if(!a||!b||!axes.every(k=>Number.isFinite(a[k])&&Number.isFinite(b[k])))return null;
    // Passing an uncertain endpoint through interpolation must not turn an
    // occluded wrist into an observed hand.
    const visibility=Math.min(a.visibility??1,b.visibility??1);
    return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),visibility};
  });
}

export function betweenMotionFrames(a,b,previous=a,next=b) {
  if(a.teachingRoom!==b.teachingRoom)return t=>t<1?a:b;
  if(previous?.teachingRoom!==a.teachingRoom || !directionTrack.has(previous))previous=a;
  if(next?.teachingRoom!==b.teachingRoom || !directionTrack.has(next))next=b;
  const span=b.t-a.t;
  if(span<=0)return ()=>b;
  const first=directionTrack.get(a),second=directionTrack.get(b);
  if(!first||!second)return t=>t<1?a:b;
  const left=directionTrack.get(previous),right=directionTrack.get(next);
  const result={...a},keys=Object.keys(first),directions={};
  const slope=(d,e)=>d*e>0?2*d*e/(d+e):0;
  const tangents={};
  for(const key of keys){
    directions[key]=point(0,0,0);
    tangents[key]=axes.map(axis=>{
      const x=first[key][axis],y=second[key][axis],speed=(y-x)/span;
      return [previous===a?speed:slope((x-left[key][axis])/Math.max(.001,a.t-previous.t),speed),
        next===b?speed:slope(speed,(right[key][axis]-y)/Math.max(.001,next.t-b.t))];
    });
  }
  return ratio=>{
    if(ratio<=0)return a;
    if(ratio>=1)return b;
    const t=ratio,t2=t*t,t3=t2*t;
    result.t=mix(a.t,b.t,t);
    result.motionSources=(t<.5?a:b).motionSources;
    for(const key of keys)axes.forEach((axis,j)=>{
      const [m,n]=tangents[key][j];
      directions[key][axis]=(2*t3-3*t2+1)*first[key][axis]+(-2*t3+3*t2)*second[key][axis]
        +(t3-2*t2+t)*span*m+(t3-t2)*span*n;
    });
    if(a.walk && b.walk)result.walk={phase:mix(a.walk.phase,b.walk.phase,t),weight:mix(a.walk.weight,b.walk.weight,t),
      riseGround:mix(a.walk.riseGround??0,b.walk.riseGround??0,t),x:mix(a.walk.x,b.walk.x,t),z:mix(a.walk.z,b.walk.z,t)};
    result.seatBlend=mix(a.seatBlend,b.seatBlend,t);
    result.lateralOffset=mix(a.lateralOffset??0,b.lateralOffset??0,t);
    result.forwardOffset=mix(a.forwardOffset??0,b.forwardOffset??0,t);
    result.pelvisHeightScale=Number.isFinite(a.pelvisHeightScale)&&Number.isFinite(b.pelvisHeightScale)
      ?mix(a.pelvisHeightScale,b.pelvisHeightScale,t):(t<.5?a:b).pelvisHeightScale;
    if(Number.isFinite(a.cameraHeading)&&Number.isFinite(b.cameraHeading)){
      const turn=b.cameraHeading-a.cameraHeading;
      result.cameraHeading=a.cameraHeading+t*Math.atan2(Math.sin(turn),Math.cos(turn));
    } else result.cameraHeading=t<.5?a.cameraHeading:b.cameraHeading;

    result.subjectOpacity=mix(a.subjectOpacity??Number(a.subjectVisible!==false),b.subjectOpacity??Number(b.subjectVisible!==false),t);
    result.subjectVisible=result.subjectOpacity>.001;
    result.subjectVisibilityNote=(t<.5?a:b).subjectVisibilityNote;
    const continuous=span<=.51 && a.subjectVisible!==false && b.subjectVisible!==false;
    result.feedbackIssues=continuous?a.feedbackIssues:[];
    result.highlightRegion=continuous?a.highlightRegion:null;
    result.landmarks=continuous ? measuredBetween(a.landmarks,b.landmarks,t) : [];
    result.playbackLandmarks=continuous?blendPlaybackPoints(a.playbackLandmarks,b.playbackLandmarks,t):[];
    result.playbackWorldLandmarks=continuous?blendPlaybackPoints(a.playbackWorldLandmarks,b.playbackWorldLandmarks,t):[];
    result.sourceLandmarks=result.landmarks;
    result.worldLandmarks=continuous ? measuredBetween(a.worldLandmarks,b.worldLandmarks,t) : [];
    result.avatarDetail=continuous ? blendAvatarDetails(a.avatarDetail,b.avatarDetail,t) : null;
    result.limbPlayback=blendLimbPlayback(a.limbPlayback,b.limbPlayback,t);
    result.legEvidence=continuous?blendLegEvidence(a.legEvidence,b.legEvidence,t):null;
    result.faceObservation=continuous?betweenFaces(a.faceObservation,b.faceObservation,t,span):null;
    result.facePlayback=continuous?betweenFaces(a.facePlayback,b.facePlayback,t,span):null;
    result.faceWeight=continuous?mix(a.faceWeight||0,b.faceWeight||0,t):0;
    result.metricMotionWeight=mix(a.metricMotionWeight??0,b.metricMotionWeight??0,t);
    result.displayPose=chain(directions,result.seatBlend,result.metricMotionWeight);
    if([a.motionStatus,b.motionStatus].some(s=>s?.includes('参考'))){
      result.motionStatus='关键点不足 · '+(result.seatBlend>=.5?'参考坐姿':'参考站姿');
    }
    return result;
  };
}
