import {softenCharacter} from './reference-character.mjs?v=reference3';
import {makeBodyHighlight} from './reflection-highlight.mjs?v=reference3';
import {strideAt,stanceOffset} from './reflection-walk.mjs?v=reference3';
import {findShoeSole} from './reflection-sole.mjs?v=reference3';
import * as T from 'three';
import {clearLimb,penetration,clearBodyPath,limbOverlap} from './reflection-collision.mjs?v=reference3';
import {findSeatContacts} from './reflection-seat-contact.mjs?v=reference3';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {TGALoader} from 'three/addons/loaders/TGALoader.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {applyMeasuredGaze,measuredHeadRotation} from './reflection-gaze.mjs?v=reference3';

const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const up = vec(0,1,0);
const clip = T.MathUtils.clamp;
let template;
function loadTemplate() {
  if (!template) {
    const folder = new URL('../models/student/',import.meta.url).href;
    const manager = new T.LoadingManager();
    manager.addHandler(/\.tga$/i,new TGALoader(manager));
    const texturesReady = new Promise((resolve,reject) => {
      manager.onLoad = resolve;
      manager.onError = url => reject(new Error('无法载入学生模型素材：'+url.split('/').pop()));
    });
    const body = new FBXLoader(manager).setResourcePath(folder).loadAsync(folder+'student.fbx');
    template = Promise.all([body,texturesReady]).then(([student]) => softenCharacter(student))
      .catch(error => { template = null; throw error; });
  }
  return template;
}

