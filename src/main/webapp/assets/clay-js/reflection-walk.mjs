import {stride} from './reflection-stride.mjs?v=reference3';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=(n,a,b)=>{const x=clamp((n-a)/(b-a),0,1);return x*x*(3-2*x);};
function pelvisX(f){
  const p=f.landmarks;
  if(!p || ![23,24].every(i=>p[i]?.visibility>.60 && Number.isFinite(p[i].x)))return null;
  return (p[23].x+p[24].x)/2;
}
export function prepareWalking(frames){
  // A clipped detector box may persist unchanged for several frames after the
  // last visible hip. Continue an observed outward velocity through that tail.
  let end=frames.length-1;
  while(end>=0 && pelvisX(frames[end])===null)end--;
  if(end>0 && end<frames.length-1){
    const last=frames[end],x=pelvisX(last);
    let begin=end;
    while(begin>0&&last.t-frames[begin-1].t<.52)begin--;
    while(begin<end && pelvisX(frames[begin])===null)begin++;
    const elapsed=last.t-frames[begin].t;
    const vx=elapsed>.16?(x-pelvisX(frames[begin]))/elapsed:0;
    const outward=x<.16&&vx<-.18?-1:x>.84&&vx>.18?1:0;
    const box=last.personBox;
    if(outward && last.seatBlend<.3 && box && (outward<0?box.x<.025:box.x+box.width>.975)){
      const speed=outward*clamp(Math.abs(vx)*4.5,.6,2.5);
      for(let i=end+1;i<frames.length;i++){
        const f=frames[i],dt=f.t-last.t;
        if(f.personBox && (outward<0?f.personBox.x>.04:f.personBox.x+f.personBox.width<.96))break;
        const edgeDistance=(outward<0?x:1-x)+.5*box.width;
        const visibility=1-smooth(Math.abs(vx)*dt,Math.max(.015,edgeDistance-.08),edgeDistance+.015);
        f.subjectOpacity=Math.min(f.subjectOpacity??1,visibility);f.subjectVisible=f.subjectOpacity>.001;
        f.lateralOffset=last.lateralOffset+speed*Math.min(.85,dt);
        f.forwardOffset=last.forwardOffset;f.seatBlend=0;f.seatedPreview=false;
        if(f.subjectVisible)f.subjectVisibilityNote='正沿画面边缘走出 · 末段轨迹估计';
      }
    }
  }
  let distance=0;
  for(let i=0;i<frames.length;i++){
    const f=frames[i],prev=frames[i-1];
    let l=i,r=i;
    while(l>0&&f.t-frames[l-1].t<=.22)l--;
    while(r+1<frames.length&&frames[r+1].t-f.t<=.22)r++;
    const dx=frames[r].lateralOffset-frames[l].lateralOffset,dz=frames[r].forwardOffset-frames[l].forwardOffset;
    const length=Math.hypot(dx,dz),speed=length/Math.max(.1,frames[r].t-frames[l].t);
    const weight=(1-smooth(f.seatBlend??1,.08,.4))*smooth(speed,.16,.48);
    if(prev && weight>0)distance+=Math.min(2.6*(f.t-prev.t),Math.hypot(f.lateralOffset-prev.lateralOffset,f.forwardOffset-prev.forwardOffset));
    if(!weight && (f.seatBlend>.6||!f.subjectVisible))distance=0;
    // During a chair rise weight transfers to the feet before the first step.
    // A sustained drop in seat support distinguishes this from a seated leg lift.
    const unloading=(frames[l].seatBlend??1)-(frames[r].seatBlend??1);
    const riseGround=smooth(unloading,.035,.18)*smooth(1-f.seatBlend,.005,.12)*(1-weight);
    f.walk={phase:distance/.94,weight:f.subjectVisible?weight:0,riseGround,x:length?dx/length:0,z:length?dz/length:0};
  }
}
export function strideAt(phase,side){
  const t=((phase%1)+1)%1*stride.length,i=Math.floor(t),a=stride[i],b=stride[(i+1)%stride.length];
  return [0,1,2].map(j=>{const k=j+side*3;return a[k]+(b[k]-a[k])*(t-i);});
}

// The mocap is in model axes. In scene axes a load-bearing foot travels
// backwards relative to the pelvis. Advancing the pelvis then leaves it planted.
export function stanceOffset(phase,side){
  const cycle=((phase-(side ? .80 : .30))%1+1)%1;
  const swing=clamp((cycle-.5)*2,0,1);
  return .94*(.25-cycle+swing*swing*(3-2*swing));
}
