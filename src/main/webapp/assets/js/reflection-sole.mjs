import {Vector3} from 'three';
const v=()=>new Vector3();
// Select four separated weight-bearing outsole patches in the undeformed FBX.
// Store vertex references so each contact is measured on the skinned shoe.
export function findShoeSole(model,foot,toe) {
  // SkinnedMesh.updateMatrixWorld refreshes its attached bind inverse. The
  // similarly named updateWorldMatrix leaves it stale when the pelvis translates.
  function updateSkin(){model.parent?.updateWorldMatrix(true,false);model.updateMatrixWorld(true);}
  updateSkin();
  const ankle=foot.getWorldPosition(v()), forward=toe.getWorldPosition(v()).sub(ankle);
  forward.y=0;forward.normalize();
  const across=v().crossVectors(new Vector3(0,1,0),forward),vertices=[];
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const ix=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
    if(!ix||!weights)return;
    const allowed=new Set(mesh.skeleton.bones.map((b,i)=>b===foot||b===toe||b.parent===toe?i:-1).filter(i=>i>=0));
    for(let i=0;i<ix.count;i++){
      let trust=0;for(let k=0;k<4;k++)if(allowed.has(ix.getComponent(i,k)))trust+=weights.getComponent(i,k);
      if(trust<.52)continue;
      const p=mesh.localToWorld(mesh.getVertexPosition(i,v())),d=p.clone().sub(ankle);
      if(d.y>.012 || d.y<-.21)continue;
      vertices.push({mesh,i,y:p.y,x:d.dot(across),z:d.dot(forward)});
    }
  });
  if(!vertices.length)throw Error('学生模型缺少可用的鞋底蒙皮顶点');
  const low=Math.min(...vertices.map(p=>p.y));
  const sole=vertices.filter(p=>p.y<low+.024);
  const zs=sole.map(p=>p.z).sort((a,b)=>a-b),xs=sole.map(p=>p.x).sort((a,b)=>a-b);
  const z0=zs[0],length=zs.at(-1)-z0,x0=xs[0],width=xs.at(-1)-x0;
  const patches=[];
  for(const fore of [false,true])for(const right of [false,true]){
    const candidates=sole.filter(p=>{
      const z=(p.z-z0)/length,x=(p.x-x0)/width;
      return (fore?z>=.52&&z<=.90:z<=.32) && (right?x>=.53:x<=.47);
    });
    if(!candidates.length)throw Error('学生模型鞋底缺少脚跟或前掌采样');
    candidates.sort((a,b)=>a.y-b.y);patches.push(candidates.slice(0,4));
  }
  function sample(){
    updateSkin();
    const points=patches.map(set=>{
      const choices=set.map(({mesh,i})=>mesh.localToWorld(mesh.getVertexPosition(i,v())));
      return choices.reduce((lowest,p)=>p.y<lowest.y?p:lowest);
    });
    const heel=points[0].clone().lerp(points[1],.5),ball=points[2].clone().lerp(points[3],.5);
    const lateral=points[1].clone().sub(points[0]).add(points[3]).sub(points[2]);
    const normal=ball.clone().sub(heel).cross(lateral).normalize();
    if(normal.y<0)normal.negate();
    return {heel,ball,normal,points,minY:Math.min(...points.map(p=>p.y))};
  }
  return {sample,ankleHeight:ankle.y-sample().minY};
}
