// Use projected observations independently. They are not force or depth measurements.
const point=(p,i)=>p[i]&&(p[i].visibility??1)>=.42&&[p[i].x,p[i].y].every(v=>v>=0&&v<=1)?[p[i].x,p[i].y]:null;
const labels={screen:'屏幕',book:'书本',phone:'手机'};
const near=(list,type)=>list.filter(o=>o.type===type&&o.hits>=2&&o.score>=.35);
const logAngle=(dx,dy)=>Math.round(Math.atan2(dx,dy)*180/Math.PI);
export function dimensions(p,a,objects,w,h){
  const dist=(u,v)=>Math.hypot((u[0]-v[0])*w,(u[1]-v[1])*h);
  const eye=a.eyes,head=a.head,shoulder=a.shoulders,hip=a.hips;
  const left=point(p,11),right=point(p,12);
  const span=left&&right&&dist(left,right);
  const torso=shoulder&&hip&&dist(shoulder,hip);
  // Depth from the shoulders disambiguates a side view from a tilted shoulder line.
  const depth=Math.abs((p[11]?.z??0)-(p[12]?.z??0))*w;
  const profile=!!(shoulder&&((torso&&span!=null&&span<torso*.46)||(left&&right&&depth>span)));
  const earId=(p[7]?.visibility??0)>(p[8]?.visibility??0)?7:8;
  const ear=point(p,earId),eyeSide=point(p,earId===7?2:5),nose=point(p,0);
  const facePitch=profile&&ear&&eyeSide&&nose&&Math.abs(nose[0]-ear[0])*w>20
    ? logAngle((nose[1]-ear[1])*h,Math.abs(nose[0]-ear[0])*w):null;
  const shoulderTilt=span>w*.08&&!profile?logAngle(Math.abs(left[1]-right[1])*h,Math.abs(left[0]-right[0])*w):null;
  const tilt=torso>h*.05?logAngle(Math.abs(shoulder[0]-hip[0])*w,(hip[1]-shoulder[1])*h):null;
  const headShift=head&&shoulder?Math.round(Math.abs(head[0]-shoulder[0])*w):null;
  const elbows=[13,14].map(i=>point(p,i)),hands=[15,16].map(i=>point(p,i));
  const arm=hands.map((v,i)=>v&&elbows[i]?{from:elbows[i],to:v,i}:null).filter(Boolean)
    .sort((u,v)=>dist(v.from,v.to)-dist(u.from,u.to))[0];
  const desks=near(objects,'table'),edge=desks.length===1?desks[0].box:null;
  const foot=[29,30].filter(i=>point(p,i)&&point(p,i+2));
  const footGap=foot.length===2?Math.round(Math.abs(p[29].y-p[30].y)*h):null;
  const targets=[];
  if(eye)for(const type of Object.keys(labels)){
    const found=near(objects,type);
    if(found.length!==1)continue;
    const obj=found[0],center=[obj.center.x,obj.center.y];
    if(!center.every(v=>v>=0&&v<=1))continue;
    const pixels=Math.round(dist(eye,center));
    targets.push({id:obj.id,type,name:obj.sourceLabel==='laptop'?'笔记本':labels[type],pixels,point:center,
      size:Math.hypot(obj.box.width*w,obj.box.height*h)});
  }
  const target=targets[0];
  // A side projection can show a combined forward and downward shift, not spinal curvature.
  const facing=ear&&nose?Math.sign(nose[0]-ear[0]):0;
  const side=profile&&ear&&nose&&shoulder&&hip&&torso>h*.13&&Math.abs(nose[0]-ear[0])*w>12;
  const headForward=side&&facing*(ear[0]-shoulder[0])*w/torso;
  const rounding=!!(side&&headForward>.25&&(shoulder[1]-ear[1])*h/torso<.36&&
    (shoulder[0]-hip[0])*w*facing/torso>.14&&tilt<58);
  const values={
    back:rounding?'头部前移、肩髋前倾且头肩高度差缩小':side?'暂未同时看到头肩与躯干的弓背迹象':'侧拍需看清耳、肩、髋，正拍可校准驼背样本',
    head:headShift===null?'头或肩未入镜':'头肩水平差 '+headShift+' px'+(facePitch!=null?' · 耳鼻连线 '+facePitch+'°':''),
    shoulders:shoulderTilt===null?'侧拍或单肩，暂不比较高低':'肩线倾斜 '+shoulderTilt+'°',
    trunk:tilt===null?'需看清肩和髋':'肩髋连线偏离竖直 '+tilt+'°',
    arm:arm?(arm.i?'右':'左')+'腕比肘'+(arm.to[1]<arm.from[1]?'高 ':'低 ')+Math.round(Math.abs(arm.to[1]-arm.from[1])*h)+' px':'需同时看到肘和手腕',
    feet:footGap!=null?'两脚跟高度差 '+footGap+' px，着地情况需自查':foot.length?'仅一侧脚部可见':'脚跟或前脚掌未看清',
    distance:targets.length?targets.map(t=>'眼睛到'+t.name+'框中心 '+t.pixels+' px').join(' · ')+'（画面间距，非实际距离）':'等待眼睛与单个目标稳定入镜',
    support:edge&&arm?'手肘与桌面框上沿相差 '+Math.round(Math.abs(arm.from[1]-edge.y)*h)+' px，支撑需自查':'腰背、手臂是否受力需自行确认'
  };
  return {values,rounding,profile,facePitch,tilt,shoulderTilt,arm,target,headShift,torso,foot:foot.map(i=>point(p,i)),
    shoulderSpan:span,headHeight:head&&shoulder?(shoulder[1]-head[1])*h:null};
}

