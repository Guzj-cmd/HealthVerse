import {patterns} from './pose-profile.mjs';
import {TemporalEvidenceTracker} from './js/spatial-inference.mjs?v=instances2';

export const threshold=5;
export const names={OBS:'肩髋观测',DOWN:'头部向下',HEAD:'头部偏离肩线',STILL:'长时间保持同一姿势',NEAR:'画面视距缩短',SHOULDER:'双肩高低差明显',SIDE:'躯干偏移',TUP:'躯干中性',TLF:'躯干前倾',TLB:'躯干后倾',TLL:'躯干左倾',TLR:'躯干右倾'};
export const advice={
  DOWN:'如果正在看书，略微低头很自然。脖子发紧时，试着抬高正在看的内容。',
  HEAD:'看看是否在探头看字。试着放大文字，让头颈自然回到肩膀上方。',
  STILL:'换个舒服的姿势，或起身活动一下。',
  NEAR:'画面里眼睛与物品的间距变小了。检查一下是否越看越近，或者机位变了。',
  SHOULDER:'看看有没有一侧肩膀抬高。试着调整手臂支点，也请检查相机是否放平。',
  SIDE:'看看腰背是否放松、重心是否有支撑。侧面拍摄不区分左右倾。',
  TLF:'试试把要看的内容移近，或放大文字，看看能否轻松靠回椅背。',
  TLB:'如果后靠让你够不到桌面，试着把座椅移近。休息时可以自然后靠。',
  TLL:'看看左边有什么。把常用物品移到身前，再试着回到座位中间。',
  TLR:'看看右边有什么。把常用物品移到身前，再试着回到座位中间。'
};
for(const [key,[name,tip]] of Object.entries(patterns)){
  names[key]=name;
  advice[key]=tip;
}
names.BASE='接近舒适坐姿';
names.FRONT='头肩观测';
names.HUNCH='疑似含胸弓背';
advice.HUNCH='头部前移，肩膀也向前靠。检查书本或屏幕位置，试着让背部获得支撑。';
function visible(p){
  return p && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1 && (p.visibility??1)>.35;
}
function center(...pts){
  const good=pts.filter(visible);
  if(!good.length)return null;
  return ['x','y'].map(axis=>good.reduce((sum,p)=>sum+p[axis],0)/good.length);
}
export function anchors(p){
  return {head:center(p[7],p[8])||center(p[0]),eyes:center(p[2],p[5]),
    shoulders:center(p[11],p[12]),hips:center(p[23],p[24])};
}
// Use decoded media time. Wall time would count stalls and pauses as observation.
export class Sequence {
  constructor(delay=()=>threshold){
    this.delay=delay;
    this.tracker=new TemporalEvidenceTracker();
    this.muted=new Set();
    this.reset();
  }
  reset(){
    if(this.tracker.current)this.tracker.close(this.tracker.current.updatedAt);
    this.last=null;this.recovery=null;this.dismissed=null;
  }
  feedback(key){
    const label=this.tracker.current?.label;
    if(!advice[label])return;
    if(key==='mute')this.muted.add(label);
    this.dismissed=key;
  }
  update(time,upper){
    const label=upper?.label;
    if(this.last!=null&&(time<this.last||time-this.last>1.5))this.reset();
    const prev=this.tracker.current;
    const changed=prev?.label!==label;
    const delta=label&&this.last!=null?time-this.last:0;
    if(changed){
      const duration=prev?(prev.updatedAt-prev.startedAt)/1000:0;
      this.recovery=(label==='BASE'||label==='TUP'||(label==='OBS'&&['DOWN','HEAD'].includes(prev?.label)))&&prev&&advice[prev.label]&&duration>=.55&&!this.dismissed&&!this.muted.has(prev.label)
        ?{name:names[prev.label],alert:duration>=this.delay(prev.label),until:time+3}:null;
      this.dismissed=null;
    }
    if(!label)this.reset();
    else this.last=time;
    const snapshot=label?this.tracker.update(label,upper.confidence,time*1000):this.tracker.snapshot();
    const issue=advice[snapshot.current?.label]?snapshot.current.label:null;
    const elapsed=issue?snapshot.current.durationMs/1000:0;
    const dismissed=this.muted.has(issue)?'mute':this.dismissed;
    const recovery=this.recovery&&time<this.recovery.until?this.recovery:null;
    const delay=this.delay(issue);
    return {delay,delta,snapshot,issue,elapsed,dismissed,recovery,alert:!!issue&&!dismissed&&elapsed>=delay};
  }
}
