const zones=['upperLeft','upperRight','middleLeft','middleRight','floorLeft','floorRight'];
function describe(frame,index) {
  const colors=zones.map(key=>{
    const color=frame.roomPalette?.[key];
    return /^#[0-9a-f]{6}$/i.test(color) ? color.slice(1).match(/../g).map(s=>parseInt(s,16)) : null;
  });
  const objects=new Set((frame.detections||[]).filter(d=>d.score>=.5).map(d=>d.type).filter(Boolean));
  return {colors,objects,index,t:frame.t};
}

function differs(a,b) {
  let common=0,changed=0;
  for(let i=0;i<zones.length;i++){
    const u=a.colors[i],v=b.colors[i];
    if(!u||!v)continue;
    common++;
    // Require a change in chroma or substantial luminance in several exposed regions.
    const delta=u.map((c,j)=>c-v[j]);
    if(Math.max(...delta)-Math.min(...delta)>42 || Math.abs(delta.reduce((x,y)=>x+y)/3)>51)changed++;
  }
  const shared=[...a.objects].filter(x=>b.objects.has(x)).length;
  const differentObjects=a.objects.size>=2 && b.objects.size>=2 &&
    shared/new Set([...a.objects,...b.objects]).size<.34;
  return (common>=4 && changed>=Math.ceil(common*.8)) ||
    (common>=2 && changed>=Math.ceil(common*.6) && differentObjects) ||
    (common<2 && differentObjects && shared===0);
}

// A cut needs several consistent seconds. Occlusion or a one-frame detector change
// must not rearrange the room. Source timestamps, not playback speed, govern cuts.
export function reflectionShots(frames) {
  if(!frames.length)return [];
  const samples=[];
  frames.forEach((f,i)=>{
    if(!samples.length || f.t-samples.at(-1).t>=.95)samples.push(describe(f,i));
  });
  const starts=[0];
  for(let i=2;i+2<samples.length;i++){
    const older=samples.slice(Math.max(0,i-3),i);
    const upcoming=samples.slice(i,i+3);
    if(upcoming[0].t-frames[starts.at(-1)].t<2.5)continue;
    if(upcoming.every(s=>older.filter(p=>differs(s,p)).length>=Math.ceil(older.length*2/3)) &&
      upcoming.every(s=>!differs(s,upcoming[0]))){
      starts.push(samples[i].index);
      i+=2;
    }
  }
  return starts.map((start,i)=>frames.slice(start,starts[i+1]??frames.length));
}
