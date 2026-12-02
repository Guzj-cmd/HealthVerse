// Camera-plane measurements only. A single ordinary video does not measure room depth.
const zones = ['upperLeft', 'upperRight', 'middleLeft', 'middleRight', 'floorLeft', 'floorRight'];
const clamp = value => Math.max(0, Math.min(1, value));
const validColor = color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);
const rgb = hex => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));

function median(values) {
  if (!values.length) return null;
  const ordered = [...values].sort((a, b) => a - b);
  const mid = Math.floor(ordered.length / 2);
  return (ordered[mid] + ordered[(ordered.length - 1) >> 1]) / 2;
}

// Return an actually recorded swatch near the component-wise median.
function typicalColor(values) {
  const samples = values.filter(validColor).map(hex => ({hex, channels:rgb(hex)}));
  if (!samples.length) return null;
  const center = [0, 1, 2].map(i => median(samples.map(s => s.channels[i])));
  let picked, best = Infinity;
  for (const s of samples) {
    const distance = s.channels.reduce((sum, c, i) => sum + Math.abs(c - center[i]), 0);
    if (distance < best) { picked = s.hex; best = distance; }
  }
  return picked;
}

function boxOf(raw) {
  if (!raw) return null;
  const x = raw.originX ?? raw.x, y = raw.originY ?? raw.y;
  if (![x, y, raw.width, raw.height].every(Number.isFinite)) return null;
  const left = clamp(x), top = clamp(y);
  const width = clamp(x + raw.width) - left, height = clamp(y + raw.height) - top;
  if (width <= .001 || height <= .001) return null;
  return {originX:left, originY:top, width, height};
}

function iou(a, b) {
  const w = Math.max(0, Math.min(a.originX+a.width, b.originX+b.width) - Math.max(a.originX,b.originX));
  const h = Math.max(0, Math.min(a.originY+a.height, b.originY+b.height) - Math.max(a.originY,b.originY));
  const area = w * h;
  return area / (a.width*a.height + b.width*b.height - area);
}

function medianBox(items) {
  return Object.fromEntries(['originX','originY','width','height'].map(key =>
    [key, median(items.map(item => item.box[key]))]));
}

// One detection may support at most one physical instance per frame. Two chairs can
// survive independently, even after a brief occlusion. Best matches get assigned first.
function matchFrame(tracks, candidates, similarity, threshold) {
  const matches = [];
  for (const candidate of candidates) for (const track of tracks) {
    const score = similarity(candidate, track.last);
    if (score >= threshold) matches.push({score, candidate, track});
  }
  const used = new Set(), assigned = new Set();
  for (const {candidate,track} of matches.sort((a,b)=>b.score-a.score)) {
    if (used.has(track) || assigned.has(candidate)) continue;
    track.last = candidate;
    track.samples.push(candidate);
    used.add(track);
    assigned.add(candidate);
  }
  for (const item of candidates) if (!assigned.has(item)) tracks.push({last:item,samples:[item]});
}

function regionItem(region) {
  if (!validColor(region?.color) || !Array.isArray(region.points) || !(region.area >= .012)) return null;
  const points = region.points.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y))
    .map(p=>({x:clamp(p.x),y:clamp(p.y)}));
  if (points.length<3) return null;
  const xs = points.map(p=>p.x), ys=points.map(p=>p.y);
  const x=Math.min(...xs), y=Math.min(...ys);
  const box=boxOf({x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y});
  return box ? {points,box,color:region.color,channels:rgb(region.color),area:clamp(region.area)} : null;
}

function regionScore(a,b) {
  const delta = Math.max(...a.channels.map((channel,i)=>Math.abs(channel-b.channels[i])));
  return delta<=48 ? iou(a.box,b.box)*(1-delta/160) : 0;
}

