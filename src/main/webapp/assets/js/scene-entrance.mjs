import * as T from 'three';
import {installContextRoom} from './context-scenes.mjs?v=1';
// Establishing shot of the same authored room; never changes a pose or starts a lesson.
export function playRoomEntrance(host,kind,context,onDone=()=>{}){
 const layer=document.createElement('div');layer.className='context-cinema';layer.setAttribute('aria-label','正在进入'+context.name);
 layer.innerHTML=`<div class="context-cinema-title"><small>${context.en}</small><h2>${context.name}</h2></div><button class="context-cinema-skip" type="button">跳过导入 →</button><div class="context-cinema-progress" aria-hidden="true"></div>`;host.append(layer);
 let renderer,room,raf=0,timer=0,ended=false,observer;
 const scene=new T.Scene();scene.background=new T.Color(0xeaf3ff);const camera=new T.PerspectiveCamera(62,1,.05,20);
 function dispose(){cancelAnimationFrame(raf);clearTimeout(timer);observer?.disconnect();room?.dispose();scene.traverse(n=>{n.geometry?.dispose();if(n.material)for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();});renderer?.dispose();}
 function finish(){if(ended)return;ended=true;layer.classList.add('context-cinema-leaving');dispose();onDone();timer=setTimeout(()=>layer.remove(),450);}
 layer.querySelector('button').onclick=finish;
 function box(x,y,z,w,h,d,color){const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.8}));m.position.set(x,y,z);scene.add(m);return m;}
 try{
  renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;layer.prepend(renderer.domElement);
  room=installContextRoom(scene,{kind});scene.add(new T.HemisphereLight(0xffffff,0xa5bce1,2.5));const sun=new T.DirectionalLight(0xfffaff,2);sun.position.set(-2,4,2);scene.add(sun);
  box(0,.74,.56,.95,.055,.64,0xc6ddff);for(const x of [-.43,.43])for(const z of [.3,.8])box(x,.35,z,.045,.7,.045,0x99bde9);
  box(0,.43,0,.45,.07,.43,0xa4c6fa);box(0,.67,-.22,.43,.4,.045,0xc5dcff);for(const x of [-.18,.18])for(const z of [-.18,.18])box(x,.2,z,.035,.4,.035,0x8aaee4);
  box(0,.96,.77,.4,.25,.025,0x608ed1);box(0,.96,.75,.37,.22,.008,0xeaf5ff);box(0,.81,.77,.025,.13,.025,0x88afe7);box(0,.776,.76,.16,.015,.1,0xaacbfa);
  box(0,.78,.46,.34,.018,.14,0xf7fbff);for(let i=0;i<10;i++)for(let j=0;j<3;j++)box(-.15+i*.032,.793,.41+j*.035,.025,.006,.025,0xd4e5ff);
  box(-.31,.79,.55,.2,.025,.26,0x8daee0);box(-.31,.806,.55,.18,.008,.24,0xf8fbff);
  const cup=new T.Mesh(new T.CylinderGeometry(.04,.035,.1,24),new T.MeshStandardMaterial({color:0xb5d2fa}));cup.position.set(.33,.82,.72);scene.add(cup);
  observer=new ResizeObserver(()=>{const w=layer.clientWidth,h=layer.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();});observer.observe(layer);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,start=performance.now(),duration=reduced?650:3800;
  const from=new T.Vector3(-2.15,1.7,2.2),to=new T.Vector3(-1.2,1.35,1.6),lookFrom=new T.Vector3(.1,1,-1),lookTo=new T.Vector3(0,.85,.3);
  function tick(now){if(ended)return;const t=Math.min(1,(now-start)/duration),s=t*t*(3-2*t);camera.position.lerpVectors(from,to,reduced?1:s);camera.lookAt(new T.Vector3().lerpVectors(lookFrom,lookTo,reduced?1:s));renderer.render(scene,camera);layer.style.setProperty('--entry-progress',String(t));if(t<1)raf=requestAnimationFrame(tick);else finish();}raf=requestAnimationFrame(tick);
 }catch(e){console.warn('Scene entrance unavailable',e);finish();}
 return ()=>{ended=true;dispose();layer.remove();};
}
