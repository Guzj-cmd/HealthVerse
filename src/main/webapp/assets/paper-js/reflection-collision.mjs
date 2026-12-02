import * as T from 'three';

const vec=()=>new T.Vector3();
const upAxis=new T.Vector3(0,1,0);
const axes=['x','y','z'];
const cl=T.MathUtils.clamp;

// A person whose visible floor contact projects below an overlapping seat is
// on its camera side on a shared floor. Carry that ordinal observation across
// short gaps in the offline replay, including the start of rising.
export function prepareFurniturePassages(frames){
  const known=[];
  for(const f of frames){
    const p=f.personBox;
    if(!p||p.score<.36||p.height<.45||f.subjectVisible===false)continue;
    const ankles=[27,28].map(i=>f.landmarks?.[i]).filter(v=>v&&v.visibility>.5&&v.y>=0&&v.y<=1);
    for(const obj of f.detections||[]){
      if(!['chair','couch'].includes(obj.type))continue;
      const box=obj.boundingBox||obj.box;if(!box)continue;
      const x=box.originX??box.x,y=box.originY??box.y,bottom=y+box.height;
      const overlap=Math.min(p.x+p.width,x+box.width)-Math.max(p.x,x);
      if(overlap<Math.min(p.width,box.width)*.12)continue;
      const feet=ankles.length&&Math.max(...ankles.map(v=>v.y))>bottom+.012;
      if(feet||(p.height>.63&&p.y+p.height>bottom+.035)){
        const difference=p.x+p.width/2-x-box.width/2;
        known.push({t:f.t,side:Math.abs(difference)>box.width*.15?Math.sign(difference):0});break;
      }
    }
  }
  let k=0;
  for(const f of frames){
    while(k+1<known.length&&known[k+1].t<f.t)k++;
    const near=[known[k],known[k+1]].filter(Boolean).sort((a,b)=>Math.abs(a.t-f.t)-Math.abs(b.t-f.t))[0];
    const distance=Math.abs(f.t-near?.t);
    f.foregroundSeat=Number.isFinite(distance)&&f.subjectVisible!==false?
      1-T.MathUtils.smoothstep(distance,.30,1.65):0;
    f.foregroundSeatSide=near?.side||0;
  }
}

// Transform each furniture component, including its orientation and scale, to
// the same coordinates as the pose solver. The space beneath the table stays open.
export function furnitureBoxes(nodes,origin,yaw,primaryChair){
  const inverse=yaw.clone().invert(),result=[];
  for(const node of nodes){
    let visible=true;
    for(let p=node;p;p=p.parent)if(!p.visible){visible=false;break;}
    if(!visible)continue;
    node.updateWorldMatrix(true,false);
    const geometry=node.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const center=geometry.boundingBox.getCenter(vec()).applyMatrix4(node.matrixWorld).sub(origin).applyQuaternion(inverse);
    const half=geometry.boundingBox.getSize(vec()).multiplyScalar(.5);
    const matrix=node.matrixWorld.elements;
    const basis=axes.map((key,i)=>{
      const v=vec().fromArray(matrix,4*i);half[key]*=v.length();return v.normalize().applyQuaternion(inverse);
    });
    if(Math.hypot(center.x,center.z)>half.length()+1.20)continue;
    result.push({kind:node.userData.solidKind,primarySeat:node.userData.solidKind==='seat' && node.parent===primaryChair,center,half,basis});
  }
  return result;
}

