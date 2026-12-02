import {createFairyCharacter} from './fairy-character.mjs?v=rollback63';
import {installContextRoom} from './context-scenes.mjs?v=1';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {TGALoader} from 'three/addons/loaders/TGALoader.js';
import {createSoleContacts} from './studio-sole.mjs?v=body6';
import {findSeatContacts} from './reflection-seat-contact.mjs?v=seatcontact3';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=V(0,1,0);
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b),mix=T.MathUtils.lerp;
// Authored teaching animation, independent of video inference and practice history.
export async function createDemonstrationScene(host){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 host.prepend(renderer.domElement);renderer.domElement.setAttribute('aria-label','动态学习动作示范，可拖动旋转视角');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.03,30);
 const contextRoom=installContextRoom(scene,{kind:'demonstration'});
 const orbit=new OrbitControls(camera,renderer.domElement);orbit.enablePan=false;orbit.minDistance=.45;orbit.maxDistance=5;orbit.maxPolarAngle=1.5;
 scene.add(new T.HemisphereLight(0xffffff,0xd0e1ff,2.3));
 const sun=new T.DirectionalLight(0xfffbff,2.5);sun.position.set(2,4,3);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-2;sun.shadow.camera.right=2;sun.shadow.camera.top=3;sun.shadow.camera.bottom=-2;sun.shadow.bias=-.0003;scene.add(sun);
 function box(parent,xyz,size,color,r=0){const m=new T.Mesh(new T.BoxGeometry(...size),new T.MeshStandardMaterial({color,roughness:.72}));m.position.set(...xyz);m.rotation.y=r;m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
 const floor=box(scene,[0,-.055,.25],[2.6,.1,2.6],0xe0edff);
 const chair=new T.Group(),desk=new T.Group();scene.add(chair,desk);
 const cushion=box(chair,[0,-.035,-.015],[.45,.07,.43],0xa4c6fa);
 const back=box(chair,[0,.20,-.22],[.43,.38,.045],0xc5dcff);
 const chairLegs=[];for(const x of [-.18,.18])for(const z of [-.18,.15])chairLegs.push(box(scene,[x,.2,z],[.035,.4,.035],0x8aaee4));
 const top=box(desk,[0,-.025,.56],[.95,.05,.64],0xc6ddff);
 const deskLegs=[];for(const x of [-.43,.43])for(const z of [.35,.77])deskLegs.push(box(scene,[x,.3,z],[.035,.6,.035],0x99bde9));
 const monitor=new T.Group();desk.add(monitor);monitor.position.set(0,0,.75);
 const monitorPanel=box(monitor,[0,.19,0],[.40,.25,.025],0x608ed1),monitorScreen=box(monitor,[0,.19,-.014],[.37,.22,.005],0xeaf5ff);
 const monitorStem=box(monitor,[0,.055,0],[.025,.11,.025],0x88afe7);box(monitor,[0,.008,-.01],[.16,.015,.10],0xaacbfa);
 const keyboard=new T.Group();desk.add(keyboard);
 box(keyboard,[0,0,0],[.34,.018,.14],0x98bce9);
 const keys=[];for(let r=0;r<4;r++)for(let c=0;c<12;c++)keys.push(box(keyboard,[-.148+c*.027,.012,-.052+r*.028],[.022,.008,.022],0xf6faff));
 const book=new T.Group();desk.add(book);box(book,[0,.004,0],[.32,.014,.23],0x7ca8ed);
 for(const sign of [-1,1]){box(book,[sign*.078,.015,0],[.15,.009,.22],0xffffff);for(let j=0;j<7;j++)box(book,[sign*.078,.020,-.08+j*.023],[.115,.001,.0018],0xb1c9ec);}
 const bookStand=new T.Group();desk.add(bookStand);
 const bookProps=[-.12,.12].map(x=>box(bookStand,[x,.05,0],[.012,.1,.012],0x99bce9));
 box(bookStand,[0,.007,0],[.29,.012,.19],0xc4dafa);
 const pen=new T.Mesh(new T.CylinderGeometry(.003,.003,.13,10),new T.MeshStandardMaterial({color:0x4c87e0}));scene.add(pen);
 const inkPoints=Array.from({length:100},(_,i)=>V(-.09+.075*i/99,.022,.025+Math.sin(i*.45)*.007));
 const ink=new T.Line(new T.BufferGeometry().setFromPoints(inkPoints),new T.LineBasicMaterial({color:0x5284c9}));book.add(ink);
 const cup=new T.Mesh(new T.CylinderGeometry(.035,.03,.09,24),new T.MeshStandardMaterial({color:0xe7f2ff}));desk.add(cup);cup.position.set(-.37,.045,.69);
 const manager=new T.LoadingManager(),pending=[];
 class TextureLoader extends TGALoader{load(url,onLoad,onProgress,onError){let resolve;pending.push(new Promise(r=>resolve=r));return super.load(url,t=>{resolve(null);onLoad?.(t);},onProgress,e=>{resolve(e||Error('texture'));onError?.(e);});}}
 manager.addHandler(/\.tga$/i,new TextureLoader(manager));
 const folder=new URL('../models/student/',import.meta.url).href;
 const model=await new FBXLoader(manager).setResourcePath(folder).loadAsync(folder+'student.fbx');
 if((await Promise.all(pending)).some(Boolean)){renderer.dispose();throw Error('角色材质未完整载入，请重试。');}
 scene.add(model);const bones={};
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
 top.position.z=deskCenterZ;monitor.position.z=keyboardZ+.37;cup.position.z=keyboardZ+.30;
 deskLegs.forEach((m,i)=>{m.userData.homeZ=deskCenterZ+(i%2?.27:-.27);});
 const ankleQ=side=>{const b=bones[side+'Foot'];b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ[side]));};
 const standY=ankleY+(length.L.thigh+length.L.calf)*.992;
 const fingerRest=Object.fromEntries(Object.keys(bones).filter(k=>/Finger\d[12]$/.test(k)).map(k=>[k,bones[k].quaternion.clone()]));
 const legVertices=[];
 model.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;const a=mesh.geometry.attributes;for(let i=0;i<a.position.count;i+=3){let w=0;for(let c=0;c<4;c++){const b=mesh.skeleton.bones[a.skinIndex.getComponent(i,c)];if(/Thigh|Calf|Pelvis/i.test(b.name))w+=a.skinWeight.getComponent(i,c);}if(w>.65)legVertices.push({mesh,i});}});
 const handVertices={L:[],R:[]};
 for(const side of ['L','R']){const relevant=new Set(Object.entries(bones).filter(([k])=>new RegExp('^'+side+'(Hand|Finger|Forearm)').test(k)).map(([,b])=>b));model.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;const a=mesh.geometry.attributes,seen=new Set();for(let i=0;i<a.position.count;i++){let w=0;for(let c=0;c<4;c++)if(relevant.has(mesh.skeleton.bones[a.skinIndex.getComponent(i,c)]))w+=a.skinWeight.getComponent(i,c);if(w<.5)continue;const key=[a.position.getX(i),a.position.getY(i),a.position.getZ(i)].join(',');if(!seen.has(key)){seen.add(key);handVertices[side].push({mesh,i});}}});}
 const vertex=({mesh,i})=>mesh.localToWorld(mesh.getVertexPosition(i,V()));
 function surfaceDeficit(p,force=false){let lift=0;for(const [item,half,level,bottom] of [[top,V(.475,0,.32),.025,-.025],...(book.visible?[[book,V(.16,0,.115),.020,-.005]]:[]),...(keyboard.visible?[[keyboard,V(.17,0,.07),.020,-.009]]:[])]){const q=item.worldToLocal(p.clone());if(Math.abs(q.x)<=half.x+.002&&Math.abs(q.z)<=half.z+.002&&q.y<level+.002&&(force||q.y>bottom-.006)){const ny=V(0,1,0).transformDirection(item.matrixWorld).y;lift=Math.max(lift,(level+.002-q.y)/Math.max(.5,ny));}}return lift;}
 function supportHands(reach,prepare,task){model.updateMatrixWorld(true);const penTip=pen.position.clone().add(V(0,-.065,0).applyQuaternion(pen.quaternion));for(const side of ['L','R'])for(let pass=0;pass<3;pass++){const lift=Math.max(0,...handVertices[side].map(v=>surfaceDeficit(vertex(v),reach>.75||(side==='R'&&prepare>.8))));if(lift<.0004)break;const q=bones[side+'Hand'].getWorldQuaternion(new T.Quaternion()),target=pos(side+'Hand').add(V(0,Math.min(.12,lift+.001),0));limb(side+'UpperArm',side+'Forearm',side+'Hand',target,V(side==='L'?.30:-.30,deskY-.16,.06));bones[side+'Hand'].quaternion.copy(bones[side+'Hand'].parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));model.updateMatrixWorld(true);}if(task==='writing'&&reach>.99){const held=pos('RFinger12').lerp(pos('RFinger02'),.5),axis=held.sub(penTip).normalize();pen.position.copy(penTip).addScaledVector(axis,.065);pen.quaternion.setFromUnitVectors(up,axis);}}

 // A small world-space guide, attached to the currently explained body area.
 const {group:fairy,shell,ring}=createFairyCharacter();scene.add(fairy);fairy.visible=false;
 const glow=new T.Mesh(new T.RingGeometry(.055,.062,48),new T.MeshBasicMaterial({color:0x76adf2,side:T.DoubleSide,transparent:true,opacity:.5,depthTest:false,depthWrite:false}));scene.add(glow);glow.visible=false;glow.renderOrder=20;
 const sightline=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),new T.LineBasicMaterial({color:0x7b9fdc,transparent:true,opacity:.7}));scene.add(sightline);sightline.visible=false;
 fairy.traverse(n=>{if(n.isMesh){n.material.depthTest=false;n.material.depthWrite=false;n.renderOrder=21;}});
 let last={time:0,task:'computer'},cue=null,flight=null,currentView='oblique';
 const focusPoints=()=>({space:V(0,deskY,.5),seat:V(0,seat+.08,.08),feet:pos('LFoot').lerp(pos('RFoot'),.5),head:pos('Head'),hands:pos('LHand').lerp(pos('RHand'),.5),reading:pos('Head').lerp(book.getWorldPosition(V()),.5),screen:pos('Head').lerp(monitorPanel.getWorldPosition(V()),.5),whole:V(0,.72,.15)});
 function view(name='oblique',focus='whole',instant=false){currentView=name;const p=(focusPoints()[focus]||focusPoints().whole).clone();const close=focus==='whole'?1:focus==='space'?.85:focus==='seat'?.75:.65;const offset={front:V(.01,.22,2.8),side:V(2.8,.2,.01),oblique:V(2.5,.95,1.6)}[name]||V(2,.85,2.2);if(cue&&host.clientWidth>600)p.add(offset.clone().cross(up).normalize().multiplyScalar(-.18));const to=p.clone().add(offset.multiplyScalar(close));flight={start:performance.now(),from:camera.position.clone(),target:orbit.target.clone(),to,look:p,duration:instant?0:650};}
 orbit.addEventListener('start',()=>flight=null);
 function update(time,task){last={time,task};const rise=task==='break'?smooth(time,22,28):0,sit=smooth(time,5,11)*(1-rise),reach=smooth(time,12,17)*(1-(task==='break'?smooth(time,19,22):0)),work=smooth(time,18,20)*(1-rise);
  const prepare=smooth(time,0,1.3)*(1-smooth(time,3.3,4.5)),arrange=smooth(time,1.3,3.3),objectX=mix(-.10,0,arrange);
  // Create real thigh clearance before standing; bring the supported work tray
  // closer only after sitting. Reverse this clearance before rising.
  const deskOffset=.29*(1-smooth(time,11,16))+(task==='break'?.29*smooth(time,18,21):0);
  rest.forEach(([b,q])=>b.quaternion.copy(q));model.position.set(0,0,0);
  const hip=V(0,mix(standY,pelvisY,sit)-.13*prepare,mix(.19,-.035,sit));model.position.add(hip.sub(pos('Pelvis')));
  const lean=Math.sin(sit*Math.PI)*.24+.24*prepare;
  aim('Spine','Spine2',V(0,1,lean));aim('Neck','Head',V(0,1,lean*.45));
  const pitch=task==='computer'||task==='tidy'?.025:task==='reading'?.28*smooth(time,12,17):.20*work;aim('Head','MNose',V(0,-pitch,1));
  for(const [side,sign] of [['L',1],['R',-1]]){
   limb(side+'Thigh',side+'Calf',side+'Foot',V(sign*footX,ankleY,footZ),V(sign*footX,.45,1));ankleQ(side);
   const standing=pos(side+'UpperArm').add(V(sign*.025,-(length[side].arm+length[side].fore)*.94,.015));
   const lap=pos(side+'Thigh').lerp(pos(side+'Calf'),.60).add(V(sign*.018,.07,0));
   let goal=standing.lerp(lap,sit);
   const writing=task==='writing',reading=task==='reading';
   const target=V(sign*(reading?.235:writing?(side==='L'?.115:.035):wristX),deskY+.024,wristZ+deskOffset);
   if(writing&&side==='R'){target.x=-.08;target.z=keyboardZ-.035;target.y=deskY+.055;}
   // Lift clear of the near edge before carrying the hands forward; reverse
   // the same route on withdrawal instead of cutting through the tabletop.
   const staging=V(goal.x,deskY+.14,Math.min(goal.z,deskCenterZ-.32+deskOffset-.11));
   const overhead=target.clone();overhead.y=deskY+.14;
   goal.lerp(staging,smooth(reach,0,.3));goal.lerp(overhead,smooth(reach,.3,.75));goal.lerp(target,smooth(reach,.75,1));
   if(side==='R')goal.lerp(V(objectX-.14,deskY+.035,keyboardZ-.05+deskOffset),prepare);
   limb(side+'UpperArm',side+'Forearm',side+'Hand',goal,V(sign*.29,deskY-.20,.07));
   const handSupport=Math.max(reach,sit,side==='R'?prepare:0),forward=V(0,-mix(1,.04,handSupport),mix(.12,1,handSupport));alignHand(side,forward);
   if(task==='computer')for(const k of Object.keys(fingerRest).filter(k=>k.startsWith(side))){bones[k].rotateY(Math.sin(time*7+Number(k.match(/Finger(\d)/)[1]))*.045*work);}
   if(writing&&side==='R'&&reach>.99){
    const progress=T.MathUtils.clamp((time-18)/14,0,1),tip=V(-.09+.075*progress,deskY+.022,keyboardZ+.037+Math.sin(progress*99*.45)*.007),grip=tip.clone().add(V(-.022,.032,-.022));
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
  monitor.position.x=0;monitor.visible=!['reading','writing'].includes(task);
  monitor.position.y=0;const screenCenter=pelvisY+.55-deskY-.125;monitorPanel.position.y=monitorScreen.position.y=screenCenter;monitorStem.scale.y=(screenCenter-.125)/.11;monitorStem.position.y=(screenCenter-.125)/2;
  keyboard.visible=!['reading','writing'].includes(task);keyboard.position.set(objectX,.008,keyboardZ);
  book.visible=task==='reading'||task==='writing';const bookTilt=task==='reading'?.45*smooth(time,12,16):0;book.rotation.x=-bookTilt;book.position.set(objectX,.115*Math.sin(bookTilt),keyboardZ+.012-.115*(1-Math.cos(bookTilt)));
  bookStand.visible=task==='reading'&&bookTilt>.01;bookStand.position.set(objectX,0,keyboardZ+.012);bookProps.forEach(m=>{const height=.22*Math.sin(bookTilt);m.scale.y=height/.1;m.position.y=height/2;m.position.z=.08*Math.cos(bookTilt);});
  pen.visible=task==='writing'&&reach>.01;
  if(pen.visible&&reach<=.99){const hand=pos('RHand');pen.position.copy(hand).add(V(0,.035,.035));pen.quaternion.setFromUnitVectors(up,V(-.02,.11,-.035).normalize());}
  ink.visible=task==='writing';ink.geometry.setDrawRange(0,Math.max(0,Math.floor((time-18)/14*100)));
  keys.forEach((key,i)=>{const press=task==='computer'?Math.max(0,Math.sin(time*7+i))*work:0;key.position.y=.012-press*.003;});
  supportHands(reach,prepare,task);
  sightline.visible=Boolean(cue)&&((task==='reading'&&['reading','head'].includes(cue))||(task==='computer'&&cue==='screen'));
  if(sightline.visible){const eye=pos('Head').add(V(0,.045,.055)),destination=task==='reading'?book.localToWorld(V(0,.023,0)):monitorPanel.getWorldPosition(V());sightline.geometry.setFromPoints([eye,destination]);}
  if(cue){const at=focusPoints()[cue];glow.position.copy(at);fairy.position.copy(at).add(V(-.17,.13,.02));}
  model.updateMatrixWorld(true);
 }
 function teach(focus){cue=focus;fairy.visible=glow.visible=Boolean(focus);sightline.visible=false;if(focus){update(last.time,last.task);view(['seat','feet','hands','reading','screen'].includes(focus)?'side':currentView,focus);fairy.userData.born=performance.now();}}
 function render(now){if(flight){const t=flight.duration?smooth(now-flight.start,0,flight.duration):1;camera.position.lerpVectors(flight.from,flight.to,t);orbit.target.lerpVectors(flight.target,flight.look,t);orbit.update();if(t===1)flight=null;}if(cue){const at=focusPoints()[cue];fairy.position.copy(at).add(V(.21,host.clientWidth<600?-.10:.15,.12).applyQuaternion(camera.quaternion));fairy.quaternion.copy(camera.quaternion);const age=(now-fairy.userData.born)/1000;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;shell.rotation.y=reduced?0:Math.min(1,age/1.2)*Math.PI*2;ring.rotation.z=reduced?0:age*.8;glow.quaternion.copy(camera.quaternion);}renderer.render(scene,camera);}
 const resize=new ResizeObserver(()=>{if(host.clientWidth&&host.clientHeight){renderer.setSize(host.clientWidth,host.clientHeight,false);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();render(performance.now());}});resize.observe(host);
 update(0,'computer');view('oblique','whole',true);render(performance.now());
 function project(p){const q=p.clone().project(camera);return {x:(q.x+1)*host.clientWidth/2,y:(1-q.y)*host.clientHeight/2};}
 function guideAnchor(){return cue?{mouth:project(shell.localToWorld(V(0,-.016,.045))),focus:project(focusPoints()[cue])}:null;}
 function inspect(){const slab=new T.Box3().setFromObject(top);let legIntersections=0;for(const {mesh,i} of legVertices)if(slab.containsPoint(mesh.localToWorld(mesh.getVertexPosition(i,V()))))legIntersections++;const handPenetration=Math.max(0,...Object.values(handVertices).flat().map(v=>surfaceDeficit(vertex(v))));return {seat,deskY,keyboardZ,deskFront:deskCenterZ-.32+desk.position.z,keyboardFront:keyboardZ-.07+desk.position.z,bookFront:keyboardZ+.012-.115+desk.position.z,deskBack:deskCenterZ+.32+desk.position.z,monitorX:monitor.position.x,keyboardX:keyboard.position.x,legIntersections,handPenetration,pelvis:pos('Pelvis').toArray(),feet:soles.heights(),hands:['L','R'].map(s=>pos(s+'Hand').toArray()),head:pos('Head').toArray(),fairy:fairy.visible};}
 return {update,render,teach,view,guideAnchor,inspect,dispose(){contextRoom.dispose();resize.disconnect();orbit.dispose();scene.traverse(n=>{n.geometry?.dispose();for(const m of n.material?(Array.isArray(n.material)?n.material:[n.material]):[])m.dispose();});renderer.dispose();renderer.domElement.remove();}};
}
