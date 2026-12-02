import * as T from 'three';
import {createSelfCollision} from './studio-self-collision.mjs?v=reference3';
const v=()=>new T.Vector3(),epsilon=.0015;
export function segmentBoxDistance(a,b,box){
  const d=b.clone().sub(a),breaks=[0,1];
  for(let k=0;k<3;k++)if(Math.abs(d.getComponent(k))>1e-10){
    for(const bound of [box.min.getComponent(k),box.max.getComponent(k)]){
      const t=(bound-a.getComponent(k))/d.getComponent(k);if(t>0&&t<1)breaks.push(t);
    }
  }
  breaks.sort((x,y)=>x-y);let best=Infinity;
  const distance=t=>{let n=0;for(let k=0;k<3;k++){
    const x=a.getComponent(k)+d.getComponent(k)*t;
    const delta=Math.max(box.min.getComponent(k)-x,0,x-box.max.getComponent(k));n+=delta*delta;
  }return n;};
  for(let i=0;i<breaks.length-1;i++){
    const lo=breaks[i],hi=breaks[i+1],mid=(lo+hi)/2;let A=0,B=0;
    for(let k=0;k<3;k++){
      const x=a.getComponent(k),s=d.getComponent(k),m=x+s*mid;
      const bound=m<box.min.getComponent(k)?box.min.getComponent(k):m>box.max.getComponent(k)?box.max.getComponent(k):null;
      if(bound!==null){A+=s*s;B+=s*(x-bound);}
    }
    best=Math.min(best,distance(lo),distance(hi),distance(A?T.MathUtils.clamp(-B/A,lo,hi):mid));
  }
  return Math.sqrt(best);
}
export function createStudioCollision({model,bones,objects,checkHandSurface=true}){
  const selfCheck=createSelfCollision(bones);
  const at=name=>bones[name].getWorldPosition(v());
  // Finger bones end before the visible fingertips. Retain the actual hand surface
  // for the thin tabletop, where a capsule alone can miss the tip or side of a hand.
  const hands=[];
  model.traverse(mesh=>{
    if(!checkHandSurface||!mesh.isSkinnedMesh)return;
    const {skinIndex,skinWeight}=mesh.geometry.attributes;
    const handBones=mesh.skeleton.bones.map(bone=>/hand|finger/i.test(bone.name));
    const indices=[];
    for(let i=0;i<skinIndex.count;i++){
      let weight=0;
      for(let j=0;j<4;j++)if(handBones[skinIndex.getComponent(i,j)])weight+=skinWeight.getComponent(i,j);
      if(weight>.4)indices.push(i);
    }
    if(indices.length)hands.push({mesh,indices});
  });
  const localPoint=v(),toTable=new T.Matrix4();
  function hitsTableSurface(table){
    const {min,max}=table.local;
    for(const {mesh,indices} of hands){
      toTable.multiplyMatrices(table.inverse,mesh.matrixWorld);
      for(const index of indices){
        mesh.getVertexPosition(index,localPoint).applyMatrix4(toTable);
        if(localPoint.x>min.x&&localPoint.x<max.x&&localPoint.z>min.z&&localPoint.z<max.z&&
          localPoint.y>min.y-.0005&&localPoint.y<max.y+.0005)return true;
      }
    }
    return false;
  }
  const shapes=[],add=(name,a,b,r)=>shapes.push({name,a,b,r});
  add('骨盆','LThigh','RThigh',.065);
  add('躯干','Pelvis','Spine2',.075);
  add('左侧躯干','LThigh','LUpperArm',.065);
  add('右侧躯干','RThigh','RUpperArm',.065);
  add('肩部','LUpperArm','RUpperArm',.052);
  add('头部','Head','MNose',.065);
  for(const [s,label] of [['L','左'],['R','右']]){
    add(label+'上臂',s+'UpperArm',s+'Forearm',.037);
    add(label+'前臂',s+'Forearm',s+'Hand',.029);
    add(label+'手掌',s+'Hand',s+'Finger2',.026);
    add(label+'大腿',s+'Thigh',s+'Calf',.061);
    add(label+'小腿',s+'Calf',s+'Foot',.043);
    add(label+'脚',s+'Foot',s+'Toe0',.035);
    for(let i=0;i<5;i++)add(label+'手指',s+'Finger'+i,s+'Finger'+i+'2',.008);
  }
  const bounds=()=>objects.filter(o=>o.enabled!==false).map(o=>{
    o.mesh.updateWorldMatrix(true,false);o.mesh.geometry.computeBoundingBox();
    const scale=o.mesh.getWorldScale(v()),inverse=o.mesh.matrixWorld.clone().invert();
    return {...o,box:new T.Box3().setFromObject(o.mesh),local:o.mesh.geometry.boundingBox.clone(),inverse,minScale:Math.min(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z))};
  });
  function check(){
    model.updateMatrixWorld(true);
    const boxes=bounds(),hits=selfCheck();
    const tabletop=boxes.find(o=>o.id==='desktop');
    if(tabletop&&hitsTableSurface(tabletop))hits.push({key:'hand-surface/desktop',text:'手部表面与桌面',depth:.001});
    for(const shape of shapes){
      if(shape.name.endsWith('脚'))continue;
      const bottom=Math.min(at(shape.a).y,at(shape.b).y)-shape.r;
      if(bottom<-.005-epsilon)hits.push({key:shape.name+'/floor',text:shape.name+'与地面',depth:-.005-bottom});
    }
    for(const o of boxes)for(const shape of shapes){
      if(!bones[shape.a]||!bones[shape.b])continue;
      const distance=segmentBoxDistance(at(shape.a).applyMatrix4(o.inverse),at(shape.b).applyMatrix4(o.inverse),o.local)*o.minScale;
      const depth=shape.r-distance;
      if(depth>epsilon)hits.push({key:shape.name+'/'+o.id,text:shape.name+'与'+o.label,depth});
    }
    for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
      const a=boxes[i],b=boxes[j];
      const separate=a.group!==b.group || (a.id==='monitor'&&['desktop','keyboard'].includes(b.id)) ||
        (b.id==='monitor'&&['desktop','keyboard'].includes(a.id));
      if(!separate)continue;
      const depth=Math.min(...['x','y','z'].map(k=>Math.min(a.box.max[k],b.box.max[k])-Math.max(a.box.min[k],b.box.min[k])));
      if(depth>epsilon)hits.push({key:a.id+'/'+b.id,text:a.label+'与'+b.label,depth});
    }
    return hits.sort((a,b)=>b.depth-a.depth);
  }
  function surfacePath(before,after){
    const boxes=bounds();
    for(let i=0;i<before.length;i++){
      if(before[i].distanceToSquared(after[i])<1e-12)continue;
      if(after[i].y<-.005-epsilon && after[i].y<before[i].y-epsilon)return '身体表面与地面';
      for(const o of boxes){
        const expanded=o.local.clone().expandByScalar(.001/o.minScale),a=before[i].clone().applyMatrix4(o.inverse),b=after[i].clone().applyMatrix4(o.inverse);
        if(segmentBoxDistance(a,b,expanded)<1e-7){
          // Let an existing contact move outward rather than trapping the user.
          if(expanded.containsPoint(a)&&!expanded.containsPoint(b))continue;
          return '身体表面与'+o.label;
        }
      }
    }
    return null;
  }
  return {check,surfacePath,selfCheck};
}