// Signed sphere-to-oriented-box distance. Inside a solid the shortest
// translation is measured to an actual face, including the sphere radius.
const delta=vec(),local=vec(),outside=vec(),normal=vec(),probe=vec();
export function penetration(p,radius,boxes,out,detail){
  let depth=0;
  out.set(0,0,0);
  for(const box of boxes){
    const {center,half,basis}=box;
    delta.subVectors(p,center);
    local.set(delta.dot(basis[0]),delta.dot(basis[1]),delta.dot(basis[2]));
    outside.set(Math.abs(local.x)-half.x,Math.abs(local.y)-half.y,Math.abs(local.z)-half.z);
    if(Math.max(outside.x,outside.y,outside.z)>=radius)continue;
    let distance;
    if(outside.x>0||outside.y>0||outside.z>0){
      normal.set(0,0,0);
      for(let i=0;i<3;i++){
        const key=axes[i];
        normal.addScaledVector(basis[i],Math.max(0,outside[key])*Math.sign(local[key]));
      }
      distance=normal.length();if(distance>radius)continue;
      normal.multiplyScalar(1/(distance||1));
    }else{
      const i=outside.x>outside.y ? (outside.x>outside.z?0:2) : (outside.y>outside.z?1:2);
      const key=axes[i];
      normal.copy(basis[i]).multiplyScalar(local[key]>=0?1:-1);distance=outside[key];
    }
    if(radius-distance>depth){
      depth=radius-distance;out.copy(normal).multiplyScalar(depth);
      if(detail){detail.kind=box.kind;detail.center=box.center;}
    }
  }
  return depth;
}

// Tapered limb capsules. The sample spacing is smaller than the narrowest
// protected radius, so a thin tabletop still intersects neighbouring samples.
// Project each segment once into each box's coordinate system. Reject it if
// its expanded interval misses a face. Only surviving boxes need point tests.
const segment=vec(), relativeStart=vec(), normalScratch=vec();
function capsule(start,end,r0,r1,boxes,correction,stopAt=Infinity){
  segment.subVectors(end,start);
  const count=Math.max(1,Math.ceil(segment.length()/.032));
  const radius=Math.max(r0,r1);
  let worst=0,at=count+1;
  for(const {center,half,basis} of boxes){
    relativeStart.subVectors(start,center);
    const x=relativeStart.dot(basis[0]),dx=segment.dot(basis[0]),hx=half.x+radius;
    if(Math.min(x,x+dx)>hx || Math.max(x,x+dx)<-hx)continue;
    const y=relativeStart.dot(basis[1]),dy=segment.dot(basis[1]),hy=half.y+radius;
    if(Math.min(y,y+dy)>hy || Math.max(y,y+dy)<-hy)continue;
    const z=relativeStart.dot(basis[2]),dz=segment.dot(basis[2]),hz=half.z+radius;
    if(Math.min(z,z+dz)>hz || Math.max(z,z+dz)<-hz)continue;
    for(let i=0;i<=count;i++){
      const t=i/count,r=r0+(r1-r0)*t;
      const u=Math.abs(x+t*dx)-half.x,v=Math.abs(y+t*dy)-half.y,w=Math.abs(z+t*dz)-half.z;
      const face=Math.max(u,v,w);
      if(face>=r)continue;
      const du=Math.max(u,0),dv=Math.max(v,0),dw=Math.max(w,0);
      const depth=r-(face<=0?face:Math.sqrt(du*du+dv*dv+dw*dw));
      if(depth>worst || (depth===worst && i<at)){worst=depth;at=i;}
      if(worst>=stopAt)return worst;
    }
  }
  if(correction && worst>0){
    const t=at/count;
    penetration(probe.lerpVectors(start,end,t),r0+(r1-r0)*t,boxes,correction);
  }
  return worst;
}
export function limbOverlap(root,mid,end,radii,solids){
  if(!solids.length)return 0;
  return Math.max(capsule(root,mid,radii[0],radii[1],solids),
    capsule(mid,end,radii[1],radii[2],solids));
}

