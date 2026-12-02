import {Vector3} from 'three';

// Track the actual garment surface at the left/right sitting bones and upper
// posterior thighs. Some FBX vertices are duplicated along a texture seam.
export function findSeatContacts(model,bones){
  const point=new Vector3(),delta=new Vector3(),pelvis=new Vector3();
  model.parent.updateWorldMatrix(true,false);model.updateMatrixWorld(true);
  bones.Pelvis.getWorldPosition(pelvis);
  const samples=[],bins=new Map();
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const indices=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
    const allowed=new Set(mesh.skeleton.bones.flatMap((b,i)=>
      [bones.Pelvis,bones.Spine,bones.LThigh,bones.RThigh].includes(b)?[i]:[]));
    for(let i=0;i<indices.count;i++){
      let amount=0;
      for(let k=0;k<4;k++)if(allowed.has(indices.getComponent(i,k)))amount+=weights.getComponent(i,k);
      if(amount<.35)continue;
      mesh.localToWorld(mesh.getVertexPosition(i,point));delta.subVectors(point,pelvis);
      if(Math.abs(delta.x)>.149||Math.abs(delta.x)<.015||delta.y<-.16||delta.y>.045||delta.z>.018)continue;
      // Retain the outermost real vertex per small patch. This bounds the per-
      // frame skinning work while keeping separately moving parts of the cloth.
      const key=[Math.round(delta.x/.018),Math.round(delta.y/.020)].join('/');
      const found=bins.get(key);
      if(!found||delta.z<found.back)bins.set(key,{mesh,i,back:delta.z,side:delta.x>0?0:1});
    }
  });
  samples.push(...bins.values());
  return function sampleSeat(seat){
    model.parent.updateWorldMatrix(true,false);model.updateMatrixWorld(true);
    const sides=[null,null],hitCounts=[0,0];
    for(const v of samples){
      v.mesh.localToWorld(v.mesh.getVertexPosition(v.i,point));
      delta.subVectors(point,seat.center);
      // The cushion edge is rounded. Test inside the flat top.
      if(Math.abs(delta.dot(seat.basis[0]))>seat.half.x-.030 ||
        Math.abs(delta.dot(seat.basis[2]))>seat.half.z-.030)continue;
      const gap=delta.dot(seat.basis[1])-seat.half.y;
      hitCounts[v.side]++;
      if(sides[v.side]==null||gap<sides[v.side])sides[v.side]=gap;
    }
    const available=sides.filter(Number.isFinite);
    return {left:sides[0],right:sides[1],min:available.length?Math.min(...available):null,
      sampleCount:samples.length,hitCounts};
  };
}
