import {surface,stroke,pin,callout,blue,orange} from './pose-markers.mjs';
import * as T from 'three';
import {makeStudy} from './arrival/study.mjs?v=story7';

import {scenes,references,stories,cuts} from './pose-lessons.mjs?v=posture2';

function createActor(scene){
  const rig={};
  const pose=makeStudy(scene,rig);
  const {island,desk,pc,pot,lamp,body,head,back,pad,arms,group,box,ball,drum,segment}=rig;
  // Set the feet under the standing hips and flex the shins over the same planted ankles.
  for(const piece of rig.feet)piece.position.x+=.244;
  const white=0xfffdf3,blue=0x346ad5,gold=0xffb232,coral=0xff7553;
  const props={};
  function prop(name,x,y,z=0){return props[name]=group(island,x,y,z);}
  function book(parent){
    box(parent,blue,0,.017,0,.81,.034,1.16,.017);
    for(const s of [-1,1]){
      box(parent,white,0,.054,s*.28,.78,.061,.548,.025);
      for(let i=0;i<6;i++)box(parent,0xa4cdef,-.262+i*.10,.086,s*.28,.012,.003,.427,.001);
    }
  }
  const paper=prop('writing',-.242,1.62);
  book(paper);
  const pen=group(paper);
  drum(pen,blue,0,.21,0,.028,.028,.33);
  drum(pen,0x713f25,0,.024,0,.028,.003,.048);
  drum(pen,coral,0,.39,0,.028,.028,.034);
  pen.rotation.z=-.45;pen.rotation.x=.32;
  const ink=[0,1].map(row=>{
    const points=Array.from({length:161},(_,j)=>new T.Vector3(
      -.112+.115*row+.021*Math.sin(j*.37),.089,-.112+.23*j/160));
    const line=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x215dbc}));
    paper.add(line);return line;
  });
  const reading=prop('reading',-.31,1.62);
  const stand=group(reading);
  stand.rotation.z=-.82;
  book(stand);
  const brace=box(reading,0xe49253,-.16,.201,0,.074,.426,.8);brace.rotation.z=-.315;
  const mobile=prop('phone',.233,2.067);
  mobile.rotation.z=.26;
  box(mobile,0x22365d,0,0,0,.063,.561,.33,.031);
  box(mobile,0x8beaff,.033,0,0,.005,.496,.286,.002);
  box(mobile,blue,-.034,.192,.086,.026,.108,.106,.013);
  ball(mobile,0x153058,-.051,.192,.084,.027);
  const board=prop('classroom',-2.21,1.62,-.18);
  for(const s of [-1,1])box(board,0xe49452,0,-.798,s*.921,.13,1.65,.074);
  box(board,0x2f997d,0,.822,0,.094,1.126,1.83,.046);
  for(const s of [-1,1]){
    box(board,0xf0ab5c,0,.822+s*.56,0,.13,.073,1.91);
    box(board,0xf0ab5c,0,.71,s*.921,.13,1.42,.074);
  }
  for(let j=0;j<3;j++)box(board,white,.052,1.09-j*.189,.292,.013,.027,.83-.11*j);
  for(let j=0;j<3;j++)box(board,[gold,0x8fe5ff,coral][j],.052,.674+j*.09,-.312-.16*j,.013,.21+j*.18,.106);
  const monitor=prop('monitor',-1.21,1.62);
  box(monitor,blue,0,.037,0,.413,.074,.71);
  box(monitor,blue,0,.195,0,.093,.31,.16);
  box(monitor,0x254274,0,.577,0,.093,.693,1.32);
  box(monitor,0xa4dbff,.05,.577,0,.012,.62,1.24);
  for(let i=0;i<3;i++)box(monitor,white,.06,.731-i*.137,0,.008,.053,.79);
  box(monitor,blue,1,.042,-.113,.426,.084,1.076);
  for(let i=0;i<4;i++)box(monitor,white,.863+i*.09,.091,-.113,.07,.016,1,.006);
  const mouse=ball(monitor,0x4a96ef,1,.061,.63,.173,.068,.11);
  const holder=prop('holder',-.52,1.62);
  drum(holder,blue,0,.032,0,.257,.264,.064);
  box(holder,blue,-.06,.32,0,.058,.574,.09);
  box(holder,0x7cc5fb,0,.522,0,.22,.04,.325);
  const paperGuide=prop('guide',-.555,1.62,-.955);
  box(paperGuide,white,0,.026,0,.696,.052,.43);
  for(let i=0;i<5;i++)box(paperGuide,0x75add9,-.23+.104*i,.056,0,.014,.008,.32);
  let alternate=false;
  const chairX=rig.chair.position.x;
  const seat=group(rig.chair);
  seat.add(...rig.furniture);
  const V=T.Vector3;
  function arm({s,upper,lower,wrist},x,y,z,ex,ey,ez,tilt=0){
    const shoulder=new V(-.065,.837,s*.404).applyQuaternion(body.quaternion).add(body.position);
    const elbow=new V(ex-chairX,ey,s*ez);
    wrist.position.set(x-chairX,y,s*z);
    wrist.rotation.set(0,0,tilt);
    segment(upper,shoulder,elbow.clone(),.74,.265);
    segment(lower,elbow,wrist.position.clone(),.84,.17);
  }
  let activity;
  function select(id,second){
    alternate=second;
    activity=id;
    for(const [key,item] of Object.entries(props))item.visible=key===id;
    desk.visible=id!=='rest';
    for(const a of arms)a.thumb.position.y=.019;
    lamp.visible=id==='computer'&&!second;
    pot.visible=false;
    pc.visible=lamp.visible;
    monitor.visible=id==='computer'&&second;
    paper.visible=id==='writing'||(id==='classroom'&&second);
    paperGuide.visible=id==='writing'&&second;
    brace.visible=!second;
    holder.visible=id==='phone'&&second;
    for(const item of desk.children)if(item.userData.studyBook)item.visible=false;
  }
  function draw(t){
    const id=activity,second=alternate;
    const ramp=(a,b)=>T.MathUtils.smoothstep(t,a,b);
    const interval=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
    const mix=T.MathUtils.lerp;
    const sat=ramp(2.5,4.48),reach=interval(5,7.22,22.37,24.44);
    const pickup=interval(7.5,10.3,21,22.36);
    const lift=second?ramp(7.5,10.36):pickup;
    const notes=id==='classroom'&&second,writing=id==='writing'||notes;
    const armSide=id==='writing'&&second?1:-1;
    const wave=Math.sin(t*1.75);
    pose(t,1,0);
    // Rotate the femurs about the knees. Ankles and soles stay in contact with the floor.
    const knee=-.801+.224*(1-sat);
    const thighAngle=(1-sat)*1.533;
    const hipX=knee+.767*Math.cos(thighAngle),rise=.767*Math.sin(thighAngle);
    body.position.set(hipX,1.153+rise,0);
    for(const shin of rig.shins){
      const dx=knee+.582;
      shin.position.x=(knee-.582)/2;
      shin.rotation.z=-Math.atan2(dx,.787);
      shin.scale.y=(.297+Math.hypot(.787,dx))/1.084;
    }
    for(const thigh of rig.thighs){
      thigh.position.set((hipX+knee)/2,1.157+rise/2,thigh.position.z);
      thigh.rotation.z=thighAngle;
    }
    seat.position.x=.281*(1-ramp(2.5,4.18));
    const spread=id==='rest'&&second?interval(7.48,10.5,17.52,20.6):0;
    const recline=id==='rest'&&!second ? .281*interval(7.7,12,17.6,20.97):0;
    const record=notes?interval(10.36,11.36,13.75,14.67)+interval(17.11,18.02,20.8,21.62):0;
    const onPaper=notes?record:pickup;
    const lean=writing ? .032+.078*onPaper:id==='reading' ? .056:id==='rest'&&second ? .1-.09*spread:.031;
    // Let the torso settle with the task while elbows and wrists keep their own targets.
    const settle=id==='computer' ? (second ? .085*interval(12,15,17.45,19.6) : .068*interval(5.2,6.9,9,11))
      :id==='phone' ? .08*reach*(1-lift)
      :id==='reading' ? .06*reach*(1-pickup)
      :id==='writing' ? -.035*interval(14.3,15.9,18,19.3) : 0;
    body.rotation.set(0,0,.128*Math.sin(Math.PI*sat)+(lean+settle)*sat-recline+.005*wave);
    if(id==='computer'&&!second)pc.position.x-=.14*(1-ramp(5,7.45));
    for(const part of [back,pad]){
      part.rotation.z=-.107-recline;
      part.position.x=(part===back ? .514:.409)+(part.position.y-1.153)*recline;
    }
    let yaw=0,pitch=.12;
    if(id==='computer'){
      pitch=second ? .032+.172*ramp(10.5,14):.251-.091*ramp(17.5,19.3);
      mouse.position.x=1+.056*wave*interval(14,15,17,18);
    }
    const turning=ramp(5.7,7.37);
    const nextLine=ramp(17.7,18.44);
    const stroke=interval(second&&!notes?13.7:10.5,second&&!notes?14.12:10.87,17.25,17.62)+interval(18.45,18.83,20.65,21);
    const mark=notes?record:stroke;
    const penLift=interval(7.5,9,20.9,22);
    if(writing){
      pitch=.066+(notes ? .338*record:.325*interval(5,6.85,21.7,24));
      yaw=second&&!notes?-.316*(interval(10.46,11.56,13.43,14.19)+interval(17.4,17.86,18.2,18.67)):0;
      paper.rotation.y=-armSide*.231*turning;
      paper.position.x=-.334;
      const first=ramp(second&&!notes?13.78:10.53,notes?13.75:17.43);
      const last=ramp(18.49,20.68);
      const phase=first-nextLine+last;
      for(const [index,line] of ink.entries()){
        line.position.z=armSide*.15;
        line.geometry.setDrawRange(0,Math.floor(161*(index?last:first)));
      }
      pen.position.set(-.112+.115*nextLine+.021*Math.sin(160*.37*phase)*mark,
        .115+penLift*(.053-.079*mark),armSide*.15+.23*phase-.112);
      pen.rotation.set(mix(-armSide*1.57,armSide*.32,penLift),0,-.45*penLift,'ZXY');
    }
    if(id==='reading'){
      const tilt=second ? .976*pickup:.59+.233*pickup;
      stand.rotation.z=-tilt;
      stand.position.set(second ? .146*pickup:0,.405*Math.sin(tilt)+(second ? .102*pickup:0),0);
      brace.rotation.z=-.35;
      brace.position.y=.119+.082*pickup;
      brace.scale.y=.64+.36*pickup;
      pitch=.424-.169*pickup+.118*interval(17.5,19.6,21,22)-.32*ramp(21.6,24);
      yaw=.139*interval(10.5,11.72,13.8,15)-.139*interval(14,15,19,21);
    }
    if(id==='phone'){
      const input=interval(10.5,11,17.29,17.5);
      const height=.55+.256*lift;
      holder.position.x=-.292;
      holder.children[1].scale.y=.507+.493*lift;
      holder.children[1].position.y=.174+.146*lift;
      holder.children[2].position.y=height-.279;
      mobile.position.set(second?-.292:-.137+.178*lift,second?1.62+height:1.655+.541*lift,0);
      mobile.rotation.z=second ? .114:1.57-1.31*lift;
      pitch=second ? .37-.27*lift:.486-.217*lift;
      for(const a of arms)a.thumb.position.y=.019+.044*Math.sin(6*t+a.s)*input*Number(!second);
    }
    if(id==='classroom'&&!notes){
      pitch=.35-.383*ramp(4.95,7.36)+.163*interval(14,15.5,17.5,19);
      yaw=.242*interval(7.5,9.3,10.45,11.76)-.242*interval(10.6,12.48,14.14,15.39);
    }
    const intro=1-ramp(0,2.4);
    head.rotation.y=-1.57+yaw+(id==='writing'&&!second?-.45:.45)*intro;
    head.rotation.x=mix(.029,pitch,ramp(0,2.44))*(1-ramp(22.7,24.5))+.022*wave;
    if(id==='rest')head.rotation.x=.06+.068*recline;
    if(id==='computer')head.rotation.x-=.11*ramp(20.8,23.4);
    if(id==='writing')head.rotation.x-=.07*interval(17.35,18.7,20,21.7);
    const nib=pen.position.clone().applyQuaternion(paper.quaternion).add(paper.position);
    for(const a of arms){
      const {s}=a;
      // Lift before moving forward so forearms clear the leading edge of the desk.
      const extend=writing&&s===-armSide?interval(4.52,5.87,22.67,24.48):reach;
      const liftArc=Math.sin(Math.PI*extend);
      function reachTo(x,y,z,ex,ey,ez,tilt=0){
        arm(a,mix(.606,x,extend*extend),mix(1.462,y,extend)+.322*liftArc,mix(.285,z,extend),
          mix(.93,ex,extend),mix(1.536,ey,extend)+.176*liftArc,mix(.473,ez,extend),mix(.128,tilt,extend));
      }
      if(t<4.5){
        const lower=ramp(2.57,4.36);
        arm(a,mix(chairX+hipX-.032,.606,lower),mix(1.045+rise,1.462,lower),
          mix(.578,.285,ramp(3.82,4.49)),mix(chairX+hipX+.02,.93,lower),mix(1.566+rise,1.536,lower),.485,mix(1.43,.128,lower));
      }else if(writing){
        const grip=penLift;
        if(s===armSide)reachTo(nib.x+.157+.056*grip,nib.y+.093+.037*grip,s*nib.z+.049,.561,1.769,.519);
        else reachTo(-.047+.046*turning,1.794,.383,.598,1.758,.48);
      }else if(id==='computer'){
        const key=interval(7.53,8.2,second?13.4:17.35,second?14:17.7);
        if(second&&s===1)reachTo(mouse.position.x-1.065,1.826,.63,.635,1.766,.544);
        else reachTo(-.041+key*.048*Math.sin(t*3+s),1.805+.01*key*Math.sin(t*8+s),second ? .21:.274,.63,1.763,.465);
      }else if(id==='reading'){
        if(second)reachTo(-.073+.119*pickup,1.79+.181*pickup,.59,.598,1.772,.539,-.48*pickup);
        else reachTo(.092,1.79+.052*pickup,.593,.664,1.759,.5,-.27);
      }else if(id==='phone'){
        if(second){
          const support=interval(5,7.4,10.49,12.31);
          reachTo(.046-.19*support,1.752+(.187+.256*lift)*support,.369-.174*support,.577,1.768,.473,.22-.61*support);
        }else reachTo(mobile.position.x+.156,mobile.position.y+.074-.158*lift,.203,.173,1.754,.42,-.58*lift);
      }else if(id==='classroom'){
        reachTo(.047,1.753,.32,.702,1.754,.476,.22);
      }else if(second){
        const open=interval(5,7.44,21,24);
        arm(a,.55+.314*open+.122*spread,1.46-.213*open,.286+.337*open+.716*spread,
          .868+.18*spread,1.552,.497+.395*spread,.12-.197*spread);
        a.wrist.rotation.y=s*1.3*spread;
      }else arm(a,.595+.116*recline,1.46,.286,.925+.3*recline,1.54,.477,.122);
    }
  }
  function targets(camera){
    const side=Math.sign(camera.position.z)||1;
    return {
      shoulder:[body,-.065,.837,.404*side],neck:[body,0,1.05,0],
      eye:[head,side*.192,-.028,.465],face:[head],chest:[body,0,.73,.22*side],
      waist:[body,0,.21,.24*side],seat:[rig.chair,0,1,.46*side],back:[pad,0,0,.4*side],
      feet:[rig.feet.at(-1)],arm:[arms[1].lower],other:[arms[0].lower],
      right:[arms[0].wrist,-.16],left:[arms[1].wrist,-.16],
      keys:[pc,-.08,.09],screen:alternate?[monitor,.06,.58]:[pc,-.51,.55],
      first:[monitor,.06,.73],mouse:[mouse],paper:[paper,0,.09],pen:[pen],guide:[paperGuide],
      book:[stand,0,.08],pageA:[stand,-.23,.08,.25],pageB:[stand,0,.08,-.25],end:[stand,.22,.08,-.25],
      phone:[mobile],holder:[holder,0,.46],desk:[desk,.98,1.62],
      board:[board,0,.88],top:[board,0,1.38],notes:[board,0,.92,.28],chart:[board,0,.81,-.47],bottom:[board,0,.26]
    };
  }
  return {select,draw,targets};
}

