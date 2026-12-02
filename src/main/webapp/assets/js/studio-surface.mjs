import * as T from 'three';

const vec=()=>new T.Vector3();
const id=s=>document.getElementById(s);
const get=(a,i,c)=>a.getComponent(i,c);
function posed(mesh,i){return mesh.localToWorld(mesh.getVertexPosition(i,vec()));}

// The offset belongs in bind space, so a moved sleeve follows the arm later.
function inverseSkin(mesh,index){
  const linear=new T.Matrix4().copy(mesh.matrixWorld);
  if(mesh.isSkinnedMesh){
    const joint=mesh.geometry.getAttribute('skinIndex'),weight=mesh.geometry.getAttribute('skinWeight');
    const blend=new T.Matrix4();blend.elements.fill(0);
    for(let k=0;k<4;k++){
      const w=get(weight,index,k);if(!w)continue;
      const at=16*get(joint,index,k);
      for(let n=0;n<16;n++)blend.elements[n]+=w*mesh.skeleton.boneMatrices[at+n];
    }
    linear.multiply(mesh.bindMatrixInverse).multiply(blend).multiply(mesh.bindMatrix);
  }
  return new T.Matrix3().setFromMatrix4(linear).invert();
}
function withInterpolatedVertex(attr,vertices,bary){
  const count=attr.count,step=attr.itemSize;
  const values=new attr.array.constructor((count+1)*step);values.set(attr.array);
  const result=new T.BufferAttribute(values,step,attr.normalized);
  for(let c=0;c<step;c++)result.setComponent(count,c,vertices.reduce((sum,i,k)=>sum+get(attr,i,c)*bary[k],0));
  return result;
}
function splitFace(mesh,hit){
  const before=mesh.geometry,geometry=new T.BufferGeometry(),index=before.index;
  const vertices=[hit.face.a,hit.face.b,hit.face.c],points=vertices.map(i=>posed(mesh,i));
  const weights=T.Triangle.getBarycoord(hit.point,...points,vec());
  if(!weights)return null;
  const bary=weights.toArray().map(n=>Math.max(0,n));
  const center=before.attributes.position.count;
  for(const [name,attr] of Object.entries(before.attributes)){
    geometry.setAttribute(name,withInterpolatedVertex(attr,vertices,bary));
  }
  // Merge, rank and normalize the influences of the three triangle vertices.
  if(mesh.isSkinnedMesh){
    const joint=before.attributes.skinIndex,weight=before.attributes.skinWeight,weights=new Map();
    for(let v=0;v<3;v++)for(let c=0;c<4;c++){
      const bone=get(joint,vertices[v],c),w=bary[v]*get(weight,vertices[v],c);
      if(w)weights.set(bone,(weights.get(bone)||0)+w);
    }
    const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((n,v)=>n+v[1],0);
    for(let c=0;c<4;c++){
      geometry.attributes.skinIndex.setComponent(center,c,top[c]?.[0]??0);
      geometry.attributes.skinWeight.setComponent(center,c,(top[c]?.[1]??0)/(sum||1));
    }
  }
  geometry.morphTargetsRelative=before.morphTargetsRelative;
  for(const [key,attrs] of Object.entries(before.morphAttributes)){
    geometry.morphAttributes[key]=attrs.map(a=>withInterpolatedVertex(a,vertices,bary));
  }
  const count=index?index.count:before.attributes.position.count,face=hit.faceIndex*3;
  const source=i=>index?index.getX(i):i;
  const arr=new Uint32Array(count+6);
  for(let i=0;i<face;i++)arr[i]=source(i);
  const [a,b,c]=vertices;arr.set([a,b,center,b,c,center,c,a,center],face);
  for(let i=face+3;i<count;i++)arr[i+6]=source(i);
  geometry.setIndex(new T.BufferAttribute(arr,1));
  for(const g of before.groups){
    geometry.addGroup(g.start+(g.start>face?6:0),g.count+(g.start<=face&&face<g.start+g.count?6:0),g.materialIndex);
  }
  mesh.geometry=geometry;
  const pos=geometry.attributes.position;
  const bound=vec().fromBufferAttribute(pos,center);
  const difference=hit.point.clone().sub(posed(mesh,center)).applyMatrix3(inverseSkin(mesh,center));
  bound.add(difference);pos.setXYZ(center,bound.x,bound.y,bound.z);
  return {mesh,before,geometry,center};
}
function influence(stroke,radius){
  const {mesh,geometry,center}=stroke,pos=geometry.attributes.position,indices=geometry.index.array;
  const adj=Array.from({length:pos.count},()=>[]),welds=new Map(),keys=[];
  for(let i=0;i<pos.count;i++){
    const q=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(x=>Math.round(x*1e4)).join(',');
    if(!welds.has(q))welds.set(q,[]);
    welds.get(q).push(i);keys.push(q);
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    adj[a].push(b,c);adj[b].push(a,c);adj[c].push(a,b);
  }
  const origin=posed(mesh,center),queue=[center],seen=new Set(),edits=[];
  for(let k=0;k<queue.length;k++){
    const i=queue[k];if(seen.has(i))continue;seen.add(i);
    const r=posed(mesh,i).distanceTo(origin)/radius;
    if(r>=1)continue;
    const falloff=(1-r*r)**2;
    edits.push({i,weight:falloff,base:vec().fromBufferAttribute(pos,i),inverse:inverseSkin(mesh,i)});
    for(const j of adj[i])if(!seen.has(j))queue.push(j);
    for(const j of welds.get(keys[i]))if(!seen.has(j))queue.push(j);
  }
  return edits;
}
// Refresh shading on the affected neighborhood, retaining artist-authored normals elsewhere.
function updateNormals(stroke){
  const geom=stroke.geometry,pos=geom.attributes.position,normal=geom.attributes.normal;
  if(!normal)return;
  const touched=new Map(stroke.edits.map(e=>[e.i,vec()]));
  const ix=geom.index.array,a=vec(),b=vec(),c=vec();
  for(let k=0;k<ix.length;k+=3){
    const x=ix[k],y=ix[k+1],z=ix[k+2];
    if(!touched.has(x)&&!touched.has(y)&&!touched.has(z))continue;
    a.fromBufferAttribute(pos,x);b.fromBufferAttribute(pos,y).sub(a);c.fromBufferAttribute(pos,z).sub(a);b.cross(c);
    touched.get(x)?.add(b);touched.get(y)?.add(b);touched.get(z)?.add(b);
  }
  for(const [i,p] of touched)if(p.lengthSq()){p.normalize();normal.setXYZ(i,p.x,p.y,p.z);}
  normal.needsUpdate=true;
}
export function createSurfaceEditor({scene,model,camera,canvas,orbit,draw,focusOn,checkPath=()=>null,onCollision=()=>{}}){
  const meshes=[];model.traverse(m=>{if(m.isMesh)meshes.push(m);});
  const originals=new Map(meshes.map(m=>[m,m.geometry])),history=[],owned=new Set(),touched=new WeakMap(),retained=new Map();
  const cursor=new T.Mesh(new T.SphereGeometry(.008,14,10),new T.MeshBasicMaterial({color:0x4776c9,depthTest:false}));
  cursor.visible=false;cursor.renderOrder=7;scene.add(cursor);
  const ray=new T.Raycaster(),ndc=new T.Vector2(),result=id('studioSurfaceStatus');
  const radius=id('studioSurfaceRadius'),depth=id('studioSurfaceDepth');
  let drag=null,selection=null;
  const title=()=>{id('studioSurfaceSize').textContent=radius.value+' cm';};
  radius.oninput=title;title();
  function active(){return id('studioInteraction').value==='surface';}
  function setRay(e){
    const box=canvas.getBoundingClientRect();ndc.set(2*(e.clientX-box.left)/box.width-1,1-2*(e.clientY-box.top)/box.height);
    ray.setFromCamera(ndc,camera);
  }
  function show(){
    cursor.visible=Boolean(active()&&selection);
    if(cursor.visible){
      if(selection.center!=null)cursor.position.copy(posed(selection.mesh,selection.center));
      else if(selection.bary){
        cursor.position.set(0,0,0);
        selection.indices.forEach((v,k)=>cursor.position.addScaledVector(posed(selection.mesh,v),selection.bary[k]));
      }
    }
    id('studioSurfaceUndo').disabled=history.length===0;
    id('studioSurfaceFocus').disabled=!selection;
  }
  function disposeUnused(){
    const keep=new Set([...originals.values(),...meshes.map(m=>m.geometry),...history.map(h=>h.before),...retained.keys()]);
    for(const g of owned)if(!keep.has(g)){g.dispose();owned.delete(g);}
  }
  function down(e){
    if(!active()||e.button!==0)return false;
    setRay(e);model.updateMatrixWorld(true);
    for(const mesh of meshes)if(mesh.isSkinnedMesh){mesh.skeleton.update();mesh.boundingBox=null;mesh.computeBoundingSphere();}
    const hit=ray.intersectObjects(meshes,false)[0];
    if(!hit)return false;
    const mesh=hit.object,normal=camera.getWorldDirection(vec());
    const tri=[hit.face.a,hit.face.b,hit.face.c];
    const b=T.Triangle.getBarycoord(hit.point,...tri.map(i=>posed(mesh,i)),vec());
    if(!b)return false;
    selection={mesh,indices:tri,bary:b.toArray()};
    drag={id:e.pointerId,hit,x:e.clientX,y:e.clientY,normal,plane:new T.Plane().setFromNormalAndCoplanarPoint(normal,hit.point),
      depth:e.shiftKey||depth.checked,radius:Number(radius.value)/100,
      mPerPx:2*camera.position.distanceTo(hit.point)*Math.tan(T.MathUtils.degToRad(camera.fov/2))/canvas.clientHeight};
    orbit.enabled=false;canvas.setPointerCapture(e.pointerId);
    result.textContent='已选中表面，可拖动此处或先近看。';draw();return true;
  }
  function move(e){
    if(drag?.id!==e.pointerId)return false;
    if(!drag.stroke){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3)return true;
      const stroke=splitFace(drag.hit.object,drag.hit);if(!stroke)return true;
      stroke.edits=influence(stroke,drag.radius);drag.stroke=stroke;owned.add(stroke.geometry);
      touched.set(stroke.geometry,new Set([...(touched.get(stroke.before)||[]),...stroke.edits.map(e=>e.i)]));
      selection={mesh:stroke.mesh,center:stroke.center};
    }
    setRay(e);
    const delta=drag.depth?drag.normal.clone().multiplyScalar((drag.y-e.clientY)*drag.mPerPx):
      ray.ray.intersectPlane(drag.plane,vec())?.sub(drag.hit.point);if(!delta)return true;
    delta.clampLength(0,drag.radius*.9);
    const stroke=drag.stroke,pos=stroke.geometry.attributes.position;
    const before=stroke.edits.map(e=>posed(stroke.mesh,e.i)),old=drag.lastDelta||vec();
    function applyDelta(d){
      for(const e of stroke.edits){const p=d.clone().applyMatrix3(e.inverse).multiplyScalar(e.weight).add(e.base);pos.setXYZ(e.i,p.x,p.y,p.z);}
      pos.needsUpdate=true;
      return stroke.edits.map(e=>posed(stroke.mesh,e.i));
    }
    const obstruction=checkPath(before,applyDelta(delta));
    if(obstruction){
      let lo=0,hi=1;
      for(let i=0;i<9;i++){const mid=(lo+hi)/2;if(checkPath(before,applyDelta(old.clone().lerp(delta,mid))))hi=mid;else lo=mid;}
      delta.copy(old.clone().lerp(delta,lo));applyDelta(delta);
    }
    drag.lastDelta=delta.clone();onCollision(obstruction);
    pos.needsUpdate=true;result.textContent='表面移动 '+(delta.length()*100).toFixed(1)+' cm · 邻域 '+radius.value+' cm';
    draw();return true;
  }
  function finish(e){
    if(drag?.id!==e.pointerId)return;
    if(drag.stroke){
      updateNormals(drag.stroke);
      history.push({mesh:drag.stroke.mesh,before:drag.stroke.before});
      if(history.length>20)history.shift();
      disposeUnused();drag.stroke.geometry.computeBoundingSphere();
    }
    drag=null;orbit.enabled=true;draw();
  }
  id('studioSurfaceUndo').onclick=()=>{
    const h=history.pop();if(!h)return;h.mesh.geometry=h.before;selection=null;
    disposeUnused();result.textContent='已撤销最近一次表面移动。';draw();
  };
  id('studioSurfaceFocus').onclick=()=>{if(selection){show();focusOn(cursor.position.clone(),.48);}};
  function reset(){
    for(const [mesh,geometry] of originals)mesh.geometry=geometry;
    history.length=0;selection=null;disposeUnused();
    result.textContent='点选皮肤或衣物，再拖动附近表面。';draw();
  }
  id('studioSurfaceReset').onclick=reset;
  const collisionPoints=()=>meshes.flatMap(mesh=>[...(touched.get(mesh.geometry)||[])].map(i=>posed(mesh,i)));
  function withOriginals(render){
    const current=meshes.map(mesh=>[mesh,mesh.geometry]),visible=cursor.visible;
    try{for(const [mesh,geometry] of originals)mesh.geometry=geometry;cursor.visible=false;return render();}
    finally{for(const [mesh,geometry] of current)mesh.geometry=geometry;cursor.visible=visible;}
  }
  const hasChanges=()=>meshes.some(mesh=>mesh.geometry!==originals.get(mesh));
  const snapshot=()=>({meshes:meshes.map(m=>[m,m.geometry]),history:[...history],status:result.textContent});
  function retain(state){for(const g of new Set([...state.meshes.map(x=>x[1]),...state.history.map(x=>x.before)]))retained.set(g,(retained.get(g)||0)+1);}
  function release(state){
    for(const g of new Set([...state.meshes.map(x=>x[1]),...state.history.map(x=>x.before)])){
      const n=(retained.get(g)||0)-1;if(n>0)retained.set(g,n);else retained.delete(g);
    }
    disposeUnused();
  }
  function restore(state){
    for(const [mesh,geometry] of state.meshes)mesh.geometry=geometry;
    history.splice(0,history.length,...state.history);selection=null;drag=null;
    result.textContent=state.status;disposeUnused();
  }
  return {snapshot,retain,release,restore,withOriginals,hasChanges,collisionPoints,active,down,move,finish,reset,show};
}