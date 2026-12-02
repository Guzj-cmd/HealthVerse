import * as THREE from 'three';

const up=new THREE.Vector3(0,1,0);
const rad=THREE.MathUtils.degToRad;
const clamp=THREE.MathUtils.clamp;
function direction(v){
  if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))return null;
  const n=new THREE.Vector3(...v);
  return n.lengthSq()>.25?n.normalize():null;
}

// The recorded camera stays fixed as the viewer orbits. Head axes are expressed
// in that camera, whereas this rig is solved before the room yaw is applied.
export function measuredHeadRotation(frame){
  const axes=frame?.faceObservation?.head;
  if(!axes||!Number.isFinite(frame.faceCameraYaw))return null;
  const z=direction(axes.forward),y=direction(axes.up),right=direction(axes.right);
  if(!z||!y||!right||Math.abs(y.dot(z))>.35)return null;
  const x=new THREE.Vector3().crossVectors(y,z).normalize();
  if(x.dot(right)<.7)return null;
  y.crossVectors(z,x).normalize();
  const facing=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
  facing.premultiply(new THREE.Quaternion().setFromAxisAngle(up,frame.faceCameraYaw));
  const e=new THREE.Euler().setFromQuaternion(facing,'YXZ');
  e.set(clamp(e.x,rad(-55),rad(65)),clamp(e.y,rad(-85),rad(85)),clamp(e.z,rad(-43),rad(43)),'YXZ');
  return new THREE.Quaternion().setFromEuler(e);
}

// Both eyeballs in the Rocketbox student are skinned to independent bones.
// Move those bones in the head's axes. A missing iris measurement leaves the
// eyes in their bind positions for this frame, including after a backward seek.
export function applyMeasuredGaze(observation,head,bones,turn){
  const gaze=observation?.gaze;
  if(!observation?.head||!gaze||!Number.isFinite(gaze.horizontal)||!Number.isFinite(gaze.vertical))return;
  const pitch=-rad(18)*clamp(gaze.vertical,-1,1),yaw=rad(26)*clamp(gaze.horizontal,-1,1);
  const local=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));
  const rotation=head.clone().multiply(local).multiply(head.clone().invert());
  for(const eye of [bones.LEye,bones.REye])if(eye)turn(eye,rotation);
}
