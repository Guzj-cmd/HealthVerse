const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const mix=(a,b,t)=>a+(b-a)*t;
const finite=Number.isFinite;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const point=p=>p&&[p.x,p.y,p.z].every(finite);
const smooth=x=>x*x*(3-2*x);

function windowAt(frames,i,width){
  const t=frames[i].t;
  let l=i,r=i;
  while(l>0&&t-frames[l-1].t<=width&&frames[l].t-frames[l-1].t<.5&&frames[l-1].subjectVisible!==false)l--;
  while(r+1<frames.length&&frames[r+1].t-t<=width&&frames[r+1].t-frames[r].t<.5&&frames[r+1].subjectVisible!==false)r++;
  const rows=[];
  for(let j=l;j<=r;j++){
    const left=j>l?frames[j].t-frames[j-1].t:Math.min(width,frames[j+1]?.t-frames[j].t||width);
    const right=j<r?frames[j+1].t-frames[j].t:left;
    rows.push([j,(1-Math.abs(t-frames[j].t)/width)**2*Math.max(.001,(left+right)*.5)]);
  }
  return rows;
}
function weightedMedian(rows){
  rows.sort((a,b)=>a[0]-b[0]);
  const total=rows.reduce((s,p)=>s+p[1],0);
  let sum=0;
  for(const [x,w] of rows){sum+=w;if(sum>=total/2)return x;}
  return null;
}
// Robust local mean suppresses a lone crop switch, while a sustained move is
// present on both sides of its own timestamps. Weights include PTS spacing.
function robustScalar(values,neighbors,cutoff){
  const samples=neighbors.filter(([j])=>finite(values[j])).map(([j,w])=>[values[j],w]);
  if(!samples.length)return null;
  const median=weightedMedian(samples);
  let sum=0,total=0;
  for(const [x,w] of samples){
    const weight=w/Math.max(1,Math.abs(x-median)/cutoff)**2;
    sum+=x*weight;total+=weight;
  }
  return total?sum/total:median;
}
function fillMissing(frames,values,decay,base){
  const measured=values.flatMap((x,i)=>finite(x)?[i]:[]);
  if(!measured.length)return values.map(()=>base);
  let j=0;
  return values.map((x,i)=>{
    if(finite(x))return x;
    while(j<measured.length&&measured[j]<i)j++;
    const l=measured[j-1],r=measured[j],dl=l==null?Infinity:frames[i].t-frames[l].t,dr=r==null?Infinity:frames[r].t-frames[i].t;
    if(l!=null&&r!=null&&dl+dr<=decay*2)return mix(values[l],values[r],dl/(dl+dr));
    const nearest=dl<dr?l:r;
    return !finite(decay)?values[nearest]:mix(values[nearest],base,smooth(clamp(Math.min(dl,dr)/decay,0,1)));
  });
}
// Time-domain 1 Euro filter, following the MediaPipe pose filtering method.
// https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/util/filtering/one_euro_filter.cc
// Offline forward/backward passes avoid delaying the start of an observed turn.
function adaptiveTrack(frames,values,step){
  const out=values.slice();
  let previous=null,position=0,velocity=0;
  for(let i=step>0?0:frames.length-1;i>=0&&i<frames.length;i+=step){
    const raw=values[i],dt=previous===null?0:Math.abs(frames[i].t-frames[previous].t);
    if(!finite(raw)||!dt||dt>.5||frames[i].subjectVisible===false){
      previous=finite(raw)&&frames[i].subjectVisible!==false?i:null;position=raw;velocity=0;continue;
    }
    const alpha=hz=>(2*Math.PI*dt*hz)/(1+2*Math.PI*dt*hz);
    velocity+=alpha(1)*((raw-values[previous])/dt-velocity);
    position+=alpha(1.15+.85*Math.abs(velocity))*(raw-position);
    out[i]=position;previous=i;
  }
  return out;
}
function smoothRoot(frames){
  const windows=frames.map((f,i)=>windowAt(frames,i,.25+.11*(f.seatBlend||0)));
  for(const [key,threshold,base] of [['lateralOffset',.095,0],['forwardOffset',.075,0],['pelvisHeightScale',.075,1],['cameraHeading',.36,null]]){
    let prev;
    let values=frames.map(f=>{
      let x=f[key];if(!finite(x))return null;
      if(key==='forwardOffset'&&!f.worldLandmarks?.length)return null;
      if(key==='cameraHeading'){
        if(finite(prev))x=prev+Math.atan2(Math.sin(x-prev),Math.cos(x-prev));
        prev=x;
      }
      return x;
    });
    if(base!==null)values=fillMissing(frames,values,key==='pelvisHeightScale'?.7:Infinity,base);
    let filtered=windows.map(w=>robustScalar(values,w,threshold));
    // The local median can switch between two depth modes at the middle
    // timestamp. A planted pelvis cannot move a chair width in 40 ms.
    const angular=key==='cameraHeading';
    const speed=i=>angular ? 3.7 : key==='pelvisHeightScale' ? 1.6 : mix(2.7,.30,frames[i].seatBlend||0);
    const passes=[1,-1].map(step=>{
      const track=filtered.slice(),start=step===1?1:frames.length-2,end=step===1?frames.length:-1;
      for(let i=start;i!==end;i+=step){
        const a=track[i-step],b=track[i];if(!finite(a)||!finite(b))continue;
        const limit=speed(i)*Math.abs(frames[i].t-frames[i-step].t);
        const delta=angular?Math.atan2(Math.sin(b-a),Math.cos(b-a)):b-a;
        track[i]=a+clamp(delta,-limit,limit);
      }
      return track;
    });
    filtered=filtered.map((v,i)=>{
      if(!finite(v))return v;
      const a=passes[0][i],b=passes[1][i];
      return angular?a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*.5:(a+b)/2;
    });
    const forward=adaptiveTrack(frames,filtered,1),backward=adaptiveTrack(frames,filtered,-1);
    frames.forEach((f,i)=>{f[key]=finite(filtered[i])?(forward[i]+backward[i])*.5:base;});
  }
}
function trackedPoints(frames,windows,key){
  // All coordinates in each row originate in the same archive. These display
  // arrays never replace or mutate the raw per-frame detection evidence.
  return windows.map((rows,i)=>{
    let any=false;
    const result=Array.from({length:33},(_,joint)=>{
      const entries=[];
      for(const [j,w] of rows){
        const p=frames[j][key]?.[joint],v=frames[j].landmarks?.[joint]?.visibility;
        if(point(p)&&finite(v))entries.push({p,j,w,v:clamp(v,0,1)});
      }
      if(!entries.length)return null;
      const near=entries.reduce((a,b)=>Math.abs(frames[i].t-frames[a.j].t)<Math.abs(frames[i].t-frames[b.j].t)?a:b);
      const dt=Math.abs(frames[i].t-frames[near.j].t);
      const candidates=entries.map(a=>({...a,trust:a.w*(.08+.92*a.v*a.v)}));
      const median={};
      for(const axis of ['x','y','z'])median[axis]=weightedMedian(candidates.map(e=>[e.p[axis],e.trust]));
      const radius= key==='worldLandmarks'?.14:.11;
      const out={x:0,y:0,z:0,visibility:0};let sum=0,visWeight=0;
      for(const {p,w,v,trust} of candidates){
        const weight=trust/Math.max(1,distance(p,median)/radius)**2;
        for(const axis of ['x','y','z'])out[axis]+=p[axis]*weight;
        sum+=weight;out.visibility+=v*w;visWeight+=w;
      }
      if(sum<=0||visWeight<=0)return null;
      for(const axis of ['x','y','z'])out[axis]/=sum;
      out.visibility=out.visibility/visWeight*(1-smooth(clamp(dt/.16,0,1)));
      any=true;return out;
    });
    return any?result:[];
  });
}
// A foot cannot alternate between planted and raised each time a knee passes
// the detector's visibility threshold. Preserve sustained measured elevations.
function smoothLegs(frames){
  const rows=frames.map((_,i)=>windowAt(frames,i,.24)),original=frames.map(f=>f.legEvidence||[]);
  for(let side=0;side<2;side++){
    // Releasing the floor needs repeated, in-frame elevation evidence. A
    // detector frequently invents a folded knee for one frame behind a chair.
    const highKnee=frames.map(f=>{
      const h=23+side,k=25+side,p=f.landmarks,w=f.worldLandmarks;
      const inside=q=>point(q)&&q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1&&q.visibility>.60;
      return inside(p?.[h])&&inside(p?.[k])&&point(w?.[h])&&point(w?.[k])&&
        p[h].y-p[k].y>.018&& w[h].y-w[k].y>.035;
    });
    const elevated=frames.map((f,i)=>{
      let seconds=0;
      for(const step of [-1,1])for(let j=step<0?i:i+1;j>=0&&j<frames.length;j+=step){
        if(Math.abs(f.t-frames[j].t)>.30)break;
        if(highKnee[j])seconds+=Math.min(.10,(frames[j+1]?.t??frames[j].t+.04)-frames[j].t);
      }
      return smooth(clamp((seconds-.055)/.16,0,1));
    });
    const legs=rows.map((window,frameIndex)=>{
      const leg={ankleSeparation:0},mass=window.reduce((s,p)=>s+p[1],0);
      for(const [j,w] of window)leg.ankleSeparation+=w*(original[j][side]?.ankleSeparation||0)/mass;
      for(const key of ['upper','lower','toe']){
        const pool=window.flatMap(([j,w])=>{
          const part=original[j][side]?.[key];
          return part?.weight>.005?[{part,w}]:[];
        });
        if(!pool.length){leg[key]=null;continue;}
        const center=[0,1,2].map(k=>weightedMedian(pool.map(({part,w})=>[part.xyz[k],w*part.weight])));
        const xyz=[0,0,0];let confidence=0;
        for(const {part,w} of pool){
          const gap=Math.hypot(...part.xyz.map((x,k)=>x-center[k]));
          const coherent=1/Math.max(1,gap/.68)**2;
          confidence+=part.weight*w*coherent;
          for(let k=0;k<3;k++)xyz[k]+=part.xyz[k]*part.weight*w*coherent;
        }
        const norm=Math.hypot(...xyz);leg[key]=norm>1e-8?{xyz:xyz.map(x=>x/norm),weight:confidence/mass}:null;
      }
      if(leg.upper && leg.upper.xyz[1]>0 && frames[frameIndex].seatBlend>.65){
        const corroboration=mix(1,.25+.75*elevated[frameIndex],smooth(clamp(leg.upper.xyz[1]/.25,0,1)));
        leg.upper.weight*=corroboration;
        if(leg.lower)leg.lower.weight*=corroboration;
      }
      return leg;
    });
    for(const key of ['upper','lower','toe']){
      const weights=legs.map(leg=>leg[key]?.weight||0);
      for(const step of [1,-1]){
        const start=step===1?1:legs.length-2,end=step===1?legs.length:-1;
        for(let i=start;i!==end;i+=step){
          const dt=Math.abs(frames[i].t-frames[i-step].t);
          weights[i]=Math.min(weights[i],weights[i-step]+dt*3.1);
        }
      }
      for(let i=0;i<legs.length;i++)if(legs[i][key])legs[i][key].weight=weights[i];
      // Limit orientation slew in both directions to keep random access and
      // slow playback equivalent. Long evidence gaps reset this constraint.
      const smoothed=[1,-1].map(step=>{
        const result=legs.map(l=>l[key]?.xyz);
        const start=step===1?1:legs.length-2,end=step===1?legs.length:-1;
        for(let i=start;i!==end;i+=step){
          const a=result[i-step],b=result[i];if(!a||!b)continue;
          const dt=Math.abs(frames[i].t-frames[i-step].t),angle=Math.acos(clamp(a.reduce((s,x,k)=>s+x*b[k],0),-1,1));
          const limit=dt*(key==='toe'?5.5:4.3);
          if(angle<=limit)continue;
          const v=a.map((x,k)=>mix(x,b[k],limit/angle)),len=Math.hypot(...v);
          if(len>.02)result[i]=v.map(x=>x/len);
        }
        return result;
      });
      for(let i=0;i<legs.length;i++){
        const part=legs[i][key];if(!part)continue;
        const v=smoothed[0][i].map((x,k)=>x+smoothed[1][i][k]),len=Math.hypot(...v);
        if(len>.1)part.xyz=v.map(x=>x/len);
      }
    }
    frames.forEach((f,i)=>{f.legEvidence??=[null,null];f.legEvidence[side]=legs[i].upper?legs[i]:null;});
  }
}
export function prepareMotionContinuity(frames){
  let start=0;
  for(let i=0;i<=frames.length;i++){
    if(i<frames.length && frames[i].subjectVisible!==false && (i===start||frames[i].t-frames[i-1].t<.5))continue;
    const run=frames.slice(start,i);
    if(run.length){
      smoothRoot(run);
      smoothLegs(run);
      const windows=run.map((_,j)=>windowAt(run,j,.155));
      const image=trackedPoints(run,windows,'landmarks'),metric=trackedPoints(run,windows,'worldLandmarks');
      run.forEach((f,j)=>{f.playbackLandmarks=image[j];f.playbackWorldLandmarks=metric[j];});
    }
    if(i<frames.length&&frames[i].subjectVisible===false){
      frames[i].playbackLandmarks=[];frames[i].playbackWorldLandmarks=[];start=i+1;
    }else start=i;
  }
  return frames;
}
export function blendPlaybackPoints(a,b,t){
  if(!a?.length&&!b?.length)return [];
  return Array.from({length:33},(_,i)=>{
    const p=a?.[i],q=b?.[i];if(!p&&!q)return null;
    return {x:mix(p?.x??q.x,q?.x??p.x,t),y:mix(p?.y??q.y,q?.y??p.y,t),z:mix(p?.z??q.z,q?.z??p.z,t),
      visibility:mix(p?.visibility||0,q?.visibility||0,t)};
  });
}