// Choose the shortest horizontal way out for the assembly of hips, legs and
// trunk. Moving only a knee cannot resolve a thigh passing through a deep
// seat, and an enclosing table box would incorrectly forbid the legroom.
export function clearBodyPath(rig,sites,boxes,prior,stats,seatBlend){
  if(!boxes.length)return vec();
  const maxOffset=.84-.30*seatBlend;
  const tests=[],barriers=[];
  for(const [idx,[point,r]] of sites.entries())for(const box of boxes){
    delta.subVectors(point,box.center);
    const a=box.basis,x=delta.dot(a[0]),y=delta.dot(a[1]),z=delta.dot(a[2]),h=box.half;
    const furnitureEdge=idx<6&&Math.abs(a[1].y)>.91 && (box.kind==='table'||box.kind==='cabinet');
    // As the pupil rises, their body column needs to pass around the desktop.
    // Reserve its footprint before the pelvis reaches the board's height.
    const risingBarrier=furnitureEdge&&h.x>.18&&h.z>.14&&h.y<.06&&seatBlend<.85;
    if(risingBarrier)barriers.push({x,y,z,a,h,r,predict:1-T.MathUtils.smoothstep(seatBlend,.22,.85)});
    // Candidates change only their horizontal coordinates.
    if(Math.abs(y)-h.y>r+maxOffset*Math.hypot(a[1].x,a[1].z)||
      Math.hypot(Math.max(0,Math.abs(x)-h.x),Math.max(0,Math.abs(z)-h.z))>maxOffset+r)continue;
    const test={x,y,z,a,h,r};
    tests.push(test);
    if(!risingBarrier&&idx<6&&Math.abs(a[1].y)>.91 && (box.kind==='table' || box.kind==='cabinet' ||
      (seatBlend<.45 && ['seat','chair','armrest'].includes(box.kind))))barriers.push(test);
  }
  if(!tests.length)return vec();
  function error(dx,dz,limit){
    let worst=0;
    for(const {x,y,z,a,h,r} of tests){
      const u=Math.abs(x+dx*a[0].x+dz*a[0].z)-h.x;
      if(u>=r)continue;
      const v=Math.abs(y+dx*a[1].x+dz*a[1].z)-h.y;
      if(v>=r)continue;
      const w=Math.abs(z+dx*a[2].x+dz*a[2].z)-h.z;
      if(w>=r)continue;
      const out=Math.max(u,v,w);
      const depth=out<0 ? r-out:r-Math.sqrt(Math.max(0,u)**2+Math.max(0,v)**2+Math.max(0,w)**2);
      worst=Math.max(worst,depth);
      if(worst>limit)break;
    }
    return worst;
  }
  const shift=vec(),baseline=error(0,0,Infinity);
  stats.before=baseline;
  const seat=boxes.find(box=>box.primarySeat);
  const passage=boxes.cameraPassage;
  const seatWeight=T.MathUtils.smoothstep(seatBlend,.35,.86);
  function cost(x,z,d){
    let seatError=0;
    if(seat && seatWeight){
      delta.copy(sites[0][0]).sub(seat.center);delta.x+=x;delta.z+=z;
      const lateral=Math.abs(delta.dot(seat.basis[0]));
      const front=delta.dot(seat.basis[2]);
      seatError=Math.hypot(Math.max(0,lateral-seat.half.x+.166),Math.max(0,front-seat.half.z+.105,-front-seat.half.z+.125));
    }
    // Across the middle of a wide thin tabletop the 3-D penetration depth
    // stays constant: a locally greedy walker would stop beneath it. Use
    // the horizontal distance to its edge to keep making outward progress.
    let escape=0;
    for(const b of barriers){
      const height=Math.abs(b.y+x*b.a[1].x+z*b.a[1].z)-b.h.y;
      if(height>=b.r&&!b.predict)continue;
      const lateral=Math.abs(b.x+x*b.a[0].x+z*b.a[0].z)-b.h.x;
      const forward=Math.abs(b.z+x*b.a[2].x+z*b.a[2].z)-b.h.z;
      const severity=Math.max(b.predict||0,Math.min(1,(b.r-height)/.035));
      escape=Math.max(escape,(b.r-Math.max(lateral,forward))*severity);
    }
    let passing=0;
    if(seat&&passage){
      const toward=passage.toward;
      delta.copy(sites[0][0]).sub(seat.center);delta.x+=x;delta.z+=z;
      const depth=delta.dot(toward);
      const width=seat.half.x*Math.abs(toward.dot(seat.basis[0]))+seat.half.z*Math.abs(toward.dot(seat.basis[2]));
      const release=1-T.MathUtils.smoothstep(seatBlend,.08,.94);
      const target=release*(width+.115)+(1-release)*.04;
      let sideCost=0;
      if(passage.side){
        const side=passage.across,offset=delta.dot(side)*passage.side;
        const sideWidth=seat.half.x*Math.abs(side.dot(seat.basis[0]))+seat.half.z*Math.abs(side.dot(seat.basis[2]));
        // Offset the exit toward its observed side, without forcing the leg
        // all the way to that side when the hand/foot position is occluded.
        sideCost=.24*Math.max(0,release*(sideWidth+.055)+(1-release)*.05-offset);
      }
      passing=(sideCost+Math.max(0,target-depth))*passage.weight;
    }
    return d*18+escape*4+passing*12+seatError*seatWeight*50+Math.hypot(x,z)+(prior?.weight||0)*Math.hypot(x-(prior?.x||0),z-(prior?.z||0));
  }
  let best=Infinity;
  const consider=(x,z)=>{
    if(Math.hypot(x,z)>maxOffset)return;
    if(prior && Number.isFinite(prior.maxStep)){
      const dx=x-prior.x,dz=z-prior.z,distance=Math.hypot(dx,dz);
      if(distance>prior.maxStep){
        x=prior.x+dx*prior.maxStep/distance;
        z=prior.z+dz*prior.maxStep/distance;
      }
    }
    const penalty=cost(x,z,0);
    if(penalty>=best)return;
    const d=error(x,z,(best-penalty)/18);
    const score=cost(x,z,d);
    if(score<best){best=score;shift.set(x,0,z);}
  };
  consider(0,0);
  if(prior)consider(prior.x,prior.z);
  if(prior && baseline>.001){
    for(let i=0;i<20;i++){const a=i*Math.PI/10;consider(prior.x+prior.maxStep*Math.sin(a),prior.z+prior.maxStep*Math.cos(a));}
  }
  if(baseline>.001||prior?.weight){
    for(let ring=1;ring<=Math.ceil(maxOffset/.041);ring++){
      const r=ring*.041;
      if(r>best)break;
      for(let i=0;i<16;i++){const angle=i*Math.PI/8;consider(r*Math.sin(angle),r*Math.cos(angle));}
    }
    for(const r of [.024,.010,.004]){
      const {x,z}=shift;
      for(let i=0;i<12;i++){const a=i*Math.PI/6;consider(x+r*Math.sin(a),z+r*Math.cos(a));}
    }
  }
  rig.position.add(shift);
  stats.after=error(shift.x,shift.z,Infinity);
  return shift;
}

