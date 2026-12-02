import * as T from 'three';

// Use skin weights for the shirt and a rest-pose distance field around each knee.
// The mask shares the exact vertices, skinning, occlusion and lighting of the student.
export function makeBodyHighlight(model,bones){
  const channels={value:new T.Vector3()},geometries=[],materials=new Map();
  const knees=['LCalf','RCalf'].map(name=>bones[name].getWorldPosition(new T.Vector3()));
  function tint(original){
    if(materials.has(original))return materials.get(original);
    const m=original.clone();
    m.customProgramCacheKey=()=>'healthverse-body-tint-v1';
    m.onBeforeCompile=s=>{
      s.uniforms.hvChannels=channels;
      s.vertexShader='attribute vec3 hvBodyMask; varying vec3 hvMask;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhvMask=hvBodyMask;');
      s.fragmentShader='uniform vec3 hvChannels; varying vec3 hvMask;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat hvAmount=smoothstep(0.12,0.83,dot(hvMask,hvChannels)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0,0.19,0.065),0.86*hvAmount);');
    };
    materials.set(original,m);return m;
  }
  const point=new T.Vector3();
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const geometry=mesh.geometry.clone(),weights=geometry.attributes.skinWeight,indices=geometry.attributes.skinIndex;
    const trunk=mesh.skeleton.bones.map(b=>/Bip01(?:Spine[0-9]*|[LR]Clavicle)$/i.test(b.name.replace(/[^a-z0-9]/gi,'')));
    const values=new Float32Array(weights.count*3);
    for(let i=0;i<weights.count;i++){
      let total=0;
      for(let j=0;j<4;j++)if(trunk[indices.getComponent(i,j)])total+=weights.getComponent(i,j);
      values[3*i]=total;
      mesh.localToWorld(mesh.getVertexPosition(i,point));
      for(let side=0;side<2;side++)values[3*i+side+1]=1-T.MathUtils.smoothstep(point.distanceTo(knees[side]),.068,.155);
    }
    geometry.setAttribute('hvBodyMask',new T.BufferAttribute(values,3));
    mesh.geometry=geometry;geometries.push(geometry);
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(tint):tint(mesh.material);
  });
  return {set(region){channels.value.set(Number(region==='trunk'),Number(region==='knees'||region==='leftKnee'),Number(region==='knees'||region==='rightKnee'));},
    dispose(){geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
