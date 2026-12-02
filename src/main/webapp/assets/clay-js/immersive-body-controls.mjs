// Mouse-first controls; all edits keep the existing collision and undo transactions.
export function installImmersiveBodyControls({host,canvas,immersive,history,lesson,isReadOnly,pick=()=>null,anchor=()=>null,readRig=()=>null}){
 const $=id=>document.getElementById(id),joint=$('studioJoint'),mode=$('studioManipMode');
 const panel=document.createElement('details');panel.className='immersive-body-controls';panel.open=false;
 panel.innerHTML=`<summary>调整 · 左手 <span>点选对象，再小幅调整</span></summary>
 <div class="immersive-scope" role="group" aria-label="操控对象"><button type="button" data-tab="body" aria-pressed="true">身体</button><button type="button" data-tab="environment" aria-pressed="false">环境</button></div>
 <select data-scope aria-label="操控身体或环境" hidden><option value="body">身体</option><option value="environment">环境</option></select>
 <div class="immersive-quick" data-body-buttons><button type="button" data-joint-pick="LWrist">左手</button><button type="button" data-joint-pick="RWrist">右手</button><button type="button" data-joint-pick="head">头颈</button><button type="button" data-joint-pick="trunk">躯干</button><button type="button" data-joint-pick="LFoot">左脚</button><button type="button" data-joint-pick="RFoot">右脚</button></div>
 <div class="immersive-quick" data-environment-buttons hidden><button type="button" data-env-pick="chair">椅子</button><button type="button" data-env-pick="desk">桌子</button><button type="button" data-env-pick="monitor">显示器</button><button type="button" data-env-pick="book">书本</button></div>
 <select data-environment aria-label="第一人称环境物品" hidden><option value="chair">椅子与人体</option><option value="desk">桌子</option><option value="monitor">显示器</option><option value="book">书本 / 作业本</option></select>
 <div class="immersive-mode" role="group" aria-label="调整方式"><button type="button" data-mode-pick="move">移动</button><button type="button" data-mode-pick="rotate">转动</button></div>
 <div class="immersive-nudge" aria-label="调整选中的对象">${['q','e','a','d','w','s'].map(key=>`<button type="button" data-nudge="${key}"></button>`).join('')}</div>
 <div class="immersive-speed"><span>调整速度</span><select data-speed aria-label="调整速度"><option value="fine">精细</option><option value="normal" selected>慢速</option><option value="fast">常速</option></select></div>
 <p class="immersive-edit-status" role="status" data-edit-status>点一下微调，按住连续移动。</p>
 <div class="immersive-history"><button type="button" data-undo>↶ 撤销</button><button type="button" data-redo>↷ 重做</button></div>
 <details class="immersive-advanced"><summary>更多关节与快捷键</summary><label>精细部位<select data-joint aria-label="第一人称身体部位"></select></label><label>调整方式<select data-mode aria-label="第一人称调整方式"><option value="move">移动</option><option value="rotate">旋转</option></select></label><p>1 头 · 2 躯干 · 3/4 左右手 · 5/6 左右脚<br>[ / ] 切换关节 · T 切换移动/转动<br>WASD / QE 调整 · Shift 精细调整<br>Ctrl+Z 撤销 · Ctrl+Shift+Z 重做</p></details>`;
 const hud=host.querySelector('.immersive-hud'),dock=document.createElement('nav');dock.className='immersive-dock';dock.setAttribute('aria-label','第一人称工具');hud.append(dock);
 const taskPanel=host.querySelector('.immersive-task-panel'),viewPanel=hud.querySelector('.immersive-bottom');
 for(const item of [taskPanel,panel,viewPanel]){item.open=false;const content=document.createElement('div');content.className='immersive-dock-content';for(const child of [...item.children])if(child.tagName!=='SUMMARY')content.append(child);item.append(content);dock.append(item);}
 const q=s=>panel.querySelector(s),select=q('[data-joint]'),type=q('[data-mode]'),scope=q('[data-scope]'),environment=q('[data-environment]'),speed=q('[data-speed]'),status=q('[data-edit-status]');
 const content=q('.immersive-dock-content'),chooser=document.createElement('details');chooser.className='immersive-object-chooser';chooser.innerHTML='<summary>更换对象</summary>';
 content.prepend(chooser);for(const s of ['.immersive-scope','[data-body-buttons]','[data-environment-buttons]'])chooser.append(q(s));
 q('.immersive-advanced').append(q('.immersive-speed'));q('.immersive-advanced>summary').textContent='速度、关节与快捷键';
 select.append(...[...joint.children].map(n=>n.cloneNode(true)));
 const keys={w:['z',1],s:['z',-1],a:['x',1],d:['x',-1],q:['y',1],e:['y',-1]},shortcuts={'1':'head','2':'trunk','3':'LWrist','4':'RWrist','5':'LFoot','6':'RFoot'};
 let held=null,timer=null,delay=null,fine=false,feedback='',count=0,selectedHint=null;
 const mark=document.createElement('span');mark.className='immersive-target';mark.hidden=true;host.append(mark);
 let placementFrame=0,placementSide=null;
 function placePanel(){
  if(!panel.open||!immersive.active||held)return;
  const p=anchor(scope.value,scope.value==='body'?joint.value:environment.value),r=canvas.getBoundingClientRect(),w=innerWidth,h=innerHeight;
  const visible=p&&p.z>=0&&p.z<=1&&Math.abs(p.x)<=1&&Math.abs(p.y)<=1;
  const x=visible?r.left+(p.x+1)*r.width/2:w/2,y=visible?r.top+(1-p.y)*r.height/2:h/2;
  const pad=14,top=Math.max(64,(host.querySelector('.immersive-objective')?.getBoundingClientRect().bottom||50)+12);
  content.style.maxHeight=Math.max(120,h-top-88)+'px';
  const box=content.getBoundingClientRect(),bw=box.width,bh=box.height,bottom=Math.max(top,h-bh-88);
  // Protect a whole hand/forearm-sized area, not just the anchor dot.
  const radiusX=Math.min(150,w*.23),radiusY=Math.min(125,h*.18);
  const options=[{side:'left-top',x:pad,y:top},{side:'right-top',x:w-bw-pad,y:top},{side:'left-bottom',x:pad,y:bottom},{side:'right-bottom',x:w-bw-pad,y:bottom}];
  for(const o of options){const overlap=Math.max(0,Math.min(o.x+bw,x+radiusX)-Math.max(o.x,x-radiusX))*Math.max(0,Math.min(o.y+bh,y+radiusY)-Math.max(o.y,y-radiusY));o.score=overlap*100+(o.side===placementSide?-200:0)+Math.abs(o.y-top);}
  options.sort((a,b)=>a.score-b.score);const best=options[0];placementSide=best.side;content.dataset.edge=best.side;content.style.left=best.x+'px';content.style.top=best.y+'px';
 }
 function schedulePlacement(){cancelAnimationFrame(placementFrame);placementFrame=requestAnimationFrame(placePanel);}
 function markTarget(){schedulePlacement();const p=anchor(scope.value,scope.value==='body'?joint.value:environment.value);mark.hidden=!panel.open||!immersive.active||!p||p.z<0||p.z>1||Math.abs(p.x)>.95||Math.abs(p.y)>.95;if(mark.hidden)return;mark.style.left=((p.x+1)*host.clientWidth/2)+'px';mark.style.top=((1-p.y)*host.clientHeight/2)+'px';}
 new ResizeObserver(schedulePlacement).observe(content);window.addEventListener('resize',schedulePlacement);chooser.addEventListener('toggle',schedulePlacement);q('.immersive-advanced').addEventListener('toggle',schedulePlacement);
 function sync(){
  const options=lesson.environmentOptions();
  for(const [key,label] of Object.entries({chair:'椅子',desk:options.desk?'桌子':null,monitor:options.screen?'显示器':null,book:options.prop})){
    const button=q('[data-env-pick="'+key+'"]'),option=environment.querySelector('option[value="'+key+'"]');
    button.hidden=option.hidden=!label;button.disabled=option.disabled=!label;
    if(label&&key==='book'&&button.textContent!==label){button.textContent=label;option.textContent=label;}
  }
  if(environment.selectedOptions[0]?.disabled)environment.value='chair';
  select.value=joint.value;type.value=mode.value;const env=scope.value==='environment',id=env?environment.value:joint.value;
  q('summary').firstChild.textContent='调整 · '+(env?environment.selectedOptions[0].textContent:joint.selectedOptions[0].textContent.split(' · ')[0])+' ';
  q('[data-body-buttons]').hidden=env;q('[data-environment-buttons]').hidden=!env;q('.immersive-mode').hidden=env;
  for(const b of panel.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===scope.value));
  for(const b of panel.querySelectorAll('[data-joint-pick],[data-env-pick]'))b.setAttribute('aria-pressed',String((b.dataset.jointPick||b.dataset.envPick)===id));
  for(const b of panel.querySelectorAll('[data-mode-pick]'))b.setAttribute('aria-pressed',String(b.dataset.modePick===mode.value));
  let names=env?{q:'抬高',e:'降低',a:'向左',d:'向右',w:'移远',s:'移近'}:mode.value==='rotate'?{w:'向前转',s:'向后转',a:'向左转',d:'向右转',q:'右侧倾',e:'左侧倾'}:{q:'抬高',e:'放低',a:'向左',d:'向右',w:'向前伸',s:'向后收'};
  if(!env&&['head','neck'].includes(id)&&mode.value==='rotate')names={...names,w:'低头',s:'抬头'};
  const task=lesson.snapshot().task;
  if(env&&id==='book'&&task==='reading'){names.q='立起书页';names.e='放平书页';}
  for(const b of panel.querySelectorAll('[data-nudge]')){b.textContent=names[b.dataset.nudge];b.disabled=env&&id==='book'&&['q','e'].includes(b.dataset.nudge)&&task!=='reading';}
  q('[data-undo]').disabled=$('studioUndo').disabled;q('[data-redo]').disabled=$('studioRedo').disabled;
  markTarget();
 }
 function focus(){if(!document.querySelector('#studioFeedbackCard[open]'))canvas.focus({preventScroll:true});}
 function selectJoint(id){finish();scope.value='body';joint.value=id;joint.dispatchEvent(new Event('change'));mode.value=['head','neck','trunk','waist'].includes(id)?'rotate':'move';mode.dispatchEvent(new Event('change'));status.textContent='已选中，可点击方向按钮调整。';sync();focus();}
 function selectEnvironment(id){finish();scope.value='environment';environment.value=id;status.textContent=id==='chair'?'移动椅子时，人物会一起移动。':'物品保持在场景允许的范围内。';sync();focus();}
 function changeMode(value){finish();mode.value=value;mode.dispatchEvent(new Event('change'));sync();focus();}
 scope.onchange=()=>scope.value==='body'?selectJoint(joint.value):selectEnvironment(environment.value);
 environment.onchange=()=>selectEnvironment(environment.value);select.onchange=()=>selectJoint(select.value);type.onchange=()=>changeMode(type.value);speed.onchange=()=>{finish();focus();};
 panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.tab){scope.value=b.dataset.tab;scope.onchange();}if(b.dataset.jointPick){selectJoint(b.dataset.jointPick);chooser.open=false;}if(b.dataset.envPick){selectEnvironment(b.dataset.envPick);chooser.open=false;}if(b.dataset.modePick)changeMode(b.dataset.modePick);if(b.hasAttribute('data-undo')||b.hasAttribute('data-redo')){finish();$(b.hasAttribute('data-undo')?'studioUndo':'studioRedo').click();sync();status.textContent='已恢复上一状态。';focus();}});
 function canEdit(){return immersive.active&&!isReadOnly()&&!document.querySelector('#studioFeedbackCard[open]');}
 function tick(){
  if(!held||!canEdit()){finish();return;}
  const [axis,direction]=keys[held],small=fine||speed.value==='fine',scale=small?.1:speed.value==='fast'?1:.5;
  if(scope.value==='environment')lesson.environmentStep(environment.value,axis,direction*scale);
  else{const mapped=mode.value==='rotate'?({z:'x',x:'y',y:'z'}[axis]):axis,slider=$('studioJoint-'+mapped);const step=mode.value==='rotate'?(small?.25:speed.value==='fast'?1.5:.75):/Finger/.test(joint.value)?scale*.2:scale;const current=readRig()?.[joint.value]?.[mode.value]?.[['x','y','z'].indexOf(mapped)]??+slider.value;slider.step='0.01';slider.value=Math.max(+slider.min,Math.min(+slider.max,current+direction*step));slider.dispatchEvent(new Event('input',{bubbles:true}));}
  count++;status.textContent=feedback||'正在小幅调整，松开即停。';sync();
 }
 function finish(){if(!held)return;held=null;clearInterval(timer);clearTimeout(delay);timer=delay=null;history.end();lesson.finishKeyboard();status.textContent=feedback||'调整已保留，可以继续微调或撤销。';sync();}
 function begin(key,precise=false){if(!canEdit())return;finish();feedback='';count=0;fine=precise;history.begin();lesson.beginKeyboard();held=key;tick();if(held)delay=setTimeout(()=>{if(held)timer=setInterval(tick,110);},280);}
 for(const b of panel.querySelectorAll('[data-nudge]')){
  b.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);begin(b.dataset.nudge,e.shiftKey);});
  b.addEventListener('click',e=>{if(e.detail===0){begin(b.dataset.nudge,e.shiftKey);finish();}});
 }
 function up(e){if(!held)return;if(e.type==='keyup'&&e.key.toLowerCase()!==held)return;finish();if(e.type==='pointerup')focus();}
 function down(e){if(!canEdit()||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea,button,[contenteditable=true]'))return;const key=e.key.toLowerCase();if(!keys[key]&&!shortcuts[key]&&!['[',']','t'].includes(key))return;e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;if(shortcuts[key])return selectJoint(shortcuts[key]);if(key==='t')return changeMode(mode.value==='move'?'rotate':'move');if(key==='['||key===']'){const list=[...joint.options],i=list.findIndex(o=>o.value===joint.value);return selectJoint(list[(i+(key===']'?1:-1)+list.length)%list.length].value);}begin(key,e.shiftKey);}
 host.addEventListener('hv-immersive-pick',e=>{if(!canEdit())return;selectedHint=pick(e.detail);if(selectedHint){if(selectedHint.scope==='environment')selectEnvironment(selectedHint.id);else selectJoint(selectedHint.id);panel.open=true;}else status.textContent='这里没有可选对象，可以点右侧的对象按钮。';});
 window.addEventListener('hv-studio-blocked',e=>{feedback='已到边界：'+e.detail.text+'。换个方向试试。';status.textContent=feedback;});
 window.addEventListener('hv-studio-state',markTarget);window.addEventListener('hv-studio-history',sync);host.addEventListener('hv-immersive-view',markTarget);
 document.addEventListener('keydown',down,true);document.addEventListener('keyup',up,true);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',finish);window.addEventListener('blur',finish);document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();});
 new MutationObserver(()=>{if(!immersive.active)finish();markTarget();}).observe(host,{attributes:true,attributeFilter:['data-immersive']});
 new MutationObserver(()=>{sync();}).observe(host.querySelector('.immersive-task-panel'),{subtree:true,characterData:true,childList:true});
 joint.addEventListener('change',sync);mode.addEventListener('change',sync);selectJoint('LWrist');
 // A single tool strip; never stack task, adjustment and view cards over the scene.
 const panes=[taskPanel,panel,viewPanel];
 for(const item of panes)item.addEventListener('toggle',()=>{if(item.open){for(const other of panes)if(other!==item)other.open=false;}markTarget();if(!panel.open)finish();});
 host.addEventListener('hv-immersive-interaction',()=>{for(const item of panes)item.open=false;markTarget();});
 matchMedia('(max-width:700px)').addEventListener('change',()=>{for(const item of panes)item.open=false;});
 return {finish,selectJoint,selectEnvironment};
}