// One anchor per beat. A second anchor marks the other end of a visual relationship.
const guides={
  computer:['keys keys shoulder arm left arm eye:screen arm','screen screen:eye mouse first:eye eye:screen shoulder eye:screen neck'],
  writing:['paper chest:desk left shoulder eye:pen other shoulder neck','paper paper right left guide:eye shoulder eye:paper shoulder'],
  reading:['book book arm book pageA:eye shoulder end:eye neck','book feet left:right book book:eye neck arm left'],
  phone:['phone arm shoulder phone:eye left right neck arm','phone seat arm phone:eye shoulder phone:eye arm neck'],
  classroom:['board feet top:eye notes:eye chest bottom:eye shoulder:waist neck','board desk paper notes:eye eye:pen shoulder arm chest'],
  rest:['back seat arm back neck:chest back waist chest','seat feet back left:right chest arm:other arm left']
};
function annotate(canvas,actor,camera,id,task,step,title,layout){
  const layer=surface(canvas);
  if(!layer)return;
  const targets=actor.targets(camera);
  const project=key=>{
    if(!key)return;
    const [mesh,...coords]=targets[key];
    const p=mesh.localToWorld(new T.Vector3(...coords)).project(camera);
    if(Math.abs(p.z)>1||Math.abs(p.x)>1||Math.abs(p.y)>1)return;
    return [(p.x+1)*layer.w/2,(1-p.y)*layer.h/2];
  };
  const [key,to]=guides[id][task].split(' ')[step].split(':');
  const start=project(key),end=project(to),face=project('face');
  const guide=start?title:'';
  if(canvas.dataset.guide!==guide)canvas.dataset.guide=guide;
  if(!start)return;
  if(end){stroke(layer,[start,end],blue,2);pin(layer,end,blue,4);}
  if(['neck','shoulder','chest','waist','back'].includes(key)){
    const column=['neck','chest','waist'].map(project);
    stroke(layer,column,blue,2);
    for(const p of column)pin(layer,p,blue,3.5);
  }
  callout(layer,start,title,orange,[face&&[...face,layer.h*.15],end,project('chest'),project('left'),project('right')],layout);
}

