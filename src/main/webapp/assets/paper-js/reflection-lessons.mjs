
/** Teaching checkpoints come from confirmed, visible original-video observations.
 * Short category flips do not become separate lessons. These are review prompts,
 * not diagnoses or claims about hidden body parts.
 */
export function buildTeachingLessons(frames){
 const nodes=[];let lastCue=null;
 for(let i=0;i<frames.length;i++){
  const f=frames[i],cue=f.readingCue;
  if(!cue||cue.start!==f.t||cue===lastCue)continue;
  lastCue=cue;
  if(f.coverageGap||f.subjectVisible===false||f.seatedPreview===false||f.feedbackState!=='observed')continue;
  const issue=f.feedbackIssues?.find(v=>v.title===cue.title&&v.region===cue.region);
  if(!issue||f.highlightRegion!==cue.region)continue;
  // Allow breathing room between distinct classroom stops.
  if(nodes.length&&f.t-frames[nodes.at(-1).index].t<3)continue;
  const label=f.posture?.[cue.region==='trunk'?'upper':'lower']?.label;
  nodes.push({index:i,kind:'review',label,seconds:0,title:cue.title,part:cue.region==='trunk'?'躯干与工作区':'腿部与支撑',
   text:'先看暂停画面：模型连续几次观察到“'+cue.title+'”。这也可能是当时的任务动作，先结合原片判断是否需要调整；短暂变化本身不代表有害。',
   suggestion:cue.detail,issue:{...issue,start:f.t}});
 }
 if(!nodes.length)nodes.push({index:0,kind:'unknown',label:null,seconds:0,title:'先看清，再判断',part:'画面与证据',
  text:'这段记录没有形成可定位的连续问题线索。可以回看原片，不必为了完成练习把看不清的动作当作错误。'});
 return nodes;
}

