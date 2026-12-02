import {lessons} from './demo-lessons.mjs';
import {createLessonVoice} from './demo-voice.mjs';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {installContextRoom,makeFinishTexture} from './context-scenes.mjs?v=scenes91';
import {createActivityProps} from './learning-activities.mjs?v=single92';
import {createFairyCharacter} from './fairy-character.mjs?v=reference3';
import {loadEntranceStudent} from './entrance-student.mjs';
import {placeEntranceDialogue} from './entrance-dialogue.mjs?v=speech90';
const V=(...a)=>new T.Vector3(...a),smooth=t=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
const modes={
 studio:{name:'坐姿练习',title:'这次，试着让身体轻松一点',text:'先观察本关的问题，再调整身体或家具。每一步都会得到反馈；想好以后再开始。',action:'开始练习'},
 judgment:{name:'判断挑战',title:'变成今天的姿势观察员',text:'先看身体，再看周围的支撑。进入后可以换个角度观察，找到线索再作答。',action:'开始观察'},
 demonstration:{name:'标准动作示范',title:'跟着小伴，把一个动作看明白',text:'选择当前活动，观察身体与周围物品的位置。点开讲解节点，可以停下来细看。',action:'进入动作课堂'},
 firstperson:{name:'第一人称体验',title:'从座位上看桌面',text:'先看看书本和屏幕的位置，再按任务提示调整坐姿或移动物品。',action:'进入我的视角'}
};
export function playRoomEntrance(host,kind,context,onDone=()=>{}){
 const mode=modes[kind]||modes.studio,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const moments={
  writing:{focus:'桌沿与前臂',goal:'留出写完一行的空间',invite:'我写到行末时，还能让前臂轻轻搭在桌沿吗？一起从握笔这一侧看看。',point:V(.10,.78,.26)},
  reading:{focus:'书架的倾角',goal:'找到看得清的页角',invite:'如果小字落在书页下方，我想先换一换书的倾角，再试着读一行。',point:V(0,.84,.51)},
  computer:{focus:'屏幕的上沿',goal:'从键盘看向屏幕',invite:'我要边打字边看屏幕。你能看看我读到小字时，头有没有一直往前凑吗？',point:V(0,1.08,.79)},
  phone:{focus:'手肘下的桌面',goal:'让手臂有个落点',invite:'看消息时，我想让手机在看得清的地方，也让胳膊有地方休息。试试看支架放哪里顺手。',point:V(.14,.78,.31)},
  classroom:{focus:'座位与黑板',goal:'从座位找讲台',invite:'请从我的座位看向黑板。如果旁边挡住了视线，看看我得朝哪一侧转身。',point:V(0,1.42,1.87)},
  eating:{focus:'餐勺的握柄',goal:'试试取食的距离',invite:'饭碗离我有多远才方便？我想看看舀一口饭时，胳膊需不需要一直伸出去。',point:V(-.04,.83,.48)},
  chat:{focus:'朋友的方向',goal:'面对面说一句话',invite:'朋友坐在另一边。帮我看看朝哪里坐，聊天时不用一直扭着腰。',point:V(.27,1.12,1.03)},
  rest:{focus:'椅背的接触面',goal:'靠一会儿再换个姿势',invite:'这回我想歇一会儿。先看看靠背和脚下能不能承托身体，再决定什么时候站起来。',point:V(0,.67,-.22)}
 };
 const moment=moments[context.id];
 const chapters=[
  {start:0,end:8,title:context.name,speaker:'同学',text:context.story,tag:'走进空间'},
  {start:8,end:16,title:context.items,speaker:'同学',text:context.details,tag:'观察活动'},
  {start:16,end:24,title:moment.focus,speaker:'小伴',text:context.recommended,tag:'观察支撑'},
  {start:24,end:32,title:moment.goal,speaker:'同学',text:moment.invite,tag:'轮到你了'}
 ];
 if(kind==='demonstration'){
   const [,title,text]=lessons[context.id][0];
   chapters[0]={...chapters[0],speaker:'小伴',title:context.name+' · '+title,text};
 }
 const layer=document.createElement('section');layer.className='context-cinema room-journey';layer.tabIndex=-1;layer.setAttribute('aria-label',mode.name+' · 情境导入');
 layer.innerHTML='<header class="journey-header"><span>'+mode.name+'<small>'+context.name+'</small></span><button type="button" data-journey="skip">跳过导入 →</button></header><div class="journey-heading"><span class="journey-kicker"></span><h2></h2></div><div class="journey-world" aria-label="连续三维情境动画"><span class="journey-focus" hidden></span></div><div class="journey-narration"><p></p><div class="journey-chapters" aria-label="导入章节">'+chapters.map((c,i)=>'<button type="button" data-room-chapter="'+i+'">'+String(i+1).padStart(2,'0')+' '+c.tag+'</button>').join('')+'</div><input type="range" min="0" max="32" step=".05" value="0" aria-label="情境导入进度"></div><footer class="journey-footer"><button type="button" data-journey="previous">← 上一段</button><div><button type="button" data-journey="replay">↺ 重播</button><button type="button" data-journey="pause">Ⅱ 暂停</button><output>0:00 / 0:32</output></div><button type="button" data-journey="next">跟我继续 →</button></footer>';
 host.append(layer);layer.focus({preventScroll:true});document.documentElement.dataset.roomIntro='true';window.dispatchEvent(new CustomEvent('hv-room-intro',{detail:{active:true}}));
 const $=s=>layer.querySelector(s),world=$('.journey-world'),range=$('input'),cue=$('.journey-focus');
 const dialogue=$('.journey-narration p'),placeDialogue=placeEntranceDialogue(world,dialogue);
 const nameplate=document.createElement('strong'),words=document.createElement('span');
 nameplate.style.display='block';nameplate.style.marginBottom='3px';
 // Reserve the longest line of this conversation so changing speaker does
 // not push the panel away from an edge when a longer reply wraps.
 dialogue.style.display='grid';
 const speech=document.createElement('span');speech.style.gridArea='1 / 1';speech.append(nameplate,words);dialogue.append(speech);
 for(const chapter of chapters){
  const measure=speech.cloneNode(true);
  measure.setAttribute('aria-hidden','true');measure.style.opacity='0';
  measure.firstElementChild.textContent=chapter.speaker;measure.lastElementChild.textContent=chapter.text;
  dialogue.append(measure);
 }
 let previewVoice;
 if(kind==='demonstration'){
   const sound=document.createElement('button');
   sound.type='button';layer.querySelector('.journey-header').insertBefore(sound,layer.querySelector('[data-journey=skip]'));
   previewVoice=createLessonVoice(sound);
 }
 function syncPreview(){
   if(!previewVoice)return;
   if(!document.hidden && !ended && !loadingStudent && stage===0){
     previewVoice.select(context.id,0,time);
     if(playing)previewVoice.play();
   }else previewVoice.clear();
 }
 let renderer,room,observer,raf=0,disposeTimer=0,ended=false,time=0,last=0,playing=!reduced,stage=-1,pointer={x:0,y:0},elapsed=0;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.05,30);
 const C={paper:0xf5ecea,stage:0xede5e8,desk:0xc2aed4,leg:0xc2aed4,ink:0x738cc4,lilac:0xdcd4ec,blue:0xd3dceb,rose:0xb0a9ae};
 scene.background=new T.Color(C.stage);scene.fog=new T.Fog(C.stage,6,14);
 let student,loadingStudent=true,lastPoseTime=-1;
 const surfaceMaps=[];
 function cleanup(){previewVoice?.clear();cancelAnimationFrame(raf);clearTimeout(disposeTimer);observer?.disconnect();document.removeEventListener('visibilitychange',visibility);student?.dispose();student=null;room?.dispose();surfaceMaps.forEach(texture=>texture.dispose());scene.traverse(n=>{n.geometry?.dispose();if(n.material)for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();});renderer?.dispose();renderer?.forceContextLoss();}
 function releaseIntro(){delete document.documentElement.dataset.roomIntro;window.dispatchEvent(new CustomEvent('hv-room-intro',{detail:{active:false}}));}
 function finish(){if(ended)return;ended=true;releaseIntro();layer.classList.add('context-cinema-leaving');cleanup();onDone();disposeTimer=setTimeout(()=>layer.remove(),450);}
 function visibility(){last=0;syncPreview();}document.addEventListener('visibilitychange',visibility);
 function setPlaying(on){playing=on&&time<32;syncPreview();$('[data-journey=pause]').textContent=playing?'Ⅱ 暂停':'▶ 播放';}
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
  if(stage!==i){stage=i;syncPreview();$('.journey-kicker').textContent='我的学习旅程 · '+(i+1)+' / 4';$('.journey-heading h2').textContent=c.title;nameplate.textContent=c.speaker;words.textContent=c.text;for(const b of layer.querySelectorAll('[data-room-chapter]'))b.setAttribute('aria-current',String(Number(b.dataset.roomChapter)===i));}
  $('[data-journey=previous]').disabled=i===0;
  $('[data-journey=next]').textContent=time>=32?mode.action+' →':i===3?'准备好了 →':'跟我继续 →';
  range.value=time;$('output').textContent='0:'+String(Math.floor(time)).padStart(2,'0')+' / 0:32';
  layer.dataset.chapter=String(i);layer.dataset.time=time.toFixed(2);layer.dataset.playing=String(playing);layer.dataset.ready=time>=32?'true':'false';
 }
 let fairy,book,chair,keyboard,marker,screen,props;
 function box(parent,x,y,z,w,h,d,color){const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(w,h,d)*.22),new T.MeshStandardMaterial({color,roughness:.9,metalness:0}));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
 function build(){
  room=installContextRoom(scene,{kind,entrance:true});
  scene.add(new T.HemisphereLight(0xfff9f2,0xd4c6cf,1.38));
  const sun=new T.DirectionalLight(0xffefe1,2.12);sun.position.set(-3.4,4.8,2.8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4});sun.shadow.bias=-.00035;sun.shadow.normalBias=.005;sun.shadow.intensity=.58;scene.add(sun);
  const fill=new T.DirectionalLight(0xe8e6fa,.74);fill.position.set(3.3,2.9,-2.5);scene.add(fill);
  const lounge=context.room==='lounge';
  const deskX=lounge?.85:0, width=lounge?.42:1.05, depth=lounge?.40:.72;
  const desk=box(scene,deskX,.74,.56,width,.065,depth,context.room==='dining'?0xd7c4b8:C.desk);
  desk.material.roughness=.50;
  if(context.room==='dining'||lounge){desk.material.map=makeFinishTexture();surfaceMaps.push(desk.material.map);}
  for(const dx of [-1,1])for(const dz of [-1,1])box(scene,deskX+dx*(width/2-.045),.329,.56+dz*(depth/2-.045),.045,.757,.045,C.leg);
  chair=new T.Group();scene.add(chair);
  const cloth=makeFinishTexture(true);surfaceMaps.push(cloth);
  const seat=box(chair,0,.43,0,.45,.07,.43,C.rose),back=box(chair,0,.68,-.22,.43,.43,.055,C.lilac);
  seat.material.map=back.material.map=cloth;
  for(const x of [-.18,.18])for(const z of [-.18,.18])box(chair,x,.175,z,.04,.45,.04,C.leg);
  if(context.id==='computer'){
  screen=new T.Group();scene.add(screen);screen.position.set(0,.78,.79);box(screen,0,.18,0,.4,.25,.03,C.ink);box(screen,0,.18,-.019,.36,.21,.008,C.paper);box(screen,0,.055,0,.025,.11,.025,C.leg);box(screen,0,0,0,.16,.015,.1,C.lilac);
  keyboard=new T.Group();scene.add(keyboard);box(keyboard,0,0,0,.34,.018,.14,C.lilac);for(let i=0;i<10;i++)for(let j=0;j<3;j++)box(keyboard,-.15+i*.032,.013,-.05+j*.035,.025,.009,.025,C.paper);
  }
  if(['writing','reading','classroom'].includes(context.id)){
  book=new T.Group();scene.add(book);box(book,0,0,0,.22,.025,.27,C.rose);box(book,0,.016,0,.20,.011,.25,C.paper);for(let i=0;i<5;i++)box(book,0,.022,-.08+i*.035,.14,.002,.002,C.leg);
  if(context.id==='reading'){
    book.rotation.x=-.40;
    box(scene,0,.807,.57,.19,.067,.034,C.lilac);
  }else{
    const pencil=box(book,.14,.006,-.005,.012,.012,.15,0x71656c);pencil.rotation.y=-.24;
  }
  }
  const surface=new T.Group();surface.position.y=.774;scene.add(surface);
  fairy=createFairyCharacter();fairy.group.scale.setScalar(2.5);scene.add(fairy.group);
  props=createActivityProps(T,surface,scene,fairy.group);props.show(context.id,.49);
  if(context.id==='eating'||lounge){
    const cupX=lounge?deskX:.32,cupZ=lounge?.54:.65;
    const cup=new T.Mesh(new T.CylinderGeometry(.041,.035,.10,24),new T.MeshStandardMaterial({color:C.blue,roughness:.8}));cup.position.set(cupX,.823,cupZ);cup.castShadow=true;scene.add(cup);
    const arc=new T.Mesh(new T.TorusGeometry(.039,.008,8,20,Math.PI),new T.MeshStandardMaterial({color:C.blue}));arc.rotation.z=-Math.PI/2;arc.position.set(cupX+.04,.83,cupZ);scene.add(arc);
  }
  marker=new T.Mesh(new T.RingGeometry(.16,.174,64),new T.MeshBasicMaterial({color:C.ink,transparent:true,opacity:.6,side:T.DoubleSide,depthWrite:false}));marker.rotation.x=-Math.PI/2;scene.add(marker);
 }
 const eyes=[V(.26,1.30,2.29),V(.55,1.40,2.18),V(1.65,1.56,1.42),V(2.06,1.42,.52),V(.14,1.32,2.29)];
 const aims=[V(-.50,.91,.08),V(-.45,.90,.20),V(-.32,.82,.24),V(-.38,.84,.10),V(-.48,.95,.10)];
 const guide=[V(.30,1.32,.36),V(.32,1.24,.36),V(.32,1.12,.5),V(.22,1.10,-.10),V(.28,1.20,.36)];
 function render(){
  if(!renderer||ended)return;
  const i=Math.min(3,Math.floor(time/8)),s=smooth((time-i*8)/8);
  camera.position.lerpVectors(eyes[i],eyes[i+1],s);
  const aim=new T.Vector3().lerpVectors(aims[i],aims[i+1],s);
  if(student && time!==lastPoseTime){student.pose(time);lastPoseTime=time;}
  if(!reduced){camera.position.x+=pointer.x*.10;camera.position.y-=pointer.y*.045;}camera.lookAt(aim);camera.updateMatrixWorld();
  const settle=smooth((time-9)/5);
  if(book){
    book.position.set(context.id==='reading'?0:T.MathUtils.lerp(-.19,0,settle),context.id==='reading'?.843:.787,.51);
    book.rotation.y=context.id==='reading'?0:T.MathUtils.lerp(-.3,0,settle);
  }
  if(keyboard){keyboard.position.set(T.MathUtils.lerp(.08,0,settle),.784,T.MathUtils.lerp(.38,.46,settle));keyboard.rotation.y=T.MathUtils.lerp(.13,0,settle);}
  chair.position.z=T.MathUtils.lerp(-.25,0,smooth((time-17)/5));
  fairy.group.position.lerpVectors(guide[i],guide[i+1],s);if(!reduced&&playing)fairy.group.position.y+=Math.sin(elapsed*2.5)*.018;
  fairy.group.quaternion.copy(camera.quaternion);fairy.shell.rotation.y=!reduced&&time<2?smooth(time/2)*Math.PI*2:0;fairy.ring.rotation.z=reduced?0:time*.35;
  const targets={phone:props.phone,eating:props.meal,classroom:props.board,chat:props.partner,computer:keyboard,writing:book,reading:book};
  const seatFocus=V(0,.55,chair.position.z);
  const target=i===1?(targets[context.id]?.getWorldPosition(V())||seatFocus):i===2?moment.point.clone():null;
  marker.visible=(i===1||i===2)&&['writing','reading','phone','eating'].includes(context.id);
  if(target){marker.position.copy(target);marker.position.y=.80;marker.scale.setScalar(i===2?.78:1.25);}
  cue.hidden=!target;
  if(target){cue.textContent=i===1?context.items:moment.focus;const p=target.clone().project(camera);cue.style.left=T.MathUtils.clamp((p.x+1)*world.clientWidth/2,60,Math.max(60,world.clientWidth-60))+'px';cue.style.top=T.MathUtils.clamp((1-p.y)*world.clientHeight/2-34,35,Math.max(35,world.clientHeight-12))+'px';}
  scene.updateMatrixWorld();
  const pixels=v=>{const p=v.project(camera);return [(p.x+1)*world.clientWidth/2,(1-p.y)*world.clientHeight/2];};
  const fairyMouth=pixels(fairy.shell.localToWorld(fairy.mouth.clone()));
  const mouth=student?pixels(student.point('LMouthCorner').lerp(student.point('RMouthCorner'),.5)):null;
  const speaker=chapters[i].speaker;
  placeDialogue(speaker==='小伴'?fairyMouth:mouth);
  renderer.render(scene,camera);
 }
 try{
  renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;world.prepend(renderer.domElement);build();
  observer=new ResizeObserver(()=>{if(world.clientWidth&&world.clientHeight){renderer.setSize(world.clientWidth,world.clientHeight,false);camera.aspect=world.clientWidth/world.clientHeight;
   // Keep the camera inside the room; widen the lens for a portrait viewport.
   camera.zoom=T.MathUtils.clamp(camera.aspect,.59,1);
   camera.updateProjectionMatrix();render();}});observer.observe(world);
  setPlaying(!reduced);updateUI();
  layer.dataset.student='loading';
  nameplate.textContent='';words.textContent='同学正在准备出场…';
  loadEntranceStudent().then(actor=>{
   if(ended){actor.dispose();return;}
   student=actor;scene.add(actor.model);layer.dataset.student='ready';
   stage=-1;updateUI();render();
  }).catch(error=>{
   if(ended)return;
   layer.dataset.student='unavailable';stage=-1;updateUI();
   console.warn('学生未载入，继续显示情境字幕',error);
  }).finally(()=>{loadingStudent=false;last=0;syncPreview();});
  function tick(now){if(ended)return;const dt=last?Math.max(0,(now-last)/1000):0;last=now;if(!document.hidden&&playing&&!loadingStudent){elapsed+=dt;time=Math.min(32,time+dt);if(time===32)setPlaying(false);}updateUI();render();raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
 }catch(e){console.warn('Scene entrance unavailable',e);finish();}
 return ()=>{ended=true;releaseIntro();cleanup();layer.remove();};
}

