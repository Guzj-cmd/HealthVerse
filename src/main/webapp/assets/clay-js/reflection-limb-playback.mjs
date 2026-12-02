const clamp=v=>Math.min(1,Math.max(0,v));
const ramp=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]??0;
const visibility=(p)=>p&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1?p.visibility??0:0;

function part(frame,side,leg){
  const ids=leg?[23+side,25+side,27+side]:[11+side,13+side,15+side];
  const points=ids.map(id=>frame.landmarks?.[id]),q=points.map(visibility);
  const box=frame.personBox;
  if(leg && box){
    // A pose detector can predict knees through a chair below a torso-only
    // person box. Those estimates cannot establish visible movement.
    for(let j=1;j<3;j++)if(points[j]&&(points[j].y>box.y+box.height+.035 ||
      points[j].x<box.x-.035 || points[j].x>box.x+box.width+.035))q[j]=0;
  }
  const pixel=frame.limbPixels;
  return {quality:Math.min(...q),upper:Math.min(q[0],q[1]),end:q[2],
    motion:pixel==null?null:Math.max(...ids.slice(1).map(id=>pixel[id]??0)),
    wrist:points[2],shoulder:points[0]};
}
function buildChannel(frames,side,leg){
  const data=frames.map(f=>part(f,side,leg));
  return frames.map((f,i)=>{
    if(f.subjectVisible===false)return {visible:0,upper:0,move:0};
    let l=i,r=i;
    while(l>0&&f.t-frames[l-1].t<.32&&frames[l-1].subjectVisible!==false)l--;
    while(r+1<frames.length&&frames[r+1].t-f.t<.32&&frames[r+1].subjectVisible!==false)r++;
    let mass=0,credible=0,upper=0,activity=0,pixelMass=0;
    for(let j=l;j<=r;j++){
      const d=data[j],w=1-Math.abs(f.t-frames[j].t)/.33;
      mass+=w;credible+=w*ramp(d.quality,leg ? .65 : .52,leg ? .88 : .79);
      upper+=w*ramp(d.upper,leg ? .65 : .55,.86);
      if(d.motion!=null){activity+=w*d.motion;pixelMass+=w;}
    }
    const visible=ramp(credible/mass,.16,.60),proximal=ramp(upper/mass,.24,.68);
    // Legacy archives have no patch comparisons. Require repeated high visibility
    // and a displacement across the interval, not one prediction in depth.
    const first=data[l],last=data[r];
    const shift=first.end>.65&&last.end>.65?Math.hypot(
      first.wrist.x-last.wrist.x,first.wrist.y-last.wrist.y):0;
    const move=pixelMass?ramp(activity/pixelMass,.045,.30):ramp(shift,.017,.08);
    // A knee that has risen into view may then stay still. Keep its observed
    // elevation while it remains visible, even if the ankle is behind a chair.
    let raised=0;
    if(leg && proximal){
      let sum=0,total=0,recentMotion=0;
      for(let j=l;j<=r;j++){
        const p=frames[j].landmarks,hip=p?.[23+side],knee=p?.[25+side],shoulder=p?.[11+side];
        const weight=1-Math.abs(f.t-frames[j].t)/.33;
        total+=weight;
        if(data[j].upper<.75||!shoulder)continue;
        const scale=Math.max(.08,Math.abs(shoulder.y-hip.y));
        sum+=weight*ramp((hip.y-knee.y)/scale,.14,.43);
      }
      for(let j=i;j>=0&&frames[j].subjectVisible!==false&&f.t-frames[j].t<.65;j--){
        const pixels=frames[j].limbPixels;
        if(pixels?.body>7)recentMotion=Math.max(recentMotion,pixels[25+side]||0);
      }
      raised=proximal*ramp(sum/total,.12,.67)*ramp(recentMotion,.10,.48);
    }
    return {visible,upper:proximal,move,raised};
  });
}

