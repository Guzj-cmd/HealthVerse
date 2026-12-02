import {activities,createActivityProps} from './learning-activities.mjs?v=follow90';
import {softenCharacter} from './reference-character.mjs?v=reference3';
import {installImmersiveBodyControls} from './immersive-body-controls.mjs?v=scenes91';
import {installImmersiveTasks} from './immersive-tasks.mjs?v=scenes91';
import {installImmersiveView} from './immersive-view.mjs?v=scenes91';
import {createStudioPicker} from './studio-picking.mjs?v=reference3';
import {installStudioEditor} from './studio-editor-ui.mjs?v=reference3';
import {installStudioLessons} from './studio-lessons.mjs?v=follow90';
import {createStudioHistory} from './studio-history.mjs?v=reference3';
import {createStudioComparison} from './studio-comparison.mjs?v=reference3';
import {estimateSourcePose} from './studio-source-pose.mjs?v=reference3';
import {createStudioCollision} from './studio-collision.mjs?v=follow90';
import {practiceSource} from './practice-return.mjs?v=reference3';
import {installContextRoom} from './context-scenes.mjs?v=scenes91';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {TGALoader} from 'three/addons/loaders/TGALoader.js';
import {createSoleContacts} from './studio-sole.mjs?v=reference3';
import {createSurfaceEditor} from './studio-surface.mjs?v=reference3';
import {createStudioRig} from './studio-manipulation.mjs?v=reference3';
import {classifyPose} from './posture-inference.mjs?v=reference3';

const byId = id => document.getElementById(id);
const page = document.querySelector('[data-screen="studio"]');
const firstPersonOnly=document.body.dataset.firstPerson==='true';
const host = byId('studioScene'), part = byId('studioPart'), range = byId('studioRange');
const assets = document.querySelector('meta[name="app-context"]').content + '/assets/models/';
// key, label, minimum, maximum, reference position, unit
const settings = [
  ['neck','头颈前屈',-15,45,0,'°'], ['trunk','躯干前后倾',-30,42,0,'°'],
  ['lean','躯干左右倾',-25,25,0,'°'], ['LElbow','左肘夹角',55,160,100,'°'],
  ['RElbow','右肘夹角',55,160,100,'°'], ['LKnee','左膝夹角',65,150,95,'°'],
  ['RKnee','右膝夹角',65,150,95,'°'], ['seat','椅面高度',20,59,43,' cm'],
  ['chairX','椅子与人体左右位置',-70,70,0,' cm'], ['chairZ','椅子与人体前后位置',-65,65,0,' cm'],
  ['deskX','桌子左右位置',-80,80,0,' cm'], ['screenX','屏幕左右位置',-15,15,0,' cm'], ['screenZ','屏幕前后位置',-10,10,0,' cm'],
  ['back','椅背倾角',-30,15,0,'°'], ['desk','桌面高度',48,86,64,' cm'], ['deskDistance','桌面前后位置',35,110,56,' cm'], ['screen','屏幕升降',-20,20,0,' cm']
];
const values = Object.fromEntries(settings.map(([key,,,,v]) => [key,v]));
if(!firstPersonOnly)values.LElbow=values.RElbow=76;
values.sourceBlend=0;
const reference = {...values};
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const rad = T.MathUtils.degToRad;
const world = node => node.getWorldPosition(V());
const labels = {TUP:'躯干中立',TLF:'躯干前倾',TLB:'躯干后倾',TLL:'躯干左倾',TLR:'躯干右倾',LAP:'双腿分开',LWA:'双腿宽开',LCS:'双腿合拢',LCR:'右腿交叉',LCL:'左腿交叉',LLR:'双腿偏右',LLL:'双腿偏左'};
let started = false;
new MutationObserver(start).observe(page,{attributes:true,attributeFilter:['class']});
start();
function start(){
  if(started || !page.classList.contains('active')) return;
  started = true;
  initialize().catch(error => {
    byId('studioHint').textContent = error.message==='角色材质加载失败，请刷新后重试。' ? error.message : '三维角色加载失败。请检查浏览器硬件加速，刷新后重试。';
    console.error('Posture studio',error);
  });
}

