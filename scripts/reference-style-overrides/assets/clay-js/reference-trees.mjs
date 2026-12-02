import * as T from 'three';
// Small clay trees are decorative only: no pointer targets or collision geometry.
export function createReferenceTreeBorder(){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2000);camera.position.z=1000;
 scene.add(new T.HemisphereLight(0xf7eeec,0xb0a9ae,2));const light=new T.DirectionalLight(0xf7eeec,2.3);light.position.set(-300,500,600);scene.add(light);
 const trees=[];
 const specs=[[.15,0,64],[.82,0,58],[.97,16,49],[.37,-1,42],[.58,-1,44],[.78,-1,39]];
 specs.forEach(([x,y,size],i)=>{const g=new T.Group(),mat=c=>new T.MeshStandardMaterial({color:c,roughness:.96,metalness:0});
 const trunk=new T.Mesh(new T.CylinderGeometry(.08,.095,.58,20),mat(0xb8bebc));trunk.position.y=.28;g.add(trunk);
 const crown=new T.Mesh(new T.SphereGeometry(.48,32,24),mat(i%3===1?0xb8bebc:0xc2aed4));crown.position.y=.94;g.add(crown);
 const shadow=new T.Mesh(new T.CircleGeometry(.53,32),new T.MeshBasicMaterial({color:0xb0a9ae,transparent:true,opacity:.32,depthWrite:false}));shadow.scale.set(1.4,.22,1);shadow.position.set(.27,.01,-1);g.add(shadow);g.scale.setScalar(size);scene.add(g);trees.push({g,x,y});});
 let w=0,h=0;
 return {render(renderer,width,height){if(w!==width||h!==height){w=width;h=height;camera.right=w;camera.top=h;camera.updateProjectionMatrix();for(const {g,x,y}of trees)g.position.set(x*w,y===-1?h-145:12+y,0);}renderer.clearDepth();renderer.render(scene,camera);},dispose(){scene.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});}};
}
