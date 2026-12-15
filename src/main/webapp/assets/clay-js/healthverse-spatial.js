import {createReferenceTreeBorder} from './reference-trees.mjs?v=local27';
import * as THREE from 'three';
import {cloudTexture} from '../arrival/scene.mjs?v=sky2';
const $ = s => document.querySelector(s);

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const host = $('#spatialWorld');
let renderer;
try { renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, powerPreference:'low-power'}); }
catch { host.remove(); document.body.classList.add('spatial-unavailable'); }
if (renderer) initialize();

function initialize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  // Keep WebGL local to the garden, including on high-DPI browsers.
  function sizeGarden(){
    const width=Math.min(innerWidth,370);
    const height=Math.min(innerHeight,Math.ceil(innerHeight*.62+100));
    renderer.setSize(width,height);
    Object.assign(renderer.domElement.style,{position:'absolute',left:'0',bottom:'0'});
  }
  sizeGarden();
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = .85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  host.append(renderer.domElement);
  // Each cloud texture is static. Let the compositor drift the banks over the sky.
  const textures=[19,170,98].map(cloudTexture);
  const drifts=[[-.45,.36,.51],[.23,.42,.62],[.53,.2,.56],[-.43,-.29,.76],[.43,-.38,.99],[.03,-.49,.79]]
    .map(([x,y,size],i)=>{
    const image=textures[i%3].image;
    const cloud=document.createElement('canvas');
    cloud.width=image.width; cloud.height=image.height;
    cloud.getContext('2d').drawImage(image,0,0);
    Object.assign(cloud.style,{position:'absolute',left:(.5+x-size/2)*100+'%',
      top:(.5-y)*100+'%',width:size*100+'%',height:'auto',opacity:'.75'});
    host.insertBefore(cloud,renderer.domElement);
    const frames=Array.from({length:61},(_,j)=>({
      transform:'translate('+2.6*Math.sin(j*Math.PI/30+i)+'vw,-50%)'
    }));
    return cloud.animate(frames,{duration:2000*Math.PI/.13,iterations:Infinity});
  });
  host.style.overflow='hidden';
  const treeBorder=createReferenceTreeBorder(invalidate);
  // Straight connectors with a single aligned arrowhead, replacing hand-drawn paths.
  document.querySelectorAll('.method-flow-arrow').forEach((svg,i)=>{
    svg.innerHTML=`<defs><marker id="spatialArrow${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="#738cc4" stroke-width="1.6"/></marker></defs><path d="M12 36H130" fill="none" stroke="#738cc4" stroke-width="2" marker-end="url(#spatialArrow${i})"/>`;
  });
  document.body.classList.add('spatial-ready');
  let paused=false;
  const motionButton=document.createElement('button');motionButton.type='button';motionButton.className='quiet-btn';motionButton.textContent='暂停空间动效';motionButton.setAttribute('aria-pressed','false');$('.chrome-actions').prepend(motionButton);
  motionButton.addEventListener('click',()=>{paused=!paused;motionButton.textContent=paused?'开启空间动效':'暂停空间动效';motionButton.setAttribute('aria-pressed',String(paused));});
  const sceneViewer=document.querySelector('#denseScene');
  let pending=0;
  function invalidate(){
    if(!pending&&!document.hidden)pending=requestAnimationFrame(frame);
  }
  function syncMotion(){
    const active=!document.hidden&&!sceneViewer?.open&&!paused&&!reduced.matches;
    for(const drift of drifts)active?drift.play():drift.pause();
    invalidate();
  }
  window.addEventListener('resize',()=>{sizeGarden();invalidate()});
  motionButton.addEventListener('click',syncMotion);
  reduced.addEventListener('change',syncMotion);
  document.addEventListener('visibilitychange',syncMotion);
  if(sceneViewer)new MutationObserver(syncMotion).observe(sceneViewer,{attributes:true,attributeFilter:['open']});
  renderer.domElement.addEventListener('webglcontextrestored',()=>{document.body.classList.add('spatial-ready');invalidate()});
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();document.body.classList.remove('spatial-ready');});
  function frame(ms){
    pending=0;
    if(document.hidden||sceneViewer?.open||renderer.getContext().isContextLost())return;
    const motion=!paused&&!reduced.matches;
    renderer.clear();
    const visible=treeBorder.render(renderer,innerWidth,innerHeight,ms,motion);
    if(motion&&visible)invalidate();
  }
  syncMotion();
  window.addEventListener('pagehide',e=>{if(e.persisted)return;treeBorder.dispose();renderer.dispose();textures.forEach(t=>t.dispose());});
}
