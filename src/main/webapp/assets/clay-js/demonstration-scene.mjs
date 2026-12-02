import {activities,activityFromEvent,createActivityProps,contactPatch} from './learning-activities.mjs?v=single92';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {softenCharacter} from './reference-character.mjs?v=reference3';
import {createFairyCharacter} from './fairy-character.mjs?v=reference3';
import {installContextRoom} from './context-scenes.mjs?v=scenes91';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {TGALoader} from 'three/addons/loaders/TGALoader.js';
import {createSoleContacts} from './studio-sole.mjs?v=reference3';
import {findSeatContacts} from './reflection-seat-contact.mjs?v=reference3';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=V(0,1,0);
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b),mix=T.MathUtils.lerp;
// Authored teaching animation, independent of video inference and practice history.
// Project the posed furniture and student onto the plinth. The two Gaussian
// passes soften the silhouettes before the floor shader composites the shadow.
function makePlinthShadow(renderer, scene, floor, decals, sun) {
  const size=256, span=3.6;
  const mask=new T.WebGLRenderTarget(size,size), blur=new T.WebGLRenderTarget(size,size,{depthBuffer:false});
  const caster=new T.MeshBasicMaterial({color:0xffffff});
  const cam=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.01,8);
  cam.up.set(0,0,-1);cam.position.set(0,4,.25);cam.lookAt(0,0,.25);cam.updateMatrixWorld();
  const shear=new T.Matrix4().set(1,-sun.position.x/sun.position.y,0,0, 0,1,0,0, 0,-sun.position.z/sun.position.y,1,0, 0,0,0,1);
  cam.matrixAutoUpdate=false;cam.matrixWorldAutoUpdate=false;
  cam.matrixWorldInverse.multiply(shear);cam.matrixWorld.copy(cam.matrixWorldInverse).invert();
  const passScene=new T.Scene(),passCam=new T.Camera();
  const pass=new T.ShaderMaterial({depthWrite:false,depthTest:false,
    uniforms:{source:{value:mask.texture},stepUV:{value:new T.Vector2()}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform sampler2D source;uniform vec2 stepUV;
    void main(){float a=0.;float w=0.;for(int i=-6;i<=6;i++){float f=float(i);float k=exp(-f*f/12.);a+=texture2D(source,v+f*stepUV).r*k;w+=k;}gl_FragColor=vec4(vec3(a/w),1.);}`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass);quad.frustumCulled=false;passScene.add(quad);
  floor.receiveShadow=false;
  floor.material.onBeforeCompile=shader=>{
    shader.uniforms.plinthShadow={value:mask.texture};
    shader.vertexShader='varying vec3 vPlinthWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvPlinthWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 vPlinthWorld;uniform sampler2D plinthShadow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uvShadow=vec2(.5+vPlinthWorld.x/3.6,.5-(vPlinthWorld.z-.25)/3.6);
      float shade=texture2D(plinthShadow,uvShadow).r*smoothstep(-.04,-.005,vPlinthWorld.y);
      outgoingLight*=mix(vec3(1.),vec3(.51,.48,.53),shade);
      #include <opaque_fragment>`);
  };
  const oldColor=new T.Color();let dirty=true;
  return {invalidate(){dirty=true;},draw(){
    if(!dirty)return;
    dirty=false;
    const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.enabled;
    renderer.getClearColor(oldColor);renderer.shadowMap.enabled=false;
    const hidden=[floor,...decals].filter(m=>m.visible);hidden.forEach(m=>m.visible=false);
    const old=scene.overrideMaterial;scene.overrideMaterial=caster;renderer.setClearColor(0,0);
    renderer.setRenderTarget(mask);renderer.clear();renderer.render(scene,cam);
    scene.overrideMaterial=old;hidden.forEach(m=>m.visible=true);
    pass.uniforms.source.value=mask.texture;pass.uniforms.stepUV.value.set(1.22/size,0);
    renderer.setRenderTarget(blur);renderer.render(passScene,passCam);
    pass.uniforms.source.value=blur.texture;pass.uniforms.stepUV.value.set(0,1.22/size);
    renderer.setRenderTarget(mask);renderer.render(passScene,passCam);renderer.setRenderTarget(target);
    renderer.setClearColor(oldColor,alpha);renderer.shadowMap.enabled=shadow;
  },dispose(){mask.dispose();blur.dispose();pass.dispose();quad.geometry.dispose();caster.dispose();}};
}

