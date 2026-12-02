
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {defaults,limits,constrain} from './learning-layout.mjs?v=reference3';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const names={monitor:'显示器',chair:'座椅',records:'记录板',mouse:'鼠标',cup:'水杯'};
export function createLearningRoom(host,{layout,task=false,coach=false,onSelect=()=>{},onChange=()=>{},onCommit=()=>{}}={}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.1,20);
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0,0);host.append(renderer.domElement);
 const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=false;orbit.enablePan=false;orbit.minDistance=1.6;orbit.maxDistance=5;orbit.maxPolarAngle=Math.PI*.48;
 scene.add(new T.HemisphereLight(0xffffff,0xd7deed,2.1));
 const light=new T.DirectionalLight(0xffffff,3);light.position.set(-2,4,3);light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.camera.left=-3;light.shadow.camera.right=3;light.shadow.camera.top=3;light.shadow.camera.bottom=-3;light.shadow.bias=-.001;scene.add(light);
 const mat=(color,roughness=.6,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra});
 const white=mat(0xf5ecea),blue=mat(0xdfd8eb),edge=mat(0xd7deed,.3,{metalness:.15}),glass=mat(0xadb6d4,.18,{metalness:.08,transparent:true,opacity:.94}),ink=mat(0x7589ba);
 const clothCanvas=document.createElement('canvas');clothCanvas.width=clothCanvas.height=64;const cx=clothCanvas.getContext('2d');cx.fillStyle='#c2aed4';cx.fillRect(0,0,64,64);cx.strokeStyle='#d3dceb';cx.lineWidth=1;for(let i=0;i<64;i+=4){cx.beginPath();cx.moveTo(i,0);cx.lineTo(i,64);cx.moveTo(0,i);cx.lineTo(64,i);cx.stroke();}
 const weave=new T.CanvasTexture(clothCanvas);weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(5,5);weave.colorSpace=T.SRGBColorSpace;const cloth=mat(0xffffff,.95,{map:weave});
 function box(parent,w,h,d,x,y,z,material=white,r=.015){const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,r),material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
 const ground=new T.Mesh(new T.PlaneGeometry(4,4),new T.ShadowMaterial({color:0xadb6d4,opacity:.14}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
 const desk=new T.Group();scene.add(desk);box(desk,1.2,.045,.7,0,.74,0);for(const x of [-.52,.52])for(const z of [-.27,.27])box(desk,.035,.71,.035,x,.355,z,edge,.008);
 const keyboard=box(desk,.40,.018,.12,0,.773,.07,edge,.01);
 for(let row=0;row<3;row++)for(let col=0;col<13;col++)box(desk,.023,.006,.025,-.18+col*.03,.786,.035+row*.032,white,.002);
 const monitor=new T.Group();scene.add(monitor);box(monitor,.22,.018,.14,0,.773,0,edge);
 const pole=box(monitor,.035,.25,.025,0,.89,0,edge);
 const screen=box(monitor,.49,.30,.035,0,1.07,0,edge);
 const display=box(screen,.452,.26,.009,0,0,.022,glass,.008);
 // Quiet layered content on the monitor, no animated clutter while reading.
 box(display,.31,.012,.004,0,.06,.009,white,.002);box(display,.34,.008,.004,0,.025,.009,edge,.002);
 const chair=new T.Group();scene.add(chair);box(chair,.43,.07,.43,0,.43,0,cloth,.035);
 const back=box(chair,.43,.36,.055,0,.66,.21,cloth,.035);back.rotation.x=-.09;
 for(const x of [-.17,.17])for(const z of [-.16,.16])box(chair,.025,.40,.025,x,.2,z,edge,.008);
 const mouse=new T.Group();scene.add(mouse);const mouseBody=new T.Mesh(new T.SphereGeometry(1,32,20),white);mouseBody.scale.set(.035,.019,.055);mouseBody.position.y=.785;mouseBody.castShadow=true;mouse.add(mouseBody);box(mouse,.006,.008,.018,0,.804,-.016,edge,.003);
 const records=new T.Group();scene.add(records);records.position.set(-.94,1.02,-.36);records.rotation.y=.25;box(records,.48,.56,.035,0,0,0,edge);
 for(let i=0;i<3;i++){box(records,.36,.11,.015,0,.17-i*.16,.03,white);box(records,.25,.008,.006,0,.17-i*.16,.041,blue,.002);}
 if(!coach){box(scene,.035,.74,.035,-.94,.37,-.36,edge,.006);box(scene,.35,.02,.22,-.94,.01,-.36,edge);}
 
 const cup=new T.Group();cup.position.set(-.40,.77,.08);scene.add(cup);
 if(coach){
  const body=new T.Mesh(new T.CylinderGeometry(.042,.035,.10,32,1,true),blue);body.position.y=.05;body.castShadow=true;cup.add(body);
  const inner=new T.Mesh(new T.CylinderGeometry(.036,.030,.085,32,1,true),white);inner.position.y=.055;inner.material.side=T.DoubleSide;cup.add(inner);
  const base=new T.Mesh(new T.CylinderGeometry(.035,.035,.01,32),blue);base.position.y=.005;cup.add(base);
  const handle=new T.Mesh(new T.TorusGeometry(.032,.008,12,32),blue);handle.position.set(.048,.05,0);cup.add(handle);
  records.visible=false;
 }else cup.visible=false;
 const groups=coach?{monitor,mouse,chair,cup}:{monitor,mouse,chair,records};

 const selection=new T.BoxHelper(monitor,0xadb6d4);selection.visible=false;scene.add(selection);
 const writing=new T.Line(new T.BufferGeometry().setFromPoints([V(.30,.774,.03),V(.57,.774,.03),V(.57,.774,.31),V(.30,.774,.31),V(.30,.774,.03)]),new T.LineDashedMaterial({color:0xadb6d4,dashSize:.018,gapSize:.012}));writing.computeLineDistances();writing.visible=task;scene.add(writing);
 const overlay=document.createElement('div');overlay.className='hv-room-labels';host.append(overlay);
 const labels={};for(const id of task?['monitor','mouse','chair']:coach?['monitor','chair','cup']:['monitor','chair','records']){
  const b=document.createElement('button');b.type='button';b.dataset.roomObject=id;b.textContent=names[id]+(task?'':' · '+(coach?{monitor:'看看远处',chair:'换个姿势',cup:'喝一点水'}:{monitor:'分析视频',chair:'坐姿练习',records:'个人记录'})[id]);overlay.append(b);labels[id]=b;
  b.onclick=()=>task?select(id):fly(id,()=>onSelect(id));
 }
 let active=null,drag=null,hover=null,flight=0,settle=0,hoverFrame=0,suspended=false;
 function select(id){active=id;selection.setFromObject(groups[id]);selection.visible=true;for(const [key,b]of Object.entries(labels))b.setAttribute('aria-pressed',String(key===id));draw();}
 function sync(){
  monitor.position.set(layout.screenX/100,0,layout.screenZ/100);
  screen.position.y=.74+layout.screenHeight/100-.15;pole.scale.y=Math.max(.2,(screen.position.y-.78)/.25);pole.position.y=(screen.position.y+.77)/2;
  mouse.position.set(layout.mouseX/100,0,layout.mouseZ/100);
  chair.position.set(layout.chairX/100,0,layout.chairZ/100-.35);
  if(active)selection.setFromObject(groups[active]);draw();
 }
 function draw(){
  if(suspended||!host.clientWidth||!host.clientHeight)return;
  scene.updateMatrixWorld(true);
  for(const [id,b]of Object.entries(labels)){
   const pt=groups[id].getWorldPosition(V());pt.y=id==='chair'?.78:id==='monitor'?screen.position.y+.25:id==='mouse'||id==='cup'?.93:1.4;pt.project(camera);
   b.style.left=(pt.x+1)*50+'%';b.style.top=(1-pt.y)*50+'%';b.hidden=pt.z>1;
  }
  if(hover||active)selection.setFromObject(groups[hover||active]);renderer.render(scene,camera);
 }
 function home(){cancelAnimationFrame(flight);camera.position.set(1.65,1.65,2.15);orbit.target.set(0,.65,.1);orbit.update();draw();}
 function fly(id,done){
  cancelAnimationFrame(flight);const target=groups[id].getWorldPosition(V());target.y=id==='chair'?.6:id==='monitor'?screen.position.y:1.0;
  const from=camera.position.clone(),old=orbit.target.clone(),to=target.clone().add(V(.85,.6,1.2)),start=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(now){const t=reduced?1:Math.min(1,(now-start)/450),k=t*t*(3-2*t);camera.position.lerpVectors(from,to,k);orbit.target.lerpVectors(old,target,k);orbit.update();draw();if(t<1)flight=requestAnimationFrame(tick);else done?.();}
  flight=requestAnimationFrame(tick);
 }
 function hoverLift(id){
  cancelAnimationFrame(hoverFrame);
  const from={monitor:monitor.position.y,mouse:mouse.position.y},start=performance.now();
  function tick(now){const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-start)/140),k=t*t*(3-2*t);
   for(const key of ['monitor','mouse'])groups[key].position.y=from[key]+((id===key?.006:0)-from[key])*k;
   draw();if(t<1)hoverFrame=requestAnimationFrame(tick);
  }
  hoverFrame=requestAnimationFrame(tick);
 }
 const ray=new T.Raycaster(),pointer=new T.Vector2();
 function hit(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);for(const h of ray.intersectObjects(Object.values(groups),true)){let n=h.object;while(n&&!Object.values(groups).includes(n))n=n.parent;if(n)return Object.keys(groups).find(k=>groups[k]===n);}return null;}
 function project(e,y){hit(e);return ray.ray.intersectPlane(new T.Plane(V(0,1,0),-y),V());}
 const canvas=renderer.domElement;
 canvas.addEventListener('pointerdown',e=>{
  const id=hit(e);if(!id)return;cancelAnimationFrame(flight);cancelAnimationFrame(settle);cancelAnimationFrame(hoverFrame);sync();
  if(!task){drag={id,startX:e.clientX,startY:e.clientY};return;}
  if(id==='records')return;
  select(id);const pt=project(e,id==='chair'?.43:.77);if(!pt)return;
  orbit.enabled=false;drag={id,pt,old:{...layout}};canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();
 },true);
 canvas.addEventListener('pointermove',e=>{
  if(!drag?.pt){const id=hit(e);canvas.style.cursor=id?(task?'grab':'pointer'):'default';if(hover!==id&&!drag){hover=id;hoverLift(id);selection.visible=!!(id||active);if(id||active)selection.setFromObject(groups[id||active]);renderer.render(scene,camera);}return;}
  const pt=project(e,drag.id==='chair'?.43:.77);if(!pt)return;
  const keys=drag.id==='monitor'?['screenX','screenZ']:drag.id==='mouse'?['mouseX','mouseZ']:['chairX','chairZ'];
  keys.forEach((k,i)=>layout[k]=constrain(k,drag.old[k]+(i?pt.z-drag.pt.z:pt.x-drag.pt.x)*100,layout));
  sync();onChange({...layout});e.preventDefault();
 });
 function finish(e){
  if(!drag)return;const d=drag;drag=null;orbit.enabled=true;
  if(!task){if(Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5)fly(d.id,()=>onSelect(d.id));return;}
  const keys=d.id==='monitor'?['screenX','screenZ']:d.id==='mouse'?['mouseX','mouseZ']:['chairX','chairZ'];
  for(const key of keys)layout[key]=constrain(key,layout[key],layout,true);
  sync();onCommit({...layout},d.old);
  // Small settle of the selected object only; no perpetual motion or background change.
  const g=groups[d.id],start=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(now){const t=reduced?1:Math.min(1,(now-start)/180);g.position.y=Math.sin(Math.PI*t)*.004;draw();if(t<1)settle=requestAnimationFrame(tick);}
  settle=requestAnimationFrame(tick);
 }
 canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);
 orbit.addEventListener('start',()=>cancelAnimationFrame(flight));orbit.addEventListener('change',draw);
 const resize=new ResizeObserver(()=>{if(!host.clientWidth||!host.clientHeight)return;renderer.setSize(host.clientWidth,host.clientHeight,false);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();draw();});resize.observe(host);
 home();sync();
 return {sync,home,select,fly,setActive(v){suspended=!v;if(!v){cancelAnimationFrame(flight);cancelAnimationFrame(settle);cancelAnimationFrame(hoverFrame);}else{home();sync();}},destroy(){resize.disconnect();orbit.dispose();cancelAnimationFrame(hoverFrame);cancelAnimationFrame(flight);cancelAnimationFrame(settle);scene.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});weave.dispose();renderer.dispose();host.replaceChildren();}};
}