function bodyActivity(frames){
  // Constrain only spans with actual, quiet source pixels. Unmeasured spans
  // and shot changes never qualify as evidence that the trunk was stationary.
  return frames.map((f,i)=>{
    let sum=0,n=0;
    for(let j=i;j>=0&&f.t-frames[j].t<.26;j--){
      const v=frames[j].limbPixels?.body;if(Number.isFinite(v)){sum+=v;n++;}
    }
    return n?sum/n:null;
  });
}
function stabilizeSeat(frames,activity,evidence){
  for(let i=0;i<frames.length;){
    const quiet=j=>activity[j]!=null&&activity[j]<4.5&&frames[j].seatBlend>.98&&frames[j].subjectVisible!==false;
    if(!quiet(i)){i++;continue;}
    let end=i+1;while(end<frames.length&&quiet(end)&&frames[end].t-frames[end-1].t<.55)end++;
    if(frames[end-1].t-frames[i].t>.55){
      const run=frames.slice(i,end),x=median(run.map(f=>f.lateralOffset)),z=median(run.map(f=>f.forwardOffset));
      const usable=run.filter(f=>f.worldLandmarks?.length===33&&f.landmarks?.[11]?.visibility>.7&&f.landmarks?.[12]?.visibility>.7);
      const ref=usable[Math.floor(usable.length/2)];
      for(let j=i;j<end;j++){
        const weight=Math.min(i<5?1:ramp(frames[j].t-frames[i].t,0,.24),ramp(frames[end-1].t-frames[j].t,0,.24));
        frames[j].lateralOffset+=(x-frames[j].lateralOffset)*weight;
        frames[j].forwardOffset+=(z-frames[j].forwardOffset)*weight;
        evidence[j].chestRef=ref?.displayPose;evidence[j].still=weight;
      }
    }
    i=end;
  }
}
function steadyHands(frames,ch,side,activity){
  for(let i=0;i<frames.length;){
    const qualifies=j=>frames[j].subjectVisible!==false && frames[j].seatBlend>.92 && ch[j].move<.33 && (activity[j]==null || activity[j]<6.5);
    if(!qualifies(i)){i++;continue;}
    let end=i+1;
    while(end<frames.length&&qualifies(end)&&frames[end].t-frames[end-1].t<.55)end++;
    if(frames[end-1].t-frames[i].t>=.48){
      const samples=[];
      for(let j=i;j<end;j++){
        const pts=frames[j].landmarks,wr=pts?.[15+side],sh=pts?.[11+side];
        if(visibility(wr)>.72&&visibility(sh)>.7&&frames[j].worldLandmarks?.length===33)
          samples.push({j,x:wr.x-sh.x,y:wr.y-sh.y});
      }
      // Pick the real source observation nearest the middle of the sustained
      // wrist position. A raised, stationary arm stays raised.
      const x=median(samples.map(s=>s.x)),y=median(samples.map(s=>s.y));
      const ref=samples.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
      const scores={};let n=0;
      for(let j=i;j<end;j++){
        const h=frames[j].avatarDetail?.contacts?.[side];if(!h)continue;
        for(const [k,v] of Object.entries(h))scores[k]=(scores[k]||0)+v;
        n++;
      }
      const support=Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,v/Math.max(1,n)]).filter(([,v])=>v>.16));
      for(let j=i;j<end;j++){
        const age=frames[j].t-frames[i].t,remain=frames[end-1].t-frames[j].t;
        ch[j].hold=Math.min(i===0?1:ramp(age,0,.20),end===frames.length?1:ramp(remain,0,.20));
        ch[j].reference=ref==null?null:frames[ref.j].t;
        ch[j].support=support;
      }
    }
    i=end;
  }
}
export function prepareLimbPlayback(frames){
  const evidence=frames.map(()=>({arms:[],legs:[]}));
  const activity=bodyActivity(frames);
  stabilizeSeat(frames,activity,evidence);
  for(let i=0;i<2;i++){
    const arm=buildChannel(frames,i,false),leg=buildChannel(frames,i,true);
    steadyHands(frames,arm,i,activity);
    const byTime=new Map(frames.map(f=>[f.t,f]));
    frames.forEach((f,j)=>{
      const ref=byTime.get(arm[j].reference);
      if(ref)arm[j].sample={sourceLandmarks:ref.playbackLandmarks,sourceWorldLandmarks:ref.playbackWorldLandmarks,sourceAspect:ref.aspect};
      evidence[j].arms.push(arm[j]);evidence[j].legs.push(leg[j]);
    });
  }
  frames.forEach((f,i)=>{f.limbPlayback=evidence[i];});
}
export function blendLimbPlayback(a,b,t){
  if(!a||!b)return a||b;
  const channel=(x,y)=>({...((t<.5)?x:y),...Object.fromEntries(['upper','visible','move','hold','raised'].map(k=>[k,(x[k]??0)*(1-t)+(y[k]??0)*t]))});
  return {chestRef:(t<.5?a:b).chestRef,still:(a.still||0)*(1-t)+(b.still||0)*t,arms:a.arms.map((x,i)=>channel(x,b.arms[i])),legs:a.legs.map((x,i)=>channel(x,b.legs[i]))};
}