export function createStudio(root,initial=0,resume=null){
  const find=id=>root.querySelector('#'+id);
  const viewport=find('poseViewport'),choices=find('poseChoices'),play=find('posePlay'),side=find('poseSide');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.1,50);
  const actor=createActor(scene);
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const native=!!window.healthVerseDesktop;
  let quality=native?1.5:1.8,slowFrames=0,samples=0;
  renderer.setPixelRatio(Math.min(devicePixelRatio,quality));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const light=new T.DirectionalLight(0xffefdc,2.18);
  light.position.set(-4,7,3);
  light.castShadow=true;
  const mapSize=native?768:1024;
  light.shadow.mapSize.set(mapSize,mapSize);
  Object.assign(light.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:16});
  light.shadow.normalBias=.016;
  const rim=new T.DirectionalLight(0xe0f5ff,1.73);
  rim.position.set(2,4,-4);
  scene.add(light,rim,new T.HemisphereLight(0xfffaf5,0xffe9df,1.79));
  const canvas=renderer.domElement;
  canvas.setAttribute('role','img');
  const overlay=document.createElement('canvas');
  overlay.style.pointerEvents='none';
  overlay.setAttribute('aria-hidden','true');
  viewport.replaceChildren(canvas,overlay);
  let guideLayout={},eligible=false;
  function startLesson(){
    eligible=true;
    window.dispatchEvent(new Event('hv-lesson-start'));
  }
  const variants=find("poseVariants");
  let task=0,active=0,isSide=false,time=0,frame=0,last=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let running=!reduced,step=-1,script=[];
  const seek=find('poseSeek'),caption=find('poseCaption'),list=find('poseTips'),duration=cuts.at(-1);
  seek.max=duration;
  function scrub(at){
    eligible=false;time=at;last=0;
    if(time>=duration)running=false;
    render();update();
  }
  function placeCamera(){
    const id=scenes[active][0];
    const entry=reduced?1:1-T.MathUtils.smoothstep(time,3.13,6.9);
    const target=new T.Vector3(id==='rest' ? .74:id==='classroom'?-.41:0,1.43+.36*entry,0);
    const distance=Math.max(7.27,9.35/camera.aspect)+(reduced?2.24:2.24*entry);
    const mainAngle=isSide?0:id==='classroom' ? .5:id==='rest'?-1.02:id==='writing'&&!task ? -Math.PI+.43 : -.424;
    const angle=mainAngle+(isSide||reduced?0:entry*(mainAngle>0 ? .23:mainAngle<-2 ? .35:-.31));
    camera.position.set(Math.sin(angle),isSide ? .024:.316,Math.cos(angle)).normalize().multiplyScalar(distance).add(target);
    // Start each task on its own object, then pull back before the student sits.
    if(!reduced&&!isSide){
      const reveal=1-T.MathUtils.smoothstep(time,.42,2.49);
      const focus={
        computer:task?[-1.2,2.15,0]:[-.44,1.86,0],
        writing:[-.33,1.69,0],reading:[-.29,1.87,0],
        phone:task?[-.29,2.12,0]:[-.13,1.64,0],classroom:[-2.21,2.46,-.18],
        rest:[1.32,1.28,0]
      }[id];
      target.lerp(new T.Vector3(...focus),reveal);
      const angle0=id==='classroom' ? .92:id==='rest'?-.48:mainAngle;
      const height=id==='classroom' ? .02:id==='rest' ? .33:.92;
      const from=new T.Vector3(Math.sin(angle0),height,Math.cos(angle0)).normalize()
        .multiplyScalar(id==='phone'?2.4:id==='writing'?3.5:4.55).add(new T.Vector3(...focus));
      camera.position.lerp(from,reveal);
    }
    camera.lookAt(target);
  }
  function render(){
    const i=cuts.slice(1).findIndex(end=>time<end);
    const next=i<0?script.length-1:i;
    if(step!==next){
      step=next;guideLayout={};
      Array.from(list.children).forEach((item,j)=>item.firstChild.setAttribute('aria-current',j===step?'step':'false'));
      caption.textContent=script[step][1];
    }

    placeCamera();
    actor.draw(time);
    renderer.render(scene,camera);
    annotate(overlay,actor,camera,scenes[active][0],task,step,script[step][0],guideLayout);
    seek.value=time;
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=viewport;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    render();
  }
  function tick(now){
    if(!last&&time===0&&!eligible)startLesson();
    // Keep the overlay sharp. Only reduce the 3D buffer after sustained missed frames.
    if(native&&last&&renderer.getPixelRatio()>1){
      if(now-last>24)slowFrames++;
      if(++samples===60){
        if(slowFrames>=12){
          quality=Math.max(1,quality-.25);
          renderer.setPixelRatio(Math.min(devicePixelRatio,quality));
        }
        samples=slowFrames=0;
      }
    }
    if(last)time=Math.min(duration,time+Math.min(.5,(now-last)/1000));
    last=now;
    render();
    if(time>=duration){
      if(eligible)window.dispatchEvent(new Event('hv-lesson-finish'));
      eligible=false;running=false;update();return;
    }
    frame=requestAnimationFrame(tick);
  }
  function update(){
    cancelAnimationFrame(frame);
    last=0;
    if(running&&!document.hidden)frame=requestAnimationFrame(tick);
    play.textContent=running?'暂停':time>=duration?'重播':time?'继续':'播放';
  }
  function select(i,variant=0){
    active=i;
    task=variant;
    const [id,name,examples]=scenes[i];
    const [label,refs]=examples[variant];
    Array.from(variants.children).forEach((btn,j)=>{
      btn.textContent=examples[j][0];
      btn.setAttribute('aria-pressed',String(j===task));
    });
    find('poseSources').replaceChildren(...refs.map(key=>{
      const [title,url]=references[key],link=document.createElement('a');
      link.textContent=title+' ↗';link.href=url;link.target='_blank';link.rel='noopener noreferrer';
      return link;
    }));
    Array.from(choices.children).forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)));
    find('poseName').textContent=name;
    canvas.setAttribute('aria-label',name+' · '+label+'的坐姿示范');
    script=stories[id][variant];
    step=-1;
    list.replaceChildren(...script.map(([title],j)=>{
      const li=document.createElement('li'),btn=document.createElement('button');
      btn.type='button';
      const number=document.createElement('b');
      number.textContent=String(j+1).padStart(2,'0');
      btn.append(number,title);
      btn.onclick=()=>scrub(running?cuts[j]+.03:(cuts[j]+cuts[j+1])/2);
      li.append(btn);
      return li;
    }));
    time=0;eligible=false;
    actor.select(id,task===1);
    render();
    update();
  }
  choices.replaceChildren(...scenes.map(([,name],i)=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=name;
    button.onclick=()=>select(i);
    return button;
  }));
  variants.replaceChildren(...[0,1].map(i=>{
    const button=document.createElement('button');
    button.type='button';button.onclick=()=>select(active,i);
    return button;
  }));
  seek.oninput=()=>scrub(Number(seek.value));
  play.onclick=()=>{if(time>=duration)time=0;running=!running;update();};
  find('poseReplay').onclick=()=>{running=true;select(active,task);};
  side.setAttribute('aria-pressed','false');
  side.onclick=()=>{
    isSide=!isSide;
    side.setAttribute('aria-pressed',String(isSide));
    render();
  };
  select(initial,resume?.variant??0);
  if(resume?.time>0&&resume.time<duration)scrub(resume.time);
  resize();
  const observer=new ResizeObserver(resize);
  observer.observe(viewport);
  document.addEventListener('visibilitychange',update);
  return {snapshot:()=>({scene:active,variant:task,time}),dispose(){
    document.removeEventListener('visibilitychange',update);
    observer.disconnect();
    cancelAnimationFrame(frame);
    choices.replaceChildren();variants.replaceChildren();
    viewport.replaceChildren();
    seek.oninput=null;list.replaceChildren();
    play.onclick=side.onclick=find('poseReplay').onclick=null;
    const resources=new Set();
    scene.traverse(item=>{if(item.isMesh||item.isLine){resources.add(item.geometry);resources.add(item.material);}});
    resources.forEach(item=>item.dispose());
    light.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }};
}