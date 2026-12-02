// Keep the two original image observations in the archive. Fused points
// are playback estimates, never replacements for a classifier's input.
const ids=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28];
export function playbackObservation(frame){
  if(!frame.secondPose?.length || !frame.landmarks?.length)return frame;
  const points=frame.landmarks.map(p=>p&&({...p}));
  for(const [j,id] of ids.entries()){
    const p=points[id],v=frame.secondPose[j];
    if(!p||!v||v[2]<.4||v[0]<0||v[0]>1||v[1]<0||v[1]>1)continue;
    const delta=Math.hypot((p.x-v[0])*frame.aspect,p.y-v[1]);
    const scale=Math.max(.065,(frame.personBox?.height??.5)*.28);
    if(delta>scale && (id<13 || id===23 || id===24))continue;
    if(delta>scale){
      // A large disagreement is evidence against a reliable 3D joint.
      p.visibility=Math.min(p.visibility??0,.43);continue;
    }
    const weight=Math.min(.68,Math.max(0,(v[2]-.4)*2));
    p.x+=(v[0]-p.x)*weight;p.y+=(v[1]-p.y)*weight;
  }
  return {...frame,landmarks:points};
}
