import * as T from 'three';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const axes=['x','y','z'];
const rad=T.MathUtils.degToRad, clamp=T.MathUtils.clamp;
const el=id=>document.getElementById(id);

export function createStudioRig({scene,model,bones,camera,canvas,orbit,update,draw,focusOn}){
  const choices=[],states=new Map(), handles=[];
  const at=id=>bones[id].getWorldPosition(vec());
  const add=(id,label,group,base,end,kind='segment',move=18,rotate=55,rest={})=>{
    choices.push({id,label,group,base,end,kind,move,rotate,...rest});
    states.set(id,{move:vec(),rotate:vec()});
  };
  add('pelvis','骨盆 · 整体平移','身体','Pelvis','Pelvis','root',55,35);
  add('waist','腰部','身体','Spine','Spine1','segment',10,25);
  add('trunk','胸廓','身体','Spine1','Spine2','segment',13,35);
  add('neck','颈部','身体','Neck','Head','segment',8,30);
  add('head','头部','身体','Head','MNose','segment',9,55,{anchor:.55});
  for(const [s,word] of [['L','左'],['R','右']]){
    const arm=word+'臂与手',leg=word+'腿与脚',finger=word+'手指节';
    add(s+'Shoulder',word+'肩',arm,s+'Clavicle',s+'UpperArm','segment',12,32,{rotationBone:s+'UpperArm'});
    add(s+'Elbow',word+'肘',arm,s+'UpperArm',s+'Forearm','segment',28,55,{rotationBone:s+'Forearm'});
    add(s+'Wrist',word+'腕 / 手掌',arm,s+'UpperArm',s+'Hand','reach',42,75,{middle:s+'Forearm'});
    add(s+'Hip',word+'髋 · 大腿',leg,s+'Thigh',s+'Calf','segment',22,45,{anchor:.3});
    add(s+'Knee',word+'膝',leg,s+'Thigh',s+'Calf','segment',32,65,{rotationBone:s+'Calf'});
    add(s+'Ankle',word+'踝',leg,s+'Thigh',s+'Foot','reach',45,38,{middle:s+'Calf'});
    add(s+'Foot',word+'脚掌',leg,s+'Foot',s+'Toe0','segment',13,38);
    for(const [n,f] of ['拇指','食指','中指','无名指','小指'].entries()){
      const name=s+'Finger'+n;
      add(name,word+f+'根节',finger,name,name+'1','finger',3,65);
      add(name+'1',word+f+'中节',finger,name+'1',name+'2','finger',2,70);
      add(name+'2',word+f+'末节',finger,name+'2',name+'2','tip',1.5,55,{previous:name+'1'});
    }
  }
  const defs=new Map(choices.map(j=>[j.id,j]));
  const joint=el('studioJoint'),mode=el('studioManipMode'),plane=el('studioDragPlane');
  const planeNote=el('studioJointPosition');
  let selected='pelvis',drag=null;
  const geometry=new T.SphereGeometry(1,12,8);
  for(const j of choices){
    const m=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x83aaf5,depthTest:false,transparent:true,opacity:.8}));
    m.renderOrder=4;m.userData.joint=j.id;
    scene.add(m);handles.push(m);j.handle=m;
    let group=[...joint.children].find(e=>e.label===j.group);
    if(!group){group=document.createElement('optgroup');group.label=j.group;joint.append(group);}
    group.append(new Option(j.label,j.id));
  }
  function endPosition(j){
    const end=at(j.end);
    if(j.kind==='tip')return end.addScaledVector(end.clone().sub(at(j.previous)).normalize(),.013);
    if(j.anchor)return at(j.base).lerp(end,j.anchor);
    return end;
  }
  function rotateWorld(b,q){
    const parent=b.parent.getWorldQuaternion(new T.Quaternion());
    const w=b.getWorldQuaternion(new T.Quaternion());
    b.quaternion.copy(parent.invert().multiply(q).multiply(w)).normalize();
  }
  function aimAt(base,current,target){
    const origin=at(base),a=current.clone().sub(origin),b=target.clone().sub(origin);
    if(a.lengthSq()<1e-10||b.lengthSq()<1e-10)return;
    rotateWorld(bones[base],new T.Quaternion().setFromUnitVectors(a.normalize(),b.normalize()));
  }
  function reach(j,target){
    const a=at(j.base),b=at(j.middle),c=at(j.end);
    const l=a.distanceTo(b),r=b.distanceTo(c),dir=target.sub(a),distance=clamp(dir.length(),Math.abs(l-r)+.002,l+r-.001);
    if(dir.lengthSq()<1e-7)return;
    dir.normalize();
    const pole=b.clone().sub(a);pole.addScaledVector(dir,-pole.dot(dir));
    if(pole.lengthSq()<1e-8){
      pole.set(j.id[0]==='L'?.18:-.18,0,j.id.endsWith('Ankle')?1:-1);
      pole.addScaledVector(dir,-pole.dot(dir));
    }
    pole.normalize();
    const projection=(l*l-r*r+distance*distance)/(2*distance);
    const middle=a.clone().addScaledVector(dir,projection).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-projection*projection)));
    aimAt(j.base,b,middle);aimAt(j.middle,at(j.end),a.clone().addScaledVector(dir,distance));
  }
  function apply(finishPose){
    for(const j of choices){
      const state=states.get(j.id),delta=state.move;
      if(delta.lengthSq()>0){
        if(j.kind==='root')model.position.addScaledVector(delta,.01);
        else{
          const current=endPosition(j),target=current.clone().addScaledVector(delta,.01);
          if(j.kind==='reach')reach(j,target);
          else aimAt(j.base,current,target);
        }
      }
      if(state.rotate.lengthSq()>0){
        // A distal orientation rotates the wrist or ankle while keeping its IK target.
        const b=bones[j.rotationBone||(j.kind==='reach'?j.end:j.base)];
        const q=new T.Quaternion().setFromEuler(new T.Euler(rad(state.rotate.x),rad(state.rotate.y),rad(state.rotate.z),'YXZ'));
        rotateWorld(b,q);
      }
    }
    finishPose?.();
    for(const j of choices){
      const focus=defs.get(selected),isDigit=j.kind==='finger'||j.kind==='tip';
      const hand=focus.group.includes('手') && focus.id[0]===j.id[0] && (focus.kind==='reach'||focus.group.includes('指'));
      j.handle.visible=el('studioInteraction').value==='joints' && el('studioShowHandles').checked && (!isDigit||hand);
      j.handle.position.copy(endPosition(j));
      const active=j.id===selected;
      const size=isDigit?.0045:.013;
      j.handle.scale.setScalar(size*(active?1.5:1));
      j.handle.material.color.set(active?0x2e62ba:isDigit?0x7395ca:0x8ab2f8);
      j.handle.material.opacity=active?1:.83;
    }
    const p=endPosition(defs.get(selected));
    planeNote.textContent=defs.get(selected).label+' · X '+Math.round(p.x*100)+' / Y '+Math.round(p.y*100)+' / Z '+Math.round(p.z*100)+' cm';
  }
  function sync(){
    const d=defs.get(selected),type=mode.value,amt=states.get(selected)[type],limit=d[type];
    joint.value=selected;
    for(const axis of axes){
      const slider=el('studioJoint-'+axis);
      slider.min=-limit;slider.max=limit;
      slider.step=(d.kind==='finger'||d.kind==='tip')&&type==='move'?.1:1;
      slider.value=amt[axis];
      el('studioJointValue-'+axis).textContent=(+amt[axis].toFixed(1))+(type==='move'?' cm':'°');
    }
  }
  function change(key){
    if(!defs.has(key))return;
    selected=key;sync();update();
  }
  function adjust(axis,n){
    const d=defs.get(selected),type=mode.value;
    states.get(selected)[type][axis]=clamp(n,-d[type],d[type]);
  }
  joint.onchange=()=>change(joint.value);
  mode.onchange=()=>{sync();draw();};
  for(const axis of axes){
    el('studioJoint-'+axis).oninput=e=>{adjust(axis,Number(e.target.value));sync();update();};
  }
  el('studioJointReset').onclick=()=>{states.get(selected).move.set(0,0,0);states.get(selected).rotate.set(0,0,0);sync();update();};
  el('studioJointFocus').onclick=()=>{const j=defs.get(selected);focusOn(endPosition(j),j.group.includes('指')?.29:j.kind==='reach'?.66:1.08);};
  const ray=new T.Raycaster(),ndc=new T.Vector2();
  function pointer(e){
    const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    ray.setFromCamera(ndc,camera);
  }
  function down(e){
    if(e.button!==0)return false;
    pointer(e);
    const hits=ray.intersectObjects(handles.filter(m=>m.visible),false);
    if(!hits.length)return false;
    const exact=hits.find(h=>h.object.userData.joint===selected);
    change((exact||hits[0]).object.userData.joint);
    const start=endPosition(defs.get(selected)),normal=camera.getWorldDirection(vec());
    const cameraPlane=new T.Plane().setFromNormalAndCoplanarPoint(normal,start);
    const contact=ray.ray.intersectPlane(cameraPlane,vec());if(!contact)return false;
    drag={id:e.pointerId,start:contact,screen:new T.Vector2(e.clientX,e.clientY),cameraPlane,
      values:states.get(selected)[mode.value].clone(),normal,depth:(e.shiftKey||plane.value==='depth'),
      mPerPx:2*start.distanceTo(camera.position)*Math.tan(rad(camera.fov)*.5)/canvas.clientHeight};
    orbit.enabled=false;canvas.setPointerCapture(e.pointerId);return true;
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return false;
    pointer(e);const dy=drag.screen.y-e.clientY,dx=e.clientX-drag.screen.x;
    const rotation=mode.value==='rotate';
    let delta;
    if(rotation)delta=drag.depth?vec(0,0,dx-dy):vec(dy,dx,0);
    else if(drag.depth)delta=drag.normal.clone().multiplyScalar(dy*drag.mPerPx*100);
    else{
      const hit=ray.ray.intersectPlane(drag.cameraPlane,vec());if(!hit)return true;
      delta=hit.sub(drag.start).multiplyScalar(100);
    }
    if(rotation)delta.multiplyScalar(.45);
    const step=Number(el('studioJoint-x').step);
    for(const axis of axes)adjust(axis,Math.round((drag.values[axis]+delta[axis])/step)*step);
    sync();update();return true;
  }
  function finish(e){
    if(!drag||drag.id!==e.pointerId)return;
    drag=null;orbit.enabled=true;
  }
  function reset(){for(const s of states.values()){s.move.set(0,0,0);s.rotate.set(0,0,0);}sync();}
  const markersToggle=el('studioShowHandles');
  markersToggle.onchange=update;
  const tag=el('studioHandleLabel');
  function label(){
    const m=defs.get(selected).handle;
    const p=m.position.clone().project(camera),x=(p.x+1)*canvas.clientWidth/2,y=(1-p.y)*canvas.clientHeight/2;
    tag.hidden=el('studioInteraction').value!=='joints'||!markersToggle.checked||p.z<0||p.z>1||x<0||y<0||x>canvas.clientWidth||y>canvas.clientHeight;
    tag.style.left=x+'px';tag.style.top=y+'px';tag.textContent=defs.get(selected).label;
  }
  sync();
  const snapshot=()=>Object.fromEntries([...states].map(([key,s])=>[key,{move:s.move.toArray(),rotate:s.rotate.toArray()}]));
  function restore(snapshot){for(const [key,s] of states){s.move.fromArray(snapshot[key].move);s.rotate.fromArray(snapshot[key].rotate);}sync();}
  return {snapshot,restore,sync,apply,reset,down:e=>markersToggle.checked&&down(e),move,finish,label};
}