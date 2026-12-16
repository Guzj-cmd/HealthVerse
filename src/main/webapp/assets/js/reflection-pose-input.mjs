// Use a person detection to frame each independent pose estimate. Image landmarks
// return to the original video coordinates; metric landmarks remain in metres.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function overlap(a,b) {
  const w=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x));
  const h=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
  return w*h/(a.width*a.height+b.width*b.height-w*h||1);
}
export function selectPerson(result,video,previous) {
  const w=video.videoWidth,h=video.videoHeight;
  const choices=(result.detections||[]).filter(d=>d.categories?.[0]?.categoryName==='person')
    .map(d=>{const b=d.boundingBox;return {x:b.originX/w,y:b.originY/h,width:b.width/w,height:b.height/h,score:d.categories[0].score};})
    .filter(b=>b.width>.025&&b.height>.06);
  const rank=b=>b.score+(previous ? .28*overlap(previous,b) : 0);
  return choices.sort((a,b)=>rank(b)-rank(a))[0]||null;
}
// MediaPipe still returns estimated joints outside the video. A laptop camera
// can provide a good frontal observation without a usable hip or leg position.
export function cameraCoverage(pts,aspect,scene='auto') {
  const visible=i=>{
    const p=pts?.[i];
    return p && (p.visibility??1)>.52 && p.x>.01 && p.x<.99 && p.y>.01 && p.y<.99;
  };
  if(![11,12].every(visible))return 'partial';
  const shoulders=(pts[11].y+pts[12].y)/2;
  if(scene!=='laptop'&&[23,24].every(visible)&&(pts[23].y+pts[24].y)/2>shoulders+.05){
    return [25,26,27,28].every(visible)?'full':'trunk';
  }
  if(scene==='wide'||!visible(0)||pts[0].y>=shoulders)return 'partial';
  const span=Math.hypot(pts[11].x-pts[12].x,(pts[11].y-pts[12].y)/aspect);
  return span>=.085?'head':'partial';
}
function quality(pts,metric,bb,aspect,camera,scene) {
  if(!pts)return -Infinity;
  if(camera&&cameraCoverage(pts,aspect,scene)==='head'){
    const nose=pts[0];
    if(bb&&(nose.x<bb.x-.1*bb.width||nose.x>bb.x+1.1*bb.width||
      nose.y<bb.y-.1*bb.height||nose.y>bb.y+.8*bb.height))return -Infinity;
    return Math.min(...[0,11,12].map(i=>pts[i].visibility??1));
  }
  if(!metric)return -Infinity;
  const body=[0,11,12,23,24];
  if(body.some(i=>!pts[i]||!Number.isFinite(pts[i].x)||!Number.isFinite(metric[i]?.y)))return -Infinity;
  const head=pts[0],shoulder={x:(pts[11].x+pts[12].x)/2,y:(pts[11].y+pts[12].y)/2};
  const hips={x:(pts[23].x+pts[24].x)/2,y:(pts[23].y+pts[24].y)/2};
  const trunkM=(metric[23].y+metric[24].y-metric[11].y-metric[12].y)/2;
  if(trunkM<.12 || hips.y-shoulder.y<.01 || head.y>shoulder.y+.015)return -Infinity;
  let merit=body.reduce((s,i)=>s+(pts[i].visibility??1),0)/5;
  if(!bb)return merit;
  const hy=(head.y-bb.y)/bb.height, hx=(head.x-bb.x)/bb.width;
  const relativeTrunk=(hips.y-shoulder.y)/bb.height;
  if(hy<-.23||hy>.49||hx<-.12||hx>1.12||relativeTrunk<.13||relativeTrunk>1.15)return -Infinity;
  if(Math.abs((shoulder.x-hips.x)*aspect)>(hips.y-shoulder.y)*2.2)return -Infinity;
  merit+=.6*clamp(trunkM/.46,0,1) + .45*(1-Math.min(1,Math.abs(hy-.17)*3));
  merit+=.25*clamp(relativeTrunk/.4,0,1);
  return merit;
}
export function createSubjectPose(landmarker){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=384;
  const ctx=canvas.getContext('2d',{alpha:false});
  return {
    close:()=>landmarker.close(),
    detect(video,box,live=false,camera=false,scene='auto'){
      const empty={landmarks:[],worldLandmarks:[],personBox:box||null};
      if(box===null&&!live)return empty;
      const W=video.videoWidth,H=video.videoHeight;
      let best=null,bestScore=-Infinity;
      function consider(input,x,y,w,h){
        const result=landmarker.detect(input);
        const source=result.landmarks?.[0],world=result.worldLandmarks?.[0];
        if(!source)return;
        const mapped=source.map(p=>({...p,x:x+p.x*w,y:y+p.y*h,z:p.z*w}));
        const score=quality(mapped,world,box,W/H,camera,scene);
        if(score>bestScore){bestScore=score;best={landmarks:[mapped],worldLandmarks:world?[world]:[],personBox:box||null};}
      }
      if(box){
        for(const pad of (live ? [1.15] : [1.15,1.55,.96])){
          const side=Math.max(box.width*W,box.height*H)*pad;
          const x=(box.x+box.width/2)*W-side/2,y=(box.y+box.height/2)*H-side/2;
          ctx.fillStyle='#808080';ctx.fillRect(0,0,384,384);
          ctx.drawImage(video,x,y,side,side,0,0,384,384);
          consider(canvas,x/W,y/H,side/W,side/H);
          if(bestScore>=2.16)break;
        }
      }
      // A missed person box is not evidence that the subject has left.
      if(!box || (!live && bestScore<2.04))consider(video,0,0,1,1);
      if(live && box && !best){
        const full=landmarker.detect(video);
        const pts=full.landmarks?.[0], metric=full.worldLandmarks?.[0];
        if(quality(pts,metric,null,W/H,camera,scene)>.45)
          return {landmarks:[pts],worldLandmarks:metric?[metric]:[],personBox:null};
      }
      if(live&&!box&&bestScore<.45)return empty;
      return best||empty;
    }
  };
}
