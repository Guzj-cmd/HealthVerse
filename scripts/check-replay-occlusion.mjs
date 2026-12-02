import {readFile} from 'node:fs/promises';
import {addMotionTrack} from '../src/main/webapp/assets/js/reflection-motion.mjs';
import {reflectionShots} from '../src/main/webapp/assets/js/reflection-shots.mjs';
import {seatCue} from '../src/main/webapp/assets/js/reflection-subject.mjs';

const input=process.argv[2];
if(!input)throw Error('请传入一个视频的逐帧 JSON 归档路径');
const data=JSON.parse(await readFile(input,'utf8'));
const frames=Array.isArray(data)?data:(data.frames||data.fs);
if(!Array.isArray(frames)||frames.length<3)throw Error('归档中至少需要三个按时间排序的视频帧');
if(frames.some((f,i)=>!Number.isFinite(f.t)||(i&&f.t<=frames[i-1].t)))throw Error('源时间戳缺失或乱序');
const checks=[];
function vector(frame,from,to){
  const a=frame.displayPose[from],b=frame.displayPose[to];
  const v=[b.x-a.x,b.y-a.y,.65*(b.z-a.z)],length=Math.hypot(...v);
  return v.map(x=>x/length);
}
for(const shot of reflectionShots(frames)){
  for(const f of shot)f.seatedPreview=seatCue(f);
  addMotionTrack(shot);
  for(const [side,from,to,channel] of [
    ['左前臂',13,15,'forearm0'],['右前臂',14,16,'forearm1'],['左小腿',25,27,'shin0'],['右小腿',26,28,'shin1']]){
    const seen=f=>f?.motionSources?.[channel]==='画面观测';
    for(let i=1;i<shot.length-2;i++){
      if(!seen(shot[i-1])||!seen(shot[i]))continue;
      let end=i;
      while(end<shot.length&&shot[end].t-shot[i].t<.20&&seen(shot[end]))end++;
      if(end-i<2||!seen(shot[end])||shot[end].t-shot[i].t<.19||shot[end].t-shot[i].t>.35)continue;
      const segment=structuredClone(shot.slice(Math.max(0,i-2),Math.min(shot.length,end+2)));
      const offset=Math.min(2,i);
      for(const f of segment.slice(offset,offset+end-i))
        for(const points of [f.landmarks,f.worldLandmarks])if(points?.[to])points[to].visibility=0;
      addMotionTrack(segment);
      const errors=[];
      for(let j=i;j<end;j++){
        const proxy=segment[offset+j-i];
        if(proxy.motionSources[channel]!=='前后帧补间')throw Error('遮挡帧未标记为补间');
        const a=vector(shot[j],from,to),b=vector(proxy,from,to);
        const dot=a.reduce((sum,x,k)=>sum+x*b[k],0);
        errors.push(Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI);
      }
      checks.push({part:side,from:shot[i].t,to:shot[end-1].t,hidden:errors.length,
        meanDeg:+(errors.reduce((s,x)=>s+x,0)/errors.length).toFixed(2),maxDeg:+Math.max(...errors).toFixed(2)});
      break;
    }
  }
}
console.log(JSON.stringify({frames:frames.length,comparison:'与同一视频无遮挡时的回放方向比较',checks},null,2));