export class Observations{
  reset(){
    this.headWindow=[];this.lookingDown=false;this.baseline=null;this.last=null;this.unchanged=0;this.reference=null;
  }
  constructor(){this.reset();}
  read(m,time){
    const delta=this.last==null?0:time-this.last;
    if(delta<0||delta>1.5)this.reset();
    this.last=time;
    const {target:t,tilt,headShift,torso}=m;
    const ratio=torso&&headShift!=null?headShift/torso:null;
    const scale=m.headOnly?m.shoulderSpan:torso;
    const angle=m.headOnly?m.shoulderTilt:tilt;
    const motion=angle!=null&&scale&&headShift!=null?
      {angle,shift:headShift/scale,height:m.headOnly?m.headHeight/scale:0,headOnly:m.headOnly}:null;
    const ref=this.reference;
    if(!motion||!ref||ref.headOnly!==motion.headOnly||Math.abs(ref.angle-motion.angle)>7||
        Math.abs(ref.shift-motion.shift)>.13||Math.abs(ref.height-motion.height)>.13){
      this.reference=motion;
      this.unchanged=0;
    }else this.unchanged+=delta;
    let approach=false;
    // Reset on target change, zoom or framing change. Compare with the first stable second.
    const b=this.baseline;
    if(!t||!t.id||!t.size||!b||t.id!==b.id||Math.abs(t.size/b.size-1)>.18||
       Math.hypot(t.point[0]-b.point[0],t.point[1]-b.point[1])>.07){
      this.baseline=t?{...t,start:time,count:1}:null;
    }else if(time-b.start<1){
      b.pixels+=(t.pixels-b.pixels)/++b.count;
    }else if(b.count>=3&&b.pixels>50){
      const percent=Math.round((t.pixels/b.pixels-1)*100);
      m.values.distance+=' · 较开始时'+(percent===0?'相近':(percent<0?'缩短 ':'增加 ')+Math.abs(percent)+'%');
      approach=percent<=-22;
    }
    m.values.time=(m.headOnly?'头肩':'头肩与躯干')+'变化较小 '+Math.floor(this.unchanged)+' 秒';
    // Visual cues with hysteresis, not clinical cutoffs or a measure of cervical flexion.
    if(m.facePitch==null)this.headWindow=[];
    else this.headWindow.push([time,m.facePitch]);
    this.headWindow=this.headWindow.filter(([stamp])=>time-stamp<.7);
    const pitch=this.headWindow.reduce((s,v)=>s+v[1],0)/this.headWindow.length;
    this.lookingDown=pitch>=(this.lookingDown?18:24);
    if(this.unchanged>=1800)return 'STILL';
    if(m.rounding)return 'HUNCH';
    if(approach||m.calibratedNear)return 'NEAR';
    if(this.lookingDown)return 'DOWN';
    if(m.shoulderTilt!=null&&m.shoulderTilt>=13)return 'SHOULDER';
    if(m.profile&&ratio>.42&&tilt<15)return 'HEAD';
    return null;
  }
}
