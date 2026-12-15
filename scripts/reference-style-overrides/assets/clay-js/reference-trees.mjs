import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// A small landscape lives entirely in the unused margin below the navigation.
// Use CSS pixel coordinates so the foreground camera never moves the scenery.
export function createReferenceTreeBorder(invalidate=()=>{}) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, 1, 1, 0, .1, 2000);
  camera.position.z = 1000;
  const garden = new T.Group();
  scene.add(garden, new T.HemisphereLight(0xfffaff,0xb3d7fc,1.24));
  const sun=new T.DirectionalLight(0xfff1db,3.05);
  sun.target.position.set(143,95,0);
  sun.position.copy(sun.target.position).add(new T.Vector3(-235,365,192));
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-195,right:195,top:170,bottom:-170,near:20,far:850});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(384,384);
  sun.shadow.intensity=.63;
  sun.shadow.normalBias=.52;
  sun.shadow.autoUpdate=false;
  sun.shadow.bias=-.00025;
  const rim=new T.DirectionalLight(0xcde6ff,1.65);
  rim.position.set(3,3,-4);
  garden.add(sun,sun.target,rim);

  const sphere = new T.SphereGeometry(1, 24,16);
  const paints = new Map();
  function mesh(parent, geometry, color, x,y,z) {
    if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({color, roughness:.62, toneMapped:false}));
    const obj = new T.Mesh(geometry, paints.get(color));
    obj.castShadow = obj.receiveShadow = true;
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  function oval(color, x,y,z, a,b,c, parent=garden) {
    const obj = mesh(parent,sphere,color,x,y,z);
    obj.scale.set(a,b,c);
    return obj;
  }
  function block(parent, color, x,y,z, w,h,d,r) {
    return mesh(parent,new RoundedBoxGeometry(w,h,d,3,r),color,x,y,z);
  }

  // Tilt the terrain toward the viewer so the top surfaces and shadows are visible.
  const land = new T.Group();
  garden.add(land);
  land.rotation.x=.32;
  const hill = (x,z) => -30 + 119*Math.sqrt(Math.max(0,1-((x-105)/196)**2-(z/163)**2));
  oval(0x94cded,212,-67,-153,92,108,86,land);
  const turf=mesh(land,new T.SphereGeometry(1,80,48),0x86dbb5,105,-30,0);
  turf.scale.set(196,119,163);
  const contacts=[[151,0,45,45,.58]];
  oval(0x55bca9,223,-1,143,78,81,82,land);
  oval(0x46aea5,3,-8,135,123,94,85,land);
  function tree(x,z,size,color,stretch) {
    const y=hill(x,z)-3;
    contacts.push([x,z,size*.5,size*.52,.52]);
    mesh(land,new T.CylinderGeometry(size*.066,size*.11,size*.92,16),0xb68462,x,y+.4*size,z);
    oval(color,x,y+size*(.58+stretch*.59),z,size*.6,size*.6*stretch,size*.6,land);
  }
  tree(44,-14,41,0x4fc9a1,1.51);
  tree(75,14,28,0xffae63,1.06);
  tree(223,9,35,0x74d589,1.5);
  tree(254,21,23,0xffd068,1.12);
  for(const [x,z,r,c] of [[8,29,29,0x599bc0],[34,56,26,0x6fdc99],[61,63,16,0x46bca4],
    [84,74,13,0x97e5b4],[196,76,16,0x50bea3],[216,63,20,0x90df9b],[237,66,12,0x65cdb6]]) {
    contacts.push([x,z,r*1.5,r*1.5,.55]);
    oval(c,x,hill(x,z),z,r,r*1.06,r,land);
  }

  // The windmill sits on the same curved surface as the trees and stepping stones.
  const mill = new T.Group();
  land.add(mill);
  mill.position.set(151,hill(151,0)-5,0);
  mill.rotation.y=-.24;
  const cream = 0xffefdb, iris = 0x38679f;
  const drum = (top,base,h,c,y) => mesh(mill,new T.CylinderGeometry(top,base,h,48),c,0,y,0);
  drum(21,32,80,cream,40);
  drum(32,33,9,0xe8996b,4);
  drum(32.5,33,2.5,0xffd89e,9);
  drum(3,32,33,0xff795b,95);
  drum(32,32,5,0xc95645,78);
  drum(32.4,32.4,2,0xffb276,81);
  oval(0xffb05c,0,112,0,4,4,4,mill);
  for(const [width,depth,color] of [[19,30,0xffc47b],[14,32,iris]]) {
    block(mill,color,0,15,depth,width,27,5,2);
    oval(color,0,26,depth,width/2,width/2,2.5,mill);
  }
  oval(0xffd075,-4,16,35,1.6,1.6,1.6,mill);
  for (const side of [-1,1]) {
    const windowSeat=new T.Group();
    mill.add(windowSeat);
    windowSeat.rotation.y=side*.88;
    for(const [r,z,c] of [[7,26,iris],[5,27.5,0xffcd74]]) oval(c,0,41,z,r,r,2,windowSeat);
    block(windowSeat,iris,0,41,29,10,1.2,1.2,.5);
    block(windowSeat,iris,0,41,29,1.2,10,1.2,.5);
  }
  for(let i=0;i<8;i++) {
    const z=36+i*12, x=142+Math.sin(i*.66)*9;
    contacts.push([x,z,14,7,.49]);
    const stone=oval(0xffe4b5,x,hill(x,z),z,11+i*.46,2.2,5.2,land);
    stone.rotation.x=Math.atan((hill(x,z-1)-hill(x,z+1))/2);
  }
  // Bake soft contact shading into the grass once, without transparent shadow planes.
  const vertices=turf.geometry.attributes.position;
  const colors=new Float32Array(vertices.count*3);
  for (let i=0;i<vertices.count;i++) {
    const x=turf.position.x+vertices.getX(i)*turf.scale.x, z=vertices.getZ(i)*turf.scale.z;
    let shade=0;
    for(const [cx,cz,rx,rz,strength] of contacts) {
      const d=((x-cx)/rx)**2+((z-cz)/rz)**2;
      shade=Math.max(shade,strength*Math.exp(-d));
    }
    colors.set([1-shade,1-shade*.88,1-shade*.53],i*3);
  }
  turf.geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  turf.material.vertexColors=true;
  const rotor=new T.Group();
  rotor.position.set(0,80,38);
  rotor.rotation.z=.59;
  mill.add(rotor);
  const axle=mesh(mill,new T.CylinderGeometry(5,5,22,16),iris,0,80,30);
  axle.rotation.x=Math.PI/2;
  for (let i=0; i<4; i++) {
    const blade = new T.Group();
    blade.rotation.z = i*Math.PI/2;
    rotor.add(blade);
    block(blade,iris,0,30,0,4.8,61,5,2);
    block(blade,0x69baf5,6,40,-1,15,43,5,2);
    for (let y=24;y<61;y+=9) block(blade,0xfff8eb,7,y,2,10,2,2,1);
  }
  oval(iris,0,80,42,10,10,5,mill);
  oval(0xffc567,0,80,46,6,6,4,mill);
  const cloud = new T.Group();
  garden.add(cloud);
  for (const [x,y,r] of [[0,0,10],[14,5,15],[30,0,10]]) {
    const puff=mesh(cloud,sphere,0xfffcfa,x,y,0);
    puff.scale.setScalar(r);
  }
  cloud.position.set(24,208,-62);

  // Lathed gores keep the colour stripes attached to the curved canopy.
  const balloon = new T.Group();
  garden.add(balloon);
  const profile = [[5,-25],[6,-22],[9,-18],[14,-12],[18,-6],[20,0],
    [20.4,5],[19,11],[15,16],[10,19],[5,21],[0,21.5]].map(([x,y])=>new T.Vector2(x,y));
  const arc = Math.PI/6;
  for (let i=0;i<12;i++) {
    const fabric = i%2 ? 0xfff4de : i%4 ? 0xffaf55 : 0xff7763;
    const gore = new T.LatheGeometry(profile,10,(i-.5)*arc,arc);
    const points = gore.attributes.position;
    for(let v=0;v<points.count;v++) {
      const bulge=1+.085*Math.sin(Math.PI*Math.floor(v/profile.length)/10);
      points.setXYZ(v,points.getX(v)*bulge,points.getY(v),points.getZ(v)*bulge);
    }
    gore.computeVertexNormals();
    mesh(balloon,gore,fabric,0,0,0);
  }
  mesh(balloon,new T.CylinderGeometry(6.4,5,4,24),0xf69553,0,-24,0);
  for (const side of [-1,1]) {
    mesh(balloon,new T.CylinderGeometry(.65,.65,10,8),0x93624f,side*4,-30,0);
  }
  block(balloon,0xbe794f,0,-38,0,12,9,10,2);
  block(balloon,0xe9a568,0,-34,0,13,3,11,1);
  const wisp = cloud.clone();
  wisp.scale.setScalar(.66);
  garden.add(wisp);
  // Batch parts that share a transform. The blades, balloon and clouds still move independently.
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,toneMapped:false});
  mill.remove(rotor);
  scene.updateMatrixWorld(true);
  rotor.updateMatrixWorld(true);
  for(const group of [land,rotor,balloon,cloud,wisp]){
    const inverse=group.matrixWorld.clone().invert();
    const parts=[], originals=[];
    group.traverse(obj=>{
      if(!obj.isMesh)return;
      const geo=obj.geometry.clone().applyMatrix4(inverse.clone().multiply(obj.matrixWorld));
      const n=geo.attributes.position.count;
      if(!geo.index)geo.setIndex(Array.from({length:n},(_,i)=>i));
      const tint=geo.attributes.color||new T.BufferAttribute(new Float32Array(n*3).fill(1),3);
      const {r,g,b}=obj.material.color;
      for(let i=0;i<n;i++)tint.setXYZ(i,tint.getX(i)*r,tint.getY(i)*g,tint.getZ(i)*b);
      geo.setAttribute('color',tint);
      parts.push(geo);
      originals.push(obj);
    });
    const merged=mergeGeometries(parts);
    if(!merged)continue;
    originals.forEach(obj=>obj.removeFromParent());
    const batch=new T.Mesh(merged,paint);
    batch.castShadow=batch.receiveShadow=true;
    group.add(batch);
  }
  mill.add(rotor);
  let altitude=0, elapsed=0;

  let w, h, last;
  const sidebar = document.querySelector('.sidebar');
  const observer = new ResizeObserver(()=>{ w = undefined; invalidate(); });
  observer.observe(sidebar);
  return {
    render(renderer,width,height,ms,motion) {
      if (w!==width || h!==height) {
        sun.shadow.needsUpdate=true;
        w=width; h=height;
        camera.right=renderer.domElement.clientWidth;
        camera.top=renderer.domElement.clientHeight;
        camera.updateProjectionMatrix();
        const nav = sidebar.getBoundingClientRect();
        const scale = Math.max(0,Math.min(1.12,nav.right/292,(height-nav.bottom-28)/230));
        garden.visible = width>800 && scale>.52;
        garden.scale.setScalar(scale);
        garden.position.x = Math.min(0, nav.right-292*scale);
        const sky = (height-nav.bottom)/Math.max(.01,scale);
        balloon.visible=sky>=270;
        wisp.visible=sky>=348;
        altitude=198+(sky-198)*.52;
        balloon.scale.setScalar(T.MathUtils.clamp((sky-210)/115,.66,1.22));
        balloon.position.set(219,altitude,-45);
        wisp.position.set(77,altitude+20,-76);
      }
      if (motion && last && garden.visible) {
        // The garden lights and terrain are static.
        const dt = Math.min(ms-last,100);
        elapsed+=dt*.001;
        balloon.position.y = altitude+Math.sin(elapsed*.71)*4;
        balloon.position.x = 219+Math.sin(elapsed*.31)*7;
        balloon.rotation.z = Math.sin(elapsed*.55)*.06;
        wisp.position.x = 77+Math.sin(elapsed*.23)*11;
        rotor.rotation.z -= dt*.00022;
        cloud.position.x = 28 + Math.cos(rotor.rotation.z)*9;
      }
      last=ms;
      if (garden.visible) renderer.render(scene,camera);
      return garden.visible;
    },
    dispose() {
      observer.disconnect();
      sun.shadow.dispose();
      const shapes = new Set();
      garden.traverse(obj=>{if(obj.geometry) shapes.add(obj.geometry);});
      shapes.forEach(shape=>shape.dispose());
      paint.dispose();
      paints.forEach(paint=>paint.dispose());
    }
  };
}