async function initialize(){
  const renderer = new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.VSMShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  renderer.setClearColor(0xede5e8);
  host.append(renderer.domElement);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34,1,.05,15);
  const orbit = new OrbitControls(camera,renderer.domElement);
  orbit.enablePan=false; orbit.minDistance=.20; orbit.maxDistance=4.5; orbit.maxPolarAngle=Math.PI*.49;
  let editor,surface,placeContactLabels,comparison,comparisonBaseline,historyController,picker,immersive,taskEnvironment;
  const draw=()=>{
    taskEnvironment?.beforeDraw();
    immersive?.sync();
    editor?.label();surface?.show();placeContactLabels?.();picker?.sync();comparison?.refresh();historyController?.checkpoint();
    if(comparison?.isBefore()&&comparisonBaseline){
      const current=capture(),profile=sourceProfile,markers=scene.children.filter(n=>n.userData.joint).map(n=>[n,n.visible]);
      try{
        sourceProfile=comparisonBaseline.profile;applyState(comparisonBaseline.state);
        surface.withOriginals(()=>{
          applyPose();for(const [n] of markers)n.visible=false;
          byId('studioHandleLabel').hidden=true;host.querySelectorAll('.studio-sole-point').forEach(n=>n.hidden=true);
          renderer.render(scene,camera);
        });
      }finally{
        sourceProfile=profile;applyState(current);applyPose();for(const [n,visible] of markers)n.visible=visible;
      }
    }else renderer.render(scene,camera);
  };
  orbit.addEventListener('change',draw);
  const contextRoom=installContextRoom(scene,{kind:firstPersonOnly?'firstperson':'studio',redraw:()=>requestAnimationFrame(draw)});
  window.addEventListener('pagehide',()=>contextRoom.dispose(),{once:true});
  let flight=0;
  orbit.addEventListener('start',()=>cancelAnimationFrame(flight));
  function moveCamera(target,offset,animate){
    immersive?.exit();
    cancelAnimationFrame(flight);
    const from=camera.position.clone(),oldTarget=orbit.target.clone(),to=target.clone().add(offset);
    const begin=performance.now();
    function tick(now){
      const t=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?Math.min(1,(now-begin)/350):1;
      const blend=t*t*(3-2*t);
      camera.position.lerpVectors(from,to,blend);orbit.target.lerpVectors(oldTarget,target,blend);orbit.update();
      if(t<1)flight=requestAnimationFrame(tick);
    }
    tick(begin);
  }
  function view(angle,animate=true){
    const offsets={front:[.02,.22,2.8],side:[2.8,.17,0],oblique:[1.95,.65,1.9]};
    moveCamera(V(0,.70,.16),V(...offsets[angle]),animate);
    document.querySelectorAll('#studioViews button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.angle===angle)));
  }
  view('oblique',false);
  byId('studioViews').onclick=e=>{if(e.target.dataset.angle)view(e.target.dataset.angle);};
  new ResizeObserver(()=>{if(!host.clientWidth)return;
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    camera.aspect=host.clientWidth/host.clientHeight; camera.updateProjectionMatrix();draw();
  }).observe(host);
  scene.add(new T.HemisphereLight(0xfff6ee,0xd0c4d1,1.25));
  const light=new T.DirectionalLight(0xfff0e5,2.5);
  light.position.set(-2.4,4.5,3);
  light.castShadow=true;
  const shadowSize=matchMedia('(pointer:coarse)').matches?1024:1536;
  light.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(light.shadow.camera,{left:-2.1,right:2.1,top:2.2,bottom:-2.2,near:.2,far:11});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias=.002;
  light.shadow.bias=-.00015;
  light.shadow.radius=5;
  light.shadow.blurSamples=8;
  light.shadow.intensity=.8;
  scene.add(light);
  const fill=new T.DirectionalLight(0xe3e8ff,.5);
  fill.position.set(2,2,-2);
  scene.add(fill);
  const targets=[],solids=[];
  const solid=(mesh,id,label,group)=>{solids.push({mesh,id,label,group});return mesh;};
  function furniture(transparent){
    byId('studioCutaway').checked=transparent;
    for(const m of targets){
      m.visible=!transparent&&!m.userData.activityHidden;
      m.material.transparent=transparent;
      m.material.opacity=transparent?(m.userData.part==='seat'?.18:.065):1;
      m.material.depthWrite=!transparent;
    }
    if(practiceProps){
      paper.visible=!transparent&&['reading','writing'].includes(currentActivity);
      readingStand.visible=!transparent&&currentActivity==='reading';
      practiceProps.phone.visible=!transparent&&currentActivity==='phone';
      practiceProps.meal.visible=!transparent&&currentActivity==='eating';
    }
    draw();
  }
  byId('studioCutaway').onchange=e=>furniture(e.target.checked);
  function box(parent,xyz,size,color,key){
    const bevel=Math.min(.014, Math.min(...size)*.2);
    const geometry=bevel>.002?new RoundedBoxGeometry(...size,3,bevel):new T.BoxGeometry(...size);
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.78}));
    mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.position.set(...xyz);parent.add(mesh);
    if(key){mesh.userData.part=key;targets.push(mesh);}return mesh;
  }
  box(scene,[0,-.045,.15],[2.0,.08,1.8],0xf3eceb);
  const chair=new T.Group(),desk=new T.Group();scene.add(chair,desk);
  solid(box(chair,[0,-.035,.02],[.44,.07,.40],0xc2aed4,'seat'),'seat','椅面','chair');
  const backPivot=new T.Group();backPivot.position.z=-.19;chair.add(backPivot);
  solid(box(backPivot,[0,.16,0],[.4,.37,.045],0xd7deed,'seat'),'back','椅背','chair');
  const chairPost=solid(box(scene,[0,.2,0],[.07,1,.07],0xc2aed4,'seat'),'chairPost','座椅支柱','chair');
  const chairBase=solid(box(scene,[0,.025,0],[.38,.05,.32],0xdcd4ec,'seat'),'chairBase','椅脚','chair');
  solid(box(desk,[0,-.025,.56],[.81,.05,.43],0xd7deed,'desk'),'desktop','桌面','desk');
  const legs=[-.36,.36].map((x,i)=>solid(box(scene,[x,.3,.72],[.045,1,.05],0xdcd4ec,'desk'),'leg'+i,'桌腿','desk'));
  const monitor=solid(box(desk,[0,.21,.71],[.48,.27,.035],0x7589ba,'screen'),'monitor','显示器','desk');
  const stand=box(desk,[0,.12,.71],[.035,1,.025],0xc2aed4,'screen');
  solid(box(desk,[0,.012,.45],[.35,.022,.13],0xf3eceb,'desk'),'keyboard','键盘','desk');
  let currentActivity='computer', practiceProps=null, paper=null, pencil=null, readingStand=null;
  if(!firstPersonOnly){
    practiceProps=createActivityProps(T,desk,scene);
    paper=new T.Group();desk.add(paper);
    box(paper,[0,.01,0],[.24,.014,.16],0xf7efe8);
    for(let i=0;i<4;i++)box(paper,[0,.0175,.055-i*.026],[.17,.001,.002],0xb0a7b5);
    pencil=box(paper,[.10,.02,.01],[.008,.008,.13],0x887986);
    pencil.rotation.y=.25;
    paper.position.set(0,.006,.48);paper.visible=false;
    readingStand=new T.Group();desk.add(readingStand);
    readingStand.position.z=.48;
    box(readingStand,[0,.003,0],[.20,.006,.14],0xbbaec2);
    for(const x of [-.075,.075])box(readingStand,[x,.023,.06],[.015,.046,.014],0xcbbfcf);
    readingStand.visible=false;
  }
  function setActivity(id){
    currentActivity=id;
    if(!practiceProps)return;
    practiceProps.show(id,.48);
    if(document.getElementById('studioFeedbackCard')?.open)practiceProps.partner.visible=false;
    page.dataset.practiceActivity=id;
    const showTable=id!=='chat'&&id!=='rest';
    page.dataset.worktable=String(showTable);
    paper.visible=['reading','writing'].includes(id);
    readingStand.visible=id==='reading';
    pencil.visible=id==='writing';
    paper.rotation.x=id==='reading'?-.32:0;
    paper.position.y=id==='reading'?.026:-.002;
    for(const o of solids.filter(o=>o.group==='desk')){
      o.enabled=['monitor','keyboard'].includes(o.id)?id==='computer':showTable;
      o.mesh.userData.activityHidden=!o.enabled;
      o.mesh.visible=o.enabled&&!byId('studioCutaway').checked;
    }
    stand.userData.activityHidden=id!=='computer';stand.visible=id==='computer'&&!byId('studioCutaway').checked;
  }
  const manager=new T.LoadingManager(),textureLoads=[];
  // Track each TGA callback, including requests shared with the ambient scene.
  // FileLoader deduplicates in-flight URLs across managers.
  class StudioTGALoader extends TGALoader {
    load(url,onLoad,onProgress,onError){
      let settle;
      textureLoads.push(new Promise(resolve=>{settle=resolve;}));
      return super.load(url,texture=>{settle(null);onLoad?.(texture);},onProgress,error=>{
        settle(error||new Error('Texture unavailable'));onError?.(error);
      });
    }
  }
  manager.addHandler(/\.tga$/i,new StudioTGALoader(manager));
  const model=await new FBXLoader(manager).setResourcePath(assets+'student/').loadAsync(assets+'student/student.fbx');
  const textureErrors=await Promise.all(textureLoads);
  if(textureErrors.some(Boolean))throw new Error('角色材质加载失败，请刷新后重试。');
  // Present the complete textured model rather than a partially loaded silhouette.
  softenCharacter(model);scene.add(model);
  const skeleton={};
  model.traverse(n=>{if(n.isBone)skeleton[n.name.replace(/[^a-z0-9]/gi,'').replace(/^Bip01/i,'')]=n;});
  const bone=k=>skeleton[k];
  const point=k=>world(bone(k));
  model.updateMatrixWorld(true);
  const height=new T.Box3().setFromObject(model).getSize(V()).y;
  model.scale.multiplyScalar(1.5/height);
  const left=point('LThigh').sub(point('RThigh'));
  model.rotateOnWorldAxis(V(0,1,0),Math.atan2(left.z,left.x));
  const soles=createSoleContacts(model,skeleton);
  const contactLabels=['左后跟','左前掌','右后跟','右前掌'].map(name=>{
    const tag=document.createElement('span');tag.className='studio-sole-point';tag.hidden=true;tag.dataset.name=name;host.append(tag);return tag;
  });
  let showSoles=false;
  placeContactLabels=()=>{
    if(!showSoles){for(const tag of contactLabels)tag.hidden=true;return;}
    soles.contactPoints().forEach((v,i)=>{
      const h=Math.round((v.y+.005)*1000);const p=v.project(camera),tag=contactLabels[i];
      tag.hidden=p.z<0||p.z>1;
      tag.textContent=tag.dataset.name+' '+h+' mm';
      tag.style.left=((1+p.x)*host.clientWidth/2)+'px';tag.style.top=((1-p.y)*host.clientHeight/2)+'px';
    });
  };
  byId('studioSeeSoles').onclick=()=>{
    showSoles=!showSoles;
    byId('studioSeeSoles').setAttribute('aria-pressed',String(showSoles));
    if(showSoles){
      const pts=soles.contactPoints(),center=pts.reduce((sum,v)=>sum.add(v),V()).multiplyScalar(.25);
      center.y+=.08;moveCamera(center,V(.32,.18,.63),true);
    }
    draw();
  };
  const rest=Object.values(skeleton).map(b=>[b,b.quaternion.clone()]);
  function aim(from,to,direction){
    const b=bone(from),current=point(to).sub(world(b)).normalize();
    const desired=new T.Quaternion().setFromUnitVectors(current,direction.clone().normalize()).multiply(b.getWorldQuaternion(new T.Quaternion()));
    b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(desired));
  }
  const collision=createStudioCollision({model,bones:skeleton,objects:solids,checkHandSurface:!firstPersonOnly});
  let protection=false,safeState=null,sourceProfile=null;
  const collisionStatus=document.createElement('p');collisionStatus.id='studioCollisionStatus';collisionStatus.setAttribute('role','status');
  byId('studioHint').after(collisionStatus);
  function notifyCollision(text){collisionStatus.textContent='';collisionStatus.hidden=true;if(text)window.dispatchEvent(new CustomEvent('hv-studio-blocked',{detail:{text}}));}
  const sourceStatus=document.createElement('p');sourceStatus.id='studioSourcePoseStatus';sourceStatus.hidden=true;collisionStatus.after(sourceStatus);
  const capture=()=>({values:{...values},rig:editor.snapshot()});
  function applyState(state){Object.assign(values,state.values);editor.restore(state.rig);}
  function between(a,b,t){
    const state={values:{},rig:{}};
    for(const k of Object.keys(a.values))state.values[k]=T.MathUtils.lerp(a.values[k],b.values[k],t);
    for(const k of Object.keys(a.rig)){state.rig[k]={};for(const mode of ['move','rotate'])state.rig[k][mode]=a.rig[k][mode].map((x,i)=>T.MathUtils.lerp(x,b.rig[k][mode][i],t));}
    return state;
  }
  function steps(a,b){
    let n=1;
    for(const k of Object.keys(a.values))n=Math.max(n,Math.abs(b.values[k]-a.values[k])/(k==='sourceBlend'?.04:['desk','deskDistance','seat','screen','chairX','chairZ','deskX','screenX','screenZ'].includes(k)?1:3));
    for(const k of Object.keys(a.rig))for(const mode of ['move','rotate'])a.rig[k][mode].forEach((x,i)=>{n=Math.max(n,Math.abs(b.rig[k][mode][i]-x)/(mode==='move'?1:3));});
    return Math.ceil(n);
  }
  let artifact;
  const modelReady=fetch(assets+'posture-classifiers-v1.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();});
  modelReady.then(a=>{artifact=a;update();}).catch(()=>{byId('studioModel').textContent='姿态分类器加载失败，仍可查看关节测量。';});
  const anchors={neck:'Head',trunk:'Spine2',lean:'Spine1',LElbow:'LForearm',RElbow:'RForearm',LKnee:'LCalf',RKnee:'RCalf'};
  function focusOn(center,distance){
    const offset=camera.position.clone().sub(orbit.target).normalize().multiplyScalar(distance);
    moveCamera(center,offset,true);
    document.querySelectorAll('#studioViews button').forEach(b=>b.setAttribute('aria-pressed','false'));
  }
  editor=createStudioRig({scene,model,bones:skeleton,camera,canvas:renderer.domElement,orbit,update,draw,focusOn});
  surface=createSurfaceEditor({scene,model,camera,canvas:renderer.domElement,orbit,draw,focusOn,checkPath:collision.surfacePath,onCollision:notifyCollision});
  byId('studioInteraction').onchange=()=>{
    const isSurface=surface.active(),isEnvironment=byId('studioInteraction').value==='environment';
    byId('studioSkeletonTools').hidden=isSurface||isEnvironment;
    byId('studioSurfaceTools').hidden=!isSurface;
    byId('studioHint').textContent='';byId('studioHint').hidden=true;
    update();
  };
  const focus=byId('studioFocus');
  focus.disabled=false;focus.onclick=()=>{
    const key=part.value;
    const center=anchors[key]?point(anchors[key]):world(key.startsWith('screen')?monitor:key.startsWith('desk')?desk:chair);
    if(key.startsWith('desk'))center.z+=.56;
    const offset=camera.position.clone().sub(orbit.target).normalize().multiplyScalar(1.32);
    moveCamera(center,offset,true);
    document.querySelectorAll('#studioViews button').forEach(b=>b.setAttribute('aria-pressed','false'));
  };
  function applyPose(){
    rest.forEach(([b,q])=>b.quaternion.copy(q));
    const s=values;
    model.position.set(0,0,0);
    model.position.add(V(0,s.seat/100+.08,-.05).sub(point('Pelvis')));
    aim('Spine','Spine2',V(Math.tan(rad(s.lean)),1,Math.tan(rad(s.trunk))));
    aim('Neck','Head',V(Math.tan(rad(s.lean)),1,Math.tan(rad(s.neck+s.trunk))));
    aim('Head','MNose',V(0,-Math.sin(rad(s.neck+s.trunk)),Math.cos(rad(s.neck+s.trunk))));
    for(const side of ['L','R']){
      aim(side+'Thigh',side+'Calf',V(0,0,1));
      const knee=rad(s[side+'Knee']-90);
      aim(side+'Calf',side+'Foot',V(0,-Math.cos(knee),Math.sin(knee)));
      aim(side+'Foot',side+'Toe0',V(0,-.18,1));
      aim(side+'UpperArm',side+'Forearm',V(side==='L'?.09:-.09,-1,0));
      const elbow=rad(s[side+'Elbow']-90);
      aim(side+'Forearm',side+'Hand',V(0,-Math.sin(elbow),Math.cos(elbow)));
      if(firstPersonOnly||!['chat','rest'].includes(currentActivity)){
        const hand=bone(side+'Hand'),p=point(side+'Hand'),a=point(side+'Finger1'),b=point(side+'Finger4');
        const basis=(x,y)=>{x=x.clone().normalize();y=y.clone().addScaledVector(x,-y.dot(x)).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)));};
        const from=basis(a.clone().lerp(b,.5).sub(p),a.sub(b)),to=basis(V(0,-.04,1),V(side==='L'?-1:1,0,0));
        const q=to.multiply(from.invert()).multiply(hand.getWorldQuaternion(new T.Quaternion()));hand.quaternion.copy(hand.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
      }
    }
    const blend=s.sourceBlend;
    function sourceDirection(from,to,direction){
      const current=point(to).sub(point(from)).normalize(),target=new T.Vector3().fromArray(direction).normalize();
      aim(from,to,current.lerp(target,blend).normalize());
    }
    if(sourceProfile&&blend>0){
      for(const [side,arm] of Object.entries(sourceProfile.arms)){
        sourceDirection(side+'UpperArm',side+'Forearm',arm.upper);
        const upper=new T.Vector3().fromArray(arm.upper),lower=new T.Vector3().fromArray(arm.lower),axis=upper.clone().cross(lower).normalize();
        lower.applyAxisAngle(axis,-rad(s[side+'Elbow']-arm.angle));
        sourceDirection(side+'Forearm',side+'Hand',lower.toArray());
      }
      for(const [side,leg] of Object.entries(sourceProfile.legs)){
        sourceDirection(side+'Thigh',side+'Calf',leg.upper);
        const upper=new T.Vector3().fromArray(leg.upper),lower=new T.Vector3().fromArray(leg.lower),axis=upper.clone().cross(lower).normalize();
        lower.applyAxisAngle(axis,-rad(s[side+'Knee']-leg.angle));sourceDirection(side+'Calf',side+'Foot',lower.toArray());
      }
      if(sourceProfile.face){
        const face=new T.Vector3().fromArray(sourceProfile.face).applyAxisAngle(V(1,0,0),-rad(s.neck-(sourceProfile.values.neck||0)));
        sourceDirection('Head','MNose',face.toArray());
      }
    }
    chair.position.set(s.chairX/100,s.seat/100,s.chairZ/100);desk.position.x=s.deskX/100;desk.position.y=s.desk/100;desk.position.z=(s.deskDistance-56)/100;backPivot.rotation.x=rad(s.back);
    chairPost.scale.y=chair.position.y;chairPost.position.set(chair.position.x,chair.position.y/2,chair.position.z);
    chairBase.position.set(chair.position.x,.025,chair.position.z);
    legs.forEach((l,i)=>{l.position.x=(i?.36:-.36)+desk.position.x;l.scale.y=desk.position.y;l.position.y=desk.position.y/2;l.position.z=.72+desk.position.z;});
    monitor.position.x=s.screenX/100;monitor.position.z=.71+s.screenZ/100;stand.position.x=monitor.position.x;stand.position.z=monitor.position.z;
    monitor.position.y=.32+s.screen/100;stand.scale.y=monitor.position.y;stand.position.y=monitor.position.y/2;
    soles.apply();
    model.position.x+=s.chairX/100;model.position.z+=s.chairZ/100;
    editor.apply(soles.enforceFloor);
    picker?.invalidateBounds();
  }
  function update(){
    let blocked=null;
    const beforeSurface=surface.collisionPoints();
    function obstruction(){
      const hit=collision.check()[0];if(hit)return hit;
      const text=collision.surfacePath(beforeSurface,surface.collisionPoints());
      return text?{text}:null;
    }
    if(protection&&safeState){
      const desired=capture(),count=steps(safeState,desired);let accepted=0;
      for(let i=1;i<=count;i++){
        const t=i/count;applyState(between(safeState,desired,t));applyPose();
        const hit=obstruction();
        if(hit){blocked=hit.text;let lo=accepted,hi=t;
          for(let j=0;j<7;j++){const mid=(lo+hi)/2;applyState(between(safeState,desired,mid));applyPose();if(obstruction())hi=mid;else lo=mid;}
          applyState(between(safeState,desired,lo));applyPose();break;
        }
        accepted=t;
      }
      safeState=capture();range.value=values[part.value];notifyCollision(blocked);
    }else applyPose();
    const s=values;
    byId('studioValue').textContent=(+s[part.value].toFixed(1))+settings.find(x=>x[0]===part.value)[5];
    draw();
    const names=['MNose','LEye','LEye','LEye','REye','REye','REye','Head','Head','LMouthCorner','RMouthCorner','LUpperArm','RUpperArm','LForearm','RForearm','LHand','RHand','LFinger4','RFinger4','LFinger1','RFinger1','LFinger0','RFinger0','LThigh','RThigh','LCalf','RCalf','LFoot','RFoot','LFoot','RFoot','LToe0','RToe0'];
    let upper;
    if(artifact){
      const pts=names.map(n=>{const p=point(n);return {x:.5+p.x/1.5,y:1-p.y/1.5,z:-p.z/1.5,visibility:1};});
      const result=classifyPose(artifact,pts);
      if(result.upper.confidence>=result.confidenceThreshold)upper=result.upper.label;
      const describe=p=>p.confidence>=result.confidenceThreshold?labels[p.label]:'分类不确定';
      byId('studioModel').textContent='角色骨架模型预测 · '+describe(result.upper)+' / '+describe(result.lower);
    }
    const notes=[];
    const torso=point('LUpperArm').lerp(point('RUpperArm'),.5).sub(point('Pelvis'));
    const head=point('Head').sub(point('Neck'));
    const forward=T.MathUtils.radToDeg(Math.atan2(torso.z,torso.y));
    const sideways=T.MathUtils.radToDeg(Math.atan2(torso.x,torso.y));
    const neckPitch=T.MathUtils.radToDeg(Math.atan2(head.z,head.y));
    const activity=activities[currentActivity]||activities.computer;
    if(forward>activity.forward||forward< -33)notes.push('这次'+activity.name+'可先试试调整身体或物品的位置。'+activity.support);
    if(Math.abs(sideways)>18)notes.push('躯干偏向一侧，可以转动身体或移动物品，再比较是否更容易支撑。');
    if(neckPitch-forward>activity.neck)notes.push('看看活动目标的位置，试着让头颈更容易朝向它。');
    const contacts=soles.heights();
    const mm=n=>Math.round(n*1000);
    byId('studioSoleContact').textContent=contacts.map((v,i)=>(i?'右':'左')+'脚后跟 '+mm(v.heel)+' mm / 前掌 '+mm(v.fore)+' mm').join('　');
    for(const [i,v] of contacts.entries()){
      const side=i?'右':'左';
      if(Math.min(v.heel,v.fore)<-.015)notes.push(side+'脚鞋底低于地面，试着调整踝、膝或椅面。');
      else if(Math.max(v.heel,v.fore)>.015)notes.push(side+'脚'+(v.heel>v.fore?'后跟':'前掌')+'离地，试着调整脚部支撑。');
    }
    const delta=desk.position.y-(point('LForearm').y+point('RForearm').y)/2;
    if(['computer','phone','writing','eating'].includes(currentActivity)&&Math.abs(delta)>.10)notes.push('桌面比肘部'+(delta>0?'高':'低')+'约 '+Math.round(Math.abs(delta)*100)+' cm。调整桌面接近肘高。');
    const keyboardCenter=world(solids.find(o=>o.id==='keyboard').mesh),handsCenter=point('LHand').lerp(point('RHand'),.5);
    const reachGap=keyboardCenter.z-handsCenter.z;
    if(currentActivity==='computer'&&Math.abs(keyboardCenter.x-point('Pelvis').x)>.14)notes.push('键盘偏离身体正前方。左右移动桌子或椅子，让身体与工作区对齐。');
    if(currentActivity==='computer'&&reachGap>.20)notes.push('键盘离双手较远。缩短桌椅间距，再观察是否需要伸手前探。');
    if(currentActivity==='computer'&&reachGap<-.12)notes.push('双手已越过键盘位置。调整桌椅间距，再核对手臂与桌面的接触。');
    const top=desk.position.y+monitor.position.y+.135-point('LEye').y;
    if(currentActivity==='computer'&&(top>.06||top<-.12))notes.push('屏幕上缘比眼睛'+(top>0?'高':'低')+'约 '+Math.round(Math.abs(top)*100)+' cm。调到眼睛附近或略低。');
    byId('studioVerdict').textContent=notes.length?activity.name+' · 可比较 '+notes.length+' 项调整':activity.name+' · 当前姿势可用于本项活动';
    if(!notes.length)notes.push('可以换一种同样舒服的姿势，再比较它和当前任务的关系。');
    byId('studioAdvice').replaceChildren(...notes.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
    window.dispatchEvent(new CustomEvent('hv-studio-state',{detail:{values:{...values},verdict:byId('studioVerdict').textContent,notes:[...notes],selfContacts:collision.selfCheck()}}));
  }
  function select(key){
    const [,label,min,max]=settings.find(x=>x[0]===key);
    part.value=key;range.min=min;range.max=max;range.step='0.1';range.value=values[key];byId('studioAxis').textContent=label;update();picker?.sync();
  }
  settings.forEach(([key,label])=>part.add(new Option(label,key)));
  part.disabled=range.disabled=byId('studioReset').disabled=false;
  part.onchange=()=>select(part.value);
  range.oninput=()=>{values[part.value]=Number(range.value);update();};
  byId('studioReset').onclick=()=>{protection=false;sourceProfile=null;sourceStatus.hidden=true;Object.assign(values,reference);showSoles=false;byId('studioSeeSoles').setAttribute('aria-pressed','false');editor.reset();surface.reset();furniture(false);select(part.value);view('oblique');safeState=capture();protection=true;notifyCollision(null);};
  // Ground the reference pose in this avatar's dimensions.
  select('neck');
  reference.seat-=Math.round(100*soles.level());
  values.seat=reference.seat;update();soles.rememberHeight();update();
  reference.desk=Math.round(50*(point('LForearm').y+point('RForearm').y))-6;
  reference.screen=Math.round(100*(point('LEye').y-.025-.455)-reference.desk);
  Object.assign(values,reference);select('neck');
  // Calibrate the initial desk to the highest non-intersecting position for this rig.
  const lowDesk=reference.desk;let low=lowDesk,high=lowDesk+6;
  for(let i=0;i<8;i++){const mid=(low+high)/2;values.desk=mid;applyPose();if(collision.check().length)high=mid;else low=mid;}
  reference.desk=Math.floor(low*10)/10;
  reference.screen=Math.round(100*(point('LEye').y-.025-.455)-reference.desk);
  Object.assign(values,reference);applyPose();
  // Bring the reference keyboard closer using the rig's actual collision geometry.
  for(let distance=reference.deskDistance-1;distance>=35;distance--){
    values.deskDistance=distance;applyPose();
    if(collision.check().length)break;
    reference.deskDistance=distance;
  }
  Object.assign(values,reference);applyPose();

  protection=true;safeState=capture();notifyCollision(null);
  function comparisonChanges(){
    if(!comparisonBaseline)return [];
    const rows=[],initial=comparisonBaseline.state,now=capture(),number=v=>(+v.toFixed(1)).toString();
    for(const [key,label,,,,unit] of settings){
      if(Math.abs(now.values[key]-initial.values[key])>.05)rows.push(label+'：'+number(initial.values[key])+unit+' → '+number(now.values[key])+unit);
    }
    for(const [key,state] of Object.entries(now.rig)){
      const old=initial.rig[key],label=[...byId('studioJoint').options].find(o=>o.value===key)?.textContent||key;
      const changes=[];
      for(const mode of ['move','rotate'])for(let i=0;i<3;i++)if(Math.abs(state[mode][i]-old[mode][i])>.05)
        changes.push(['X','Y','Z'][i]+(mode==='move'?' 位移 ':' 旋转 ')+number(old[mode][i])+' → '+number(state[mode][i])+(mode==='move'?' cm':'°'));
      if(changes.length)rows.push(label+'：'+changes.join('，'));
    }
    if(surface.hasChanges())rows.push('皮肤或衣物表面已调整；外形变化不代表姿势判断改善。');
    return rows;
  }
  comparison=createStudioComparison({host,controls:page.querySelectorAll('.studio-card')[1],onChange:draw,describe:comparisonChanges});
  historyController=createStudioHistory({
    page,host:byId('studioComparison'),
    read:()=>({pose:capture(),profile:sourceProfile,surface:surface.snapshot(),sourceText:sourceStatus.textContent,sourceHidden:sourceStatus.hidden,environment:taskEnvironment?.captureEnvironment()}),
    apply:state=>{
      protection=false;sourceProfile=state.profile;applyState(state.pose);surface.restore(state.surface);
      if(state.environment)taskEnvironment?.restoreEnvironment(state.environment);
      sourceStatus.textContent=state.sourceText;sourceStatus.hidden=state.sourceHidden;
      range.value=values[part.value];update();safeState=capture();protection=true;notifyCollision(null);
    },
    retain:state=>surface.retain(state.surface),release:state=>surface.release(state.surface),
    isReadOnly:()=>comparison.isBefore()
  });
  function rememberComparison(){
    comparisonBaseline={state:capture(),profile:sourceProfile};
    historyController.reset();
    const source=practiceSource();
    comparison.reset(source?'来自原片 '+source.time.toFixed(2)+' 秒的练习初始状态':'进入练习时的参考姿态');
  }
  rememberComparison();
  function selectPractice(){
    if(firstPersonOnly)return;
    const source=practiceSource();
    if(!source)return;
    protection=false;sourceProfile=null;Object.assign(values,reference);editor.reset();surface.reset();applyPose();
    safeState=capture();
    sourceProfile=estimateSourcePose(source.frame,source.time);
    sourceStatus.hidden=true;
    if(sourceProfile.mode==='none'){
      sourceStatus.textContent='';
      protection=true;select(source.part);rememberComparison();window.dispatchEvent(new Event('hv-source-pose-ready'));return;
    }
    Object.assign(values,sourceProfile.values,{sourceBlend:1});
    // Fit the practice desk to the reliably observed hand placement, using avatar scale.
    applyPose();
    const hands=Object.keys(sourceProfile.arms).map(side=>point(side+'Hand'));
    if(hands.length){
      const average=hands.reduce((sum,p)=>sum.add(p),V()).multiplyScalar(1/hands.length);
      values.deskDistance=T.MathUtils.clamp(56+100*(average.z-.45),35,110);
      values.desk=T.MathUtils.clamp(100*(Math.min(...hands.map(p=>p.y))-.055),48,86);
      values.screen=T.MathUtils.clamp(100*(point('LEye').y-.025-.455)-values.desk,-18.3,20);
    }
    // Loading a snapshot is not a user drag: accept its endpoint if collision-free.
    applyPose();

    if(collision.check().length){
      // First fit the desk below the observed hands, within the existing adjustment range.
      while(values.desk>48&&collision.check().some(h=>/桌面|键盘/.test(h.text))){values.desk=Math.max(48,values.desk-.5);applyPose();}
      if(collision.check().length){const fitted=capture();applyState(safeState);applyPose();protection=true;applyState(fitted);update();}
      else safeState=capture();
    }else safeState=capture();
    protection=true;select(source.part);
    const constrained=values.sourceBlend<.995;
    sourceStatus.textContent='';sourceStatus.hidden=true;
    rememberComparison();
    window.dispatchEvent(new Event('hv-source-pose-ready'));
  }
  window.addEventListener('practice-source-change',selectPractice);
  selectPractice();
  function lessonMetrics(){
    applyPose();
    const torso=point('LUpperArm').lerp(point('RUpperArm'),.5).sub(point('Pelvis'));
    const head=point('Head').sub(point('Neck'));
    const keyboard=world(solids.find(o=>o.id==='keyboard').mesh),hands=point('LHand').lerp(point('RHand'),.5);
    return {neck:T.MathUtils.radToDeg(Math.atan2(head.z,head.y)),
      trunk:T.MathUtils.radToDeg(Math.atan2(torso.z,torso.y)),lean:T.MathUtils.radToDeg(Math.atan2(torso.x,torso.y)),
      screen:desk.position.y+monitor.position.y+.135-point('LEye').y,
      reach:keyboard.z-hands.z,alignment:keyboard.x-point('Pelvis').x,
      desk:desk.position.y-(point('LForearm').y+point('RForearm').y)/2,
      feet:soles.heights().map(f=>[f.heel,f.fore]),
      elbows:['L','R'].map(side=>{const elbow=point(side+'Forearm');return T.MathUtils.radToDeg(point(side+'UpperArm').sub(elbow).angleTo(point(side+'Hand').sub(elbow)));}),
      collisions:collision.check().map(x=>x.text)};
  }
  const saved={pose:capture(),profile:sourceProfile};
  protection=false;sourceProfile=null;Object.assign(values,reference);editor.reset();applyPose();
  const referenceMetrics=lessonMetrics();
  sourceProfile=saved.profile;applyState(saved.pose);applyPose();safeState=capture();protection=true;
  const lessonApi={
    setActivity,
    captureFrame:()=>{
      const prior=comparison.isBefore();
      try{
        comparison.select(false);draw();
        const frame=document.createElement('canvas');frame.width=520;frame.height=Math.max(1,Math.round(520*renderer.domElement.height/renderer.domElement.width));
        frame.getContext('2d').drawImage(renderer.domElement,0,0,frame.width,frame.height);
        return frame.toDataURL('image/jpeg',.82);
      }finally{if(prior)comparison.select(true);}
    },
    referenceMetrics,keys:settings.map(s=>s[0]),source:practiceSource,metrics:lessonMetrics,
    snapshot:()=>({pose:capture(),profile:sourceProfile,text:sourceStatus.textContent,hidden:sourceStatus.hidden}),
    restore:s=>{protection=false;sourceProfile=s.profile;applyState(s.pose);sourceStatus.textContent=s.text;sourceStatus.hidden=s.hidden;update();safeState=capture();protection=true;},
    load:delta=>{
      protection=false;sourceProfile=null;sourceStatus.hidden=true;Object.assign(values,reference);editor.reset();surface.reset();
      if(!firstPersonOnly&&['chat','rest'].includes(currentActivity))values.LElbow=values.RElbow=100;
      safeState=capture();
      for(const [k,v] of Object.entries(delta))values[k]=T.MathUtils.clamp(reference[k]+v,settings.find(s=>s[0]===k)[2],settings.find(s=>s[0]===k)[3]);
      values.screen=Math.max(-18,values.screen);
      // A preset must take the same collision-checked path as a manual adjustment:
      // a hand could finish below the entire tabletop without intersecting it at the endpoint.
      protection=!firstPersonOnly;
      update();safeState=capture();protection=true;furniture(byId('studioCutaway').checked);
    },
    resetHistory:text=>{rememberComparison();comparison.reset(text);},
    select,
    showMarkers:()=>{byId('studioShowHandles').checked=false;byId('studioShowHandles').dispatchEvent(new Event('change'));}
  };
  let lessonController=firstPersonOnly?{beginKeyboard(){},finishKeyboard(){}}:installStudioLessons(lessonApi);
  const canvas=renderer.domElement;let drag;
  picker=createStudioPicker({host,page,canvas,camera,model,targets,point,part,range,select,isReadOnly:()=>comparison.isBefore(),
    center:key=>{if(anchors[key])return point(anchors[key]);const p=world(key.startsWith('screen')?monitor:key.startsWith('desk')?desk:chair);if(key.startsWith('desk'))p.z+=.56;return p;}});
  const editorUI=installStudioEditor({page,host,part,range,picker});
  if(practiceProps){
    const feedback=document.getElementById('studioFeedbackCard');
    const syncPartner=()=>{practiceProps.partner.visible=currentActivity==='chat'&&!feedback.open;draw();};
    const observer=new MutationObserver(syncPartner);
    observer.observe(feedback,{attributes:true,attributeFilter:['open']});
    window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
  }
  if(firstPersonOnly){
  let immersiveCutaway=false;
  immersive=installImmersiveView({host,toolbar:byId('studioViews'),camera,orbit,canvas,draw,
    eyes:()=>{model.updateMatrixWorld(true);return {position:point('LEye').lerp(point('REye'),.5),forward:point('MNose').sub(point('Head')).normalize()};},
    autoFullscreen:false,
    beforeEnter:()=>{cancelAnimationFrame(flight);immersiveCutaway=byId('studioCutaway').checked;furniture(false);},onExit:()=>{furniture(immersiveCutaway);parent.postMessage({type:'hv-first-person-exit'},location.origin);}});
  lessonController=installImmersiveTasks({page,host,canvas,scene,desk,monitor,stand,T,point,solids,draw,api:lessonApi,history:historyController,reference:referenceMetrics});
  taskEnvironment=lessonController;historyController.reset();
  const firstRay=new T.Raycaster();
  installImmersiveBodyControls({host,canvas,immersive,history:historyController,lesson:lessonController,isReadOnly:()=>comparison.isBefore(),readRig:()=>editor.snapshot(),
    pick:e=>{const r=canvas.getBoundingClientRect();firstRay.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera);const book=lessonController.pickBook(firstRay),hit=picker.hit(e);if(book&&(!hit||book.distance<hit.distance))return {scope:'environment',id:'book'};if(!hit)return null;return hit.environment?{scope:'environment',id:{chair:'chair',desk:'desk',screen:'monitor'}[hit.group]}:{scope:'body',id:{neck:'head',torso:'trunk',leftArm:'LWrist',rightArm:'RWrist',leftLeg:'LFoot',rightLeg:'RFoot'}[hit.group]};},
    anchor:(scope,id)=>{const names={head:'Head',neck:'Neck',trunk:'Spine2',pelvis:'Pelvis',waist:'Spine',LWrist:'LHand',RWrist:'RHand',LFoot:'LFoot',RFoot:'RFoot'};const p=scope==='environment'?lessonController.objectAnchor(id):point(names[id]||id.replace('Wrist','Hand').replace('Elbow','Forearm').replace('Shoulder','UpperArm').replace('Knee','Calf').replace('Hip','Thigh').replace('Ankle','Foot'));return p.project(camera);}});
  byId('studioShowHandles').checked=false;update();
  window.HealthVerseImmersiveStudio=Object.freeze({enter:()=>immersive.enter(),exit:()=>immersive.exit(),snapshot:()=>({...immersive.snapshot(),rig:editor.snapshot(),pose:{...values},task:lessonController.snapshot()})});
  immersive.enter();parent.postMessage({type:'hv-first-person-ready'},location.origin);
  }


  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||comparison.isBefore()||editorUI.isOrbit())return;
    if(surface.active()){if(surface.down(e))e.stopImmediatePropagation();return;}
    const hit=picker.hit(e);if(!hit){const start={x:e.clientX,y:e.clientY};canvas.addEventListener('pointerup',end=>{if(Math.hypot(end.clientX-start.x,end.clientY-start.y)<4)window.dispatchEvent(new Event('hv-studio-missed'));},{once:true});return;}
    if(!hit.environment){
      select(hit.key);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,value:values[part.value],body:true};
      orbit.enabled=false;canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();return;
    }
    select(hit.key);
    // Project the selected furniture axis into the current camera view.
    const axis=/X$/.test(part.value)?V(1,0,0):/Z$|Distance$/.test(part.value)?V(0,0,1):V(0,1,0);
    const a=hit.point.clone().project(camera),b=hit.point.clone().addScaledVector(axis,.1).project(camera);
    const dx=(b.x-a.x)*canvas.clientWidth/2,dy=-(b.y-a.y)*canvas.clientHeight/2,length=Math.hypot(dx,dy);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,value:values[part.value],axis:true,dx:length>1?dx/length:0,dy:length>1?dy/length:-1,scale:length>1?10/length:.25};
    orbit.enabled=false;canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(!drag){if(editorUI.isOrbit())canvas.style.cursor='grab';else picker.hover(e);return;}
    if(drag.selectionOnly||surface.move(e)||editor.move(e)||drag?.id!==e.pointerId)return;
    if(drag.axis){range.value=drag.value+((e.clientX-drag.x)*drag.dx+(e.clientY-drag.y)*drag.dy)*drag.scale;range.oninput();}
    else {range.value=drag.value+(drag.body&&part.value==='lean'?(e.clientX-drag.x)/3:(drag.y-e.clientY)/3);range.oninput();}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{surface.finish(e);editor.finish(e);drag=null;orbit.enabled=true;});
  byId('studioInteraction').onchange();
  byId('studioHint').textContent='';byId('studioHint').hidden=true;
  window.dispatchEvent(new Event('hv-studio-room-ready'));
}
