import {disposeSceneFocus} from './scene-focus.mjs?v=reference3';
import {currentContext,installContextRoom} from './context-scenes.mjs?v=scenes91';
import {createActivityProps} from './learning-activities.mjs';
import {prepareLimbPlayback} from './reflection-limb-playback.mjs?v=reference3';
import {prepareWalking} from './reflection-walk.mjs?v=reference3';
import {prepareFrameFeedback} from './reflection-frame-feedback.mjs?v=reference3';
import {createFrameCallouts} from './reflection-callouts.mjs?v=reference3';
import {prepareFurniturePassages} from './reflection-collision.mjs?v=reference3';
import {prepareLegEvidence} from './reflection-leg-evidence.mjs?v=reference3';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createTeachingInterior } from './reflection-interior.mjs?v=reference3';
import { createDetailRelief } from './reflection-detail-relief.mjs?v=reference3';
import { createReflectionAvatar } from './reflection-avatar.mjs?v=reference3';
import { createReflectionRoom } from './reflection-room.mjs?v=reference3';
import { addMotionTrack,prepareFacePlayback,prepareMotionContinuity } from './reflection-motion.mjs?v=reference3';
import { buildReflectionEnvironment } from './reflection-environment.mjs?v=reference3';
import { reflectionShots } from './reflection-shots.mjs?v=reference3';

import {prepareAvatarDetails} from './reflection-avatar-detail.mjs?v=reference3';
import {seatCue, refineRisingTransitions, trackSubject} from './reflection-subject.mjs?v=reference3';

export function prepareReflectionFrames(frames) {
  frames.sort((a,b) => a.t-b.t);
  const shots=reflectionShots(frames);
  for(const [index,shot] of shots.entries())prepareShot(shot,index,shots.length);
  return frames;
}

function prepareShot(frames,index,count){
  let seated = null, pending = null, start = 0;
  const teachingRoom=buildReflectionEnvironment(frames);
  teachingRoom.shot=index+1;
  teachingRoom.shotCount=count;
  for (const [i,frame] of frames.entries()) {
    const cue = seatCue(frame);
    if (cue !== pending) { pending = cue; start = i; }
    if (cue !== null && cue !== seated && (seated===null || frame.t-frames[start].t>=.4)) {
      seated=cue;
      // Offline playback can confirm a transition using later observations but
      // the change belongs to the timestamp where it began.
      for(let j=start;j<i;j++) frames[j].seatedPreview=seated;
    }
    frame.seatedPreview = seated;
    frame.teachingRoom=teachingRoom;
  }
  refineRisingTransitions(frames);
  addMotionTrack(frames);
  trackSubject(frames);
  prepareFacePlayback(frames);
  prepareAvatarDetails(frames);
  prepareLegEvidence(frames);
  prepareMotionContinuity(frames);
  prepareLimbPlayback(frames);
  // Use one angle branch through each rise. Wrapping the angle toward the
  // chair independently on every frame can reverse the turn half way through.
  let anchor=null;
  for (const f of frames) {
    if (Number.isFinite(f.cameraHeading) && (anchor===null || f.seatBlend>=.995)) anchor=f.cameraHeading;
    f.turnAnchor=anchor;
  }
  const contactIds=new Set();
  const seconds=new Map();
  for(let i=1;i<frames.length;i++){
    const dt=Math.min(.2,frames[i].t-frames[i-1].t);
    const touched=new Set();
    for(const hand of frames[i].avatarDetail?.contacts||[]){
      for(const [id,weight] of Object.entries(hand))if(weight>=.55)touched.add(id);
    }
    for(const id of touched){
      const duration=(seconds.get(id)||0)+dt;
      seconds.set(id,duration);
      if(duration>=.24)contactIds.add(id);
    }
  }
  teachingRoom.handContactIds=contactIds;
  prepareFurniturePassages(frames);
  prepareWalking(frames);
  prepareFrameFeedback(frames);
}

const views = [
  ['斜侧', [2.55,1.43,1.75]],
  ['侧面', [3.35,1.35,.03]],
  ['正面', [.02,1.65,3.45]],
  ['看整个环境', [3.35,2.58,4.75]],
  ['录像方向', [0,1.48,3.45]],
  ['双脚近景', [1,.16,.4]]
];