export function clearLimb(root,mid,end,radii,solids,lock,stats,leg=false){
  if(!solids.length)return;
  const c1=vec(),c2=vec(),proposed=vec(),axis=vec(),bend=vec(),candidate=vec(),endCandidate=vec();
  const upper=root.distanceTo(mid),lower=mid.distanceTo(end);
  // Only parts within one arm/leg length of the joint can participate.
  solids=solids.filter(b=>{
    delta.subVectors(root,b.center);
    let d2=0;
    for(let i=0;i<3;i++){const n=Math.max(0,Math.abs(delta.dot(b.basis[i]))-b.half[axes[i]]);d2+=n*n;}
    return d2<(upper+lower+radii[0])**2;
  });
  if(!solids.length)return;
  const originalMid=mid.clone(),originalEnd=end.clone();
  function test(joint,tip,stopAt=Infinity,push=false){
    if(push){c1.set(0,0,0);c2.set(0,0,0);}
    const upperHit=capsule(root,joint,radii[0],radii[1],solids,push?c1:null,stopAt);
    if(upperHit>=stopAt)return upperHit;
    const lowerHit=capsule(joint,tip,radii[1],radii[2],solids,push?c2:null,stopAt);
    return Math.max(upperHit,lowerHit);
  }
  let depth=test(mid,end);
  if(stats)stats.before=Math.max(stats.before,depth);
  if(depth<.001){if(stats)stats.after=Math.max(stats.after,depth);return;}
  const rootDepth=penetration(root,radii[0],solids,c1);
  const axisPole=mid.clone().sub(root);
  // Keep a reliably supported wrist/foot at its contact when a rotation of
  // the elbow/knee alone clears the obstacle.
  for(let iteration=0;iteration<5 && depth>.001 && depth>rootDepth+.00015;iteration++){
    test(mid,end,Infinity,true);proposed.copy(c1).add(c2);
    let next=depth,score=Infinity;
    const bestMid=mid.clone(),bestEnd=end.clone();
    const steps=[0,1,2,4];
    if(lock==='foot'&&depth>.008)steps.push(5,6,7,8,9,10,11,12);
    for(const step of steps){
      endCandidate.copy(end);
      if(step>=5){
        const around=(step-5)*Math.PI/4;
        const radius=cl(depth*2.3,.038,.115);
        endCandidate.x+=Math.sin(around)*radius;endCandidate.z+=Math.cos(around)*radius;
      }else if(step){
        const slide=proposed.clone();
        if(lock==='foot')slide.y=0;
        if(lock==='hand')slide.y=Math.max(0,slide.y);
        endCandidate.addScaledVector(slide,step);
        const displacement=endCandidate.distanceTo(originalEnd);
        const maximum=lock==='hand'?.075:lock==='foot'?.14:.22;
        if(displacement>maximum)endCandidate.lerp(originalEnd,1-maximum/displacement);
      }
      axis.subVectors(endCandidate,root);
      const distance=cl(axis.length(),Math.abs(upper-lower)+.002,upper+lower-.0001);
      axis.normalize();endCandidate.copy(root).addScaledVector(axis,distance);
      // Every rotation below has this same endpoint. If that endpoint already
      // misses the acceptance threshold, no intermediate joint can rescue it.
      const endDepth=penetration(endCandidate,radii[2],solids,normalScratch);
      if(endDepth>=depth-.00015)continue;
      const endMovement=endCandidate.distanceTo(originalEnd)*(lock?3:1);
      if(endMovement+30*Math.max(rootDepth,endDepth)>=score)continue;
      const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
      bend.copy(axisPole).addScaledVector(axis,-axisPole.dot(axis));
      if(bend.lengthSq()<1e-8)continue;
      bend.normalize().multiplyScalar(Math.sqrt(Math.max(0,upper*upper-along*along)));
      for(const turn of [0,.22,-.22,.50,-.50,.88,-.88,1.28,-1.28]){
        candidate.copy(bend).applyAxisAngle(axis,turn).add(root).addScaledVector(axis,along);
        const movement=candidate.distanceTo(originalMid)+endMovement;
        if(movement>=score)continue;
        const hit=test(candidate,endCandidate,Math.min(depth-.00015,(score-movement)/30));
        const cost=hit*30+movement;
        if(hit<depth-.00015 && cost<score){score=cost;next=hit;bestMid.copy(candidate);bestEnd.copy(endCandidate);}
      }
    }
    if(next===depth)break;
    mid.copy(bestMid);end.copy(bestEnd);depth=next;axisPole.subVectors(mid,root);
  }
  // A fixed ankle can trap a seated calf inside the cushion. Explore nearby
  // knee directions, then solve the ankle on its fixed-length shin (on the
  // floor circle for a planted foot). Prefer the original motion when clear.
  if(leg && depth>.007 && rootDepth<depth-.002){
    let best=depth*40+mid.distanceTo(originalMid)+end.distanceTo(originalEnd);
    const baseDir=originalMid.clone().sub(root).normalize(),swing=vec(),footDir=vec();
    for(const elevation of [0,.20,-.20,.42,-.42,.70,-.70,1.00])for(const azimuth of [0,.27,-.27,.62,-.62,1.02,-1.02]){
      swing.copy(baseDir).applyAxisAngle(upAxis,azimuth);
      const right=vec().crossVectors(upAxis,swing);
      if(right.lengthSq()<1e-5)right.set(1,0,0);else right.normalize();
      swing.applyAxisAngle(right,-elevation);
      candidate.copy(root).addScaledVector(swing,upper);
      footDir.subVectors(originalEnd,candidate);
      if(lock==='foot'){
        const dy=originalEnd.y-candidate.y;if(Math.abs(dy)>=lower)continue;
        footDir.y=0;if(footDir.lengthSq()<1e-6)footDir.set(0,0,1);
        endCandidate.copy(candidate).addScaledVector(footDir.normalize(),Math.sqrt(lower*lower-dy*dy));endCandidate.y=originalEnd.y;
      }else endCandidate.copy(candidate).addScaledVector(footDir.normalize(),lower);
      const moved=endCandidate.distanceTo(originalEnd);
      if(moved>.24)continue;
      const movement=candidate.distanceTo(originalMid)+moved;
      if(movement>=best)continue;
      const hit=test(candidate,endCandidate,(best-movement)/40),cost=hit*40+movement;
      if(cost<best){best=cost;depth=hit;mid.copy(candidate);end.copy(endCandidate);}
    }
  }
  // A thin board between the endpoints can trap a local push on the wrong face.
  // Try an intact two-bone chain on either side while preserving bone lengths.
  if(depth>.002 && rootDepth<depth-.001){
    let best=Infinity,bestDepth=depth;
    const bestMid=mid.clone(),bestEnd=end.clone();
    for(const height of [0,.045,.10,.17,-.055,-.13])for(const shift of [0,.09,-.09,.18,-.18]){
      endCandidate.copy(originalEnd);
      endCandidate.z+=shift;
      if(lock!=='foot')endCandidate.y+=height;
      else endCandidate.x+=height;
      axis.subVectors(endCandidate,root);
      const dist=cl(axis.length(),Math.abs(upper-lower)+.004,upper+lower-.002);
      axis.normalize();endCandidate.copy(root).addScaledVector(axis,dist);
      if(lock==='foot' && Math.abs(endCandidate.y-originalEnd.y)>.015)continue;
      const along=(upper*upper-lower*lower+dist*dist)/(2*dist);
      const radius=Math.sqrt(Math.max(0,upper*upper-along*along));
      bend.subVectors(originalMid,root).addScaledVector(axis,-originalMid.clone().sub(root).dot(axis));
      if(bend.lengthSq()<1e-8)continue;
      bend.normalize().multiplyScalar(radius);
      for(const angle of [0,.30,-.30,.65,-.65,1.05,-1.05]){
        candidate.copy(bend).applyAxisAngle(axis,angle).add(root).addScaledVector(axis,along);
        const movement=candidate.distanceTo(originalMid)+endCandidate.distanceTo(originalEnd)*(lock?1.6:1);
        if(movement>=best)continue;
        const hit=test(candidate,endCandidate,Math.min(depth-.0002,(best-movement)/120));
        if(hit>=depth-.0002)continue;
        const cost=hit*120+movement;
        if(cost<best){best=cost;bestDepth=hit;bestMid.copy(candidate);bestEnd.copy(endCandidate);}
      }
    }
    mid.copy(bestMid);end.copy(bestEnd);depth=bestDepth;
  }
  if(stats && depth>stats.after){
    stats.after=depth;
    if(depth>.005){
      let max=0;
      for(const [start,finish,r0,r1,part] of [[root,mid,radii[0],radii[1],'upper'],[mid,end,radii[1],radii[2],'lower']]){
        const n=Math.max(1,Math.ceil(start.distanceTo(finish)/.032));
        for(let i=0;i<=n;i++){
          const t=i/n,detail={};
          const hit=penetration(probe.lerpVectors(start,finish,t),r0+(r1-r0)*t,solids,c1,detail);
          if(hit>max){max=hit;stats.obstacle={part,kind:detail.kind,t,site:probe.toArray(),center:detail.center?.toArray()};}
        }
      }
    }
  }
}
