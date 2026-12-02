export function sampleIndexAt(frames,t){
  let low=0,high=frames.length-1;
  while(low<high){
    const mid=Math.ceil((low+high)/2);
    if(frames[mid].t<=t)low=mid;else high=mid-1;
  }
  return low;
}

// Display uncovered time explicitly, without inventing model observations.
export function withMediaBounds(frames,mediaDuration){
  if(!frames.length)return frames;
  const empty=(f,t)=>({t,teachingRoom:f.teachingRoom,landmarks:[],detections:[],coverageGap:true,subjectVisible:false,subjectOpacity:0,posture:null,readingCue:null,highlightRegion:null,feedbackIssues:[]});
  // A missing capture interval has no evidence of continued sitting or departure.
  // Keep the room and timestamp available without displaying a stale body or cue.
  const timeline=[],first=frames[0],last=frames.at(-1);
  if(mediaDuration>0 && first.t>.0005)timeline.push(empty(first,0));
  for(const [i,f] of frames.entries()){
    timeline.push(f);
    const next=frames[i+1];
    if(next && next.t-f.t>1 && !(Number.isInteger(f.sourceFrameIndex) && next.sourceFrameIndex===f.sourceFrameIndex+1))
      timeline.push(empty(f,f.t+.25));
  }
  if(mediaDuration>last.t+.0005){
    if(mediaDuration-last.t>.5)timeline.push(empty(last,last.t+.25));
    const tail=timeline.at(-1);
    timeline.push({...tail,t:mediaDuration,timelineEnd:true});
  }
  return timeline;
}