// Test camera-to-body segments against the moving furniture and the room.
// A compound prop (for example the monitor with its stand) fades as one piece.
function createSightlineCutaway(camera, bones, furniture, room) {
  const ray = new T.Ray(), hit = V(), delta = V(), bounds = new T.Box3();
  const oldPosition = V(Infinity, Infinity, Infinity);
  let roomFloor, scenery = [], dirty = true;
  const active = new Map();
  const joints = ['Head','Neck','Spine2','Pelvis','LUpperArm','RUpperArm','LForearm','RForearm',
    'LHand','RHand','LThigh','RThigh','LCalf','RCalf','LFoot','RFoot'];
  function restore(root) {
    for (const [m, opacity, transparent, depthWrite] of active.get(root)) {
      Object.assign(m, {opacity, transparent, depthWrite});
      m.needsUpdate = true;
    }
    active.delete(root);
  }
  function setFaded(root, faded) {
    if (active.has(root) === faded) return;
    if (!faded) { restore(root); return; }
    const saved = new Map();
    root.traverse(node => {
      for (const m of [].concat(node.material || [])) {
        if (saved.has(m)) continue;
        saved.set(m, [m, m.opacity, m.transparent, m.depthWrite]);
        m.opacity *= .20;
        m.transparent = true;
        m.depthWrite = false;
        m.needsUpdate = true;
      }
    });
    active.set(root, saved.values());
  }
  function intersects(box, points) {
    if (box.containsPoint(camera.position)) return true;
    for (const p of points) {
      delta.subVectors(p, camera.position);
      const distance = delta.length();
      ray.set(camera.position, delta.normalize());
      if (ray.intersectBox(box, hit) && hit.distanceTo(camera.position) < distance - .012) return true;
    }
    return false;
  }
  return {
    invalidate() { dirty = true; },
    update() {
      if (roomFloor !== room.children[0]) {
        for (const {object} of scenery) if (active.has(object)) restore(object);
        roomFloor = room.children[0];
        room.updateWorldMatrix(true, true);
        scenery = room.children.filter(o => o.position.y > 0).map(object => ({
          object, box: new T.Box3().setFromObject(object)
        }));
        dirty = true;
      }
      if (!dirty && oldPosition.equals(camera.position)) return;
      dirty = false;
      oldPosition.copy(camera.position);
      const points = joints.map(k => bones[k].getWorldPosition(V()));
      // Cover the middle of each limb, where a narrow worktop can cross it.
      for (const [a, b] of [[1,2],[2,3],[4,6],[5,7],[6,8],[7,9],[10,12],[11,13],[12,14],[13,15]]) {
        points.push(points[a].clone().lerp(points[b], .5));
      }
      for (const object of furniture) {
        object.updateWorldMatrix(true, false);
        setFaded(object, object.visible && intersects(bounds.setFromObject(object), points));
      }
      for (const {object, box} of scenery) setFaded(object, intersects(box, points));
    },
    dispose() { for (const root of active.keys()) restore(root); }
  };
}

