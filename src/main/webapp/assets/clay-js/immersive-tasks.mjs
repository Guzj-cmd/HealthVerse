import {createStudioFeedback} from './studio-feedback.mjs?v=reference3';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {activities,createActivityProps} from './learning-activities.mjs?v=scenes91';
export function installImmersiveTasks({page,host,canvas,scene,desk,monitor,stand:monitorStand,T,point,solids,draw,api,history,reference}){
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),$=id=>document.getElementById(id);
 const keyboard=solids.find(o=>o.id==='keyboard').mesh;
 const paper=new T.Mesh(new RoundedBoxGeometry(.30,.012,.20,2,.0018),new T.MeshStandardMaterial({color:0xf3e9db,roughness:.96}));
 paper.castShadow=paper.receiveShadow=true;desk.add(paper);paper.position.set(0,.009,.46);
 const cover=new T.Mesh(new RoundedBoxGeometry(.304,.003,.204,2,.001),new T.MeshStandardMaterial({color:0xa899ac,roughness:.84}));
 cover.position.y=-.007;cover.castShadow=cover.receiveShadow=true;paper.add(cover);
 const lines=new T.Group();paper.add(lines);for(let n=0;n<6;n++){const l=new T.Mesh(new T.BoxGeometry(.23,.001,.002),new T.MeshBasicMaterial({color:0xa4bfe5}));l.position.set(0,.007,-.07+n*.027);lines.add(l);}
 const standFinish=new T.MeshStandardMaterial({color:0xb4acbd,roughness:.55,metalness:.12});
 const stand=new T.Mesh(new RoundedBoxGeometry(.26,.012,.17,2,.004),standFinish);
 stand.castShadow=stand.receiveShadow=true;desk.add(stand);
 const frontLip=new T.Mesh(new RoundedBoxGeometry(.255,.027,.012,2,.003),standFinish);
 frontLip.position.set(0,.013,-.103);frontLip.castShadow=frontLip.receiveShadow=true;stand.add(frontLip);
 const supports=[-.10,.10].map(x=>{const m=new T.Mesh(new T.BoxGeometry(.012,1,.012),standFinish);m.castShadow=true;desk.add(m);m.userData.offset=x;return m;});
 const pen=new T.Mesh(new T.CylinderGeometry(.003,.004,.12,12),new T.MeshStandardMaterial({color:0x827784,roughness:.46}));
 pen.castShadow=pen.receiveShadow=true;desk.add(pen);
 const bookSolid={mesh:paper,id:'taskBook',label:'任务书本',group:'desk'};
 const definitions=activities;
 const props=createActivityProps(T,desk,scene);
 const deskParts=solids.filter(o=>o.group==='desk');
 const activeProp=()=>({writing:paper,reading:paper,phone:props.phone,eating:props.meal}[task]);
 const propNames={writing:'作业本',reading:'书本',phone:'手机支架',eating:'餐碗'};
 const referenceTask=()=>['writing','reading','computer'].includes(task);
 const quietCorner=()=>task==='chat'||task==='rest';
 const tableProps=new Set(['writing','reading','phone','eating']);
 const food=[];
 for(let i=0;i<3;i++){
   const serving=new T.Mesh(new T.SphereGeometry(.022,12,8),new T.MeshStandardMaterial({color:[0xdbb58a,0x9bad85,0xe5cc99][i]}));
   serving.scale.set(1,.55,1);serving.castShadow=serving.receiveShadow=true;
   serving.position.set(Math.cos(i*2.1)*.028,.060,Math.sin(i*2.1)*.026);
   props.meal.add(serving);food.push(serving);
 }
 const conversationDots=props.partner.children.filter(m=>m.geometry?.type==='SphereGeometry').slice(1);
 let task='computer',stage=0,done=false,actions=0,attempt=null,bookTilt=0,lastWarning='',pendingWarning=0,blocked='';
 const display=document.createElement('canvas');display.width=768;display.height=432;const ctx=display.getContext('2d'),texture=new T.CanvasTexture(display);texture.colorSpace=T.SRGBColorSpace;
 const screen=new T.Mesh(new T.PlaneGeometry(.45,.245),new T.MeshBasicMaterial({map:texture}));screen.position.z=-.018;screen.rotation.y=Math.PI;monitor.add(screen);
 const keyGeometry=new RoundedBoxGeometry(.025,.006,.022,2,.0018);
 const keyFinish=new T.MeshStandardMaterial({color:0xeee6df,roughness:.73});
 for(let row=0;row<4;row++)for(let col=0;col<11;col++){
   const key=new T.Mesh(keyGeometry,keyFinish);key.castShadow=key.receiveShadow=true;
   key.position.set(-.147+col*.029,.014,-.044+row*.027);keyboard.add(key);
 }
 function paintScreen(){ctx.fillStyle='#fbf3f1';ctx.fillRect(0,0,768,432);ctx.fillStyle='#5684bd';ctx.shadowColor='#75677466';ctx.shadowOffsetY=1;ctx.shadowBlur=1;ctx.font='34px "HV WenKai", KaiTi, serif';ctx.fillText('我的学习空间',48,68);ctx.font='25px "HV WenKai", KaiTi, serif';ctx.fillText('身体舒服，物品也放对位置',48,118);for(let i=0;i<actions;i++)ctx.fillText('今天完成了一行练习 ✓',48,190+i*55);texture.needsUpdate=true;}
 const panel=document.createElement('details');panel.className='immersive-task-panel';panel.open=true;
 panel.innerHTML='<summary>当前活动</summary><select aria-label="选择第一人称活动"></select><span class="immersive-task-progress"></span><p data-task-copy></p><div class="task-actions"><button type="button" data-task-check>完成当前动作</button><button type="button" data-task-reset>重新开始</button></div>';
 const activitySelect=panel.querySelector('select');
 for(const [id,activity] of Object.entries(definitions))activitySelect.add(new Option(activity.name,id));
 host.append(panel);
 const feedback=createStudioFeedback(page);const q=s=>panel.querySelector(s);
 const objective=document.createElement('section');objective.className='immersive-objective';objective.setAttribute('aria-label','当前任务目标');objective.innerHTML='<div role="status" aria-live="polite"><strong></strong><p></p></div><button type="button" data-objective-check>检查这一步</button>';host.querySelector('.immersive-hud').append(objective);
 objective.querySelector('button').onclick=()=>{if(done){panel.open=true;return;}perform();};
 function syncGoal(){
  const activity=definitions[task];
  const copy=done?'可在“当前活动”里选择另一项。':[activity.intro,activity.support,activity.action+'，已完成 '+actions+' / 3 '+activity.unit+'。'][stage];
  const title=activity.name+' · '+(done?'已完成':`第 ${stage+1} / 3 步`);
  const t=objective.querySelector('strong'),p=objective.querySelector('p');
  if(t.textContent!==title)t.textContent=title;
  if(p.textContent!==copy)p.textContent=copy;
  objective.querySelector('button').textContent=done?'选择下一项':stage===2?activity.action:referenceTask()?'检查这一步':'我已准备好';
 }
 function applyVisibility(){
   desk.visible=!quietCorner();
   for(const solid of deskParts){
     const enabled=desk.visible&&(!['keyboard','monitor'].includes(solid.id)||task==='computer');
     solid.enabled=enabled;solid.mesh.visible=enabled;
   }
   if(monitorStand)monitorStand.visible=task==='computer';
 }
 function syncObjects(){
   applyVisibility();
   paper.visible=task==='writing'||task==='reading';
   stand.visible=task==='reading';pen.visible=task==='writing';
   paper.rotation.x=task==='reading'?-T.MathUtils.degToRad(bookTilt):0;
   paper.position.y=(task==='reading'?.034:.009)+Math.sin(Math.abs(paper.rotation.x))*.10;
   stand.position.set(paper.position.x,.006,paper.position.z);
   for(const m of supports){const height=.034+Math.sin(T.MathUtils.degToRad(bookTilt))*.18;m.visible=task==='reading';m.scale.y=height;m.position.set(paper.position.x+m.userData.offset,height/2,paper.position.z+Math.cos(T.MathUtils.degToRad(bookTilt))*.08);}
   pen.position.copy(paper.position).add(V(-.12,.010,0));pen.rotation.set(Math.PI/2,0,.2);
   props.show(task,paper.position.z);props.phone.position.x=props.meal.position.x=paper.position.x;
   draw();
 }
 function worldTarget(side){return (task==='computer'?keyboard:paper).localToWorld(V(side==='L'?.085:-.085,task==='computer'?.06:.05,-.015));}
 // These tolerances belong to this scaled avatar and desk. They describe the
 // task's reachable workspace, not diagnostic cutoffs for a real student.
 function checks(){
  if(!referenceTask())return {workspace:true,body:true,hands:true,selfGuided:true};
  const m=api.metrics(), pelvis=point('Pelvis'), eye=point('LEye').lerp(point('REye'),.5);
  const forward=point('MNose').sub(point('Head')).normalize();
  const pitch=T.MathUtils.radToDeg(Math.atan2(-forward.y,Math.hypot(forward.x,forward.z)));
  const object=(task==='computer'?keyboard:paper).getWorldPosition(V());
  const viewTarget=task==='computer'?monitor.getWorldPosition(V()):object;
  const distance=eye.distanceTo(viewTarget);
  const flatDistance=Math.hypot(viewTarget.x-eye.x,viewTarget.z-eye.z);
  const targetPitch=T.MathUtils.radToDeg(Math.atan2(eye.y-viewTarget.y,flatDistance));
  const support=m.feet.every((foot,i)=>foot.every((h,j)=>h>=-.016&&h<=Math.max(.03,reference.feet[i][j]+.02)));
  const reach=object.z-pelvis.z, centered=Math.abs(object.x-pelvis.x)<.15;
  const screenAligned=Math.abs(viewTarget.x-pelvis.x)<.18&&Math.abs(m.screen-reference.screen)<.12;
  const workspace=task==='computer'
   ? centered&&screenAligned&&distance>.28&&distance<1.05&&reach>.12&&reach<.70
   : centered&&distance>.25&&distance<.82&&reach>.12&&reach<(task==='writing'?.57:.68);
  const left=point('LHand').distanceTo(worldTarget('L')),right=point('RHand').distanceTo(worldTarget('R'));
  const hands=task==='reading'||(left<.15&&right<.15);
  const inclination=m.trunk-reference.trunk;
  const forwardLimit={computer:18,writing:32,reading:27}[task];
  const leaning=inclination>forwardLimit||inclination< -28||Math.abs(m.lean-reference.lean)>20;
  // Eyes may turn independently of the head, particularly for paper-based tasks.
  const neckStrained=pitch< -22||pitch>(task==='computer'?32:49)||pitch-targetPitch>32;
  const body=support&&!leaning&&!neckStrained&&!m.collisions.length;
  let issue='姿态已准备好',tip='可以完成这一步。换个舒服的位置也可以继续。';
  if(!workspace){
   issue={computer:'让屏幕与键盘都方便使用',reading:'把书放到方便看清的位置',writing:'把作业本放到容易够到的位置'}[task];
   tip={computer:'先让屏幕朝向身体，再调整桌椅或显示器，让手能靠近键盘、眼睛能自然看到屏幕。',reading:'可以移近或移远书本，也可以调整书架。平放的书页同样可以阅读。',writing:'把本子移到手边，给两只前臂留出空间。可以随着书写稍微前倾。'}[task];
  }else if(m.collisions.length){issue='给身体和物品留出空间';tip='移动碰到的物品，或把身体稍稍移开。';
  }else if(!support){issue='给双脚找个支撑';tip='试试调整椅子高度或双脚的位置，让坐着操作时脚下有支撑。';
  }else if(leaning){issue={computer:'看屏幕时身体偏得较多',writing:'试试让纸张更容易够到',reading:'让书页跟着视线走'}[task];
   tip={computer:'试着移动屏幕或键盘，让身体不用一直探过去。',writing:'为了写字稍微前倾很自然。现在幅度较大，试着移动本子，再比较手臂是否更容易支撑。',reading:'把书放到面前，或抬高书页，试试换个有支撑的阅读位置。'}[task];
  }else if(neckStrained){issue='调整视线与阅读目标的位置';tip=task==='computer'?'看屏幕时可以略向下看。调一调屏幕位置，比较颈部是否更放松。':'眼睛可以向下看。试试改变纸面的位置或倾角，减少颈部大幅弯曲。';
  }else if(!hands){issue=task==='writing'?'一只手扶纸，另一只手靠近书写区':'把双手移到键盘附近';tip='在调整中选左手或右手，移近操作区。也可以移动桌椅，让手更容易够到。';}
  return {workspace,body,hands,left,right,pitch,issue,tip,handPositions:['L','R'].map(s=>point(s+'Hand').toArray()),targets:['L','R'].map(s=>worldTarget(s).toArray()),m};
 }
 function clearWarning(){clearTimeout(pendingWarning);pendingWarning=0;}
 // Users routinely bend or reach while arranging the scene. Only explain an
 // unrequested posture issue if the same settled configuration persists.
 function observeAdjustment(c){
  clearWarning();
  if(c.body||!c.workspace||stage===0){lastWarning='';return;}
  if(c.issue===lastWarning||done)return;
  const expected=c.issue;
  pendingWarning=setTimeout(()=>{
   if(!page.classList.contains('active')||document.hidden||done||attempt||page.querySelector('dialog[open]'))return;
   const now=checks();if(!now.body&&now.workspace&&now.issue===expected)explain(now);
  },8000);
 }
 function refresh(){
   const activity=definitions[task];syncGoal();const c=checks();
   q('.immersive-task-progress').textContent=done?'活动完成':`${stage+1} / 3 · ${['观察环境','安放身体','体验活动'][stage]}`;
   q('[data-task-copy]').textContent=done?'可以选择另一项活动。':[activity.intro,activity.support,`按空格或点击按钮：${activity.action}。已完成 ${actions} / 3 ${activity.unit}。`][stage];
   q('[data-task-check]').textContent=stage===2?activity.action:referenceTask()?'完成当前动作':'我已准备好';
   q('[data-task-check]').disabled=done;return c;
 }
 function explain(c,type='wrong'){lastWarning=c.issue;clearWarning();feedback.show({type,title:c.issue,text:c.tip,narration:'我是小伴。'+c.tip+'这些是虚拟场景里的学习提示，请以自己的舒适感为准。',actions:[{id:'continue',label:'我来调整',run:()=>canvas.focus()}]});}
 function illustrate(){
   if(task==='reading')lines.children.forEach((l,i)=>l.scale.x=.65+((i+actions)%3)*.15);
   if(task==='writing'&&actions)lines.children[actions-1].material.color.setHex(0x655b60);
   if(task==='computer'){keyboard.material.color.setHex(actions%2?0xc3bdce:0xdceaff);paintScreen();}
   if(task==='eating')food.forEach((item,i)=>item.visible=i>=actions);
   if(task==='chat')conversationDots.forEach((dot,i)=>dot.material.color.setHex(i<actions?0xb6a5ba:0x695e6a));
   if(task==='classroom')props.board.children.slice(1).forEach((line,i)=>line.material.color.setHex(i<actions?0xdec89a:0xe9e2da));
   if(task==='phone'){
     const display=props.phone.children[1].children[0];
     display.children.forEach((line,i)=>line.scale.x=.6+((i+actions)%3)*.2);
   }
   draw();
 }
 function perform(){
   if(done)return;
   const c=refresh();if(!(stage===0?c.workspace:c.workspace&&c.body&&c.hands)){explain(c);return;}
   if(stage<2){stage++;refresh();canvas.focus();return;}
   actions++;illustrate();done=actions>=3;refresh();
   if(done)feedback.show({type:'complete',title:'本次活动已完成',text:'你体验了'+definitions[task].name+'时人与环境的配合。',actions:[{id:'again',label:'再体验一次',run:()=>start(task)}]});
 }
 function start(id){
   if(!Object.hasOwn(definitions,id))return;
   clearWarning();feedback.close();const i=solids.indexOf(bookSolid);if(i>=0)solids.splice(i,1);
   task=id;activitySelect.value=id;stage=0;done=false;actions=0;attempt=null;lastWarning='';blocked='';
   const pose={writing:{LElbow:-20,RElbow:-20},reading:{LElbow:-20,RElbow:-20},computer:{LElbow:-20,RElbow:-20},rest:{trunk:-5,back:5},chat:{trunk:-3,back:3}};
   api.setActivity(id);
   api.load(pose[id]||{});
   paper.position.set(0,.034,task==='writing'?.63:.48);bookTilt=0;
   if(task==='reading'||task==='writing')solids.push(bookSolid);
   lines.children.forEach(l=>{l.material.color.setHex(0xa4bfe5);l.scale.x=1;});
   keyboard.material.color.setHex(0xdceaff);paintScreen();syncObjects();illustrate();history.reset();refresh();
   host.dataset.immersiveActivity=id;host.dispatchEvent(new Event('hv-immersive-activity'));canvas.focus();
 }
 activitySelect.onchange=()=>{
   const id=activitySelect.value;
   window.HVPostureContext?.selectActivity(id);
   if(task!==id)start(id);
 };
 window.addEventListener('hv-context-change',e=>{
   if(e.detail?.kind==='firstperson'&&e.detail.id!==task)start(e.detail.id);
 });
 q('[data-task-check]').onclick=perform;q('[data-task-reset]').onclick=()=>start(task);
 document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&e.target===canvas&&!document.querySelector('dialog[open]')){e.preventDefault();perform();}});
 window.addEventListener('hv-studio-state',()=>{if(!attempt)refresh();});
 window.addEventListener('hv-studio-blocked',e=>{if(attempt)blocked=e.detail.text;});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearWarning();});
 new MutationObserver(()=>{if(!page.classList.contains('active'))clearWarning();}).observe(page,{attributes:true,attributeFilter:['class']});
 start(window.HVPostureContext?.currentActivity()||task);
 return {pickBook:ray=>activeProp()?ray.intersectObject(activeProp(),true)[0]:null,objectAnchor:id=>(id==='book'?(activeProp()||desk):id==='monitor'?monitor:id==='desk'?solids.find(o=>o.id==='desktop').mesh:solids.find(o=>o.id==='seat').mesh).getWorldPosition(V()),beforeDraw:applyVisibility,environmentOptions:()=>({prop:propNames[task],screen:task==='computer',desk:!quietCorner()}),captureEnvironment:()=>({x:paper.position.x,z:paper.position.z,tilt:bookTilt}),restoreEnvironment:s=>{paper.position.x=s.x;paper.position.z=s.z;bookTilt=s.tilt;syncObjects();refresh();},beginKeyboard(){clearWarning();blocked='';attempt=checks();},finishKeyboard(){const c=refresh();attempt=null;if(blocked){explain({issue:'这里需要留出空间',tip:blocked+'已经接近边界。试试反方向微调，或先移动旁边的家具。'});blocked='';}else observeAdjustment(c);},environmentStep(id,axis,sign){if(id==='book'){if(!tableProps.has(task))return;const old={x:paper.position.x,z:paper.position.z,tilt:bookTilt};if(axis==='x')paper.position.x=T.MathUtils.clamp(paper.position.x+sign*.01,-.23,.23);if(axis==='z')paper.position.z=T.MathUtils.clamp(paper.position.z+sign*.01,.46,.66);if(axis==='y'&&task==='reading')bookTilt=T.MathUtils.clamp(bookTilt+sign*2,0,55);syncObjects();if(api.metrics().collisions.some(x=>x.includes('任务书本'))){paper.position.x=old.x;paper.position.z=old.z;bookTilt=old.tilt;syncObjects();}return;}
  const map={chair:{x:'chairX',y:'seat',z:'chairZ'},desk:{x:'deskX',y:'desk',z:'deskDistance'},monitor:{x:'screenX',y:'screen',z:'screenZ'}};const key=map[id]?.[axis];if(!key)return;const select=$('studioPart');select.value=key;select.dispatchEvent(new Event('change'));const range=$('studioRange');range.value=T.MathUtils.clamp(+range.value+sign,+range.min,+range.max);range.dispatchEvent(new Event('input',{bubbles:true}));},snapshot:()=>({task,stage,done,actions,book:{x:paper.position.x,z:paper.position.z,tilt:bookTilt},checks:checks()})};
}
