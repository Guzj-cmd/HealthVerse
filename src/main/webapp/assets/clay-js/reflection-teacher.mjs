import * as THREE from 'three';

// Both the flat preview and the shallow relief use the approved coach portrait.
// Keep the UVs intact so the expression is consistent at every viewing angle.
const portraitURL = new URL('../images/reflection-coach.png', import.meta.url).href;
const page = document.querySelector('[data-screen="body"]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = new THREE.TextureLoader();
let started = false;

function ellipse(x, y, cx, cy, rx, ry) {
  const d = ((x-cx)/rx)**2 + ((y-cy)/ry)**2;
  return d < 1 ? (1-d)**2 : 0;
}

async function attach(host) {
  const img = host.querySelector('img');
  if (!img) return;
  host.setAttribute('aria-label', '姿势指导老师');
  img.src = portraitURL;
  img.style.objectFit = 'cover';
  img.style.objectPosition = 'center';
  // In reduced-motion mode the original lit portrait is already the final view.
  if (reduced.matches) return;

  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  let texture;
  try { texture = await portrait.loadAsync(portraitURL); }
  catch (err) { renderer.dispose(); throw err; }
  texture.colorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,10);
  camera.position.z=3;
  const geom=new THREE.PlaneGeometry(2,2,46,46);
  const pos=geom.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), y=pos.getY(i);
    pos.setZ(i,.16*ellipse(x,y,.03,.23,.67,.85)+.07*ellipse(x,y,.12,.15,.18,.26)
      +.065*ellipse(x,y,0,-.65,1.15,.52));
  }
  geom.computeVertexNormals();
  const material=new THREE.MeshBasicMaterial({map:texture});
  const face=new THREE.Mesh(geom,material);
  face.scale.setScalar(1.04);
  scene.add(face);
  const canvas=renderer.domElement;
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block';
  canvas.setAttribute('aria-hidden','true');
  let targetX=0,targetY=0,last=0,vis=false,connected=true;
  let wasSpeaking=false;
  function draw(time) {
    if(time-last<33 || !vis || document.hidden || !connected || reduced.matches)return;
    last=time;
    const speaking=host.dataset.speaking==='true';
    const yaw=targetX*.046;
    const pitch=-targetY*.024+(speaking?.009*Math.sin(time*.0041):0);
    const breath=speaking?.004*Math.sin(time*.003):0;
    if(!speaking && !wasSpeaking && Math.abs(face.rotation.y-yaw)<.0001 && Math.abs(face.rotation.x-pitch)<.0001 && Math.abs(face.position.y)<.0001)return;
    wasSpeaking=speaking;
    face.rotation.y=THREE.MathUtils.lerp(face.rotation.y,yaw,.24);
    face.rotation.x=THREE.MathUtils.lerp(face.rotation.x,pitch,.24);
    face.position.y=THREE.MathUtils.lerp(face.position.y,breath,.25);
    renderer.render(scene,camera);
  }
  function sync(){
    const w=host.clientWidth,h=host.clientHeight;
    vis=w>0 && h>0 && !document.hidden && page.classList.contains('active');
    canvas.style.display=reduced.matches ? 'none' : 'block';
    renderer.setAnimationLoop(vis && !reduced.matches ? draw : null);
    if(!vis || reduced.matches)return;
    const aspect=w/h;
    camera.left=-Math.min(1,aspect);camera.right=-camera.left;
    camera.top=Math.min(1,1/aspect);camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    renderer.render(scene,camera);
  }
  host.append(canvas);
  const resize=new ResizeObserver(sync);
  resize.observe(host);
  const pageChanges=new MutationObserver(sync);
  pageChanges.observe(page,{attributes:true,attributeFilter:['class']});
  function point(e){
    const rect=host.getBoundingClientRect();
    targetX=THREE.MathUtils.clamp(2*(e.clientX-rect.left)/rect.width-1,-1,1);
    targetY=THREE.MathUtils.clamp(2*(e.clientY-rect.top)/rect.height-1,-1,1);
  }
  host.addEventListener('pointermove',point);
  host.addEventListener('pointerleave',()=>{targetX=0;targetY=0;});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  canvas.addEventListener('webglcontextlost',()=>{canvas.remove();renderer.setAnimationLoop(null);});
  window.addEventListener('pagehide',event=>{
    if(event.persisted)return;
    connected=false;
    resize.disconnect();pageChanges.disconnect();
    document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);
    renderer.setAnimationLoop(null);
    renderer.dispose();material.dispose();geom.dispose();texture.dispose();
  });
  sync();
}

function detect(){
  const host=page?.querySelector('[data-reflection-teacher]');
  if(!host || started || !host.clientWidth || !page.classList.contains('active'))return;
  started=true;
  observer.disconnect();
  attach(host).catch(()=>{ /* The same portrait remains underneath the canvas. */ });
}
const observer=new MutationObserver(detect);
if(page){
  observer.observe(page,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class']});
  detect();
}
