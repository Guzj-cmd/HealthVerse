import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {installContextRoom} from './context-scenes.mjs?v=reference3';
import {createFairyCharacter} from './fairy-character.mjs?v=reference3';
import {loadEntranceStudent} from './entrance-student.mjs';
import {placeEntranceDialogue} from './entrance-dialogue.mjs';
const V=(...a)=>new T.Vector3(...a),smooth=t=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
const modes={
 studio:{name:'坐姿练习',title:'这次，试着让身体轻松一点',text:'先观察本关的问题，再调整身体或家具。每一步都会得到反馈；想好以后再开始。',action:'开始练习'},
 judgment:{name:'判断挑战',title:'变成今天的姿势观察员',text:'先看身体，再看周围的支撑。进入后可以换个角度观察，找到线索再作答。',action:'开始观察'},
 demonstration:{name:'标准动作示范',title:'跟着小伴，把一个动作看明白',text:'你可以选择读书、写字或使用电脑。关键动作会停下来讲解，准备好了再继续。',action:'进入动作课堂'},
 firstperson:{name:'第一人称体验',title:'从座位上看桌面',text:'先看看书本和屏幕的位置，再按任务提示调整坐姿或移动物品。',action:'进入我的视角'}
};
export function playRoomEntrance(host,kind,context,onDone=()=>{}){
 const mode=modes[kind]||modes.studio,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const greetings={
  bedroom:'我刚放下书包，正要开始写作业。来看看我的书桌吧。',
  library:'我刚借到一本想看的书。过来，我们一起看看这个阅读角。',
  classroom:'这节课轮到我用电脑了。来我这边，看看我准备得怎么样。'
 };
 const invitations={
  studio:'轮到你帮我了。看看我坐下后的姿势，试着调一处身体或家具，再看看有什么变化。',
  judgment:'一会儿我摆出一个姿势。你可以绕到侧面，找出线索后再选答案。',
  demonstration:'你想看我读书、写字，还是打字？选一个，我慢慢做给你看。',
  firstperson:'下一步，坐到我的位置上来。用我的视角看看桌面，再试着挪动身体和物品。'
 };
 const chapters=[
  {start:0,end:8,title:context.name,speaker:'同学',text:greetings[context.id],tag:'走进空间'},
  {start:8,end:16,title:'看看我伸手的地方',speaker:'同学',text:'书和键盘都在这里。我想让常用的东西靠近一些，伸手时肩膀也能放松。',tag:'安顿桌面'},
  {start:16,end:24,title:'先看看他的座位',speaker:'小伴',text:'顺着他手指的方向看。等他坐下，我们一起留意脚下有没有支撑，桌边够不够近。',tag:'发现关系'},
  {start:24,end:32,title:mode.title,speaker:'同学',text:invitations[kind],tag:'轮到你了'}
 ];
 const layer=document.createElement('section');layer.className='context-cinema room-journey';layer.tabIndex=-1;layer.setAttribute('aria-label',mode.name+' · 情境导入');
 layer.innerHTML='<header class="journey-header"><span>'+mode.name+'<small>'+context.name+'</small></span><button type="button" data-journey="skip">跳过导入 →</button></header><div class="journey-heading"><span class="journey-kicker"></span><h2></h2></div><div class="journey-world" aria-label="连续三维情境动画"><span class="journey-focus" hidden></span></div><div class="journey-narration"><p></p><div class="journey-chapters" aria-label="导入章节">'+chapters.map((c,i)=>'<button type="button" data-room-chapter="'+i+'">'+String(i+1).padStart(2,'0')+' '+c.tag+'</button>').join('')+'</div><input type="range" min="0" max="32" step=".05" value="0" aria-label="情境导入进度"></div><footer class="journey-footer"><button type="button" data-journey="previous">← 上一段</button><div><button type="button" data-journey="replay">↺ 重播</button><button type="button" data-journey="pause">Ⅱ 暂停</button><output>0:00 / 0:32</output></div><button type="button" data-journey="next">跟我继续 →</button></footer>';
 host.append(layer);layer.focus({preventScroll:true});document.documentElement.dataset.roomIntro='true';window.dispatchEvent(new CustomEvent('hv-room-intro',{detail:{active:true}}));
 const $=s=>layer.querySelector(s),world=$('.journey-world'),range=$('input'),cue=$('.journey-focus');
 const dialogue=$('.journey-narration p'),placeDialogue=placeEntranceDialogue(world,dialogue);
 const nameplate=document.createElement('strong'),words=document.createElement('span');
 nameplate.style.display='block';nameplate.style.marginBottom='3px';
 let renderer,room,observer,raf=0,disposeTimer=0,ended=false,time=0,last=0,playing=!reduced,stage=-1,pointer={x:0,y:0},elapsed=0;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.05,30);
 const C={paper:0xf5ecea,stage:0xede5e8,desk:0xc2aed4,leg:0xc2aed4,ink:0x738cc4,lilac:0xdcd4ec,blue:0xd3dceb,rose:0xb0a9ae};
 scene.background=new T.Color(C.stage);scene.fog=new T.Fog(C.stage,6,14);
 let student,loadingStudent=true,lastPoseTime=-1;
 function cleanup(){cancelAnimationFrame(raf);clearTimeout(disposeTimer);observer?.disconnect();document.removeEventListener('visibilitychange',visibility);student?.dispose();student=null;room?.dispose();scene.traverse(n=>{n.geometry?.dispose();if(n.material)for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();});renderer?.dispose();}
 function releaseIntro(){delete document.documentElement.dataset.roomIntro;window.dispatchEvent(new CustomEvent('hv-room-intro',{detail:{active:false}}));}
 function finish(){if(ended)return;ended=true;releaseIntro();layer.classList.add('context-cinema-leaving');cleanup();onDone();disposeTimer=setTimeout(()=>layer.remove(),450);}
 function visibility(){last=0;}document.addEventListener('visibilitychange',visibility);
 function setPlaying(on){playing=on&&time<32;$('[data-journey=pause]').textContent=playing?'Ⅱ 暂停':'▶ 播放';}
 function seek(t){time=T.MathUtils.clamp(t,0,32);stage=-1;last=0;if(time===32)setPlaying(false);updateUI();render();}
 layer.addEventListener('click',e=>{
  e.stopPropagation();
  const chapter=e.target.closest('[data-room-chapter]');if(chapter){seek(chapters[Number(chapter.dataset.roomChapter)].start);return;}
  switch(e.target.closest('[data-journey]')?.dataset.journey){
   case 'skip':finish();break;
   case 'pause':if(time===32)seek(0);setPlaying(!playing);break;
   case 'replay':seek(0);setPlaying(!reduced);break;
   case 'previous':seek(chapters[Math.max(0,stage-1)].start);break;
   case 'next':if(stage===3)finish();else seek(chapters[stage+1].start);break;
  }
 });
 range.addEventListener('input',()=>{setPlaying(false);seek(Number(range.value));});
 layer.addEventListener('keydown',e=>{if(e.target.matches('input,button'))return;if(e.code==='Space'){e.preventDefault();if(time===32)seek(0);setPlaying(!playing);}});
 world.addEventListener('pointermove',e=>{const r=world.getBoundingClientRect();pointer={x:(e.clientX-r.left)/r.width-.5,y:(e.clientY-r.top)/r.height-.5};});
 world.addEventListener('pointerleave',()=>{pointer={x:0,y:0};});
 function updateUI(){
  const i=Math.min(3,Math.floor(time/8)),c=chapters[i];
  if(stage!==i){stage=i;$('.journey-kicker').textContent='我的学习旅程 · '+(i+1)+' / 4';$('.journey-heading h2').textContent=c.title;nameplate.textContent=c.speaker;words.textContent=c.text;dialogue.replaceChildren(nameplate,words);for(const b of layer.querySelectorAll('[data-room-chapter]'))b.setAttribute('aria-current',String(Number(b.dataset.roomChapter)===i));}
  $('[data-journey=previous]').disabled=i===0;
  $('[data-journey=next]').textContent=time>=32?mode.action+' →':i===3?'准备好了 →':'跟我继续 →';
  range.value=time;$('output').textContent='0:'+String(Math.floor(time)).padStart(2,'0')+' / 0:32';
  layer.dataset.chapter=String(i);layer.dataset.time=time.toFixed(2);layer.dataset.playing=String(playing);layer.dataset.ready=time>=32?'true':'false';
 }
 let fairy,book,chair,keyboard,marker,screen,card,desk;
 function box(parent,x,y,z,w,h,d,color){const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(w,h,d)*.22),new T.MeshStandardMaterial({color,roughness:.9,metalness:0}));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
 function build(){
  room=installContextRoom(scene,{kind});
  scene.add(new T.HemisphereLight(0xffffff,0xc2aed4,1.15));
  const sun=new T.DirectionalLight(0xfbf3f1,2.1);sun.position.set(-2.8,5,2);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4});sun.shadow.bias=-.0005;sun.shadow.radius=4;scene.add(sun);
  const fill=new T.DirectionalLight(0xd3dceb,.65);fill.position.set(3,2,-2);scene.add(fill);
  desk=box(scene,0,.74,.56,1.05,.065,.72,C.desk);for(const x of [-.45,.45])for(const z of [.28,.84])box(scene,x,.35,z,.045,.7,.045,C.leg);
  chair=new T.Group();scene.add(chair);box(chair,0,.43,0,.45,.07,.43,C.rose);box(chair,0,.68,-.22,.43,.43,.055,C.lilac);for(const x of [-.18,.18])for(const z of [-.18,.18])box(chair,x,.2,z,.04,.4,.04,C.leg);
  screen=new T.Group();scene.add(screen);screen.position.set(0,.78,.79);box(screen,0,.18,0,.4,.25,.03,C.ink);box(screen,0,.18,-.019,.36,.21,.008,C.paper);box(screen,0,.055,0,.025,.11,.025,C.leg);box(screen,0,0,0,.16,.015,.1,C.lilac);
  keyboard=new T.Group();scene.add(keyboard);box(keyboard,0,0,0,.34,.018,.14,C.lilac);for(let i=0;i<10;i++)for(let j=0;j<3;j++)box(keyboard,-.15+i*.032,.013,-.05+j*.035,.025,.009,.025,C.paper);
  book=new T.Group();scene.add(book);box(book,0,0,0,.22,.025,.27,C.rose);box(book,0,.016,0,.20,.011,.25,C.paper);for(let i=0;i<5;i++)box(book,0,.022,-.08+i*.035,.14,.002,.002,C.leg);
  const cup=new T.Mesh(new T.CylinderGeometry(.041,.035,.10,24),new T.MeshStandardMaterial({color:C.blue,roughness:.8}));cup.position.set(.38,.82,.78);cup.castShadow=true;scene.add(cup);
  const arc=new T.Mesh(new T.TorusGeometry(.039,.008,8,20,Math.PI),new T.MeshStandardMaterial({color:C.blue}));arc.rotation.z=-Math.PI/2;arc.position.set(.42,.83,.78);scene.add(arc);
  fairy=createFairyCharacter();fairy.group.scale.setScalar(2.5);scene.add(fairy.group);
  marker=new T.Mesh(new T.RingGeometry(.16,.174,64),new T.MeshBasicMaterial({color:C.ink,transparent:true,opacity:.6,side:T.DoubleSide,depthWrite:false}));marker.rotation.x=-Math.PI/2;scene.add(marker);
  card=new T.Mesh(new RoundedBoxGeometry(.16,.025,.13,3,.008),new T.MeshStandardMaterial({color:C.paper}));card.position.set(.30,.79,.37);scene.add(card);
 }
 const eyes=[V(.26,1.30,2.45),V(.55,1.40,2.18),V(1.65,1.56,1.42),V(2.06,1.42,.52),V(.14,1.32,2.35)];
 const aims=[V(-.50,.91,.08),V(-.45,.90,.20),V(-.32,.82,.24),V(-.38,.84,.10),V(-.48,.95,.10)];
 const guide=[V(.30,1.32,.36),V(.32,1.24,.36),V(.32,1.12,.5),V(.22,1.10,-.10),V(.28,1.20,.36)];
 function render(){
  if(!renderer||ended)return;
  const i=Math.min(3,Math.floor(time/8)),s=smooth((time-i*8)/8);
  camera.position.lerpVectors(eyes[i],eyes[i+1],s);
  const aim=new T.Vector3().lerpVectors(aims[i],aims[i+1],s);
  if(camera.aspect<1)camera.position.sub(aim).multiplyScalar(Math.min(1.7,1/Math.max(.5,camera.aspect))).add(aim);
  if(student && time!==lastPoseTime){student.pose(time);lastPoseTime=time;}
  if(!reduced){camera.position.x+=pointer.x*.10;camera.position.y-=pointer.y*.045;}camera.lookAt(aim);camera.updateMatrixWorld();
  const settle=smooth((time-9)/5);
  book.position.set(T.MathUtils.lerp(-.30,-.27,settle),.79,.51);book.rotation.y=T.MathUtils.lerp(-.45,0,settle);
  keyboard.position.set(T.MathUtils.lerp(.08,0,settle),.784,T.MathUtils.lerp(.38,.46,settle));keyboard.rotation.y=T.MathUtils.lerp(.13,0,settle);
  chair.position.z=T.MathUtils.lerp(-.25,0,smooth((time-17)/5));
  fairy.group.position.lerpVectors(guide[i],guide[i+1],s);if(!reduced&&playing)fairy.group.position.y+=Math.sin(elapsed*2.5)*.018;
  fairy.group.quaternion.copy(camera.quaternion);fairy.shell.rotation.y=!reduced&&time<2?smooth(time/2)*Math.PI*2:0;fairy.ring.rotation.z=reduced?0:time*.35;
  marker.visible=i===1||i===2;marker.position.set(i===1?0:0,i===1?.80:.015,i===1?.46:-.03);marker.scale.setScalar(i===1?1.25:1.9);
  const target=i===1?V(0,.80,.46):i===2?V(0,.45,chair.position.z):null;
  cue.hidden=!target;
  if(target){cue.textContent=i===1?'书本与键盘':'座位支撑';const p=target.project(camera);cue.style.left=T.MathUtils.clamp((p.x+1)*world.clientWidth/2,60,Math.max(60,world.clientWidth-60))+'px';cue.style.top=T.MathUtils.clamp((1-p.y)*world.clientHeight/2-8,35,Math.max(35,world.clientHeight-12))+'px';}
  scene.updateMatrixWorld();
  const pixels=v=>{const p=v.project(camera);return [(p.x+1)*world.clientWidth/2,(1-p.y)*world.clientHeight/2];};
  const fairyMouth=pixels(fairy.shell.localToWorld(fairy.mouth.clone()));
  const mouth=student?pixels(student.point('LMouthCorner').lerp(student.point('RMouthCorner'),.5)):null;
  const avoid=[[fairyMouth[0],fairyMouth[1]-12,78,55,4]];
  if(mouth){
   avoid.push([...mouth,30,40,6]);
   for(const hand of ['LHand','RHand'])avoid.push([...pixels(student.point(hand)),20,19,3]);
  }
  if(target){
   avoid.push([...pixels(i===1?keyboard.position.clone():V(0,.45,chair.position.z)),45,28,3]);
   avoid.push([cue.offsetLeft,cue.offsetTop-cue.offsetHeight/2,cue.offsetWidth/2,cue.offsetHeight/2,5]);
  }
  const speaker=chapters[i].speaker;
  placeDialogue(speaker==='小伴'?fairyMouth:mouth,avoid,speaker);
  renderer.render(scene,camera);
 }
 try{
  renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;world.prepend(renderer.domElement);build();
  observer=new ResizeObserver(()=>{if(world.clientWidth&&world.clientHeight){renderer.setSize(world.clientWidth,world.clientHeight,false);camera.aspect=world.clientWidth/world.clientHeight;camera.updateProjectionMatrix();render();}});observer.observe(world);
  setPlaying(!reduced);updateUI();
  layer.dataset.student='loading';
  dialogue.textContent='同学正在准备出场…';
  loadEntranceStudent().then(actor=>{
   if(ended){actor.dispose();return;}
   student=actor;scene.add(actor.model);layer.dataset.student='ready';
   stage=-1;updateUI();render();
  }).catch(error=>{
   if(ended)return;
   layer.dataset.student='unavailable';stage=-1;updateUI();
   console.warn('学生未载入，继续显示情境字幕',error);
  }).finally(()=>{loadingStudent=false;last=0;});
  function tick(now){if(ended)return;const dt=last?Math.max(0,(now-last)/1000):0;last=now;if(!document.hidden&&playing&&!loadingStudent){elapsed+=dt;time=Math.min(32,time+dt);if(time===32)setPlaying(false);}updateUI();render();raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
 }catch(e){console.warn('Scene entrance unavailable',e);finish();}
 return ()=>{ended=true;releaseIntro();cleanup();layer.remove();};
}

