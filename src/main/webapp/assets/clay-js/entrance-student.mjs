import * as T from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {TGALoader} from 'three/addons/loaders/TGALoader.js';
import {softenCharacter} from './reference-character.mjs?v=reference3';

const vector = (x,y,z) => new T.Vector3(x,y,z);
const ramp = (time,from,to) => T.MathUtils.smoothstep(time,from,to);
const gesture = (time,start,end) => ramp(time,start,start+1) * (1-ramp(time,end-1,end));

// Each entrance owns its model: an interrupted load cannot attach to a later room.
export async function loadEntranceStudent() {
  const folder = new URL('../models/student/',import.meta.url).href;
  const manager = new T.LoadingManager();
  const textures = [];
  class StudentTextureLoader extends TGALoader {
    load(url,onLoad,onProgress,onError) {
      let settle;
      textures.push(new Promise(resolve => { settle=resolve; }));
      return super.load(url,map => { settle(true); onLoad?.(map); },onProgress,
        error => { settle(false); onError?.(error); });
    }
  }
  manager.addHandler(/\.tga$/i,new StudentTextureLoader(manager));
  const model = await new FBXLoader(manager).setResourcePath(folder).loadAsync(folder+'student.fbx');
  const bones = {};
  function dispose() {
    model.removeFromParent();
    const maps = new Set(), materials = new Set();
    model.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      mesh.skeleton?.dispose();
      for (const material of [].concat(mesh.material)) materials.add(material);
    });
    for (const material of materials) {
      for (const value of Object.values(material)) if (value?.isTexture) maps.add(value);
      material.dispose();
    }
    for (const map of maps) map.dispose();
  }
  if ((await Promise.all(textures)).includes(false)) {
    dispose(); throw new Error('学生角色贴图未完整载入');
  }
  softenCharacter(model);
  model.name='entrance-student';
  model.traverse(node => {
    if (node.isBone) bones[node.name.replace(/[^a-z0-9]/gi,'').replace(/^Bip01/i,'')]=node;
  });
  const point = name => bones[name].getWorldPosition(new T.Vector3());
  const bounds = new T.Box3().setFromObject(model);
  model.scale.multiplyScalar(1.52/bounds.getSize(new T.Vector3()).y);
  const across = point('LThigh').sub(point('RThigh'));
  model.rotateOnWorldAxis(vector(0,1,0),Math.atan2(across.z,across.x)+.40);
  model.updateMatrixWorld(true);
  bounds.setFromObject(model);
  const hips = point('Pelvis');
  model.position.add(vector(-.78-hips.x,-.048-bounds.min.y,.05-hips.z));
  model.updateMatrixWorld(true);
  const rest = new Map(Object.values(bones).map(bone=>[bone,bone.quaternion.clone()]));
  function aim(from,to,direction) {
    const bone=bones[from];
    const delta=new T.Quaternion().setFromUnitVectors(point(to).sub(point(from)).normalize(),direction.normalize());
    const world=delta.multiply(bone.getWorldQuaternion(new T.Quaternion()));
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
  }
  function pose(time) {
    for (const [bone,orientation] of rest) bone.quaternion.copy(orientation);
    const wave=gesture(time,-.6,6), desk=gesture(time,8,16), seat=gesture(time,16,24);
    const invite=ramp(time,24,26);
    const indicate=desk+seat+invite;
    const head=point('MNose').sub(point('Head')).normalize();
    head.x+=.38*(desk+seat); head.y-=.31*desk+.54*seat;
    aim('Head','MNose',head);
    aim('RUpperArm','RForearm',vector(-.22-.44*wave,-1+.91*wave,.14+.17*wave));
    aim('RForearm','RHand',vector(-.09+wave*(.12+.23*Math.sin(time*4)),-.92+1.93*wave,.27));
    aim('LUpperArm','LForearm',vector(.19+.43*indicate,-1+.35*indicate,.13+.10*indicate));
    aim('LForearm','LHand',vector(.13+.73*indicate,-.93+.88*desk+.52*seat+1.22*invite,.24+.19*invite));
    model.updateMatrixWorld(true);
  }
  pose(0);
  return {model,pose,dispose,point};
}
