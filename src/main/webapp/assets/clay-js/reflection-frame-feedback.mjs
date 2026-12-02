// These labels come from the recorded classifier, in the student's own left/right.
const cues = {
  TLL: ['trunk','躯干向左偏','肩部向左侧倾。试着把重心移回座位中央。'],
  TLR: ['trunk','躯干向右偏','肩部向右侧倾。试着把重心移回座位中央。'],
  TLF: ['trunk','躯干向前探','上身向前探出。试着把正在看的内容移近一点。'],
  TLB: ['trunk','躯干向后仰','上身向后倾。留意是否还要伸手够桌上的物品。'],
  LCL: ['leftKnee','左腿交叉','左腿跨过另一条腿。试着松开双腿，比较坐稳后的感觉。'],
  LCR: ['rightKnee','右腿交叉','右腿跨过另一条腿。试着松开双腿，比较坐稳后的感觉。'],
  LLL: ['knees','双腿偏左','双膝偏向左侧。可以试着让双脚移回身前。'],
  LLR: ['knees','双腿偏右','双膝偏向右侧。可以试着让双脚移回身前。']
};
const visible=p=>p && p.visibility>=.55 && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1;
function observed(frame, channel){
  if(frame.subjectVisible===false || frame.seatedPreview===false || !frame.posture)return null;
  const model=frame.posture[channel],points=frame.landmarks||[];
  const joints=channel==='upper'?[11,12,23,24]:[23,24,25,26];
  if(!model || model.confidence<(frame.posture.confidenceThreshold??.65) ||
    !joints.every(i=>visible(points[i])) || Math.abs((frame.posture.sampledAt??frame.t)-frame.t)>.45)return null;
  return model.label;
}

export function prepareFrameFeedback(frames){
  const observedLabels=frames.map(f=>[observed(f,'upper'),observed(f,'lower')]);
  frames.forEach((frame,i)=>{
    frame.feedbackIssues=[];
    frame.feedbackState=observedLabels[i].some(Boolean)?'observed':'unknown';
    observedLabels[i].forEach((label,c)=>{
      if(!cues[label])return;
      // Reject isolated reversals between contradictory good observations.
      const adjacent=[i-1,i+1].filter(j=>frames[j] && Math.abs(frames[j].t-frame.t)<.36);
      if(adjacent.length===2 && adjacent.every(j=>observedLabels[j][c] && observedLabels[j][c]!==label))return;
      const [region,title,detail]=cues[label];
      frame.feedbackIssues.push({region,title,detail});
    });
  });
  let cue=null,lastMatch=-Infinity;
  for(const [i,f] of frames.entries()){
    const issues=f.feedbackIssues;
    const current=issues.find(issue=>issue.title===cue?.title);
    if(current)lastMatch=f.t;
    if(!cue || (f.t-cue.start>=6 && !current)){
      // Confirm a replacement over several source samples; single reversals are common.
      const candidate=issues.find(issue=>{
        let matches=0;
        for(let j=i;j>=0 && f.t-frames[j].t<=.70;j--){
          if(frames[j].feedbackIssues.some(v=>v.title===issue.title)){
            matches++;if(matches>=2 && f.t-frames[j].t>=.16)return true;
          }
        }
        return false;
      });
      if(candidate){cue={...candidate,start:f.t};lastMatch=f.t;}
      else if(cue && f.t-lastMatch>1)cue=null;
    }
    f.readingCue=cue;
    f.highlightRegion=cue && f.subjectVisible!==false && f.seatedPreview!==false &&
      f.feedbackState==='observed' && f.t-lastMatch<=.34 ? cue.region:null;
  }
}
