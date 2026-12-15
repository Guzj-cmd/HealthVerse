// Unitless image features for one seated person facing the same camera.
// These compare examples, not spinal curvature or physical distance.
export const patterns = {
  REACH: ['头部前伸','看看是否在向前探头，试试把字放大。'],
  ROUND: ['圆肩','留意双肩是否向前收，试着放松肩膀。'],
  SLUMP: ['驼背弓腰','看看是否离桌面越来越近，可以调整书本位置。'],
  LEAN: ['侧身歪坐','看看重心是否偏向一侧，换个舒服的支点。'],
  OTHER: ['自选姿势','对照刚才的动作，试着回到自己舒服的位置。']
};
export const goals = {
  relax: ['放松肩颈和腰背','优先提醒头颈、肩背的变化，回顾常见动作。',5],
  habit: ['养成良好的坐姿习惯','关注持续偏离和调整后的回归，积累每天的进步。',5],
  focus: ['保持舒适和专注','等动作持续 12 秒再提醒，回顾专注和休息时间。',12],
  explore: ['我想先体验一下','先看简短提示，随时可以回来校准坐姿。',8]
};
export function delayFor(config, label){
  if (config.delay != null) return config.delay;
  if (config.goal === 'relax' && ['NEAR','STILL'].includes(label)) return 9;
  return goals[config.goal]?.[2] ?? 5;
}
export function features(points,w,h){
  if(!w||!h||![0,2,5,11,12].every(i=>{
    const p=points?.[i];
    return p && p.x>.01 && p.x<.99 && p.y>.01 && p.y<.99 && (p.visibility??1)>.52;
  }))return null;
  const [n,l,r,a,b]=[0,2,5,11,12].map(i=>points[i]);
  const span=Math.hypot(a.x-b.x,(a.y-b.y)*h/w);
  const eyes=Math.abs(l.x-r.x);
  if(span<.085 || eyes<.012 || eyes/span<.065 || eyes/span>.38 ||
     Math.abs(n.x-(l.x+r.x)/2)>eyes*.56)return null;
  const ratio=h/w/span;
  const values=[
    ((l.y+r.y)-(a.y+b.y))*.5*ratio,
    ((l.x+r.x)-(a.x+b.x))*.5/span,
    (a.y-b.y)*ratio,
    eyes/span,
    (n.y-(l.y+r.y)*.5)*ratio,
    (l.y-r.y)*ratio
  ];
  return {values,span,aspect:w/h};
}
const widths=[.105,.12,.13,.036,.048,.044];
export const distance=(a,b)=>Math.hypot(...a.values.map((v,i)=>(v-b.values[i])/widths[i]));
export function compatible(a,b){
  return Math.abs(a.aspect-b.aspect)<.1 && Math.abs(Math.log(a.span/b.span))<.32;
}
export function validFeature(f){
  return f?.values?.length===6 && Array.isArray(f.values) && f.values.every(Number.isFinite)
    && Number.isFinite(f.span)&&f.span>0&&Number.isFinite(f.aspect)&&f.aspect>0;
}
function median(list){
  const a=list.sort((a,b)=>a-b);
  return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
}
export function representative(samples){
  if(samples.length<6)return null;
  const f={values:widths.map((_,i)=>median(samples.map(s=>s.values[i]))),
    span:median(samples.map(s=>s.span)),aspect:samples[0].aspect};
  if(samples.filter(s=>compatible(s,f)&&distance(s,f)<.73).length<samples.length*.75)return null;
  return f;
}
export function checkExample(base,examples,f){
  if(!f)return '画面不够稳定，请保持自然坐姿再试一次。';
  if(!base)return '';
  if(!compatible(base,f))return '画面比例或位置变化较大，请回到原来的机位。';
  if(distance(base,f)<1.05)return '和舒适坐姿太接近，换一个更容易看清的动作试试。';
  if(examples.some(e=>distance(e,f)<.72))return '这个动作与已记录的样本相似，可以换一个或直接试用。';
  return '';
}
export function compare(profile,f,level=5){
  if(!profile||!f)return null;
  if(!compatible(profile.base,f))return 'MOVED';
  const bases=[profile.base,...(profile.more||[])];
  const d=Math.min(...bases.map(b=>distance(b,f)));
  if(d<.55)return 'BASE';
  let best=Infinity,match=null;
  for(const e of profile.examples){
    const gap=distance(e,f), separation=Math.min(...bases.map(b=>distance(b,e)));
    if(gap<best && gap<.85+level*.10 && gap<d*(.55+.065*level) && d>separation*(.8-.04*level)){
      match=e.label;best=gap;
    }
  }
  return match;
}

// Count distinct, consecutive decoded frames. Never finish from a timer alone.
export class Capture {
  constructor(){this.reset();}
  reset(){this.start=null;this.last=null;this.frames=[];}
  feed(time,f){
    if(!f || (this.last!=null && (time<this.last || time-this.last>.75)))this.reset();
    if(!f)return {remaining:3};
    if(this.last!==time){
      this.frames.push(f);
      this.last=time;
      this.start??=time;
    }
    const elapsed=time-this.start;
    if(elapsed<3)return {remaining:Math.ceil(3-elapsed)};
    return {done:true,sample:representative(this.frames)};
  }
}