export async function createDemonstrationScene(host){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
 host.prepend(renderer.domElement);renderer.domElement.setAttribute('aria-label','动态学习动作示范，可拖动旋转视角');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.03,30);
 const contextRoom=installContextRoom(scene,{kind:'demonstration'}); const surroundings=scene.getObjectByName('learning-context-room');
 surroundings.scale.setScalar(1.45);
 surroundings.position.y=-.19+.05*surroundings.scale.y;
 const orbit=new OrbitControls(camera,renderer.domElement);orbit.enablePan=false;orbit.minDistance=.45;orbit.maxDistance=5;orbit.maxPolarAngle=1.5;
 scene.add(new T.HemisphereLight(0xfff6ef,0xc9bddb,.92));
 const sun=new T.DirectionalLight(0xfff2e6,2.25);sun.position.set(-.8,4.8,4.0);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-2;sun.shadow.camera.right=2;sun.shadow.camera.top=3;sun.shadow.camera.bottom=-2;sun.shadow.bias=-.0003;sun.shadow.normalBias=.008;sun.shadow.radius=5;sun.shadow.blurSamples=8;sun.shadow.intensity=.63;sun.shadow.camera.near=.15;sun.shadow.camera.far=14;scene.add(sun);
 const rim = new T.DirectionalLight(0xe3e8ff,1.14);
 rim.position.set(-2.7,3.6,-4.2);scene.add(rim);
 function box(parent,xyz,size,color,r=0,bevel=Math.min(...size)*.46){const m=new T.Mesh(size[1]>.3&&size[0]<.08&&size[2]<.08 ? new T.CylinderGeometry(size[0]*.58,size[0]*.52,size[1],24) : new RoundedBoxGeometry(...size,5,bevel),new T.MeshStandardMaterial({color,roughness:.92,metalness:0}));m.position.set(...xyz);m.rotation.y=r;m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
 const floor=box(scene,[0,-.095,.25],[2.55,.18,2.05],0xefdee3,0,.032);
 // The plinth has its own contact patch on the studio floor. Fade a rounded
 // footprint to transparency so the surrounding CSS backdrop stays visible.
 const ground=new T.Mesh(new T.PlaneGeometry(3.4,3.1),new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`varying vec2 surface;void main(){surface=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 surface;
   void main(){
     vec2 d=abs(surface)-vec2(1.16,.90);
     float edge=length(max(d,0.))+min(max(d.x,d.y),0.);
     edge-=.095;
     float shadow=.25*(1.-smoothstep(-.04,.08,edge))+.22*(1.-smoothstep(-.10,.29,edge));
     gl_FragColor=vec4(.33,.27,.34,shadow);
   }`
 }));
 ground.rotation.x=-Math.PI/2;ground.position.set(.035,-.19,.19);ground.renderOrder=-1;scene.add(ground);
 const ambientContactCanvas=document.createElement('canvas');ambientContactCanvas.width=ambientContactCanvas.height=128;
 const contactCtx=ambientContactCanvas.getContext('2d'),gradient=contactCtx.createRadialGradient(64,64,2,64,64,64);gradient.addColorStop(0,'#504456be');gradient.addColorStop(.23,'#5b4d647a');gradient.addColorStop(.57,'#6c5c732d');gradient.addColorStop(1,'#6c5c7300');contactCtx.fillStyle=gradient;contactCtx.fillRect(0,0,128,128);
 const contactMap=new T.CanvasTexture(ambientContactCanvas),contactShadows=[];
 function contact(x,z,sx,sz){const m=new T.Mesh(new T.PlaneGeometry(sx,sz),new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,opacity:.7}));m.rotation.x=-Math.PI/2;m.position.set(x,-.003,z);scene.add(m);contactShadows.push(m);return m;}
 const leftContact=contact(-.08,0,.32,.42),rightContact=contact(.08,0,.32,.42);contact(0,0,.84,.76);
 const deskContacts=Array.from({length:4},()=>contact(0,0,.22,.24));
 const chairContacts=Array.from({length:4},()=>contact(0,0,.15,.17));
 const chair=new T.Group(),desk=new T.Group();scene.add(chair,desk);
 const cushion=box(chair,[0,-.035,-.015],[.45,.07,.43],0xb4a3cc,0,.016);
 const back=box(chair,[0,.20,-.22],[.43,.38,.075],0xc3b6da);
 back.receiveShadow=true;
 const chairLegs=[];for(const x of [-.18,.18])for(const z of [-.18,.15])chairLegs.push(box(scene,[x,.2,z],[.055,.4,.055],0xb8b1cc));
 const top=box(desk,[0,-.025,.56],[1.10,.058,.64],0xb6d5e8,0,.012);
 // The bevel shares a satin finish with the worktop. The seat and plinth
 // scatter highlights more widely, like unglazed molded material.
 const satin=new T.MeshPhysicalMaterial({color:top.material.color,roughness:.48,
   clearcoat:.22,clearcoatRoughness:.55});
 top.material.dispose();top.material=satin;
 cushion.material.roughness=.82;
 back.material.roughness=.75;
 const deskLegs=[];for(const x of [-.43,.43])for(const z of [.35,.77])deskLegs.push(box(scene,[x,.3,z],[.064,.6,.064],0xb0c1df));
 const monitor=new T.Group();desk.add(monitor);monitor.position.set(0,0,.75);
 const monitorPanel=box(monitor,[0,.19,0],[.40,.25,.04],0xa9a9d9),monitorScreen=box(monitor,[0,.19,-.014],[.37,.22,.005],0xa9a9d9);
 monitorPanel.material.roughness=.58;monitorScreen.material.roughness=.39;
 const monitorStem=box(monitor,[0,.055,0],[.032,.11,.030],0xb6b3d9);box(monitor,[0,.008,-.01],[.18,.022,.12],0xb4b0d4);
 const keyboard=new T.Group();desk.add(keyboard);
 box(keyboard,[0,0,0],[.34,.018,.14],0xdfd8eb);
 const keys=[];for(let r=0;r<4;r++)for(let c=0;c<12;c++)keys.push(box(keyboard,[-.148+c*.027,.012,-.052+r*.028],[.022,.008,.022],0xf5ecea));
 const book=new T.Group();desk.add(book);
 box(book,[0,.004,0],[.32,.012,.23],0xcbbdce,0,.003);
 for(const sign of [-1,1]){
   box(book,[sign*.078,.012,0],[.152,.006,.221],0xdccfc1,0,.0015);
   const page=box(book,[sign*.078,.016,0],[.15,.006,.22],0xf7efe4,0,.0012);
   page.material.roughness=.98;
   for(let j=0;j<7;j++)box(book,[sign*.078,.0198,-.08+j*.023],[.115,.001,.0018],0xb9aab4);
 }
 const bookContact=contactPatch(T,.46,.33,.24);
 desk.add(bookContact);
 const leafHinge=new T.Group();leafHinge.position.y=.021;book.add(leafHinge);
 const leaf=box(leafHinge,[-.074,0,0],[.148,.0015,.214],0xf8f0e5,0,.0006);
 leaf.material.roughness=.96;
 for(let row=0;row<6;row++)box(leafHinge,[-.074,.0011,-.072+row*.025],[.11,.0005,.0014],0xb1a6b0);
 const bookStand=new T.Group();desk.add(bookStand);
 const bookProps=[-.12,.12].map(x=>box(bookStand,[x,.05,0],[.012,.1,.012],0xdfd8eb));
 box(bookStand,[0,.007,0],[.29,.012,.19],0xd7deed);
 const pen=new T.Mesh(new T.CylinderGeometry(.003,.003,.13,10),new T.MeshStandardMaterial({color:0xadb6d4}));scene.add(pen);
 const inkPoints=Array.from({length:150},(_,i)=>V(-.115+.103*((i%50)/49),.022,.040-Math.floor(i/50)*.022+Math.sin(i*.55)*.007));
 const ink=new T.Line(new T.BufferGeometry().setFromPoints(inkPoints),new T.LineBasicMaterial({color:0xadb6d4}));book.add(ink);
 const cup=new T.Mesh(new T.CylinderGeometry(.035,.03,.09,24),new T.MeshStandardMaterial({color:0xf3eceb}));desk.add(cup);cup.position.set(-.37,.045,.69);
 const {group:fairy,shell,ring}=createFairyCharacter();scene.add(fairy);fairy.visible=false;
 const activityProps=createActivityProps(T,desk,scene,fairy);
 const manager=new T.LoadingManager(),pending=[];
 class TextureLoader extends TGALoader{load(url,onLoad,onProgress,onError){let resolve;pending.push(new Promise(r=>resolve=r));return super.load(url,t=>{resolve(null);onLoad?.(t);},onProgress,e=>{resolve(e||Error('texture'));onError?.(e);});}}
 manager.addHandler(/\.tga$/i,new TextureLoader(manager));
 const folder=new URL('../models/student/',import.meta.url).href;
 const model=await new FBXLoader(manager).setResourcePath(folder).loadAsync(folder+'student.fbx');
 if((await Promise.all(pending)).some(Boolean)){renderer.dispose();throw Error('角色材质未完整载入，请重试。');}
 const pmrem=new T.PMREMGenerator(renderer),roomLight=new RoomEnvironment();const softEnv=pmrem.fromScene(roomLight,.035);scene.environment=softEnv.texture;scene.environmentIntensity=.16;roomLight.dispose();pmrem.dispose();softenCharacter(model);scene.add(model);const bones={};
 model.traverse(n=>{if(n.isBone)bones[n.name.replace(/[^a-z0-9]/gi,'').replace(/^Bip01/i,'')]=n;if(n.isMesh){n.frustumCulled=false;n.castShadow=true;}});
 const pos=k=>bones[k].getWorldPosition(V());
 model.updateMatrixWorld(true);model.scale.multiplyScalar(1.5/new T.Box3().setFromObject(model).getSize(V()).y);
 const across=pos('LThigh').sub(pos('RThigh'));model.rotateOnWorldAxis(up,Math.atan2(across.z,across.x));model.updateMatrixWorld(true);
 const rest=Object.values(bones).map(b=>[b,b.quaternion.clone()]);
 const length={};for(const side of ['L','R'])length[side]={thigh:pos(side+'Thigh').distanceTo(pos(side+'Calf')),calf:pos(side+'Calf').distanceTo(pos(side+'Foot')),arm:pos(side+'UpperArm').distanceTo(pos(side+'Forearm')),fore:pos(side+'Forearm').distanceTo(pos(side+'Hand'))};
 function aim(from,to,dir){const b=bones[from],a=pos(to).sub(pos(from)).normalize();const q=new T.Quaternion().setFromUnitVectors(a,dir.clone().normalize()).multiply(b.getWorldQuaternion(new T.Quaternion()));b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));}
 function limb(a,b,c,target,pole){const origin=pos(a),u=pos(a).distanceTo(pos(b)),v=pos(b).distanceTo(pos(c)),axis=target.clone().sub(origin);const d=T.MathUtils.clamp(axis.length(),Math.abs(u-v)+.001,u+v-.001);axis.normalize();const bend=pole.clone().sub(origin).addScaledVector(axis,-pole.clone().sub(origin).dot(axis)).normalize();const along=(u*u-v*v+d*d)/(2*d);const knee=origin.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,u*u-along*along)));aim(a,b,knee.sub(origin));aim(b,c,target.clone().sub(pos(b)));}
 function alignHand(side,forward){const p=pos(side+'Hand'),a=pos(side+'Finger1'),b=pos(side+'Finger4');function basis(x,y){x=x.clone().normalize();y=y.clone().addScaledVector(x,-y.dot(x)).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)));}const from=basis(a.clone().lerp(b,.5).sub(p),a.sub(b)),to=basis(forward,V(side==='L'?-1:1,0,0));const hand=bones[side+'Hand'];const q=to.multiply(from.invert()).multiply(hand.getWorldQuaternion(new T.Quaternion()));hand.quaternion.copy(hand.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));}
 // Establish a seated pose once, then derive furniture heights from the mesh.
 let seat=.43,pelvisY=.51,ankleY=.07,deskY=.67,keyboardZ=.45;
 const soles=createSoleContacts(model,bones);
 function reference(){rest.forEach(([b,q])=>b.quaternion.copy(q));model.position.set(0,0,0);model.position.add(V(0,pelvisY,-.035).sub(pos('Pelvis')));aim('Spine','Spine2',up);aim('Neck','Head',up);aim('Head','MNose',V(0,0,1));for(const side of ['L','R']){aim(side+'Thigh',side+'Calf',V(0,0,1));aim(side+'Calf',side+'Foot',V(0,-1,.025));aim(side+'Foot',side+'Toe0',V(0,-.18,1));aim(side+'UpperArm',side+'Forearm',V(side==='L'?.08:-.08,-1,0));aim(side+'Forearm',side+'Hand',V(0,0,1));alignHand(side,V(0,-.04,1));}}
 reference();pelvisY-=soles.level()+.005;reference();soles.apply();
 const footQ=Object.fromEntries(['L','R'].map(s=>[s,bones[s+'Foot'].getWorldQuaternion(new T.Quaternion())]));
 ankleY=(pos('LFoot').y+pos('RFoot').y)/2;
 const footZ=(pos('LFoot').z+pos('RFoot').z)/2;
 const footX=Math.max(.075,Math.abs(pos('LFoot').x));
 const seatSample=findSeatContacts(model,bones);const sample=seatSample({center:V(0,.40,-.015),basis:[V(1,0,0),up,V(0,0,1)],half:V(.225,.035,.215)});
 seat=sample.min==null?pelvisY-.08:.435+sample.min;
 deskY=(pos('LHand').y+pos('RHand').y)/2-.024;
 keyboardZ=(pos('LFinger2').z+pos('RFinger2').z)/2;
 const wristZ=(pos('LHand').z+pos('RHand').z)/2;
 const wristX=Math.abs(pos('LHand').x);
 // All desktop objects share a measured surface frame. Leave 8+ cm in front
 // of the keyboard/book, rather than using unrelated fixed world coordinates.
 const deskCenterZ=keyboardZ+.16;
 top.position.z=deskCenterZ;
 for(const x of [-.48,.48]) for(const dz of [-.25,.25]){
   const cap=new T.Mesh(new T.CylinderGeometry(.014,.014,.002,24),new T.MeshStandardMaterial({color:0x95abcb,roughness:.73}));
   cap.position.set(x,.005,deskCenterZ+dz);desk.add(cap);
 }
 monitor.position.z=keyboardZ+.37;cup.position.z=keyboardZ+.30;
 deskLegs.forEach((m,i)=>{m.userData.homeZ=deskCenterZ+(i%2?.27:-.27);});
 const ankleQ=side=>{const b=bones[side+'Foot'];b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ[side]));};
 const standY=ankleY+(length.L.thigh+length.L.calf)*.992;
 const fingerRest=Object.fromEntries(Object.keys(bones).filter(k=>/Finger\d[12]$/.test(k)).map(k=>[k,bones[k].quaternion.clone()]));
 const legVertices=[];
 model.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;const a=mesh.geometry.attributes;for(let i=0;i<a.position.count;i+=3){let w=0;for(let c=0;c<4;c++){const b=mesh.skeleton.bones[a.skinIndex.getComponent(i,c)];if(/Thigh|Calf|Pelvis/i.test(b.name))w+=a.skinWeight.getComponent(i,c);}if(w>.65)legVertices.push({mesh,i});}});
 const handVertices={L:[],R:[]};
 for(const side of ['L','R']){const relevant=new Set(Object.entries(bones).filter(([k])=>new RegExp('^'+side+'(Hand|Finger|Forearm)').test(k)).map(([,b])=>b));model.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;const a=mesh.geometry.attributes,seen=new Set();for(let i=0;i<a.position.count;i++){let w=0;for(let c=0;c<4;c++)if(relevant.has(mesh.skeleton.bones[a.skinIndex.getComponent(i,c)]))w+=a.skinWeight.getComponent(i,c);if(w<.5)continue;const key=[a.position.getX(i),a.position.getY(i),a.position.getZ(i)].join(',');if(!seen.has(key)){seen.add(key);handVertices[side].push({mesh,i});}}});}
 const vertex=({mesh,i})=>mesh.localToWorld(mesh.getVertexPosition(i,V()));
 function surfaceDeficit(point, surfaces, force) {
  let lift = 0;
  for(const surface of surfaces){
   const q=surface.local.copy(point).applyMatrix4(surface.inverse);
   if(Math.abs(q.x)>surface.width+.003||Math.abs(q.z)>surface.depth+.003)continue;
   if(q.y<surface.top+.003&&(force||q.y>surface.bottom-.006))
    lift=Math.max(lift,(surface.top+.003-q.y)/surface.normalY);
  }
  return lift;
 }
 function contactSurfaces(){
  function plane(object,width,depth,top,bottom){
   object.updateWorldMatrix(true,false);
   return {width,depth,top,bottom,local:V(),inverse:object.matrixWorld.clone().invert(),
    normalY:Math.max(.5,up.clone().transformDirection(object.matrixWorld).y)};
  }
  // Include the rounded lip and leave a small clearance for the sleeve mesh.
  const surfaces=[plane(top,.553,.326,.032,-.029)];
  if(book.visible)surfaces.push(plane(book,.16,.115,.02,-.005));
  if(keyboard.visible)surfaces.push(plane(keyboard,.17,.07,.02,-.009));
  return surfaces;
 }
 function supportHands(reach,prepare,task){
  model.updateMatrixWorld(true);
  const surfaces=contactSurfaces();
  const penTip=pen.position.clone().add(V(0,-.065,0).applyQuaternion(pen.quaternion));
  for(const side of ['L','R']){
   const force=reach>.75||(side==='R'&&prepare>.8),wrist=bones[side+'Hand'];
   const orientation=wrist.getWorldQuaternion(new T.Quaternion());
   const elbow=pos(side+'Forearm'),goal=pos(side+'Hand');
   for(let pass=0;pass<10;pass++){
    let lift=0;
    for(const v of handVertices[side])lift=Math.max(lift,surfaceDeficit(vertex(v),surfaces,force));
    if(lift<.0004)break;
    // Move the elbow as well as the wrist. A lowered elbow can otherwise leave
    // the lower sleeve inside the front edge even when every fingertip is clear.
    const step=Math.min(.12,lift+.002);
    elbow.y+=step*1.4;
    elbow.z-=step;
    goal.y+=step;
    limb(side+'UpperArm',side+'Forearm',side+'Hand',goal,elbow);
    wrist.quaternion.copy(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(orientation));
    model.updateMatrixWorld(true);
   }
  }
  if(task==='writing'&&reach>.99){
   const held=pos('RFinger12').lerp(pos('RFinger02'),.5),axis=held.sub(penTip).normalize();
   pen.position.copy(penTip).addScaledVector(axis,.065);pen.quaternion.setFromUnitVectors(up,axis);
  }
 }
 // A small world-space guide, attached to the currently explained body area.
 const glow=new T.Mesh(new T.RingGeometry(.055,.062,48),new T.MeshBasicMaterial({color:0xadb6d4,side:T.DoubleSide,transparent:true,opacity:.5,depthTest:false,depthWrite:false}));scene.add(glow);glow.visible=false;glow.renderOrder=20;
 const sightline=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),new T.LineBasicMaterial({color:0xadb6d4,transparent:true,opacity:.7}));scene.add(sightline);sightline.visible=false;
 fairy.traverse(n=>{if(n.isMesh){n.material.depthTest=false;n.material.depthWrite=false;n.renderOrder=21;}});
 const plinthShadow=makePlinthShadow(renderer,scene,floor,[...contactShadows,...activityProps.contactShadows,bookContact,ground,glow,sightline,fairy,surroundings],sun);
 const cutaway=createSightlineCutaway(camera,bones,[monitor,back,activityProps.board],surroundings);
 let last={time:0,task:'computer'},cue=null,flight=null,currentView='oblique';
 const focusPoints=()=>({space:V(0,deskY,.5),seat:V(0,seat+.08,.08),feet:pos('LFoot').lerp(pos('RFoot'),.5),head:pos('Head'),hands:pos('LHand').lerp(pos('RHand'),.5),reading:pos('Head').lerp(book.getWorldPosition(V()),.5),screen:pos('Head').lerp(monitorPanel.getWorldPosition(V()),.5),whole:V(.005,.64,.20)});
 function view(name='oblique',focus='whole',instant=false){currentView=name;const p=(focusPoints()[focus]||focusPoints().whole).clone();const close=focus==='whole'?1.16:focus==='space'?.85:focus==='seat'?.75:.65;const offset={front:V(.01,.22,2.8),side:V(2.8,.2,.01),oblique:V(2.32,1.09,1.83)}[name]||V(2,.85,2.2);if(cue&&host.clientWidth>600)p.add(offset.clone().cross(up).normalize().multiplyScalar(-.18));const fit=focus==='whole'?Math.max(1,1.27/Math.max(.55,host.clientWidth/host.clientHeight)):1;const to=p.clone().add(offset.multiplyScalar(close*fit));flight={start:performance.now(),from:camera.position.clone(),target:orbit.target.clone(),to,look:p,duration:instant?0:650};}
 orbit.addEventListener('start',()=>flight=null);
 function update(time,task){
  // A hand crossing a sightline during a seated gesture must not flash the furniture.
  if(task!==last.task||!activities[task]||time<18||last.time<18)cutaway.invalidate();
  plinthShadow.invalidate();last={time,task};const rise=task==='break'?smooth(time,22,28):0,sit=smooth(time,5,11)*(1-rise),reach=smooth(time,12,17)*(1-(task==='break'?smooth(time,19,22):0)),work=smooth(time,18,20)*(1-rise);
  const prepare=smooth(time,0,1.3)*(1-smooth(time,3.3,4.5)),arrange=smooth(time,1.3,3.3),objectX=mix(-.10,0,arrange);
  // Create real thigh clearance before standing; bring the supported work tray
  // closer only after sitting. Reverse this clearance before rising.
  const activity=activities[task]?task:activityFromEvent()||'computer';
  // Conversation gestures and relaxed hands occupy the space in front of the lap.
  const awayFromDesk=activity==='chat'||activity==='rest';
  const deskOffset=awayFromDesk?.32:.29*(1-smooth(time,11,16))+(task==='break'?.29*smooth(time,18,21):0);
  rest.forEach(([b,q])=>b.quaternion.copy(q));model.position.set(0,0,0);
  const hip=V(0,mix(standY,pelvisY,sit)-.13*prepare,mix(.19,-.035,sit));model.position.add(hip.sub(pos('Pelvis')));
  const elapsed=Math.max(0,time-17),beat=elapsed*Math.PI*2;
  const working=smooth(time,17,18);
  const phase=period=>(elapsed%period)/period;
  const wave=period=>Math.sin(beat/period)*working;
  const gesture=(period,offset=0)=>working*(1-Math.cos(beat/period+offset))/2;
  const turn=smooth(phase(4.2),.28,.74)*working;
  const notes=task==='classroom'?working*(smooth(phase(5.2),.28,.43)-smooth(phase(5.2),.72,.91)):0;
  const scoop=task==='eating'?working*(smooth(phase(3.5),.15,.46)-smooth(phase(3.5),.60,.92)):0;
  const settle=task==='rest'?gesture(6.2):0;
  const speaking=task==='chat'?gesture(3.8):0;
  const resting=['rest','chat','classroom'].includes(activity);
  const focusedLean=({writing:.13,eating:.12,reading:.05,chat:-.08,rest:-.16,classroom:-.04})[task]||0;
  const lean=Math.sin(sit*Math.PI)*.24+.24*prepare+focusedLean*reach+
    (({computer:.055*wave(4.4),writing:.065*wave(4.0),reading:.07*Math.sin(turn*Math.PI),
      phone:.08*gesture(3.2),classroom:.24*notes,eating:.16*(1-scoop)*working,
      chat:.20*speaking,rest:-.15*settle})[task]||0);
  const shift=task==='rest'?.088*wave(6.2):task==='chat'?.046*wave(3.8):0;
  aim('Spine','Spine2',V(shift,1,lean));aim('Neck','Head',V(shift*.6,1,lean*.43));
  const headPitch=({computer:.05+.20*gesture(4.4),writing:.32+.08*wave(4),reading:.24+.09*wave(4.2),
    phone:.22+.10*gesture(3.2),eating:.29-.31*scoop,classroom:-.07+.48*notes,
    chat:.02+.14*wave(2),rest:.04-.16*settle})[task]||0;
  const gazeX=task==='chat'?.26+.12*wave(3.8):task==='classroom'?.15*wave(5.2):task==='reading'?.13*wave(4.2):shift;
  aim('Head','MNose',V(gazeX*reach,-headPitch*reach,1));
  const bookTilt=task==='reading'?.45*smooth(time,12,16):0;
  book.rotation.x=-bookTilt;book.position.set(objectX,.115*Math.sin(bookTilt),keyboardZ+.012-.115*(1-Math.cos(bookTilt)));
  desk.position.y=deskY;desk.position.z=deskOffset;
  leafHinge.visible=task==='reading';leafHinge.rotation.z=-Math.PI*turn;
  for(const [side,sign] of [['L',1],['R',-1]]){
   limb(side+'Thigh',side+'Calf',side+'Foot',V(sign*footX,ankleY,footZ),V(sign*footX,.45,1));ankleQ(side);
   const standing=pos(side+'UpperArm').add(V(sign*.025,-(length[side].arm+length[side].fore)*.94,.015));
   const lap=pos(side+'Thigh').lerp(pos(side+'Calf'),.60).add(V(sign*.018,.07,0));
   let goal=standing.lerp(lap,sit);
   const writing=task==='writing',reading=task==='reading';
   const target=V(sign*(reading?.235:writing?(side==='L'?.115:.035):wristX),deskY+.024,wristZ+deskOffset);
   if(writing&&side==='R'){target.x=-.08;target.z=keyboardZ-.035;target.y=deskY+.055;}
   if(task==='computer'){
    target.x+=.035*wave(1.8)+sign*.016*wave(3.1);
    target.y+=.020*gesture(.85,sign);
    target.z+=sign*.034*wave(1.45);
   }
   if(reading){
    const edge=book.localToWorld(V(-.14*Math.cos(turn*Math.PI),.035+.14*Math.sin(turn*Math.PI),-.065));
    target.copy(side==='R'?edge:book.localToWorld(V(.12,.048,-.064)));
    target.z-=.046;
   }
   if(resting)target.copy(lap);
   if(task==='rest'){
    target.add(V(sign*(.025+.055*settle),.075*(1-settle),-.060*settle));
   }
   if(task==='chat'){
    const lift=side==='R'?speaking:.65*gesture(3.8,1.9);
    target.lerp(pos(side+'UpperArm').add(V(sign*(.10+.12*lift),-.13,.20+.09*lift)),lift);
   }
   if(task==='classroom'){
    // Rest both forearms at the desk between glances up at the board.
    target.set(sign*.15,deskY+.05,keyboardZ-.085);
    if(side==='R')target.lerp(V(-.09+.057*wave(.95),deskY+.055,keyboardZ-.038+.013*wave(.8)),notes);
   }
   if(task==='phone'){
    const swipe=side==='R'?gesture(2.6):0;
    target.set(sign*(.064-.024*swipe),deskY+.041+.096*swipe,keyboardZ-.037+.045*swipe);
   }
   if(task==='eating'){
    target.set(sign*.105,deskY+.058,keyboardZ-.042);
    if(side==='R'){target.x=-.035+.023*wave(3.5);target.lerp(pos('LMouthCorner').add(V(-.055,-.043,.06)),scoop);}
   }
   // Lift clear of the near edge before carrying the hands forward; reverse
   // the same route on withdrawal instead of cutting through the tabletop.
   const staging=V(goal.x,deskY+.14,Math.min(goal.z,deskCenterZ-.32+deskOffset-.11));
   const overhead=target.clone();overhead.y=deskY+.14;
   if(resting)goal.lerp(target,reach);
   else{goal.lerp(staging,smooth(reach,0,.3));goal.lerp(overhead,smooth(reach,.3,.75));goal.lerp(target,smooth(reach,.75,1));}
   if(side==='R'&&!resting)goal.lerp(V(objectX-.14,deskY+.035,keyboardZ-.05+deskOffset),prepare);
   limb(side+'UpperArm',side+'Forearm',side+'Hand',goal,V(sign*.29,deskY-.20,.07));
   const handSupport=Math.max(reach,sit,side==='R'?prepare:0),forward=V(0,-mix(1,.04,handSupport),mix(.12,1,handSupport));alignHand(side,forward);
   if(task==='computer')for(const k of Object.keys(fingerRest).filter(k=>k.startsWith(side))){bones[k].rotateY(Math.sin(time*7+Number(k.match(/Finger(\d)/)[1]))*.045*work);}
   if(writing&&side==='R'&&reach>.99){
    const sample=Math.round(T.MathUtils.clamp((time-18)/14,0,1)*(inkPoints.length-1));
    const tip=book.localToWorld(inkPoints[sample].clone()),grip=tip.clone().add(V(-.022,.032,-.022));
    function pinch(){
     const contact=pos('RHand').add(V(.006,-.006,.058));
     for(const f of [1,0]){aim('RFinger'+f,'RFinger'+f+'1',contact.clone().sub(pos('RFinger'+f)));aim('RFinger'+f+'1','RFinger'+f+'2',contact.clone().add(V(f===1?-.004:.004,0,0)).sub(pos('RFinger'+f+'1')));}
     for(const f of [2,3,4]){aim('RFinger'+f,'RFinger'+f+'1',V(0,-.25,.9));aim('RFinger'+f+'1','RFinger'+f+'2',V(0,-.6,-.45));}
    }
    for(let pass=0;pass<2;pass++){
     pinch();const held=pos('RFinger12').lerp(pos('RFinger02'),.5),goalHand=pos('RHand').add(grip.clone().sub(held));
     limb('RUpperArm','RForearm','RHand',goalHand,V(-.25,deskY-.15,.10));alignHand('R',V(-.1,-.12,1));
    }
    pinch();const held=pos('RFinger12').lerp(pos('RFinger02'),.5),axis=held.clone().sub(tip).normalize();pen.position.copy(tip).addScaledVector(axis,.065);pen.quaternion.setFromUnitVectors(up,axis);
   }
  }
  chair.position.set(0,seat,0);chairLegs.forEach((m,i)=>{m.scale.y=seat/.4;m.position.y=seat/2;m.position.z=i%2?.15:-.18;});
  desk.position.y=deskY;desk.position.z=deskOffset;deskLegs.forEach(m=>{m.scale.y=deskY/.6;m.position.y=deskY/2;m.position.z=m.userData.homeZ+deskOffset;});
  for(const [legs,shadows] of [[deskLegs,deskContacts],[chairLegs,chairContacts]]) legs.forEach((leg,i)=>{
    shadows[i].position.x=leg.position.x;shadows[i].position.z=leg.position.z;
  });
  monitor.position.x=0;monitor.visible=activity==='computer';
  monitor.position.y=0;const screenCenter=pelvisY+.55-deskY-.125;monitorPanel.position.y=monitorScreen.position.y=screenCenter;monitorStem.scale.y=(screenCenter-.125)/.11;monitorStem.position.y=(screenCenter-.125)/2;
  keyboard.visible=monitor.visible;keyboard.position.set(objectX,.008,keyboardZ);
  activityProps.show(activity,keyboardZ+.02);
  back.rotation.x=task==='rest'?(-.12-.14*settle)*reach:0;
  book.visible=['reading','writing','classroom'].includes(activity);
  bookStand.visible=task==='reading'&&bookTilt>.01;bookStand.position.set(objectX,0,keyboardZ+.012);bookProps.forEach(m=>{const height=.22*Math.sin(bookTilt);m.scale.y=height/.1;m.position.y=height/2;m.position.z=.08*Math.cos(bookTilt);});
  pen.visible=task==='writing'&&reach>.01;
  bookContact.visible=book.visible;
  bookContact.position.set(book.position.x+.005,.0045,keyboardZ+.015);
  if(pen.visible&&reach<=.99){const hand=pos('RHand');pen.position.copy(hand).add(V(0,.035,.035));pen.quaternion.setFromUnitVectors(up,V(-.02,.11,-.035).normalize());}
  ink.visible=task==='writing';ink.geometry.setDrawRange(0,Math.max(0,Math.floor((time-18)/14*inkPoints.length)));
  keys.forEach((key,i)=>{const press=task==='computer'?Math.max(0,Math.sin(time*7+i))*work:0;key.position.y=.012-press*.003;});
  if(!awayFromDesk)supportHands(reach,prepare,task);
  if(task==='eating'){
   const spoon=activityProps.spoon;
   spoon.position.set(-.04,.056,-.07);
   const grip=pos('RHand').lerp(pos('RFinger1'),.75);
   spoon.position.lerp(activityProps.meal.worldToLocal(grip),smooth(reach,.9,1));
   spoon.rotation.x=-.5*scoop;
  }
  if(task==='phone')activityProps.display.children.forEach((line,i)=>{line.position.y=.043-i*.019+.019*gesture(2.6);});
  fairy.visible=Boolean(cue)||activity==='chat';
  sightline.visible=Boolean(cue)&&((['writing','reading'].includes(task)&&['reading','head'].includes(cue))||(task==='computer'&&cue==='screen'));
  if(sightline.visible){const eye=pos('Head').add(V(0,.045,.055)),destination=task!=='computer'?book.localToWorld(V(0,.023,0)):monitorPanel.getWorldPosition(V());sightline.geometry.setFromPoints([eye,destination]);}
  if(cue){const at=focusPoints()[cue];glow.position.copy(at);fairy.position.copy(at).add(V(-.17,.13,.02));}
  model.updateMatrixWorld(true);
  for(const [s,m] of [['L',leftContact],['R',rightContact]]){const foot=pos(s+'Foot');m.position.x=foot.x;m.position.z=foot.z;m.material.opacity=Math.max(.12,.7-foot.y*2);}
 }
 function teach(focus,closeUp=true){const wasVisible=Boolean(cue);cue=focus;glow.visible=Boolean(focus);fairy.visible=Boolean(focus)||(activities[last.task]?last.task:activityFromEvent())==='chat';sightline.visible=false;if(focus){update(last.time,last.task);if(closeUp)view(['seat','feet','hands','reading','screen'].includes(focus)?'side':currentView,focus);if(!wasVisible)fairy.userData.born=performance.now();}}
 function render(now){if(flight){const t=flight.duration?smooth(now-flight.start,0,flight.duration):1;camera.position.lerpVectors(flight.from,flight.to,t);orbit.target.lerpVectors(flight.target,flight.look,t);orbit.update();if(t===1)flight=null;}if(fairy.visible){const at=focusPoints()[cue||'head'];fairy.position.copy(at).add(V(.21,host.clientWidth<600?-.10:.15,.12).applyQuaternion(camera.quaternion));fairy.quaternion.copy(camera.quaternion);const age=(now-(fairy.userData.born??now))/1000;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;shell.rotation.y=reduced?0:Math.min(1,age/1.2)*Math.PI*2;ring.rotation.z=reduced?0:age*.8;glow.quaternion.copy(camera.quaternion);}cutaway.update();plinthShadow.draw();renderer.render(scene,camera);}
 const resize=new ResizeObserver(()=>{if(host.clientWidth&&host.clientHeight){renderer.setSize(host.clientWidth,host.clientHeight,false);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();if(!cue)view(currentView,'whole',true);render(performance.now());}});resize.observe(host);
 update(0,'computer');view('oblique','whole',true);render(performance.now());
 function project(p){const q=p.clone().project(camera);return {x:(q.x+1)*host.clientWidth/2,y:(1-q.y)*host.clientHeight/2};}
 function guideAnchor(){return cue?{mouth:project(shell.localToWorld(V(0,-.016,.045))),focus:project(focusPoints()[cue])}:null;}
 function inspect(){const slab=new T.Box3().setFromObject(top);let legIntersections=0;for(const {mesh,i} of legVertices)if(slab.containsPoint(mesh.localToWorld(mesh.getVertexPosition(i,V()))))legIntersections++;const surfaces=contactSurfaces();const handPenetration=Math.max(0,...Object.values(handVertices).flat().map(v=>surfaceDeficit(vertex(v),surfaces,false)));return {seat,deskY,keyboardZ,deskFront:deskCenterZ-.32+desk.position.z,keyboardFront:keyboardZ-.07+desk.position.z,bookFront:keyboardZ+.012-.115+desk.position.z,deskBack:deskCenterZ+.32+desk.position.z,monitorX:monitor.position.x,keyboardX:keyboard.position.x,legIntersections,handPenetration,pelvis:pos('Pelvis').toArray(),feet:soles.heights(),hands:['L','R'].map(s=>pos(s+'Hand').toArray()),head:pos('Head').toArray(),fairy:fairy.visible};}
 return {update,render,teach,view,guideAnchor,inspect,dispose(){cutaway.dispose();plinthShadow.dispose();contactMap.dispose();softEnv.dispose();contextRoom.dispose();resize.disconnect();orbit.dispose();scene.traverse(n=>{n.geometry?.dispose();for(const m of n.material?(Array.isArray(n.material)?n.material:[n.material]):[])m.dispose();});renderer.dispose();renderer.domElement.remove();}};
}