export async function createReflection3D(container) {
  const scene = new THREE.Scene();
  const judgment=Boolean(container.closest('#judgmentRoot'));
  // A continuous studio horizon frames the recorded room even when the camera orbits behind a wall.
  const wash=document.createElement('canvas');wash.width=8;wash.height=256;
  const painter=wash.getContext('2d');
  const sky=painter.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,'#d3dceb');sky.addColorStop(.49,'#fbf3f1');sky.addColorStop(.68,'#f9f5f2');sky.addColorStop(1,'#ede5e8');
  painter.fillStyle=sky;painter.fillRect(0,0,8,256);
  const skyTexture=new THREE.CanvasTexture(wash);skyTexture.colorSpace=THREE.SRGBColorSpace;
  scene.background=skyTexture;
  scene.fog=new THREE.FogExp2(0xe7eff9,.048);
  const studioFloor=new THREE.Mesh(new THREE.PlaneGeometry(90,90),
    new THREE.MeshStandardMaterial({color:0xe4eaf4,roughness:.92}));
  studioFloor.rotation.x=-Math.PI/2;studioFloor.position.y=-.105;studioFloor.receiveShadow=true;scene.add(studioFloor);
  const renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  const pmrem=new THREE.PMREMGenerator(renderer);
  const studio=new RoomEnvironment();
  const env=pmrem.fromScene(studio,.035);
  scene.environment=env.texture;
  scene.environmentIntensity=.36;
  studio.dispose();pmrem.dispose();
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.35));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.style.touchAction = 'none';
  canvas.setAttribute('aria-label','可旋转的三维姿势教学场景');
  const controlsBar = document.createElement('div');
  const decorButton=document.createElement('button');
  decorButton.type='button';decorButton.dataset.decor='';decorButton.hidden=true;
  decorButton.textContent='教学布景';
  decorButton.setAttribute('aria-label','显示教学布景');
  decorButton.setAttribute('aria-pressed','true');
  const objectPicker=document.createElement('select');
  const hasObjectPicker=container.closest('#denseScene')!==null;
  objectPicker.className='ref-object-picker';objectPicker.setAttribute('aria-label','围绕三维物体观察');
  if(hasObjectPicker)container.append(objectPicker);
  controlsBar.className = 'ref-camera-presets';
  controlsBar.setAttribute('role','group');
  controlsBar.setAttribute('aria-label','场景视角');
  const feedback = document.createElement('span');
  const picked=document.createElement('output');
  picked.className='ref-object-note';picked.hidden=true;
  feedback.className = 'ref-capture-feedback';
  const provenance=document.createElement('details');
  provenance.className='ref-completion-detail';
  const provenanceLabel=document.createElement('summary'),provenanceText=document.createElement('p');
  provenanceLabel.textContent='补全依据';
  provenance.append(provenanceLabel,provenanceText);
  feedback.textContent = '正在载入人物…';
  container.append(canvas,controlsBar,feedback,decorButton,picked,provenance);

  const camera = new THREE.PerspectiveCamera(32,1,.06,24);
  const orbit = new OrbitControls(camera,canvas);
  const caster=new THREE.Raycaster();
  let press;
  canvas.addEventListener('pointerdown',e=>{press=[e.clientX,e.clientY];});
  canvas.addEventListener('pointerup',e=>{
    if(!press||Math.hypot(e.clientX-press[0],e.clientY-press[1])>5)return;
    const rect=canvas.getBoundingClientRect();
    caster.setFromCamera(new THREE.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
    let found;
    for(const hit of caster.intersectObjects(scene.children,true)){
      let observation,visible=true;
      for(let node=hit.object;node;node=node.parent){visible&&=node.visible;observation??=node.userData.observation;}
      if(!visible) continue;
      if(observation){found=observation;break;}
      // A click on the student must not select furniture behind their body.
      if(hit.object.isSkinnedMesh) break;
    }
    picked.hidden=!found;
    if(found)picked.textContent=(found.label||found.kind)+' · '+(found.observedShape?'按可见轮廓生成':'按检测框和类别生成')+
      (found.modelHits?' · 本机模型 '+found.modelHits+' 个关键帧':'')+(found.needsReview?' · 类别待核对':'')+' · 厚度估计'+
      (found.frameDepth?' · 检测框内部 '+found.frameDepth.pixels+' 个深度像素':'');
  });
  orbit.enablePan=false;
  orbit.minDistance=2.1;
  orbit.maxDistance=8;
  orbit.minPolarAngle=Math.PI*.20;
  orbit.maxPolarAngle=Math.PI*.49;
  scene.add(new THREE.HemisphereLight(0xfffaf3,0xc1d3ed,1.36));
  const fill=new THREE.DirectionalLight(0xc2d8ff,.85);
  fill.position.set(-2.8,2.6,-1.6);scene.add(fill);
  const sun = new THREE.DirectionalLight(0xffeddb,2.55);
  sun.position.set(2.1,4.8,2.9);
  sun.castShadow=true;
  sun.shadow.mapSize.set(512,512);
  sun.shadow.normalBias=.015;
  if(judgment){
    sun.position.set(-2.9,4.3,2.8);
    sun.shadow.normalBias=.006;sun.shadow.bias=-.00025;sun.shadow.intensity=.62;
    fill.position.set(3.2,2.7,-1.9);fill.color.set(0xeae5f6);
  }
  Object.assign(sun.shadow.camera,{left:-2.4,right:2.4,top:2.4,bottom:-2.4});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  const room=createReflectionRoom(scene);
  const contextRoom=judgment?installContextRoom(scene,{kind:'judgment',redraw:()=>requestAnimationFrame(draw)}):null;
  let lessonProps=null,lessonSet,objectContactMap;
  if(contextRoom){
    lessonSet=new THREE.Group();scene.add(lessonSet);
    const surface=new THREE.Group();surface.position.y=.745;lessonSet.add(surface);
    lessonProps=createActivityProps(THREE,surface,lessonSet);
    const page=new THREE.Group();surface.add(page);page.position.z=.61;
    const block=(parent,x,y,z,w,h,d,color)=>{
      const piece=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.82}));
      piece.castShadow=piece.receiveShadow=true;piece.position.set(x,y,z);parent.add(piece);return piece;
    };
    block(page,0,.012,0,.30,.024,.245,0xd0bdcc);
    block(page,0,.028,0,.29,.012,.24,0xfff6e9);
    for(let i=0;i<5;i++)block(page,0,.035,-.072+i*.031,.22,.001,.002,0xb6afba);
    const pencil=block(surface,.20,.006,.55,.012,.012,.15,0x746c73);
    pencil.rotation.y=-.27;
    const stand=block(surface,0,.035,.68,.23,.070,.026,0xcabcb4);
    const id=currentContext('judgment').id;
    lessonProps.show(id,.61);page.visible=['reading','writing'].includes(id);
    pencil.visible=id==='writing';stand.visible=id==='reading';
    if(stand.visible){page.rotation.x=-.42;page.position.y=.048;}
    const footprints={eating:[.24,.21],phone:[.15,.17],reading:[.37,.30],writing:[.35,.29]};
    if(footprints[id]){
      const stamp=document.createElement('canvas');stamp.width=stamp.height=64;
      const ctx=stamp.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,31);
      gradient.addColorStop(0,'rgba(91,71,81,.34)');gradient.addColorStop(.65,'rgba(91,71,81,.18)');gradient.addColorStop(1,'rgba(91,71,81,0)');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
      objectContactMap=new THREE.CanvasTexture(stamp);
      const patch=new THREE.Mesh(new THREE.PlaneGeometry(...footprints[id]),new THREE.MeshBasicMaterial({map:objectContactMap,transparent:true,depthWrite:false,toneMapped:false}));
      patch.rotation.x=-Math.PI/2;patch.position.set(.007,.002,.605);surface.add(patch);
    }
    canvas.dataset.activity=id;
    canvas.setAttribute('aria-label',currentContext('judgment').name+' · 可旋转的三维观察场景');
  }
  const studentOrientation=new THREE.Group();
  scene.add(studentOrientation);
  const up=new THREE.Vector3(0,1,0);
  const relief=createDetailRelief(scene);
  let interior=null,profile=null,decorEnabled=true,chosenDecor=false;
  decorButton.onclick=()=>{
    chosenDecor=true;
    decorEnabled=!decorEnabled;
    decorButton.setAttribute('aria-pressed',String(decorEnabled));
    interior?.setEnabled(decorEnabled);
    draw();
  };
  let avatar, anchors;
  let width=1,height=1,lastTime;
  const callouts=container.closest('#reflectionRoot,#denseScene')?createFrameCallouts(container):null;
  let visibility=1, composite=null;
  function setSubjectOpacity(value){
    visibility=THREE.MathUtils.clamp(value,0,1);
  }
  // Fade the final image of the fully skinned pupil, after depth testing has
  // hidden their eyeballs, teeth and tongue behind the face. Mix in the same
  // room without the pupil so furniture still occludes the body in both views.
  function blendDeparture(){
    if(!composite){
      const material=new THREE.ShaderMaterial({
        uniforms:{frame:{value:null},weight:{value:1}},
        vertexShader:'varying vec2 imageUV; void main(){imageUV=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:'uniform sampler2D frame;uniform float weight;varying vec2 imageUV;void main(){gl_FragColor=vec4(texture2D(frame,imageUV).rgb,weight);}',
        transparent:true,depthTest:false,depthWrite:false,toneMapped:false
      });
      const layer=new THREE.Scene(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
      quad.frustumCulled=false;layer.add(quad);
      composite={material,layer,quad,camera:new THREE.Camera(),texture:null};
    }
    const {material,layer,camera:screen}=composite;
    if(composite.texture?.image.width!==canvas.width || composite.texture?.image.height!==canvas.height){
      composite.texture?.dispose();
      composite.texture=new THREE.FramebufferTexture(canvas.width,canvas.height);
      material.uniforms.frame.value=composite.texture;
    }
    // The copied framebuffer is already display-encoded. The quad samples it
    // verbatim; applying the lighting or output transform again would wash it out.
    renderer.copyFramebufferToTexture(composite.texture);
    const shadowVisible=room.contactShadow.visible,autoClear=renderer.autoClear;
    try{
      studentOrientation.visible=false;room.contactShadow.visible=false;
      renderer.render(scene,camera);
      material.uniforms.weight.value=visibility;
      renderer.autoClear=false;
      renderer.render(layer,screen);
    }finally{
      renderer.autoClear=autoClear;
      studentOrientation.visible=true;room.contactShadow.visible=shadowVisible;
    }
  }
  const lessonRing=document.createElement('span');lessonRing.className='fairy-focus-ring fairy-observed-ring';lessonRing.hidden=true;container.append(lessonRing);let lessonHighlight=false;const personFocus=document.createElement('span');personFocus.className='fairy-person-focus';personFocus.hidden=true;container.append(personFocus);const bodyBounds=new THREE.Box3();
  function draw() {
    room.setCameraPosition?.(camera.position);
    relief.setCameraPosition(camera.position);
    interior?.setCameraPosition(camera.position);
    const relativeAzimuth=orbit.getAzimuthalAngle()-(room.workYaw??0);
    room.setFrontCutaway(!!anchors && Math.cos(relativeAzimuth)>Math.cos(.44));

    const guide=container.querySelector('.jq-fairy-intro:not([hidden])');
    if(lessonProps)lessonProps.partner.visible=currentContext('judgment').id==='chat'&&!guide&&!container.querySelector('#judgmentFeedbackCard[open]');
    renderer.render(scene,camera);
    lessonRing.hidden=!lessonHighlight||!anchors;
    if(lessonHighlight&&anchors){const a=anchors.shoulders.clone().project(camera),b=anchors.hips.clone().project(camera),w=container.clientWidth,h=container.clientHeight,cx=(a.x+b.x+2)*w/4,cy=(2-a.y-b.y)*h/4,rw=Math.max(70,Math.abs(a.x-b.x)*w/2+62),rh=Math.max(75,Math.abs(a.y-b.y)*h/2+35);Object.assign(lessonRing.style,{left:(cx-rw/2)+'px',top:(cy-rh/2)+'px',width:rw+'px',height:rh+'px'});}
    personFocus.hidden=!lessonHighlight||!anchors;
    if(lessonHighlight&&anchors&&!bodyBounds.isEmpty()){const pts=[];for(const x of [bodyBounds.min.x,bodyBounds.max.x])for(const y of [bodyBounds.min.y,bodyBounds.max.y])for(const z of [bodyBounds.min.z,bodyBounds.max.z])pts.push(new THREE.Vector3(x,y,z).project(camera));const xs=pts.map(p=>(p.x+1)*container.clientWidth/2),ys=pts.map(p=>(1-p.y)*container.clientHeight/2);Object.assign(personFocus.style,{left:Math.min(...xs)+'px',top:Math.min(...ys)+'px',width:(Math.max(...xs)-Math.min(...xs))+'px',height:(Math.max(...ys)-Math.min(...ys))+'px'});}
    if(guide&&lessonHighlight&&anchors){
      const r=container.getBoundingClientRect(),m=personFocus.getBoundingClientRect(),gw=guide.offsetWidth,gh=guide.offsetHeight;
      const options=[[12,12],[r.width-gw-12,12],[12,r.height-gh-12],[r.width-gw-12,r.height-gh-12]];
      const overlap=([x,y])=>Math.max(0,Math.min(x+gw,m.right-r.left+18)-Math.max(x,m.left-r.left-18))*Math.max(0,Math.min(y+gh,m.bottom-r.top+18)-Math.max(y,m.top-r.top-18));
      options.sort((a,b)=>overlap(a)-overlap(b));guide.style.left=Math.max(10,options[0][0])+'px';guide.style.top=Math.max(12,options[0][1])+'px';guide.style.bottom='auto';guide.dataset.overlap=String(Math.round(overlap(options[0])));
    }
    if(studentOrientation.visible && visibility<1)blendDeparture();
  }
  let cameraAnimation=0;
  let studentYaw=0,lastFrame;
  function setView(i,animate=true) {
    cancelAnimationFrame(cameraAnimation);
    const target=new THREE.Vector3(...(i===3?[0,.89,.05]:[0,.76,.26]));
    const position=new THREE.Vector3(...views[i][1]);
    if(i===1||i===2){
      target.applyAxisAngle(up,studentYaw);position.applyAxisAngle(up,studentYaw);
      if(anchors){
        const offset=anchors.hips.clone();offset.y=0;
        target.add(offset);position.add(offset);
      }
    }else if(i===5 && anchors?.legs?.length){
      const feet=anchors.legs.flatMap(l=>[l?.soleHeel||l?.ankle,l?.soleBall].filter(Boolean));
      target.set(0,0,0);
      for(const foot of feet)target.add(foot.clone().applyMatrix4(studentOrientation.matrixWorld));
      if(feet.length)target.divideScalar(feet.length);
      target.y=Math.max(.085,target.y);
      orbit.minDistance=.25;
      position.set(.96,.18,.32).applyAxisAngle(up,studentYaw).add(target);
    }else if(i===4){
      const toward=new THREE.Vector3(Math.sin(room.cameraYaw),0,Math.cos(room.cameraYaw));
      const right=new THREE.Vector3(toward.z,0,-toward.x);
      const l=lastFrame?.landmarks?.[11],r=lastFrame?.landmarks?.[12];
      let distance=2.9;
      if(anchors?.shoulders && [l,r].every(p=>p&&(p.visibility??0)>.6&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)){
        const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5);
        const projected=Math.abs(l.x-r.x),seenWidth=.30*Math.max(.28,Math.abs(Math.cos(studentYaw-room.cameraYaw)));
        distance=THREE.MathUtils.clamp(seenWidth/(2*tan*camera.aspect*Math.max(.03,projected)),.6,4.5);
        target.copy(anchors.shoulders).addScaledVector(right,-(l.x+r.x-1)*camera.aspect*tan*distance);
        target.y-=(1-l.y-r.y)*tan*distance;
      }
      orbit.minDistance=.28;
      position.copy(target).addScaledVector(toward,distance);
    }
    if(i===0)position.sub(target).multiplyScalar(1.22).add(target);
    if(i===3 && camera.aspect<1.2)position.sub(target).multiplyScalar(Math.min(1.38,1.2/camera.aspect)).add(target);
    [...controlsBar.children].forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
    if(!animate || matchMedia('(prefers-reduced-motion: reduce)').matches){
      orbit.target.copy(target);camera.position.copy(position);orbit.update();draw();return;
    }
    const start=performance.now(), fromTarget=orbit.target.clone();
    const from=new THREE.Spherical().setFromVector3(camera.position.clone().sub(fromTarget));
    const to=new THREE.Spherical().setFromVector3(position.sub(target));
    const turn=THREE.MathUtils.euclideanModulo(to.theta-from.theta+Math.PI,Math.PI*2)-Math.PI;
    const pose=new THREE.Spherical();
    function step(now){
      const t=Math.min(1,(now-start)/340),ease=t*t*(3-2*t);
      orbit.target.lerpVectors(fromTarget,target,ease);
      pose.set(THREE.MathUtils.lerp(from.radius,to.radius,ease),THREE.MathUtils.lerp(from.phi,to.phi,ease),from.theta+turn*ease);
      camera.position.setFromSpherical(pose).add(orbit.target);orbit.update();
      if(t<1)cameraAnimation=requestAnimationFrame(step);
    }
    cameraAnimation=requestAnimationFrame(step);
  }
  for (const [i,[name]] of views.entries()) {
    const button=document.createElement('button');
    button.type='button';button.textContent=name;
    button.addEventListener('click',()=>setView(i));
    controlsBar.append(button);
  }
  orbit.addEventListener('start',()=>{cancelAnimationFrame(cameraAnimation);for(const b of controlsBar.children)b.setAttribute('aria-pressed','false');});
  orbit.addEventListener('change',draw);
  function resize() {
    width=container.clientWidth; height=container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.fov=width/height<1.2 ? 47 : 35;
    camera.updateProjectionMatrix();draw();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(container);resize();setView(0,false);
  function chooseObject(){
    const id=objectPicker.value;
    if(!id){setView(3,false);return;}
    const obj=id==='@student'?studentOrientation:room.objectModels.get(id);
    if(!obj||!obj.visible)return;
    let center,radius;
    if(id==='@student' && anchors){
      center=anchors.hips.clone().lerp(anchors.shoulders,.5); radius=.78;
    }else{
      const box=new THREE.Box3().setFromObject(obj);
      if(box.isEmpty())return;
      center=box.getCenter(new THREE.Vector3());radius=Math.max(.17,box.getSize(new THREE.Vector3()).length()*.51);
    }
    const direction=camera.position.clone().sub(orbit.target).normalize();
    orbit.minDistance=.28;
    camera.position.copy(center).addScaledVector(direction,Math.max(.65,radius/Math.sin(camera.fov*Math.PI/360)*1.12));
    orbit.target.copy(center);orbit.update();draw();
  }
  objectPicker.onchange=chooseObject;
  function dispose(){
    if(composite){
      composite.texture?.dispose();composite.material.dispose();composite.quad.geometry.dispose();
    }
    cancelAnimationFrame(cameraAnimation);
    contextRoom?.dispose();observer.disconnect();orbit.dispose();interior?.dispose();room.dispose();avatar?.dispose();
    lessonSet?.traverse(object=>{object.geometry?.dispose();object.material?.dispose();});
    objectContactMap?.dispose();
    relief.dispose();
    env.dispose();
    skyTexture.dispose();studioFloor.geometry.dispose();studioFloor.material.dispose();
    callouts?.dispose();sun.shadow.dispose();
    renderer.dispose();renderer.forceContextLoss();
    disposeSceneFocus(container);lessonRing.remove();personFocus.remove();objectPicker.remove();canvas.remove();controlsBar.remove();feedback.remove();decorButton.remove();picked.remove();provenance.remove();
  }
  try { avatar = await createReflectionAvatar(studentOrientation,Boolean(callouts)); }
  catch(error) {dispose();throw new Error('三维人体模型载入失败，请刷新后重试。',{cause:error});}
  return {
    show(frame) {
      const seated=frame?.seatedPreview ?? (frame && seatCue(frame)) ?? false;
      const seatBlend=frame?.seatBlend??Number(seated);
      if(frame?.t!==lastTime){picked.hidden=true;lastTime=frame?.t;}
      callouts?.update(frame?.readingCue??null);
      avatar.highlight?.(frame?.subjectVisible!==false && !frame?.coverageGap && callouts?.allows(frame?.readingCue?.title) ? frame?.highlightRegion:null);
      const nextProfile=frame?.teachingRoom||null;
      if(nextProfile!==profile){
        profile=nextProfile;decorButton.hidden=!profile;
        picked.hidden=true;
        relief.show(profile||{});
        if(!chosenDecor && profile){
          decorEnabled=!profile.modelKeyframes && !profile.details?.length;
          decorButton.setAttribute('aria-pressed',String(decorEnabled));
        }
        if(profile){
          interior??=createTeachingInterior(scene);
          interior.show(profile);
        }
        interior?.setEnabled(Boolean(profile)&&decorEnabled);
      }
      room.setSeatHeight?.(avatar.seatHeight);
      room.show(frame?.teachingRoom || frame || {},seated,seatBlend);
      room.applyObservations(frame?.nativeObjects);
      if(hasObjectPicker && objectPicker.dataset.shot!==String(profile?.shot)){
        objectPicker.dataset.shot=String(profile?.shot);
        const options=[new Option('整个场景',''),new Option('学生','@student')],counts=new Map();
        for(const [id,obj] of room.objectModels){
          const label=obj.userData.observation.label||obj.userData.observation.kind;
          const n=(counts.get(label)||0)+1;counts.set(label,n);options.push(new Option(label+' '+n,id));
        }
        objectPicker.replaceChildren(...options);
      }
      // The existing IK solver uses its canonical world axes for reaching and
      // foot contact. Rotate the finished body and annotation points together.
      studentOrientation.position.set(0,0,0);
      studentOrientation.rotation.y=0;
      studentOrientation.updateMatrixWorld(true);
      const present=frame?.subjectVisible!==false;
      studentOrientation.visible=present;
      if(present)setSubjectOpacity(frame?.subjectOpacity??1);
      const location=new THREE.Vector3();
      const depth=room.walkDepth(frame);
      room.placeSubject(location,frame?.lateralOffset??0,present,depth);
      const baseYaw=room.workYaw??0;
      const heading=frame?.cameraHeading;
      const turn=Number.isFinite(heading) ? THREE.MathUtils.euclideanModulo(room.cameraYaw+heading-baseYaw+Math.PI,2*Math.PI)-Math.PI : 0;
      let travelTurn=turn;
      if(Number.isFinite(frame?.turnAnchor) && Number.isFinite(heading)){
        const start=room.cameraYaw+frame.turnAnchor-baseYaw;
        const reference=Math.atan2(Math.sin(start),Math.cos(start));
        travelTurn=reference+heading-frame.turnAnchor;
      }
      let studentWorldYaw=baseYaw+travelTurn*(1-seatBlend);
      // When the body is translating, the path helps resolve the shoulder
      // heading of a partially occluded walker. Preserve clear backward travel.
      const gait=frame?.walk;
      if(gait?.weight>0 && Math.hypot(gait.x,gait.z)>.5){
        const path=room.placeSubject(new THREE.Vector3(),gait.x,true,gait.z);
        const delta=Math.atan2(Math.sin(Math.atan2(path.x,path.z)-studentWorldYaw),
          Math.cos(Math.atan2(path.x,path.z)-studentWorldYaw));
        const agreement=1-THREE.MathUtils.smoothstep(Math.abs(delta),1.35,2.45);
        studentWorldYaw+=delta*.65*gait.weight*agreement;
      }
      const faceDirection=frame?.facePlayback?.head?.forward;
      if(faceDirection && frame.faceWeight>0){
        // Allow an observed look-back to carry the shoulders around when the
        // fixed desk heading alone would force an impossible neck rotation.
        const faceYaw=room.cameraYaw+Math.atan2(faceDirection[0],faceDirection[2]);
        const delta=Math.atan2(Math.sin(faceYaw-studentWorldYaw),Math.cos(faceYaw-studentWorldYaw));
        const excess=Math.max(0,Math.abs(delta)-THREE.MathUtils.degToRad(72));
        studentWorldYaw+=Math.sign(delta)*Math.min(excess,.40)*frame.faceWeight;
      }
      // Solve in the avatar's neutral coordinate system. The support contact
      // point itself is projected onto the oriented tabletop in scene space.
      const yaw=new THREE.Quaternion().setFromAxisAngle(up,studentWorldYaw), undoYaw=yaw.clone().invert();
      const walking=frame?.walk;
      const direction=new THREE.Vector3();
      if(walking?.weight)room.placeSubject(direction,walking.x,true,walking.z).applyQuaternion(undoYaw);
      const supports=present?room.handSupports().map(surface=>({
        id:surface.id,kind:surface.kind,closestPoint(point){
          return surface.closestPoint(point.clone().applyQuaternion(yaw).add(location)).sub(location).applyQuaternion(undoYaw);
        }
      })):[];
      anchors=present ? avatar.show(frame?.displayPose ? {t:frame.t,shot:profile?.shot,landmarks:frame.displayPose,sourceLandmarks:frame.playbackLandmarks??frame.landmarks,
        sourceWorldLandmarks:frame.playbackWorldLandmarks??frame.worldLandmarks, legEvidence:frame.legEvidence, limbPlayback:frame.limbPlayback, detail:frame.avatarDetail, sourceAspect:frame.aspect,aspect:1,
        walk:walking,walkingDirection:direction,pelvisHeightScale:frame.pelvisHeightScale,faceObservation:frame.facePlayback,faceWeight:frame.faceWeight,faceCameraYaw:room.cameraYaw-studentWorldYaw} : frame||{},{seated,seatBlend,seatHeight:room.seatHeight,supports,location,yaw,solids:room.collisionShapes(location,yaw,frame)}) : null;
      studentOrientation.position.copy(location);
      studentOrientation.rotation.y=studentWorldYaw;
      studentYaw=studentWorldYaw;lastFrame=frame;
      studentOrientation.updateMatrixWorld(true);
      if(anchors){
        anchors.hips.applyMatrix4(studentOrientation.matrixWorld);
        anchors.shoulders.applyMatrix4(studentOrientation.matrixWorld);
      }
      room.updateFootShadows(anchors?.legs,studentOrientation.matrixWorld);
      const face=frame?.faceObservation;
      const headStatus=face?.head?'头向来自脸部观测':frame?.faceWeight>0?'头向由邻帧补间':frame?.avatarDetail?.head?'头向由肩耳估计':'头向证据不足';
      const gazeStatus=face?.gaze?'眼神来自虹膜观测':'眼神未观测';
      provenance.hidden=!present;
      if(present){
        const groups=new Map();
        const labels={trunk:'躯干',shoulderAxis:'肩线',neck:'颈部',upperArm0:'左上臂',upperArm1:'右上臂',
          forearm0:'左前臂',forearm1:'右前臂',thigh0:'左大腿',thigh1:'右大腿',shin0:'左小腿',shin1:'右小腿'};
        for(const [key,method] of Object.entries(frame?.motionSources||{})){
          if(labels[key]){if(!groups.has(method))groups.set(method,[]);groups.get(method).push(labels[key]);}
        }
        const lines=Array.from(groups,([method,names])=>names.join('、')+' · '+method);
        for(const [i,leg] of (frame.limbPlayback?.legs||[]).entries()){
          const side=i?'右':'左',hand=frame.limbPlayback.arms[i];
          if(frame.seatBlend>.92 && leg.visible*leg.move<.12)lines.push(side+'下肢 · 可见运动不足，采用自然坐姿');
          if(hand.hold>.6)lines.push(side+'手 · '+(hand.sample?'保持同段可见手位':'遮挡，采用支撑姿势'));
        }
        for(const [side,leg] of (anchors?.legs||[]).entries()){
          if(typeof leg?.planted!=='boolean')continue;
          const ids=[27+side,29+side,31+side];
          const visible=ids.every(i=>{const p=frame.landmarks?.[i];return p&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&p.visibility>=.6;});
          lines.push((side?'右脚':'左脚')+' · '+(leg.planted?'支撑':'抬起')+'，'+(visible?'参考脚跟与脚尖观测':'由腿部动作与地面推断'));
        }
        lines.push(face?.gaze?'双眼 · 虹膜可见':'双眼 · 沿头向给出参考眼位，真实注视目标未知');
        const content=lines.join('\n');
        if(provenanceText.textContent!==content)provenanceText.textContent=content;
      }
      const legs=frame?.legEvidence||[];
      const lowerVisible=legs.some(leg=>(leg?.upper?.weight||0)>.32);
      const lowerStatus=present && !lowerVisible ? '下肢为参考动作' : '';
      const status=frame?.coverageGap ? (present?'采集中断 · 暂留上次姿势':'此段没有动作记录') : !present ? '此刻未检测到人物' : [frame?.subjectVisibilityNote,frame?.motionStatus||'动作回放',lowerStatus,headStatus,gazeStatus].filter(Boolean).join(' · ');
      feedback.title=present?[face?.reason,room.workYaw!==null?'工位朝向由画面估计':''].filter(Boolean).join('；'):'';
      const touched=(anchors?.hands||[]).filter(h=>h?.supported);
      const evidence=status+(touched.length?' · '+touched.map(h=>h.side+'手'+h.label).join('、')+'接触估计':'');
      feedback.title=[evidence,feedback.title].filter(Boolean).join(' · ');
      const message=frame?.coverageGap?'此段没有动作观测':!present?'画面中未见人物':
        frame.subjectVisibilityNote||((frame.walk?.weight??0)>.5?'行走回放 · 遮挡部位按步态补全':'姿势回放');
      if(feedback.textContent!==message)feedback.textContent=message;
      draw();
      return anchors;
    },
    setLessonHighlight(value){lessonHighlight=Boolean(value);if(lessonHighlight)bodyBounds.setFromObject(studentOrientation,true);draw();},refreshGuide(){draw();},
    resetView(){setView(0);},
    setFullSceneView(){objectPicker.value='';setView(3,false);},
    dispose
  };
}
