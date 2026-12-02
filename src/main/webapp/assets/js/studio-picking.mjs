
import * as T from 'three';
const groups=[
 {id:'neck',name:'头颈',keys:['neck'],bones:['Neck','Head']},
 {id:'torso',name:'躯干',keys:['trunk','lean'],bones:['Pelvis','Spine2']},
 {id:'leftArm',name:'左臂',keys:['LElbow'],bones:['LUpperArm','LForearm','LHand']},
 {id:'rightArm',name:'右臂',keys:['RElbow'],bones:['RUpperArm','RForearm','RHand']},
 {id:'leftLeg',name:'左腿',keys:['LKnee'],bones:['LThigh','LCalf','LFoot']},
 {id:'rightLeg',name:'右腿',keys:['RKnee'],bones:['RThigh','RCalf','RFoot']},
 {id:'chair',name:'椅子',keys:['seat','chairX','chairZ','back']},
 {id:'desk',name:'桌子与键盘',keys:['desk','deskDistance','deskX']},
 {id:'screen',name:'显示器',keys:['screen','screenX','screenZ']}
];
export function createStudioPicker({host,page,canvas,camera,model,targets,point,center,part,range,select,isReadOnly}){
 const panel=document.createElement('div');panel.id='studioObjectPicker';panel.className='studio-object-picker';
 const label=document.createElement('p');label.textContent='选对象，再调整。';
 const body=document.createElement('div'),furniture=document.createElement('div');body.className=furniture.className='studio-object-buttons';
 body.setAttribute('aria-label','选择人体部位');furniture.setAttribute('aria-label','选择家具');
 const controls=page.querySelector('.lesson-controls');controls.querySelector('h2').after(panel);const bodyTitle=document.createElement('div'),furnitureTitle=document.createElement('div');bodyTitle.className=furnitureTitle.className='studio-picker-section';bodyTitle.textContent='身体部位';furnitureTitle.textContent='学习环境';panel.append(label,bodyTitle,body,furnitureTitle,furniture);
 const badge=document.createElement('span');badge.id='studioSelectionName';badge.className='studio-selection-name';badge.setAttribute('role','status');
 const marker=document.createElement('button');marker.type='button';marker.className='studio-selection-point';marker.style.cssText='pointer-events:auto;padding:0;background:transparent';host.append(badge,marker);
 let handleDrag=null,handleKind='';
 marker.addEventListener('pointerdown',e=>{
  if(e.button!==0||isReadOnly()||host.dataset.tool==='orbit')return;
  e.preventDefault();e.stopPropagation();
  const rect=marker.getBoundingClientRect(),cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;
  handleDrag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cy,angle:Math.atan2(e.clientY-cy,e.clientX-cx),turn:0,rotation:handleKind==='rotation'&&Math.hypot(e.clientX-cx,e.clientY-cy)>20,value:+range.value,moved:false};marker.dataset.dragging='true';
  marker.setPointerCapture(e.pointerId);
  // Use the same transaction as a slider: continuous preview, one step on release.
  range.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:e.pointerId}));
 });
 marker.addEventListener('pointermove',e=>{
  if(!handleDrag||handleDrag.id!==e.pointerId)return;
  const dx=e.clientX-handleDrag.x,dy=handleDrag.y-e.clientY;
  if(Math.hypot(dx,dy)<3&&!handleDrag.moved)return;
  handleDrag.moved=true;
  let delta=(/X$|lean/.test(part.value)?dx:dy)*.25;
  if(handleDrag.rotation){const angle=Math.atan2(e.clientY-handleDrag.cy,e.clientX-handleDrag.cx);let turn=angle-handleDrag.angle;if(turn>Math.PI)turn-=Math.PI*2;if(turn< -Math.PI)turn+=Math.PI*2;handleDrag.turn+=turn;handleDrag.angle=angle;delta=handleDrag.turn*180/Math.PI;}
  range.value=Math.max(+range.min,Math.min(+range.max,handleDrag.value+delta));range.dispatchEvent(new Event('input',{bubbles:true}));
 });
 function finishHandle(e){if(!handleDrag||handleDrag.id!==e.pointerId)return;const moved=handleDrag.moved;handleDrag=null;delete marker.dataset.dragging;if(moved)range.dispatchEvent(new Event('change',{bubbles:true}));}
 for(const type of ['pointerup','pointercancel','lostpointercapture'])marker.addEventListener(type,finishHandle);
 marker.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)||isReadOnly())return;e.preventDefault();range.value=Math.max(+range.min,Math.min(+range.max,+range.value+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)));range.dispatchEvent(new Event('input',{bubbles:true}));range.dispatchEvent(new Event('change',{bubbles:true}));});
 const icons={neck:'<circle cx="12" cy="8" r="4"/><path d="M8 12v4l-3 4m11-8v4l3 4M8 16h8"/>',torso:'<circle cx="12" cy="4" r="2"/><path d="m8 8-3 3 2 7h3v4m6-14 3 3-2 7h-3v4M8 8h8M10 11v6m4-6v6"/>',leftArm:'<path d="M16 4c-5 0-7 3-7 7v5l-3 4m10-13c-3 0-4 2-4 4v6l-3 5"/>',rightArm:'<path d="M8 4c5 0 7 3 7 7v5l3 4M8 7c3 0 4 2 4 4v6l3 5"/>',leftLeg:'<path d="M9 3v8l-3 8v2h8m-1-18v9l-3 6h4v3"/>',rightLeg:'<path d="M15 3v8l3 8v2h-8m1-18v9l3 6h-4v3"/>',chair:'<path d="M7 4h10v9H7zM5 13h14v4H5zM7 17v4m10-4v4"/>',desk:'<path d="M3 10h18v3H3zM5 13v8m14-8v8M7 7h10M9 4h6"/>',screen:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8M6 7h12"/>'};
 const focus=document.getElementById('studioFocus');focus.textContent='聚焦选中';document.getElementById('studioComparison').append(focus);
 const buttons=new Map();
 function groupFor(key){return groups.find(g=>g.keys.includes(key));}
 for(const g of groups){
  const b=document.createElement('button');b.type='button';b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[g.id]+'</svg><span>'+(g.id==='desk'?'桌面':g.name)+'</span>';b.setAttribute('aria-label',g.name);b.dataset.pickObject=g.id;b.setAttribute('aria-pressed','false');
  b.onclick=()=>{if(!isReadOnly()){select(g.keys.includes(part.value)?part.value:g.keys[0]);}};
  (g.bones?body:furniture).append(b);buttons.set(g.id,b);
 }
 const fine=document.createElement('div');fine.className='studio-fine-actions';
 for(const [n,text]of [[-1,'− 小幅调整'],[1,'＋ 小幅调整']]){
  const b=document.createElement('button');b.type='button';b.innerHTML='<span class="fine-symbol" aria-hidden="true">'+(n<0?'−':'+')+'</span><span>微调</span>';b.setAttribute('aria-label',text);b.dataset.nudge=n;
  b.onclick=()=>{if(isReadOnly())return;range.value=Math.max(+range.min,Math.min(+range.max,+range.value+n));range.dispatchEvent(new Event('input'));range.dispatchEvent(new Event('change'));};fine.append(b);
 }
 controls.querySelector('.studio-range').after(fine);
 controls.querySelector('label[for=studioPart]').textContent='调整方向';
 const ray=new T.Raycaster(),ndc=new T.Vector2(),line=new T.Line3(),near=new T.Vector3();
 let boundsDirty=true;
 function invalidateBounds(){boundsDirty=true;}
 function refreshBounds(){
  if(!boundsDirty)return;
  // The avatar is skinned: cached bounds from a previous pose can reject visible limbs.
  // Scan vertices once after a pose change, not on each pointer move. The box gives a
  // conservative bounding sphere without a second vertex scan.
  model.traverse(mesh=>{if(mesh.isSkinnedMesh&&mesh.geometry?.attributes.position){
   mesh.computeBoundingBox();mesh.boundingBox.getBoundingSphere(mesh.boundingSphere??=new T.Sphere());
  }});
  boundsDirty=false;
 }
 function distance(p,a,b){line.set(a,b);line.closestPointToPoint(p,true,near);return near.distanceTo(p);}
 function hit(e){
  const r=canvas.getBoundingClientRect();ndc.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
  camera.updateMatrixWorld();model.updateMatrixWorld(true);refreshBounds();ray.setFromCamera(ndc,camera);
  // One depth-sorted list: a body hit cannot fall through to the chair behind it.
  ray.near=camera.near;
  const h=ray.intersectObjects([model,...targets.filter(o=>o.visible)],true)[0];if(!h)return null;
  let owner=h.object;while(owner&&!owner.userData.part)owner=owner.parent;
  const k=owner?.userData.part;
  if(k){const g=groups.find(g=>g.id===(k==='seat'?'chair':k==='screen'?'screen':'desk'));return {...h,key:g.keys.includes(part.value)?part.value:g.keys[0],group:g.id,environment:true};}
  let closest=null,best=Infinity;
  for(const g of groups.filter(g=>g.bones)){
   for(let i=1;i<g.bones.length;i++){
    const d=distance(h.point,point(g.bones[i-1]),point(g.bones[i]));
    if(d<best){best=d;closest=g;}
   }
  }
  if(h.point.y>point('Neck').y)closest=groups[0];
  return closest?{...h,key:closest.keys.includes(part.value)?part.value:closest.keys[0],group:closest.id,environment:false}:null;
 }
 function sync(){
  const g=groupFor(part.value);if(!g)return;
  range.style.setProperty('--range-progress',Math.max(0,Math.min(100,100*(+range.value- +range.min)/(+range.max- +range.min)))+'%');
  const readOnly=isReadOnly();badge.textContent=readOnly?'调整前 · 只读预览':g.name+' · '+part.selectedOptions[0]?.textContent;
  for(const [id,b]of buttons){b.setAttribute('aria-pressed',String(id===g.id));b.disabled=readOnly;}
  fine.querySelectorAll('button').forEach(b=>b.disabled=readOnly);
  for(const opt of part.options)opt.hidden=!g.keys.includes(opt.value);
  const p=center(part.value).clone().project(camera);
  marker.hidden=readOnly||p.z<0||p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1;
  if(!handleDrag){marker.style.left=(p.x+1)*host.clientWidth/2+'px';marker.style.top=(1-p.y)*host.clientHeight/2+'px';}
  const kind=g.bones?'rotation':/X$/.test(part.value)?'horizontal':'vertical';
  if(handleKind!==kind){handleKind=kind;const path=kind==='rotation'?'M22 66 A34 34 0 1 1 77 70 M77 57 L77 70 L64 70':kind==='horizontal'?'M17 50 H83 M28 39 L17 50 L28 61 M72 39 L83 50 L72 61':'M50 17 V83 M39 28 L50 17 L61 28 M39 72 L50 83 L61 72';marker.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><path class="handle-shadow" d="'+path+'"/><path d="'+path+'"/><circle class="handle-grip" cx="50" cy="50" r="7"/></svg>';}
  marker.title=part.selectedOptions[0]?.textContent+' · 拖动调整，方向键微调';
  marker.setAttribute('aria-label','拖动调整'+g.name);marker.disabled=readOnly;
 }
 function hover(e){const h=hit(e);canvas.style.cursor=h?'pointer':'grab';canvas.title=h?'点选'+groups.find(g=>g.id===h.group).name:'拖动空白处旋转视角';}
 sync();return {hit,sync,hover,invalidateBounds};
}

