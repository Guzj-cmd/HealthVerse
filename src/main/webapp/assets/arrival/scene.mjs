import * as T from 'three';
import {makeStudy} from './study.mjs?v=laptop2';

const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(t,a,b){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
// Paint each bank once, then move the layers in camera space at different depths.
export function cloudTexture(seed){
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=384;
  const ctx=canvas.getContext('2d');
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  function puff(x,y,r,light){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    const c=light?'255,254,244':'189,222,255';
    for(const [at,opacity] of [[0,.93],[.48,.84],[.73,.47],[1,0]])g.addColorStop(at,'rgba('+c+','+opacity+')');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  const piles=[];
  for(let i=0;i<18;i++){
    const x=92+random()*584,r=45+Math.sin((x-92)/584*Math.PI)*random()*77;
    piles.push([x,258-r*.61+random()*30,r]);
  }
  for(const [x,y,r] of piles){
    puff(x,y+15,r*1.23,false);puff(x-r*.16,y-r*.31,r*1.06,true);
    for(let k=0;k<45;k++){
      const a=random()*Math.PI*2,d=random()*r*.87;
      puff(x+d*Math.cos(a),y+d*Math.sin(a),r*(.12+random()*.29),Math.sin(a)<.35);
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}

function paperPlane(parent){
  const plane=new T.Group(); parent.add(plane);
  for(const s of [-1,1]){
    const tip=[0,0,-.83],crease=[s*.095,.06,.59];
    for(const [edge,color] of [[[s*.79,.23,.42],0xfffdf3],[[0,-.17,.59],0xa8d3ff]]){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute([...tip,...crease,...edge],3));
      geo.computeVertexNormals();
      plane.add(new T.Mesh(geo,new T.MeshStandardMaterial({color,side:T.DoubleSide})));
    }
  }
  return plane;
}

export function createFlight(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.1,140);
  scene.add(cam);
  const rig={};
  const pose=makeStudy(scene,rig);
  const panel=rig.display,center=new T.Vector3(),normal=new T.Vector3();
  const {width,height}=panel.geometry.parameters;
  // A lit screen and a small pulse mark remain attached to the lid during the orbit.
  const boot=document.createElement('canvas');
  boot.width=768;boot.height=510;
  const ctx=boot.getContext('2d'),sky=ctx.createLinearGradient(0,0,768,510);
  sky.addColorStop(0,'#f4fcff');sky.addColorStop(1,'#a3dcff');
  ctx.fillStyle=sky;ctx.fillRect(0,0,768,510);
  ctx.lineWidth=9;ctx.strokeStyle='#2279ed';ctx.lineCap=ctx.lineJoin='round';
  ctx.stroke(new Path2D('M286 260H351L364 234L381 293L400 211L416 260H479'));
  panel.material.color.set(0xffffff);
  panel.material.map=new T.CanvasTexture(boot);
  panel.material.map.colorSpace=T.SRGBColorSpace;
  scene.add(new T.HemisphereLight(0xfffaff,0xafd4ff,1.69));
  const sun=new T.DirectionalLight(0xffedd3,2.27);
  sun.position.set(-5,9,3);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:.2,far:24});
  sun.shadow.normalBias=.012;sun.shadow.bias=-.00037;
  const edge=new T.DirectionalLight(0xfff6e8,2.12);
  edge.position.set(4,4,-5);
  scene.add(sun,edge);
  const maps=[19,170,98].map(cloudTexture);
  function cloud(i){
    const puff=new T.Sprite(new T.SpriteMaterial({map:maps[i%maps.length],transparent:true,depthWrite:false}));
    cam.add(puff);return puff;
  }
  const banks=[
    [-.51,.16,.96,0],[-.37,-.29,.94,1],[-.13,-.48,1.21,2],[.41,-.38,1.19,1],[.57,.13,.65,2],
    [.0,.49,.5,0],[-.54,.55,.68,1],[.21,-.32,.57,0],[.36,.42,.37,1]
  ].map(([x,y,size,k])=>({x,y,size,puff:cloud(k)}));
  const mist=Array.from({length:9},(_,i)=>cloud(i));
  const plane=paperPlane(cam);
  const view=new T.Vector3(),ahead=new T.Vector3();
  const tangent=Math.tan(cam.fov*Math.PI/360);
  let w,h;
  function sprite(puff,x,y,span,dist){
    const height=2*tangent*dist;
    puff.position.set(x*height*cam.aspect,y*height,-dist);
    puff.scale.set(span*height,span*height*.5,1);
  }
  function draw(t,now,exit,px,py,focus=0){
    if(w!==canvas.clientWidth||h!==canvas.clientHeight){
      w=canvas.clientWidth;h=canvas.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio,window.healthVerseDesktop ? Math.min(1.5,Math.sqrt(1900000/(w*h))) : 1.65));renderer.setSize(w,h,false);
      cam.aspect=w/h;cam.updateProjectionMatrix();
    }
    const portrait=w<=h;
    const approach=1-Math.pow(1-clamp(t/3.85),3);
    const settle=smooth(t,3.85,6.03);
    const adjust=smooth(t,2.67,4.21);
    pose(now,adjust,smooth(t,4.25,5.75)*(1-smooth(focus,0,.38)));
    let yaw=.56*(1-approach)-.21*approach-.43*settle+.049*px*settle;
    let pitch=.61-.45*approach+.141*settle+.026*py;
    const aspect=cam.aspect;
    let distance=29*(1-approach)+Math.max(7.64,7/aspect)*(1-settle)
      +Math.max(portrait?14.6:10.9,(portrait?12.4:19.7)/aspect)*settle-3.6*exit;
    const shift=portrait?0:-.208*settle*(1-exit)*distance*2*tangent*aspect;
    const targetY=1.49-1.34*(1-approach)+settle*(-.24+(portrait?.195*distance*2*tangent:0));
    view.set(shift*Math.cos(yaw),targetY,-shift*Math.sin(yaw));
    let zoom=1,bounds;
    if(focus>0){
      // Follow the actual lid, circling past the books before sliding between the boy and screen.
      panel.getWorldPosition(center);
      panel.getWorldDirection(normal);
      const dolly=smooth(focus,0,1);
      const orbit=smooth(focus,.09,.98);
      view.lerp(center,smooth(focus,0,.69));
      yaw=T.MathUtils.lerp(yaw,Math.atan2(normal.x,normal.z),orbit);
      pitch=T.MathUtils.lerp(pitch,Math.asin(normal.y),orbit)+.16*Math.sin(Math.PI*orbit);
      const endDistance=.91;
      // Start farther away on portrait screens, but pass the face at the same distance.
      distance=T.MathUtils.lerp(distance,10.9,smooth(focus,0,.64));
      distance*=Math.pow(endDistance/distance,dolly);
      // On narrow devices pass through the bezel so the form stays legible.
      const fill=w<760||h<560||aspect<1.2;
      const panelH=fill?1.04*Math.max(h,w*height/width):Math.min(h*.82,w*.60);
      zoom=T.MathUtils.lerp(1,panelH/h*2*tangent*endDistance/height,smooth(focus,.52,1));
      if(focus===1)bounds=fill?{width:w,height:h}:{width:panelH*width/height,height:panelH};
    }
    if(cam.zoom!==zoom){cam.zoom=zoom;cam.updateProjectionMatrix()}
    cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(distance).add(view);
    cam.lookAt(view);
    cam.rotateZ(.064*Math.sin(approach*Math.PI));
    for(const [i,{x,y,size,puff}] of banks.entries()){
      sprite(puff,x+.016*Math.sin(i+now*.11)+px*.007,y+.25*(1-approach),size*Math.max(1,aspect*.78),70+i);
      puff.material.opacity=i>4?.65:1;
    }
    for(let i=0;i<mist.length;i++){
      const puff=mist[i],u=clamp((t-.052*i)/1.96);
      const x=(i%2?1:-1)*(.067+i*.033+u*u*1.45);
      puff.visible=u<1;
      sprite(puff,x,Math.sin(i*4)*.23+.18*u,(1.45+u*.92)*Math.max(1,aspect*.8),3+i*.32);
      puff.material.opacity=1-smooth(u,.44,.95);
    }
    const f=clamp(t/2.54);
    plane.visible=f<1;
    if(plane.visible){
      const path=(u,p)=>p.set((-.42+.46*Math.sin(u*4.25)-1.6*u**4)*Math.min(1,aspect),-.24+.47*Math.sin(u*5.3)+1.48*u**4,-2.82-3.06*u);
      path(f,plane.position);
      plane.lookAt(path(f+.01,ahead).applyMatrix4(cam.matrixWorld));
      plane.rotateY(Math.PI);plane.rotateZ(-.28+.71*Math.sin(f*5));
      plane.scale.setScalar(.53*Math.min(1,aspect*1.4));
    }
    renderer.render(scene,cam);
    return bounds;
  }
  return draw;
}
