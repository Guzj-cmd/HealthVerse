import * as T from 'three';
// Small clay trees are decorative only: no pointer targets or collision geometry.
export function createReferenceTreeBorder(){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2000);camera.position.z=1000;
 scene.add(new T.HemisphereLight(0xf7eeec,0xb0a9ae,2));const light=new T.DirectionalLight(0xf7eeec,2.3);light.position.set(-300,500,600);scene.add(light);
 // A feathered contact pool anchors each trunk to the same ground plane.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
 gradient.addColorStop(0,'rgba(255,255,255,.75)');gradient.addColorStop(.48,'rgba(255,255,255,.40)');gradient.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
 const contactMap=new T.CanvasTexture(canvas);
 const railMaterial=new T.MeshStandardMaterial({color:0xd5ccd8,roughness:.73});
 const rails=[new T.Mesh(undefined,railMaterial),new T.Mesh(undefined,railMaterial)];
 scene.add(...rails);
 const trees=[];
 const specs=[[.138,0,64],[.807,30,58],[.953,64,52],[.222,-1,42],[.48,-1,44],[.711,-1,39]];
 specs.forEach(([x,y,size],i)=>{const g=new T.Group(),mat=c=>new T.MeshStandardMaterial({color:c,roughness:.96,metalness:0});
 const trunk=new T.Mesh(new T.CylinderGeometry(.08,.095,.58,20),mat(0xb8bebc));trunk.position.y=.28;g.add(trunk);
 const crown=new T.Mesh(new T.SphereGeometry(.48,32,24),mat(i%3===2||i===4?0xc0c4be:0xcabaD7));crown.position.y=.94;g.add(crown);
 const shadow=new T.Mesh(new T.PlaneGeometry(1.65,.38),new T.MeshBasicMaterial({color:0x6f626f,map:contactMap,transparent:true,opacity:.61,depthWrite:false}));shadow.rotation.z=.10;shadow.position.set(.30,.045,-1);g.add(shadow);g.scale.setScalar(size);scene.add(g);trees.push({g,x,y});});
 let w=0,h=0;
 return {render(renderer,width,height){if(w!==width||h!==height){w=width;h=height;camera.right=w;camera.top=h;camera.updateProjectionMatrix();
 for(let i=0;i<rails.length;i++){
   const y=i===0?0:-22;
   const path=new T.QuadraticBezierCurve3(new T.Vector3(w*.18,-32+y,-5),new T.Vector3(w*.62,-26+y,-5),new T.Vector3(w*1.04,85+y,-5));
   rails[i].geometry.dispose();rails[i].geometry=new T.TubeGeometry(path,64,i===0?5:3.6,12,false);
 }
 for(const {g,x,y}of trees)g.position.set(x*w,y===-1?h-145:12+y,0);}renderer.clearDepth();renderer.render(scene,camera);},dispose(){contactMap.dispose();scene.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});}};
}
