// The distributed observations and this digest belong to the same local MP4.
export const workspaceDigest='3939fa02ecba3729fcbf6f2d893ee6c6164db51038ebe2eaf103a905b27d4f65';
export async function identifyWorkspace(file){
  if(file?.size!==1150184 || !globalThis.crypto?.subtle)return null;
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
  return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')===workspaceDigest?workspaceDigest:null;
}
export function missingRanges(frames,duration){
  const gaps=[];
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i];
    if(b.t-a.t>1 && !(Number.isInteger(a.sourceFrameIndex)&&b.sourceFrameIndex===a.sourceFrameIndex+1))gaps.push([a.t,b.t]);
  }
  if(frames.length && duration-frames.at(-1).t>.5)gaps.push([frames.at(-1).t,duration]);
  return gaps;
}
const regions=['upperLeft','upperRight','middleLeft','middleRight','floorLeft','floorRight'];
function samePicture(a,b){
  let channels=0,error=0;
  for(const key of regions){
    const first=a.roomPalette?.[key],second=b.roomPalette?.[key];
    if(!/^#[a-f0-9]{6}$/i.test(first)||!/^#[a-f0-9]{6}$/i.test(second))continue;
    for(const start of [1,3,5]){
      error+=Math.abs(parseInt(first.slice(start,start+2),16)-parseInt(second.slice(start,start+2),16));channels++;
    }
  }
  if(channels<12 || error/channels>5)return false;
  // Older pose models have different joint estimates. Their sampled image
  // contours still identify the same decoded pictures independently of the rig.
  if(error/channels<3){
    const shapes=new Set((b.roomRegions||[]).filter(r=>r.points?.length>=4).map(r=>JSON.stringify(r.points)));
    const common=new Set((a.roomRegions||[]).map(r=>JSON.stringify(r.points)).filter(shape=>shapes.has(shape)));
    if(common.size>=2)return true;
  }
  let agreeing=0;
  for(const i of [0,11,12,23,24]){
    const p=a.landmarks?.[i],q=b.landmarks?.[i];
    if(p?.visibility>.55 && q?.visibility>.55 && Math.hypot(p.x-q.x,p.y-q.y)<.045)agreeing++;
  }
  return agreeing>=3;
}
// Legacy captures lack a file digest. Check several time-aligned source pictures
// before using the bundled track; matching the running time alone is ambiguous.
export function matchesLegacyWorkspace(frames,reference){
  let last=-Infinity,matched=0,tried=0,j=0;
  for(const f of frames){
    if(f.t-last<1.4 || !f.roomPalette || !f.landmarks?.length)continue;
    last=f.t;
    while(j+1<reference.length && Math.abs(reference[j+1].t-f.t)<Math.abs(reference[j].t-f.t))j++;
    if(!reference[j] || Math.abs(reference[j].t-f.t)>.06)continue;
    tried++;
    if(samePicture(f,reference[j]))matched++;
  }
  return matched>=4 && matched>=tried*.55;
}
export function restoreRanges(frames,reference,gaps){
  const recovered=reference.filter(f=>gaps.some(([from,to])=>f.t>from+.001 && f.t<to-.001));
  return recovered.length ? [...frames,...recovered.map(f=>({...f,recoveredFromSource:true}))].sort((a,b)=>a.t-b.t) : frames;
}


// Rebuild sparse legacy motion on one capture clock. Keep room observations
// at their original sampling rate so an object does not gain spurious votes.
export function restoreSourceMotion(frames,reference,gaps){
  const last=reference.at(-1)?.t;
  if(!last || !frames.length || frames.length>=reference.length*.8 ||
      frames.at(-1).t>last+.25)return restoreRanges(frames,reference,gaps);
  const nearest=new Map();
  let j=0;
  for(const f of frames){
    while(j+1<reference.length && Math.abs(reference[j+1].t-f.t)<Math.abs(reference[j].t-f.t))j++;
    if(Math.abs(reference[j].t-f.t)<.08)nearest.set(j,f);
  }
  return reference.map((source,i)=>{
    const local=nearest.get(i),result={...source,recoveredFromSource:true};
    if(local){
      for(const key of ['detections','sceneObservation','roomPalette','roomDetails','roomRegions','posture','appearance']){
        if(local[key]!=null)result[key]=local[key];
      }
    }
    return result;
  });
}