// Convert camera-relative vectors into the student's shoulder frame. Constrain
// the result so that a foreshortened limb or bad depth sample cannot flip a joint.
function poseDirections(frame) {
  const aspect = clip(Number(frame.aspect) || 1.6,.4,3);
  const points = (frame.landmarks || []).map(p =>
    p && (p.visibility ?? 1) >= .6 && [p.x,p.y,p.z].every(Number.isFinite)
      ? vec(p.x*aspect,-p.y,-p.z*aspect*.65) : null);
  const shoulder = points[11] && points[12] && points[11].clone().sub(points[12]);
  const hips = points[23] && points[24] && points[23].clone().sub(points[24]);
  const side = shoulder || hips || vec(1,0,0);
  side.y = 0;
  if (side.lengthSq() < .0003) side.set(1,0,0);
  side.normalize();
  const front = side.clone().cross(up);
  function direction(a,b) {
    if (!a || !b) return null;
    const d = b.clone().sub(a);
    if (d.lengthSq()<.00008) return null;
    return vec(d.dot(side),d.y,d.dot(front)).normalize();
  }
  function center(i,j) {
    return points[i] && points[j] ? points[i].clone().lerp(points[j],.5) : null;
  }
  const chest = center(11,12), pelvis = center(23,24);
  return {present:Boolean(chest || (pelvis && (points[11] || points[12]))), chest:direction(pelvis,chest),
    neck:direction(chest,center(7,8)), limb:(a,b)=>direction(points[a],points[b])};
}
// Orientation of a segment and its bend plane, including twist about the
// segment. A direction alone leaves elbow and palm roll undetermined.
function basis(forward, across) {
  const x=forward.clone().normalize();
  const y=across.clone().addScaledVector(x,-across.dot(x));
  if (y.lengthSq()<1e-7) return null;
  y.normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)));
}
function sourceTrust(points,indices,low=.59,high=.88) {
  const confidence=Math.min(...indices.map(i=>{
    const p=points?.[i];
    return p && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1 ? (p.visibility??0) : 0;
  }));
  return clip((confidence-low)/(high-low),0,1);
}
// Retarget each measured arm in the torso's horizontal coordinate frame.
// Require the projected metric segments to agree with visible video joints.
function measuredArm(frame,i) {
  const image=frame.sourceLandmarks, world=frame.sourceWorldLandmarks;
  const ids=[11,12,13+i,15+i];
  if(!ids.every(j=>[image?.[j]?.x,image?.[j]?.y,world?.[j]?.x,world?.[j]?.y,world?.[j]?.z].every(Number.isFinite)))return null;
  const toModel=p=>vec(p.x,-p.y,-p.z);
  const side=toModel(world[11]).sub(toModel(world[12]));side.y=0;
  if(side.lengthSq()<.0225)return null;
  side.normalize();const front=side.clone().cross(up);
  const sh=11+i,el=13+i,wr=15+i;
  const segment=(a,b)=>{
    const delta=toModel(world[b]).sub(toModel(world[a]));
    if(delta.length()<.09||delta.length()>.55)return null;
    return vec(delta.dot(side),delta.y,delta.dot(front)).normalize();
  };
  const upper=segment(sh,el),lower=segment(el,wr);
  if(!upper||!lower)return null;
  const smooth=T.MathUtils.smoothstep;
  const agreement=(a,b)=>{
    const dx=(image[b].x-image[a].x)*(frame.sourceAspect||1),dy=image[b].y-image[a].y;
    const wx=world[b].x-world[a].x,wy=world[b].y-world[a].y;
    const length=Math.hypot(dx,dy)*Math.hypot(wx,wy);
    if(length<.0005)return .55; // largely points along the camera ray
    return smooth((dx*wx+dy*wy)/length,-.30,.55);
  };
  const pointTrust=indices=>{
    const visibility=Math.min(...indices.map(j=>image[j].visibility??0));
    const margin=Math.min(...indices.map(j=>Math.min(image[j].x,1-image[j].x,image[j].y,1-image[j].y)));
    return smooth(visibility,.48,.76)*smooth(margin,-.13,.008);
  };
  const trust=pointTrust(ids);
  const weight=trust*Math.min(agreement(sh,el),agreement(el,wr));
  // A close-up can crop out the elbow while leaving shoulder and wrist in
  // view. Preserve their displacement without claiming a measured elbow.
  const endpointTrust=pointTrust([11,12,wr]);
  const displacement=toModel(world[wr]).sub(toModel(world[sh]));
  const limbLength=toModel(world[sh]).distanceTo(toModel(world[el]))+toModel(world[el]).distanceTo(toModel(world[wr]));
  const endpoint=vec(displacement.dot(side),displacement.y,displacement.dot(front)).divideScalar(limbLength);
  const imageSpan=(a,b)=>Math.hypot((image[b].x-image[a].x)*(frame.sourceAspect||1),image[b].y-image[a].y);
  const shoulderSpan=Math.max(.04,imageSpan(11,12));
  const rayFraction=Math.hypot(displacement.x,displacement.y)/Math.max(.01,displacement.length());
  const foreshortened=(1-smooth(rayFraction,.22,.42))*(1-smooth(imageSpan(sh,wr)/shoulderSpan,.38,.70));
  const endpointWeight=endpointTrust*Math.max(agreement(sh,wr),foreshortened);
  // An elbow can point along the lens while both views still agree on the
  // wrist height. Retain that independently supported component.
  const pixelHeight=image[sh].y-image[wr].y,metricHeight=world[sh].y-world[wr].y;
  const sameDirection=pixelHeight*metricHeight>0 ? smooth(Math.abs(pixelHeight),.012,.065)*
    smooth(Math.abs(metricHeight),.03,.13) : 0;
  const level=(1-smooth(Math.abs(pixelHeight)/shoulderSpan,.12,.27))*(1-smooth(Math.abs(metricHeight),.035,.080));
  const heightWeight=endpointTrust*Math.max(sameDirection,level);
  let shoulderSlope=0;
  // Compare the two shoulder heights against the measured trunk, so whole
  // body roll does not get applied again as a shrug.
  if([23,24].every(j=>world[j]&&(world[j].visibility??0)>.56)){
    const axial=toModel(world[11]).lerp(toModel(world[12]),.5)
      .sub(toModel(world[23]).lerp(toModel(world[24]),.5)).normalize();
    const across=toModel(world[sh]).sub(toModel(world[12-i])).normalize();
    shoulderSlope=Math.asin(clip(across.dot(axial),-1,1));
  }
  const upperWeight=pointTrust([11,12,el])*agreement(sh,el);
  return Math.max(weight,endpointWeight,heightWeight,upperWeight)>0 ?
    {upper,lower,weight,heightWeight,shoulderSlope,endpoint,endpointWeight,upperWeight} : null;
}
// Adjust only the direction visible in the source image. The component along
// the camera ray stays with the metric model. A short projected segment has
// little directional information, even when the landmark score is high.
function matchSourceDirection(direction,frame,a,b,weight){
  if(!direction || !weight || !Number.isFinite(frame.faceCameraYaw))return direction;
  const points=frame.sourceLandmarks,trust=sourceTrust(points,[a,b],.55,.85);
  if(!trust)return direction;
  const dx=(points[b].x-points[a].x)*(frame.sourceAspect||1),dy=points[a].y-points[b].y;
  const span=Math.hypot(dx,dy),strength=weight*trust*T.MathUtils.smoothstep(span,.022,.075);
  if(!strength)return direction;
  const yaw=frame.faceCameraYaw,right=vec(Math.cos(yaw),0,-Math.sin(yaw));
  const toward=vec(Math.sin(yaw),0,Math.cos(yaw)),depth=direction.dot(toward);
  const radius=Math.sqrt(Math.max(0,1-depth*depth));
  if(radius<.12)return direction;
  const target=right.multiplyScalar(dx*radius/span).addScaledVector(up,dy*radius/span).addScaledVector(toward,depth);
  const axis=new T.Quaternion().setFromUnitVectors(direction,target.normalize());
  return direction.applyQuaternion(new T.Quaternion().slerp(axis,strength)).normalize();
}
function footLift(points,support) {
  const confidence=sourceTrust(points,[11,12,23,24,27,28],.40,.75);
  if (!confidence || support>=.95) return [0,0];
  const torsoHeight=Math.abs((points[23].y+points[24].y-points[11].y-points[12].y)*.5);
  if (torsoHeight<.05) return [0,0];
  // Single-view ankle separation is approximate. Keep one planted foot and
  // attenuate uncertain small differences instead of inventing a walk cycle.
  const difference=(points[28].y-points[27].y)*.36/torsoHeight;
  const lift=clip(Math.abs(difference)-.012,0,.10)*confidence*(1-support);
  return difference>0?[lift,0]:[0,lift];
}
function axialTilt(measured, sideLimit, backLimit, frontLimit) {
  const dir=measured || up;
  const angle=(n,lo,hi)=>clip(Math.atan2(n,Math.max(.15,dir.y)),lo*Math.PI/180,hi*Math.PI/180);
  const lateral=angle(dir.x,-sideLimit,sideLimit), forward=angle(dir.z,-backLimit,frontLimit);
  return new T.Quaternion().setFromUnitVectors(up,vec(Math.tan(lateral),1,Math.tan(forward)).normalize());
}
export async function createReflectionAvatar(scene,withHighlight=false) {
  const model = cloneSkeleton(await loadTemplate());
  const rig = new T.Group();
  rig.add(model); scene.add(rig);
  const bones = {};
  model.traverse(n => {
    if (n.isBone) bones[n.name.replace(/[^a-z0-9]/gi,'').replace(/^Bip01/i,'')] = n;
    if (n.isMesh) {
      n.frustumCulled=false;
      n.castShadow=true;
    }
  });
  model.updateMatrixWorld(true);
  const height = new T.Box3().setFromObject(model).getSize(vec()).y;
  model.scale.multiplyScalar(1.5/height);
  const pos = name => bones[name].getWorldPosition(vec());
  const left = pos('LThigh').sub(pos('RThigh'));
  model.rotateOnWorldAxis(up, Math.atan2(left.z,left.x));
  model.updateMatrixWorld(true);
  const highlight=withHighlight?makeBodyHighlight(model,bones):null;
  const rest = Object.values(bones).map(b=>[b,b.quaternion.clone()]);
  const soles=Object.fromEntries(['L','R'].map(side=>[side,findShoeSole(model,bones[side+'Foot'],bones[side+'Toe0'])]));
  const sampleSeat=findSeatContacts(model,bones);
  const ankleHeight=(soles.L.ankleHeight+soles.R.ankleHeight)/2;
  function aim(from,to,dir) {
    const bone=bones[from];
    const current=pos(to).sub(pos(from)).normalize();
    turn(bone,new T.Quaternion().setFromUnitVectors(current,dir.clone().normalize()));
  }
  function turn(bone,rotation) {
    const worldQ=rotation.clone().multiply(bone.getWorldQuaternion(new T.Quaternion()));
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(worldQ));
  }
  function alignPlane(bone,from,side,to,pole) {
    const original=basis(from,side), target=basis(to,pole);
    if (original && target) turn(bone,target.multiply(original.invert()));
  }
  const lengths = {};
  const armLengths={};
  for (const prefix of ['L','R']) {
    armLengths[prefix] = [pos(prefix+'UpperArm').distanceTo(pos(prefix+'Forearm')),
      pos(prefix+'Forearm').distanceTo(pos(prefix+'Hand'))];
    lengths[prefix] = [pos(prefix+'Thigh').distanceTo(pos(prefix+'Calf')),
      pos(prefix+'Calf').distanceTo(pos(prefix+'Foot'))];
  }
  const armHistory=[null,null];
  function placeArm(prefix,sign,i,d,support,trust,palm,surfaces,contacts,seen,measured,solids,stats,frame) {
    const last=armHistory[i], delta=frame.t-last?.time;
    const follow=last && Number.isFinite(delta) && delta>=0 && delta<=.25 && last.shot===frame.shot;
    const [upper,lower]=armLengths[prefix];
    const evidence=frame.limbPlayback?.arms[i];
    const hold=evidence?.hold??0;
    const dynamic=1-hold;
    if(hold && evidence.sample){
      const steady=measuredArm(evidence.sample,i);
      if(steady && measured){
        for(const key of ['upper','lower','endpoint'])measured[key].lerp(steady[key],hold);
        for(const key of ['weight','heightWeight','upperWeight','endpointWeight','shoulderSlope'])
          measured[key]=T.MathUtils.lerp(measured[key],steady[key],hold);
      }else if(hold>.5)measured=steady;
    }
    if(hold && evidence.support){
      const stable={};
      for(const key of new Set([...Object.keys(contacts||{}),...Object.keys(evidence.support)]))
        stable[key]=T.MathUtils.lerp(contacts?.[key]??0,evidence.support[key]??0,hold);
      contacts=stable;
    }
    if(hold && !evidence.sample && measured){
      for(const key of ['weight','heightWeight','upperWeight','endpointWeight'])measured[key]*=dynamic;
    }

    if(measured && evidence){
      const release=Math.max(evidence.move,1-support)*dynamic;
      matchSourceDirection(measured.upper,frame,11+i,13+i,evidence.upper*release);
      matchSourceDirection(measured.lower,frame,13+i,15+i,evidence.visible*release);
    }
    if(measured){
      // There is no clavicle landmark. Infer its modest excursion from
      // observed shoulder asymmetry and humeral elevation, then solve from
      // the updated shoulder joint. Both shoulder girdles move independently.
      const effort=T.MathUtils.smoothstep(measured.upper.y,-.40,.86);
      const lift=(clip(measured.shoulderSlope,-.16,.16)+.30*effort)*measured.upperWeight;
      const forward=clip(measured.upper.z,-.40,1)*.12*measured.upperWeight;
      const collar=pos(prefix+'UpperArm').sub(pos(prefix+'Clavicle')).normalize();
      collar.applyAxisAngle(vec(0,0,1),sign*lift).applyAxisAngle(up,-sign*forward);
      aim(prefix+'Clavicle',prefix+'UpperArm',collar);
    }
    const shoulder=pos(prefix+'UpperArm');
    const upperEvidence=d.limb(11+i,13+i), lowerEvidence=d.limb(13+i,15+i);
    const upperDir=vec(sign*.12,-.97,.20).normalize();
    const handVisible=evidence?Math.max(evidence.visible,hold&&evidence.sample?1:0):1;
    const supportedReach=support*handVisible;
    const lowerDir=vec(-sign*.05,-.85,.29).lerp(vec(-sign*.09,-.13,.99),supportedReach).normalize();
    if (upperEvidence) upperDir.lerp(upperEvidence,(.52+.25*trust)*dynamic*(evidence?.upper??1));
    if (lowerEvidence) lowerDir.lerp(lowerEvidence,(.58+.25*trust)*dynamic*handVisible);
    // Use the wrist as the reach target. Solve one fixed-length elbow hinge
    // instead of assigning unrelated rotations to the two arm segments.
    const reach=upperDir.multiplyScalar(upper).addScaledVector(lowerDir,lower);
    reach.x=sign*clip(sign*reach.x,-.105-.08*trust,.17+.12*trust);
    reach.z=clip(reach.z,T.MathUtils.lerp(.035,.145,supportedReach)-.25*trust,.40);
    reach.y=clip(reach.y,-upper-lower+.012,-.075+.34*trust);
    if(measured){
      const observed=measured.upper.clone().multiplyScalar(upper).addScaledVector(measured.lower,lower);
      reach.lerp(observed,measured.weight);
      const endpoint=measured.endpoint.clone().multiplyScalar(upper+lower);
      reach.lerp(endpoint,measured.endpointWeight*(1-measured.weight));
      reach.y=T.MathUtils.lerp(reach.y,T.MathUtils.lerp(endpoint.y,observed.y,measured.weight),measured.heightWeight);
    }
    if(steps.length){
      const relaxed=vec(sign*.065,-(upper+lower)*.9,.025)
        .addScaledVector(travel,-steps[i][2]*(upper+lower)*.48);
      reach.lerp(relaxed,walk.weight*(1-(measured?.weight||0)));
    }
    function solve(offset,contactWeight=0,checkSolids=false) {
      const confidence=measured?.weight||0;
      const distance=clip(offset.length(),Math.abs(upper-lower)+.105-.068*confidence,(upper+lower)*(.968+.029*confidence));
      const axis=offset.normalize();
      const pole=vec(sign*(.23+clip(sign*(upperEvidence?.x||0)*.25,-.13,.28)),-1,-.30);
      if (upperEvidence) pole.lerp(upperEvidence,.32*trust*dynamic);
      if(measured)pole.lerp(measured.upper,measured.upperWeight);
      pole.addScaledVector(axis,-pole.dot(axis));
      if(pole.lengthSq()<.0001){
        pole.set(sign,0,0).addScaledVector(axis,-sign*axis.x);
      }
      pole.normalize();
      if(checkSolids && follow){
        // Keep the bend plane continuous even when the arm nearly straightens
        // and the estimated elbow suddenly changes sides.
        const previous=last.pole.clone().addScaledVector(axis,-last.pole.dot(axis));
        if(previous.lengthSq()>.0001){
          previous.normalize();
          const angle=Math.atan2(axis.dot(previous.clone().cross(pole)),previous.dot(pole));
          pole.copy(previous).applyAxisAngle(axis,clip(angle,-6*delta,6*delta));
        }
      }
      const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
      const elbow=shoulder.clone().addScaledVector(axis,along)
        .addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
      const wrist=shoulder.clone().addScaledVector(axis,distance);
      if(checkSolids)clearLimb(shoulder,elbow,wrist,[.051,.037,.024],solids,contactWeight>.6?'hand':null,stats);
      if(checkSolids && follow && last.upper && delta>0){
        const upperNow=elbow.clone().sub(shoulder).normalize(),lowerNow=wrist.clone().sub(elbow).normalize();
        const angle=Math.max(last.upper.angleTo(upperNow),last.lower.angleTo(lowerNow));
        const limit=(4.0+3.5*(evidence?.move||0))*delta;
        if(angle>limit){
          const qu=new T.Quaternion().setFromUnitVectors(last.upper,upperNow);
          const ql=new T.Quaternion().setFromUnitVectors(last.lower,lowerNow);
          const resolved=limbOverlap(shoulder,elbow,wrist,[.051,.037,.024],solids);
          // Test successive small movements on the same side of the board.
          // Preserve both bone lengths and defer to the clearance solution
          // when no continuous candidate is feasible in the moving room.
          for(const fraction of [1,.55,.20,0]){
            const t=fraction*limit/angle;
            const e=last.upper.clone().applyQuaternion(new T.Quaternion().slerp(qu,t)).multiplyScalar(upper).add(shoulder);
            const w=last.lower.clone().applyQuaternion(new T.Quaternion().slerp(ql,t)).multiplyScalar(lower).add(e);
            if(limbOverlap(shoulder,e,w,[.051,.037,.024],solids)<=Math.max(.0015,resolved)){
              elbow.copy(e);wrist.copy(w);break;
            }
          }
        }
      }
      const fore=wrist.clone().sub(elbow).normalize();
      alignPlane(bones[prefix+'UpperArm'],pos(prefix+'Forearm').sub(shoulder),
        pos(prefix+'Hand').sub(pos(prefix+'Forearm')),elbow.clone().sub(shoulder),fore);
      aim(prefix+'Forearm',prefix+'Hand',fore);
      // A seated hand points along the forearm with its palm towards the desk.
      const hand=pos(prefix+'Hand'), nearThumb=pos(prefix+'Finger1'), outside=pos(prefix+'Finger4');
      const knuckles=nearThumb.clone().lerp(outside,.5).sub(hand);
      const thumbSide=vec(-sign*T.MathUtils.lerp(.30,1,support),0,1-support);
      const fingertips=fore.clone(); fingertips.y-=.075;
      if (palm?.weight*dynamic>0) {
        // Pose landmarks define the direction and roll of the hand. Limit wrist
        // deflection relative to the solved forearm, which has its own IK target.
        const base=basis(fingertips,thumbSide);
        const targetForward=vec(...palm.values.slice(0,3)).normalize();
        const deflect=new T.Quaternion().setFromUnitVectors(fore,targetForward);
        const identity=new T.Quaternion(), angle=identity.angleTo(deflect);
        const allowed=identity.clone().slerp(deflect,Math.min(1,.73/(angle||1)));
        const target=basis(fore.clone().applyQuaternion(allowed),vec(...palm.values.slice(3)));
        if(base && target){
          const difference=base.angleTo(target);
          const trust=palm.weight*dynamic*clip((Math.PI-difference)/.54,0,1);
          const measured=base.slerp(target,trust*Math.min(1,1.45/(difference||1)));
          fingertips.set(1,0,0).applyQuaternion(measured);
          thumbSide.set(0,1,0).applyQuaternion(measured);
        }
      }
      if(contactWeight){
        const direction=fore.clone();direction.y=-.07;direction.normalize();
        fingertips.lerp(direction,contactWeight*.9);
        thumbSide.lerp(vec(-sign,0,0),contactWeight*.85);
      }
      alignPlane(bones[prefix+'Hand'],knuckles,nearThumb.sub(outside),fingertips,thumbSide);
    }
    // Lower envelope of the fingertip pads, including a small skin offset
    // below the terminal bones. All distances are in avatar model units.
    function contactPad(){
      let lowest=pos(prefix+'Finger12');
      for(const suffix of ['Finger22','Finger32','Finger42']){
        const p=pos(prefix+suffix);
        if(p.y<lowest.y)lowest=p;
      }
      lowest.y-=.006;return lowest;
    }
    solve(reach.clone());
    const freeWrist=pos(prefix+'Hand'), initial=contactPad();
    let chosen=null,score=-Infinity,weight=0;
    // Pick only surfaces supported by the observed hand location in this
    // video. A device on a far shelf cannot pull the arm through the body.
    for(const item of surfaces){
      let evidence=(contacts?.[item.id]||0)*handVisible;
      if(item.kind==='keyboard' && evidence>.02){
        const desk=surfaces.reduce((s,v)=>v.kind==='table'?Math.max(s,(contacts?.[v.id]||0)*handVisible):s,0);
        evidence=Math.max(evidence,desk*Math.min(1,evidence/.12));
      }
      if(!evidence)continue;
      const home=vec(sign*.088,initial.y,.36);
      const point=item.closestPoint(initial.clone().lerp(home,hold));
      if(item.kind==='armrest' && point.x*sign<-.025)continue;
      const wristTarget=freeWrist.clone().add(point.clone().sub(initial));
      const excess=Math.max(0,wristTarget.distanceTo(shoulder)-(upper+lower)*.967);
      const reachability=1-clip(excess/.055,0,1);
      const preference=item.kind==='table'?0:.14;
      const rank=evidence*reachability+preference-point.distanceTo(initial)*.25;
      if(reachability>.05 && rank>score){chosen=item;weight=(1-(1-evidence)**3)*reachability;score=rank;}
    }
    if(!chosen && support>.9 && (seen<.54 || (hold>.5&&!evidence?.sample))){
      // Occluded seated hands can rest on the thighs instead of hanging
      // in midair. This is a completion, not a measured desktop contact.
      const lap=pos(prefix+'Thigh').lerp(pos(prefix+'Calf'),.56);
      lap.y+=.060;
      chosen={kind:'lap',closestPoint:()=>lap.clone()};
      weight=Math.max(hold,1-(1-clip((.54-seen)/.18,0,1))**3);
    }
    let target=chosen?.closestPoint(initial.clone().lerp(vec(sign*.088,initial.y,.36),hold));
    if(target && chosen.kind!=='lap')target=chosen.closestPoint(target.clone().add(vec(0,0,.016)));
    if(chosen && weight>0){
      const blended=initial.clone().lerp(target,weight);
      for(let pass=0;pass<3;pass++){
        const pad=contactPad(),correction=blended.clone().sub(pad);
        if(pass && correction.lengthSq()<.000001)break;
        const desired=pos(prefix+'Hand').add(correction).sub(shoulder);
        solve(desired,weight);
      }
    }
    // A departing or standing hand can pass the side of a desk. Correct
    // only intervening solid material; never latch it back onto the desk.
    if(!chosen){
      const hand=contactPad();
      for(const face of surfaces){
        const site=face.closestPoint(hand), gap=hand.y-site.y;
        if(gap>=0 || gap<-.034 || Math.hypot(hand.x-site.x,hand.z-site.z)>.002)continue;
        const wrist=pos(prefix+'Hand');
        wrist.y+=-gap+.003;
        solve(wrist.sub(shoulder));break;
      }
    }
    const endpoint=pos(prefix+'Hand').sub(shoulder);
    if(follow){
      // Moving between a lap, armrest and desk changes the contact target.
      // Approach that target at a finite speed before enforcing solid contact.
      const step=endpoint.clone().sub(last.reach);
      const maxSpeed=T.MathUtils.lerp(1.45,3.4,Math.max(measured?.weight||0,1-support));
      step.clampLength(0,maxSpeed*delta);
      endpoint.copy(last.reach).add(step);
    }
    if(solids.length || follow)solve(endpoint,weight,true);
    if(Number.isFinite(frame.t)){
      const reach=pos(prefix+'Hand').sub(shoulder);
      const axis=reach.clone().normalize(),pole=pos(prefix+'Forearm').sub(shoulder);
      pole.addScaledVector(axis,-pole.dot(axis));
      const e=pos(prefix+'Forearm'),w=pos(prefix+'Hand');
      armHistory[i]={time:frame.t,shot:frame.shot,reach,pole:pole.normalize(),
        upper:e.clone().sub(shoulder).normalize(),lower:w.sub(e).normalize()};
    } else armHistory[i]=null;
    const pad=contactPad();
    const nearest=chosen || surfaces.reduce((best,item)=>
      !best || item.closestPoint(pad).distanceToSquared(pad)<best.closestPoint(pad).distanceToSquared(pad)?item:best,null);
    if(!nearest)return {side:i?'右':'左',supported:false,pad};
    const site=nearest.closestPoint(pad),heightError=pad.y-site.y,edgeError=Math.hypot(pad.x-site.x,pad.z-site.z);
    return {side:i?'右':'左',surface:nearest.kind,id:nearest.id,weight,heightError,edgeError,pad,site,
      label:({table:'桌面',keyboard:'键盘',mouse:'鼠标',laptop:'键区',armrest:'椅扶手',lap:'腿面'})[nearest.kind],
      supported:nearest.kind!=='lap' && weight>.6 && Math.abs(heightError)<.023 && edgeError<.025};

  }
  function placeLeg(prefix,sign,d,seatBlend,lift,observed,solids,stats,allowFallback=true,alternative=null) {
    const i=prefix==='L'?0:1;
    const thigh=d.limb(23+i,25+i), shin=d.limb(25+i,27+i);
    const hip=pos(prefix+'Thigh');
    const evidence=limbEvidence?.legs[i];
    const seatedGate=evidence?evidence.visible*evidence.move:1;
    const upperGate=evidence?Math.max(seatedGate,evidence.upper*evidence.move):1;
    const drive=evidence?T.MathUtils.lerp(Math.max(evidence.visible,evidence.upper*.7),upperGate,seatBlend):1;
    if(observed && evidence){
      const attenuate=(v,w)=>v&&({...v,weight:v.weight*w});
      observed={...observed,upper:attenuate(observed.upper,drive),
        lower:attenuate(observed.lower,T.MathUtils.lerp(evidence.visible,seatedGate,seatBlend)),
        toe:attenuate(observed.toe,evidence.visible),ankleSeparation:observed.ankleSeparation*drive};
    }
    lift*=drive;
    // Solve the fixed-length two-bone chain to a floor contact. Vary the
    // foot placement from direction evidence inside a seated/standing stance.
    const [a,b]=lengths[prefix];
    const target=vec(hip.x+sign*clip(sign*((thigh?.x||0)*.17+(shin?.x||0)*.09)*drive,-.04,.14),
      ankleHeight+lift, hip.z+seatBlend*a*.92+clip((shin?.z||0)*.14*drive,-.13,.13));
    const pole=vec(sign*.06,0,1);
    if(observed?.upper?.weight){
      const upper=vec(...observed.upper.xyz), confidence=observed.upper.weight;
      matchSourceDirection(upper,sourceFrame,23+i,25+i,confidence);
      const kneeHigh=T.MathUtils.smoothstep(upper.y,-.06,.30);
      // The seated support allows a thigh to fold towards the chest. An unseen
      // lower leg stays below that knee with limited flexion until it reappears.
      const lower=vec(sign*.04,-.93,-.32).normalize();
      if(observed.lower?.weight){
        const direction=vec(...observed.lower.xyz);
        matchSourceDirection(direction,sourceFrame,25+i,27+i,observed.lower.weight);
        lower.lerp(direction,observed.lower.weight).normalize();
      }
      const measured=hip.clone().addScaledVector(upper,a).addScaledVector(lower,b);
      const swing=clip((observed.ankleSeparation||0)*4.0,0,1);
      // Uncertain evidence on the occluded opposite leg must not lift both feet.
      const supportRelease=T.MathUtils.smoothstep(confidence,.45,.75);
      const verticalWeight=Math.max(seatBlend*kneeHigh*supportRelease,swing*(observed.lower?.weight||0));
      const footHeight=Math.max(ankleHeight,measured.y,ankleHeight+(observed.ankleSeparation||0));
      measured.y=T.MathUtils.lerp(target.y,footHeight,verticalWeight);
      const trust=confidence*Math.max(kneeHigh*seatBlend,observed.lower?.weight||0);
      target.lerp(measured,trust);
      pole.lerp(upper,confidence);
    }
    // Keep some of the metric estimate: a single camera cannot resolve
    // the entire depth of a folded leg.
    const raised=.72*(evidence?.raised||0)*seatBlend;
    if(raised>.001 && !alternative && allowFallback){
      const im=sourceFrame.sourceLandmarks,hipPoint=im?.[23+i],kneePoint=im?.[25+i],shoulderPoint=im?.[11+i];
      if(hipPoint && kneePoint && shoulderPoint){
        const torsoPixels=Math.max(.06,Math.hypot((shoulderPoint.x-hipPoint.x)*sourceFrame.sourceAspect,shoulderPoint.y-hipPoint.y));
        const elevation=clip((hipPoint.y-kneePoint.y)*.40/torsoPixels,0,a*.78);
        const thighDir=observed?.upper?vec(...observed.upper.xyz):vec(sign*.08,0,1);
        matchSourceDirection(thighDir,sourceFrame,23+i,25+i,1);
        thighDir.y=0;if(thighDir.lengthSq()<.02)thighDir.set(sign*.06,0,1);
        thighDir.normalize().multiplyScalar(Math.sqrt(a*a-elevation*elevation));thighDir.y=elevation;
        const knee=hip.clone().add(thighDir),shinDir=vec(sign*.03,-.96,-.27).normalize();
        if(observed?.lower?.weight)shinDir.lerp(vec(...observed.lower.xyz),observed.lower.weight).normalize();
        const ankle=knee.clone().addScaledVector(shinDir,b);ankle.y=Math.max(ankleHeight,ankle.y);
        target.lerp(ankle,raised);pole.lerp(thighDir.normalize(),raised);
      }
    }
    if(steps.length){
      const trust=observed?.lower?.weight??0;
      const w=walk.weight*(1-trust);
      const rise=steps[i][1];
      const relativeLift=rise-steps[1-i][1];
      const ankle=vec(hip.x,ankleHeight+Math.min(.075,Math.max(0,relativeLift)*.19),hip.z)
        .addScaledVector(travel,stanceOffset(walk.phase,i));
      target.lerp(ankle,w);
      // Inferred swing should not cross the opposite leg when the tracked
      // torso and the travel direction differ during an exit turn.
      if(sign*(target.x-hip.x)<-.035)
        target.x=T.MathUtils.lerp(target.x,hip.x-sign*.035,w);
      if(relativeLift<=0 && trust<.65)target.y=T.MathUtils.lerp(target.y,ankleHeight,walk.weight);
    }
    if(walk?.riseGround>0){
      target.y=T.MathUtils.lerp(target.y,ankleHeight,walk.riseGround);
      // Bring the feet under the rising pelvis within the two-bone reach.
      target.z=T.MathUtils.lerp(target.z,hip.z+a*.26,walk.riseGround);
    }
    if(localLocks[i] && !alternative && steps.length){
      const liftDifference=steps[i][1]-steps[1-i][1];
      const weight=(1-T.MathUtils.smoothstep(liftDifference,-.02,.22))*walk.weight;
      target.x=T.MathUtils.lerp(target.x,localLocks[i].x,weight);
      target.z=T.MathUtils.lerp(target.z,localLocks[i].z,weight);
    }
    if(alternative){
      target.set(hip.x+sign*alternative.side,ankleHeight+alternative.lift,hip.z+alternative.forward);
      pole.set(sign*.14,0,1);
    }
    const sole=soles[prefix];
    const plant=1-T.MathUtils.smoothstep(target.y-ankleHeight,.006,.057);
    const toes=vec(sign*.03,-.20,1);
    if(observed?.toe?.weight)toes.lerp(vec(...observed.toe.xyz),observed.toe.weight*.65);
    function solveLeg() {
      const horizontal=Math.hypot(target.x-hip.x,target.z-hip.z);
      const extension=steps.length?(a+b)*(1-.018*walk.weight):a+b-.0001;
      const reach=Math.sqrt(Math.max(0,extension**2-(target.y-hip.y)**2));
      if(plant>.90 && horizontal>reach && horizontal>0){
        const scale=reach/horizontal;
        target.x=hip.x+(target.x-hip.x)*scale; target.z=hip.z+(target.z-hip.z)*scale;
      }
      const axis=target.clone().sub(hip);
      const dist=clip(axis.length(),Math.abs(a-b)+.012,a+b-.0001);
      axis.normalize();
      target.copy(hip).addScaledVector(axis,dist);
      const bend=pole.clone().addScaledVector(axis,-pole.dot(axis));
      if(bend.lengthSq()<.0001)bend.set(0,0,1).addScaledVector(axis,-axis.z);
      bend.normalize();
      const projection=(a*a-b*b+dist*dist)/(2*dist);
      const knee=hip.clone().addScaledVector(axis,projection)
        .addScaledVector(bend,Math.sqrt(Math.max(0,a*a-projection*projection)));
      clearLimb(hip,knee,target,[.055,.048,.032],solids,plant>.85?'foot':null,stats,true);
      aim(prefix+'Thigh',prefix+'Calf',knee.sub(hip));
      aim(prefix+'Calf',prefix+'Foot',target.clone().sub(pos(prefix+'Calf')));
      aim(prefix+'Foot',prefix+'Toe0',toes);
    }
    let contact;
    for(let pass=0;pass<3;pass++){
      solveLeg();
      contact=sole.sample();
      if(!plant)break;
      const level=new T.Quaternion().setFromUnitVectors(contact.normal,up);
      turn(bones[prefix+'Foot'],new T.Quaternion().slerp(level,plant));
      contact=sole.sample();
      if(Math.abs(contact.minY)<.0005||pass===2)break;
      target.y=Math.max(ankleHeight-.012,target.y-clip(contact.minY,-.045,.045)*plant);
    }
    let leg={hip:hip.clone(),knee:pos(prefix+'Calf'),ankle:pos(prefix+'Foot'),weight:observed?.upper?.weight||0,
      soleHeel:contact.heel,soleBall:contact.ball,solePatches:contact.points,planted:plant>.85 && Math.abs(contact.minY)<.012};
    if(allowFallback&&solids.length){
      const overlap=v=>Math.max(limbOverlap(v.hip,v.knee,v.ankle,[.055,.048,.032],solids),
        -Math.min(...v.solePatches.map(p=>p.y)));
      let best=overlap(leg);
      // No knee rotation or foot placement can remove a collision at the hip.
      // Stop searching once the current leg reaches that fixed lower bound.
      const lowerBound=best>.002?penetration(hip,.055,solids,vec()):0;
      if(best>Math.max(.002,lowerBound+.0001)){
        const joints=['Thigh','Calf','Foot'].map(s=>bones[prefix+s]);
        let rotations=joints.map(j=>j.quaternion.clone());
        // With an occluded shin, test a smaller estimated movement as well
        // as the full measured thigh direction. Keep the closest feasible fit.
        for(const gain of (observed?.upper?.weight?[.72,.38,0]:[])){
          const trial={...observed,upper:{...observed.upper,weight:observed.upper.weight*gain}};
          const alt=placeLeg(prefix,sign,d,seatBlend,lift,trial,solids,null,false);
          const severity=overlap(alt);
          if(severity+.003<best){leg=alt;best=severity;rotations=joints.map(j=>j.quaternion.clone());}
          if(best<.003 || best<=lowerBound+.0001)break;
        }
        if(best>Math.max(.002,lowerBound+.0001)){
          // When the knee is hidden behind a cushion the inferred hinge can point into the seat.
          // Compare reachable forward knee/foot placements against the actual cushion and floor.
          const rise=clip(leg.ankle.y-ankleHeight,0,.26);
          for(const up of (walk?.riseGround>.55?[0,.05,.10,.22]:[rise,0,.10,.22])){
            for(const side of [.04,.13,-.045]){
              for(const forward of [a*.86,a*1.15,a*.55]){
                const alt=placeLeg(prefix,sign,d,seatBlend,lift,null,solids,null,false,{side,forward,lift:up});
                const severity=overlap(alt);
                if(severity<best-.0001){best=severity;leg=alt;rotations=joints.map(j=>j.quaternion.clone());}
                if(best<.001 || best<=lowerBound+.0001)break;
              }
              if(best<.001 || best<=lowerBound+.0001)break;
            }
            if(best<.001 || best<=lowerBound+.0001)break;
          }
        }
        joints.forEach((j,k)=>j.quaternion.copy(rotations[k]));
      }
    }
    return leg;

  }
  let previousAvoidance=null,walk=null,travel=null,steps=[];
  // One world-space support point per foot, carried only between neighboring
  // playback times. Preserve the floor contact as the moving root turns.
  let limbEvidence=null,sourceFrame=null;
  const footLocks=[null,null],localLocks=[null,null];
  rig.visible=false;
  return {
    highlight:region=>highlight?.set(region),
    seatHeight:clip(lengths.L[1]+ankleHeight-.052,.30,.49),
    show(frame,{seated=true,seatBlend=seated?1:0,supports=[],solids=[],location,yaw,seatHeight}={}) {
      const support=Number.isFinite(seatBlend)?clip(seatBlend,0,1):Number(seated);
      limbEvidence=frame?.limbPlayback;sourceFrame=frame;
      walk=frame?.walk;travel=frame?.walkingDirection;
      steps=walk?.weight?[strideAt(walk.phase,0),strideAt(walk.phase,1)]:[];
      const d=frame && poseDirections(frame);
      rig.visible=Boolean(d?.present);
      if (!rig.visible){armHistory.fill(null);previousAvoidance=null;return null;}
      for (const [bone,q] of rest) bone.quaternion.copy(q);
      rig.position.set(0,0,0);
      for(let i=0;i<2;i++){
        const lock=footLocks[i],dt=frame.t-lock?.t;
        if(!steps.length||walk.weight<.65||lock?.shot!==frame.shot||!(dt>=0&&dt<.22))footLocks[i]=null;
        localLocks[i]=footLocks[i]&&location&&yaw?footLocks[i].world.clone().sub(location).applyQuaternion(yaw.clone().invert()):null;
      }
      const measuredHeight=Number.isFinite(frame.pelvisHeightScale)?frame.pelvisHeightScale:1;
      const extension=T.MathUtils.lerp(measuredHeight,(.928-.018*Math.cos(4*Math.PI*((walk?.phase??0)-.30))),walk?.weight||0);
      const seatedHeight=Number.isFinite(seatHeight)?seatHeight+.080:.52;
      const hipHeight=T.MathUtils.lerp((lengths.L[0]+lengths.L[1])*extension+ankleHeight-.015*(1-(walk?.weight||0)),seatedHeight,support);
      // Shift weight towards the supporting leg, tilt forward to rise, then
      // carry the shoulders opposite the hips. Keep source upper-body motion.
      const stepLoad=steps.length?clip((steps[1][1]-steps[0][1])*2,-1,1)*walk.weight:0;
      const transfer=walk?.riseGround??0;
      rig.position.sub(pos('Pelvis')).add(vec(.018*stepLoad,hipHeight,.022*transfer));
      // In this particular FBX both thighs descend from Spine and both
      // clavicles descend from Neck. Use the independent lumbar/chest bones
      // and the head itself so the pelvis stays seated and head motion cannot
      // lift a shoulder. Split trunk flexion across two joints.
      const source=frame.sourceLandmarks;
      const confidence=sourceTrust(source,[11,12,23,24]);
      const lifts=footLift(source,support);
      if(frame.limbPlayback?.still && frame.limbPlayback.chestRef){
        const reference=poseDirections({landmarks:frame.limbPlayback.chestRef,aspect:1}).chest;
        if(reference&&d.chest)d.chest.lerp(reference,frame.limbPlayback.still).normalize();
      }
      const trunk=axialTilt(d.chest,13,15+5*confidence,24+16*confidence);
      if(transfer || stepLoad){
        const shift=new T.Quaternion().setFromEuler(new T.Euler(
          transfer*.17+(walk?.weight??0)*.035,0,stepLoad*.038,'YXZ'));
        trunk.premultiply(shift);
      }
      const lumbar=new T.Quaternion().slerp(trunk,.58);
      turn(bones.Spine1,lumbar);
      turn(bones.Spine2,trunk.clone().multiply(lumbar.clone().invert()));
      if(steps.length){
        const twist=clip(steps[0][2]-steps[1][2],-1,1)*.09*walk.weight;
        turn(bones.Spine2,new T.Quaternion().setFromAxisAngle(up,twist));
      }
      const measuredHead=measuredHeadRotation(frame);
      const head=axialTilt(d.neck,16,17,27);
      const face=frame.detail?.head;
      if(face?.weight>0) {
        const [pitch,yaw,roll]=face.values;
        head.slerp(new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')),face.weight);
      }
      if(measuredHead)head.slerp(measuredHead,clip(frame.faceWeight??1,0,1));
      turn(bones.Head,head.clone().multiply(trunk.clone().invert()));
      if(measuredHead)applyMeasuredGaze(frame.faceObservation,head,bones,turn);
      const collision={body:{before:0,after:0},torso:{before:0,after:0},arms:{before:0,after:0},legs:{before:0,after:0},solids:solids.length};
      function bodySites(){
        return [[pos('Pelvis'),.065],[pos('Spine1'),.095],[pos('Spine2'),.107],[pos('Neck'),.065],
          ...['L','R'].map(side=>[pos('Spine2').lerp(pos(side+'UpperArm'),.48),.087])];
      }
      const torsoOverlap=()=>Math.max(...bodySites().map(([p,r])=>penetration(p,r,solids,vec())));
      collision.torso.before=torsoOverlap();
      let verticalBounds=null;
      if(solids.length){
        const elapsed=frame.t-previousAvoidance?.t;
        const contiguous=previousAvoidance?.shot===frame.shot && elapsed>=0 && elapsed<.24;
        let prior=null;
        if(contiguous && location && yaw){
          const previous=previousAvoidance.world.clone().sub(location).applyQuaternion(yaw.clone().invert());
          const pelvis=pos('Pelvis');
          const verticalStep=(1.15-.47*support)*elapsed;
          verticalBounds=[previous.y-verticalStep,previous.y+verticalStep];
          rig.position.y+=clip(pelvis.y,previous.y-verticalStep,previous.y+verticalStep)-pelvis.y;
          prior={x:previous.x-pelvis.x,z:previous.z-pelvis.z,weight:.95,maxStep:(1.65-.95*support)*elapsed};
        }
        const sites=bodySites();
        for(const [i,prefix] of ['L','R'].entries()){
          const leg=placeLeg(prefix,i?-1:1,d,support,lifts[i],frame.legEvidence?.[i],[],null);
          for(const [from,to,r1,r2] of [[leg.hip,leg.knee,.055,.048],[leg.knee,leg.ankle,.048,.032]]){
            const n=Math.ceil(from.distanceTo(to)/.031);
            for(let j=0;j<=n;j++)sites.push([from.clone().lerp(to,j/n),T.MathUtils.lerp(r1,r2,j/n)]);
          }
        }
        const offset=clearBodyPath(rig,sites,solids,prior,collision.body,support);
        collision.body.offset={x:offset.x,z:offset.z};
      }
      const seat=solids.find(box=>box.primarySeat);
      if(seat && support>.54){
        const weight=T.MathUtils.smoothstep(support,.54,.94);
        for(let pass=0;pass<4;pass++){
          for(const [i,prefix] of ['L','R'].entries())placeLeg(prefix,i?-1:1,d,support,lifts[i],frame.legEvidence?.[i],solids,null);
          const sample=sampleSeat(seat);
          if(pass===0)collision.seatBefore=sample;
          if(sample.min==null||Math.abs(sample.min)<.001||pass===3)break;
          const y=pos('Pelvis').y;
          let shift=clip(-sample.min,-.085,.085)*weight;
          if(verticalBounds)shift=clip(y+shift,verticalBounds[0],verticalBounds[1])-y;
          rig.position.y+=shift;
          if(Math.abs(shift)<.0001)break;
        }
      }
      if(solids.length){
        const world=pos('Pelvis');if(location&&yaw)world.applyQuaternion(yaw).add(location);
        previousAvoidance={world,t:frame.t,shot:frame.shot};
      }
      const hands=[], legs=[];
      for (const [i,prefix] of ['L','R'].entries()) {
        const sign=i===0?1:-1;
        legs.push(placeLeg(prefix,sign,d,support,lifts[i],frame.legEvidence?.[i],solids,collision.legs));
        const leg=legs[i];
        if(location&&yaw&&steps.length&&walk.weight>=.65){
          const liftDifference=steps[i][1]-steps[1-i][1];
          if(liftDifference>.22)footLocks[i]=null;
          else if(footLocks[i])footLocks[i].t=frame.t;
          else if(leg.planted && liftDifference<0)
            footLocks[i]={world:leg.ankle.clone().applyQuaternion(yaw).add(location),t:frame.t,shot:frame.shot};
        }
        hands.push(placeArm(prefix,sign,i,d,support,sourceTrust(source,[11+i,13+i,15+i]),
          frame.detail?.[i===0?'leftHand':'rightHand'],supports,frame.detail?.contacts?.[i],source?.[15+i]?.visibility??0,
          measuredArm(frame,i),solids,collision.arms,frame));
      }
      if(seat&&support>.54)collision.seat=sampleSeat(seat);
      collision.torso.after=torsoOverlap();
      collision.legs.after=Math.max(...legs.map(leg=>limbOverlap(leg.hip,leg.knee,leg.ankle,[.055,.048,.032],solids)));
      collision.arms.after=Math.max(...['L','R'].map(side=>limbOverlap(pos(side+'UpperArm'),pos(side+'Forearm'),pos(side+'Hand'),[.051,.037,.024],solids)));
      return {shoulders:pos('LUpperArm').lerp(pos('RUpperArm'),.5),hips:pos('Pelvis'),hands,legs,collision};
    },
    dispose() {
      highlight?.dispose();rig.removeFromParent();
      model.traverse(n=>{if(n.isSkinnedMesh)n.skeleton.dispose();});
    }
  };
}