export function buildReflectionEnvironment(frames = []) {
  const sourceFrames = Array.isArray(frames) ? frames.filter(Boolean) : [];
  const count = Math.min(160,sourceFrames.length);
  const sampled = count < sourceFrames.length ? Array.from({length:count}, (_,i)=>
    sourceFrames[Math.round(i*(sourceFrames.length-1)/(count-1))]) : sourceFrames;
  const objectTracks=[], regionTracks=[], hips=[];
  for (const frame of sampled) {
    const items=[];
    for (const d of frame.detections || []) {
      const type=d?.type || d?.sourceLabel || d?.label;
      const box=boxOf(d?.boundingBox || d?.box);
      if (!box || !type || (Number.isFinite(d.score) && d.score<.18)) continue;
      items.push({type,label:d.label || type,sourceLabel:d.sourceLabel || type,color:d.color,
        score:Number.isFinite(d.score)?d.score:null,box});
    }
    matchFrame(objectTracks,items,(a,b)=>a.type===b.type ? iou(a.box,b.box) : 0,.22);
    matchFrame(regionTracks,(frame.roomRegions || []).map(regionItem).filter(Boolean),regionScore,.37);
    const visible = [23,24].map(i=>frame.landmarks?.[i]).filter(p=>
      Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&(p.visibility??1)>=.55);
    if (visible.length) hips.push({x:median(visible.map(p=>p.x)),y:median(visible.map(p=>p.y))});
  }
  // Keep persistent furniture within this shot. A brief alternative classification
  // near the edge otherwise creates a second permanent object in the teaching room.
  const minCount = Math.min(count, Math.max(3,Math.ceil(count*.12)));
  function placement(track,index){
    const items=track.samples, box=medianBox(items), names=new Map();
    for(const s of items) names.set(s.sourceLabel,(names.get(s.sourceLabel)||0)+1);
    const sourceLabel=[...names].sort((a,b)=>b[1]-a[1])[0][0];
    const {type,label}=items.find(s=>s.sourceLabel===sourceLabel);
    const shape=items.map(s=>s.shape).filter(s=>s?.points?.length>=4)
      .sort((a,b)=>b.confidence-a.confidence)[0];
    const armrest=items.filter(s=>s.armrest?.box&&s.armrest.score>=.30)
      .sort((a,b)=>b.armrest.score-a.armrest.score)[0]?.armrest;
    return {id:type+'-'+index,type,label,sourceLabel,color:typicalColor(items.map(s=>s.color)),
      score:median(items.map(s=>s.score).filter(Number.isFinite)),boundingBox:box,
      cx:box.originX+box.width/2,cy:box.originY+box.height/2,bottom:box.originY+box.height,
      width:box.width,height:box.height,supportFrames:items.length,provenance:'observed',shape,armrest};
  }
  const candidates=[];
  const placements=objectTracks.filter(t=>t.samples.length>=minCount).map(placement);
  // Model keyframes are sparse. Count distinct inferences rather than repeating their results at playback FPS.
  const semantic=[], observations=sourceFrames.filter(f=>Array.isArray(f.sceneObservation?.detections));
  for(const frame of observations){
    const candidates=frame.sceneObservation.detections.flatMap(d=>{
      const box=boxOf(d.box);
      if(!box||!d.type||!Number.isFinite(d.score))return [];
      return [{...d,sourceLabel:d.sourceLabel||d.type,box}];
    });
    matchFrame(semantic,candidates,(a,b)=>a.type===b.type?iou(a.box,b.box):0,.25);
  }
  for(const track of semantic){
    const strong=track.samples.some(d=>d.score>=.52);
    const p=placement(track,placements.length), group=t=>t==='laptop'?'screen':t;
    p.needsReview=track.samples.filter(s=>s.needsReview===true).length>=track.samples.length/2;
    p.alternatives=track.samples.flatMap(s=>s.alternatives||[]).slice(0,3);
    const match=placements.filter(other=>group(other.type)===group(p.type))
      .sort((a,b)=>iou(b.boundingBox,p.boundingBox)-iou(a.boundingBox,p.boundingBox))[0];
    if(match && iou(match.boundingBox,p.boundingBox)>.48){
      match.modelHits=Math.max(match.modelHits||0,p.supportFrames);match.color=match.color||p.color;match.shape=p.shape||match.shape;
      match.needsReview=p.needsReview;
      if(p.armrest)match.armrest=p.armrest;
    }else{
      p.modelHits=p.supportFrames;p.provenance='model';
      if((strong && (p.supportFrames>=2||observations.length===1)) ||
        (p.score>=.30 && p.supportFrames>=Math.max(2,Math.ceil(observations.length*.45)))){
        placements.push(p);
      }else candidates.push(p);
    }
  }
  for(let i=placements.length-1;i>=0;i--){
    const p=placements[i];
    // An opaque tower and a monitor can claim the same pixels. When only the
    // generic detector votes for a monitor, retain that alternative in the map.
    const rival = p.type === 'screen' && !p.modelHits && placements.some(other =>
      ['speaker','computer_tower'].includes(other.type) && other.modelHits >= Math.max(2, observations.length*.6) &&
      iou(other.boundingBox,p.boundingBox) > .56);
    if(rival || (p.provenance!=='model'&&!p.modelHits&&p.score!=null&&p.score<.25)){
      candidates.push(p);placements.splice(i,1);
    }
  }
  // One nested box sometimes covers only the arm or back of the same seat.
  // Preserve separately visible small screens inside a larger display's projection.
  const duplicates=new Set();
  const strength=p=>(p.modelHits||0)/Math.max(1,observations.length)+(p.score||0);
  for(const [i,a] of placements.entries())for(const b of placements.slice(i+1)){
    if(a.type!==b.type||a.sourceLabel!==b.sourceLabel)continue;
    const overlap=iou(a.boundingBox,b.boundingBox),areas=[a.width*a.height,b.width*b.height];
    const intersection=overlap*(areas[0]+areas[1])/(1+overlap);
    const smallSeatPart=a.type==='chair' && Math.min(...areas)/Math.max(...areas)<.55 &&
      intersection/Math.min(...areas)>.83 && Math.min(a.score??1,b.score??1)<.3 &&
      observations.length>=3 && Math.min(a.modelHits||0,b.modelHits||0)<=1 &&
      Math.max(a.modelHits||0,b.modelHits||0)>=observations.length*.6;
    if(smallSeatPart || overlap>.76 || (['chair','couch','bin','keyboard'].includes(a.type) &&
      overlap>.32 && intersection/Math.min(...areas)>.83)){
      duplicates.add(strength(a)>=strength(b)?b:a);
    }
  }
  for(let i=placements.length-1;i>=0;i--)if(duplicates.has(placements[i]))candidates.push(...placements.splice(i,1));
  // The contours from one well-supported sample preserve their relative layout.
  // Never composite boundaries from different camera times into an invented silhouette.
  const detailFrames=sampled.filter(f=>f.roomDetails?.length);
  const typical=median(detailFrames.map(f=>f.roomDetails.length));
  const detailFrame=detailFrames.reduce((best,f)=>!best||Math.abs(f.roomDetails.length-typical)<Math.abs(best.roomDetails.length-typical)?f:best,null);
  const details=detailFrame?.roomDetails||[];
  const palette=Object.fromEntries(zones.map(zone=>[zone,typicalColor(sampled.map(f=>f.roomPalette?.[zone]))]));
  const regions = regionTracks.filter(t=>t.samples.length>=Math.min(count,Math.max(3,Math.ceil(count*.18))))
    .map(({samples})=>{
      const box=medianBox(samples), color=typicalColor(samples.map(s=>s.color)), channels=rgb(color);
      // Use a real contour near the median; vertex indices vary between archived silhouettes.
      const selected=samples.reduce((a,b)=>regionScore(a,{box,channels})>=regionScore(b,{box,channels})?a:b);
      return {points:selected.points,color,area:median(samples.map(s=>s.area)),supportFrames:samples.length};
    }).sort((a,b)=>b.area*b.supportFrames-a.area*a.supportFrames).slice(0,12);
  const seat=placements.filter(p=>['chair','couch','bed'].includes(p.type))
    .sort((a,b)=>b.supportFrames-a.supportFrames)[0];
  const anchor=hips.length>=minCount && hips.length ? {x:median(hips.map(p=>p.x)),y:median(hips.map(p=>p.y)),source:'hips'} :
    seat ? {x:seat.cx,y:seat.cy,source:'seat'} : {x:.5,y:.6,source:'center'};
  const zoneCount=Object.values(palette).filter(Boolean).length;
  const summary=placements.length || zoneCount || regions.length ?
    [placements.length ? '模型识别到'+[...new Set(placements.map(p=>p.label))].join('、')+'，保留 '+placements.length+' 处物体位置。' : '',
      zoneCount || regions.length ? '背景取自 '+zoneCount+' 处采样色和 '+regions.length+' 个区域轮廓。' : ''].join('') :
    '没有足够的环境记录，使用教学空间。';
  return {detections:placements,placements,candidates,palette,regions,details,detailTime:detailFrame?.t,modelKeyframes:observations.length,anchor,summary,
    aspect:median(sampled.map(f=>f.aspect).filter(a=>Number.isFinite(a)&&a>0))??1,
    provenance:{frameCount:sourceFrames.length,sampledFrames:count,coordinateSpace:'normalized-image',
      depthMeasured:false,completion:'物体厚度、前后距离和未入镜部分按教学展示补全。'}};
}
