import * as T from 'three';

// An optional eye-level camera. It never changes the student's pose or lesson state.
export function installImmersiveView({host,toolbar,camera,orbit,canvas,eyes,draw,beforeEnter=()=>{},onExit=()=>{},autoFullscreen=true}){
 const page=host.closest('.view'),entry=document.createElement('button');
 entry.type='button';entry.className='immersive-entry';entry.textContent='◉ 主人公视角';entry.setAttribute('aria-pressed','false');toolbar.append(entry);
 const hud=document.createElement('div');hud.className='immersive-hud';hud.hidden=true;
 hud.innerHTML='<div class="immersive-top"><span class="immersive-label">◉ 第一人称 · 沉浸体验</span><button type="button" data-immersive="exit">返回栏目</button></div><span class="immersive-reticle" aria-hidden="true"></span><details class="immersive-bottom"><summary>视角</summary><p>点击选对象 · 拖动环视 · Esc 返回</p><div><button type="button" data-immersive="ahead">看前方</button><button type="button" data-immersive="desk">看桌面</button><button type="button" data-immersive="feet">看身体</button><button type="button" data-immersive="full">展开体验</button></div><small role="status">屏幕内第一人称体验，无需 VR 设备</small></details>';
 host.append(hud);let active=false,saved=null,yaw=0,pitch=-.65,drag=null,ownsFullscreen=false,stableForward=null;
 const previousTabIndex=canvas.getAttribute('tabindex');canvas.tabIndex=0;
 const q=s=>hud.querySelector(s),status=q('[role=status]');
 function sync(){
  if(!active)return;
  const eye=eyes();if(!eye)return;
  const fov=Math.min(110,Math.max(72,T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(32))/camera.aspect))));
  if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}
  const forward=(stableForward||eye.forward).clone().normalize();
  const azimuth=Math.atan2(forward.x,forward.z)+yaw;
  const elevation=T.MathUtils.clamp(Math.atan2(forward.y,Math.hypot(forward.x,forward.z))+pitch,-1.25,1.1);
  // Keep the lens just in front of the face, so the near plane cannot show its interior.
  camera.position.copy(eye.position).addScaledVector(forward,.085);
  camera.up.set(0,1,0);camera.lookAt(camera.position.clone().add(new T.Vector3(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation))));
  orbit.enabled=false;
 }
 function refresh(){sync();draw();host.dispatchEvent(new Event('hv-immersive-view'));}
 function faceActivity(){
   const id=host.dataset.immersiveActivity;
   yaw=id==='chat'?.20:id==='rest'?.48:0;
   pitch=({classroom:.05,chat:-.08,rest:-.08,computer:-.36,phone:-.50})[id]??-.65;
   stableForward=eyes()?.forward.clone();
 }
 function changeActivity(){if(active){faceActivity();refresh();}}
 host.addEventListener('hv-immersive-activity',changeActivity);
 function enter(){
  if(active)return;beforeEnter();
  saved={position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),target:orbit.target.clone(),fov:camera.fov,near:camera.near,enabled:orbit.enabled};
  active=true;faceActivity();host.dataset.immersive='true';hud.hidden=false;entry.setAttribute('aria-pressed','true');
  camera.fov=72;camera.near=.035;camera.updateProjectionMatrix();refresh();canvas.focus({preventScroll:true});
  status.textContent='屏幕内第一人称体验，无需 VR 设备';
  if(autoFullscreen&&document.fullscreenElement!==host){
   ownsFullscreen=true;
   try{Promise.resolve(host.requestFullscreen()).then(()=>{if(!active&&document.fullscreenElement===host)document.exitFullscreen().catch(()=>{});}).catch(()=>{ownsFullscreen=false;status.textContent='浏览器未允许全屏，请点击“展开体验”重试。';});}
   catch{ownsFullscreen=false;status.textContent='浏览器未允许全屏，请点击“展开体验”重试。';}
  }
 }
 function exit(){
  if(!active)return;active=false;drag=null;delete host.dataset.immersive;hud.hidden=true;entry.setAttribute('aria-pressed','false');
  camera.position.copy(saved.position);camera.quaternion.copy(saved.quaternion);camera.up.copy(saved.up);camera.fov=saved.fov;camera.near=saved.near;camera.updateProjectionMatrix();orbit.target.copy(saved.target);orbit.enabled=saved.enabled;orbit.update();
  if(ownsFullscreen&&document.fullscreenElement===host)document.exitFullscreen().catch(()=>{});ownsFullscreen=false;onExit();draw();
 }
 entry.onclick=()=>active?exit():enter();
 hud.addEventListener('click',async e=>{
  const action=e.target.closest('button[data-immersive]')?.dataset.immersive;if(!action)return;
  if(action==='exit'){exit();return;}
  if(action==='full'){
   try{if(document.fullscreenElement===host){await document.exitFullscreen();ownsFullscreen=false;}else{await host.requestFullscreen();ownsFullscreen=true;}}catch{status.textContent='浏览器未允许全屏，仍可在画面内环视。';}return;
  }
  yaw=0;pitch=action==='desk'?-.85:action==='feet'?-1.1:0;refresh();canvas.focus({preventScroll:true});
 });
 const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
 function down(e){if(!active||e.button!==0)return;stop(e);host.dispatchEvent(new Event('hv-immersive-interaction'));drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});}
 function move(e){if(!active)return;stop(e);if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<6)return;drag.moved=true;yaw=T.MathUtils.clamp(yaw-(e.clientX-drag.x)*.0025,-1.48,1.48);pitch=T.MathUtils.clamp(pitch-(e.clientY-drag.y)*.0025,-1.1,.8);drag.x=e.clientX;drag.y=e.clientY;refresh();}
 function up(e){if(!active)return;stop(e);const tap=drag&&!drag.moved&&e.type==='pointerup';if(drag?.id===e.pointerId&&canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);drag=null;if(tap)host.dispatchEvent(new CustomEvent('hv-immersive-pick',{detail:{clientX:e.clientX,clientY:e.clientY}}));}
 function wheel(e){if(active)stop(e);}
 function key(e){if(!active)return;if(e.key==='Escape'){stop(e);exit();return;}if(e.target!==canvas)return;const delta={ArrowLeft:[.09,0],ArrowRight:[-.09,0],ArrowUp:[0,.07],ArrowDown:[0,-.07]}[e.key];if(delta){stop(e);yaw=T.MathUtils.clamp(yaw+delta[0],-1.48,1.48);pitch=T.MathUtils.clamp(pitch+delta[1],-1.1,.8);refresh();}}
 for(const [name,fn] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['wheel',wheel]])canvas.addEventListener(name,fn,{capture:true,passive:false});
 document.addEventListener('keydown',key,true);
 const observer=new MutationObserver(()=>{if(!page?.classList.contains('active'))exit();});if(page)observer.observe(page,{attributes:true,attributeFilter:['class']});
 function fullChanged(){const full=document.fullscreenElement===host;q('[data-immersive=full]').textContent=full?'返回窗口':'展开体验';if(active&&ownsFullscreen&&!full){ownsFullscreen=false;exit();}else if(active)refresh();}
 document.addEventListener('fullscreenchange',fullChanged);
 return {enter,exit,sync,get active(){return active;},snapshot:()=>({active,yaw,pitch,position:camera.position.toArray(),direction:camera.getWorldDirection(new T.Vector3()).toArray(),fov:camera.fov,orbitEnabled:orbit.enabled}),dispose(){exit();host.removeEventListener('hv-immersive-activity',changeActivity);observer.disconnect();document.removeEventListener('keydown',key,true);document.removeEventListener('fullscreenchange',fullChanged);for(const [n,f]of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['wheel',wheel]])canvas.removeEventListener(n,f,true);if(previousTabIndex===null)canvas.removeAttribute('tabindex');else canvas.setAttribute('tabindex',previousTabIndex);entry.remove();hud.remove();}};
}
