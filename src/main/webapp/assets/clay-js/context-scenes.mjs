import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from 'three';
import {activities} from './activity-scenes.mjs';

const setting = {
 writing:{story:'我刚放下书包，准备在练习本上写几行字。',items:'练习本与笔',details:'把练习本放到手边，前臂搭在桌上。我写字时会随着笔尖稍微向前。'},
 reading:{story:'我在图书馆找到了一本想看的书。过来一起翻翻。',items:'书和阅读架',details:'我把书放到书架上，试试看清书页时，头颈和手臂能不能放松。'},
 computer:{story:'我要在电脑上写一段文字。先看看屏幕和键盘的位置。',items:'屏幕与键盘',details:'靠着椅背时，我也想够得到键盘。字太小时，可以试着放大。'},
 phone:{story:'我想在手机上看一条消息，先给手臂找个支撑。',items:'手机与支架',details:'手机可以放在支架上，也可以用手拿着。我会把手肘放稳，再找合适的观看高度。'},
 classroom:{story:'上课了，我准备听讲，看看讲台上的内容。',items:'讲台方向',details:'我想坐在能看清黑板的位置。靠着椅背听讲时，双脚也可以放稳。'},
 eating:{story:'午餐准备好了，我到餐桌前坐一会儿。',items:'餐碗与餐匙',details:'我把碗放到容易够到的地方。舀一口饭时，身体可以自然向前一些。'},
 chat:{story:'朋友过来聊天了，我想找个能轻松面对他的位置。',items:'交谈方向',details:'我先把身体转向朋友，可以靠着椅背说话，也可以随时换个坐法。'},
 rest:{story:'刚才忙了一阵，我想放下手里的东西，在这里歇一会儿。',items:'椅背与座面',details:'我试着向后靠，让肩膀歇一歇。过一会儿也可以换个姿势，或者起来活动。'}
};
export const contexts=activities.map(activity=>({...activity,...setting[activity.id]}));
const selected=new Map();
const lookup=id=>contexts.find(context=>context.id===id);
export function currentContext(kind){
  let local,global;
  try{
    local=sessionStorage.getItem('hv-context-'+kind);
    global=sessionStorage.getItem('hv-activity');
  }catch{}
  return lookup(local) || lookup(selected.get(kind)) || lookup(global) || contexts[0];
}
export function chooseContext(kind,id){
  if(!lookup(id))return;
  selected.set(kind,id);
  try{sessionStorage.setItem('hv-context-'+kind,id);}catch{}
  window.dispatchEvent(new CustomEvent('hv-context-change',{detail:{kind,id}}));
}
// Seamless colour detail for the surfaces close enough to see in the lessons.
export function makeFinishTexture(fabric=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const g=canvas.getContext('2d');g.fillStyle='#fffdfc';g.fillRect(0,0,128,128);
 if(fabric){
  g.lineWidth=1;
  for(let i=0;i<128;i+=4){
   g.strokeStyle='#99899a30';g.beginPath();g.moveTo(i+.5,0);g.lineTo(i+.5,128);g.stroke();
   g.strokeStyle='#88798525';g.beginPath();g.moveTo(0,i+.5);g.lineTo(128,i+.5);g.stroke();
  }
 }else{
  for(let row=0;row<32;row++){
   g.beginPath();
   for(let x=0;x<=128;x+=4){
    const y=row*4+1.5*Math.sin(x*Math.PI/64+row*.63)+.55*Math.sin(x*Math.PI/32+row);
    if(x===0)g.moveTo(x,y);else g.lineTo(x,y);
   }
   g.strokeStyle=row%4===0?'#9075622b':'#ad958421';g.lineWidth=row%3===0?1.3:.7;g.stroke();
  }
 }
 const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;
 map.colorSpace=T.SRGBColorSpace;map.repeat.set(fabric?3:2,fabric?3:1);
 return map;
}

// Bake static furniture footprints into one transparent plane per room.
function contactSheet(root){
 const side=512,span=5.7,canvas=document.createElement('canvas');canvas.width=canvas.height=side;
 const g=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
 const sheet=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshBasicMaterial({
  map,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1
 }));
 sheet.name='room-floor-contacts';sheet.rotation.x=-Math.PI/2;sheet.position.y=-.043;sheet.renderOrder=-1;root.add(sheet);
 function add(x,z,rx,rz,strength=.23,angle=0){
  g.save();g.translate(side*(.5+x/span),side*(.5+z/span));g.rotate(-angle);g.scale(side*rx/span,side*rz/span);
  const shade=g.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'rgba(89,71,81,'+strength+')');shade.addColorStop(.54,'rgba(89,71,81,'+(strength*.64)+')');shade.addColorStop(1,'rgba(89,71,81,0)');
  g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();map.needsUpdate=true;
 }
 return {map,add};
}

// Authored surroundings only. Keep every prop outside the editable workstation envelope.
export function installContextRoom(scene,{kind,redraw=()=>{},entrance=false}){
 const root=new T.Group();root.name='learning-context-room';root.userData.teachingScenery=true;scene.add(root);
 const textures=new Set();
 let contacts;const finishes=new Map();
 function finish(object,type){
  if(!finishes.has(type)){const texture=makeFinishTexture(type==='fabric');finishes.set(type,texture);textures.add(texture);}
  object.material.map=finishes.get(type);
  object.material.roughness=type==='fabric'?.94:.52;
  object.castShadow=object.receiveShadow=true;
  return object;
 }
 function material(color){return new T.MeshStandardMaterial({color,roughness:.88});}
 function box(x,y,z,w,h,d,color){const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(w,h,d)*.24),material(color));m.position.set(x,y,z);m.receiveShadow=true;root.add(m);return m;}
 function sphere(x,y,z,r,color){const m=new T.Mesh(new T.SphereGeometry(r,12,8),material(color));m.position.set(x,y,z);root.add(m);return m;}
 function label(text,x,y,z,w=.7,h=.25){const c=document.createElement('canvas');c.width=512;c.height=160;const g=c.getContext('2d');g.fillStyle='#fbf3f1';g.fillRect(0,0,512,160);g.fillStyle='#655b60';g.shadowColor='#88778777';g.shadowOffsetY=1;g.shadowBlur=1.5;g.font='36px "HV WenKai", KaiTi, serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,80);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;textures.add(map);document.fonts.load('36px "HV WenKai"').then(()=>{if(!textures.has(map))return;g.clearRect(0,0,512,160);g.fillStyle='#fbf3f1';g.fillRect(0,0,512,160);g.fillStyle='#655b60';g.fillText(text,256,80);map.needsUpdate=true;redraw();});const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));mesh.position.set(x,y,z);mesh.rotation.y=Math.PI;root.add(mesh);}
 function shelf(x,z,tall=1.85){box(x,tall/2,z-.16,.78,tall,.035,0xdcd4ec);for(const side of [-1,1])box(x+side*.38,tall/2,z,.035,tall,.35,0xdcd4ec);box(x,tall,z,.78,.04,.35,0xdcd4ec);for(const y of [.15,.61,1.08,1.55]){if(y+.32>tall)continue;box(x,y,z,.72,.035,.35,0xf5ecea);for(let i=0;i<6;i++){const height=.23+(i%3)*.04;box(x-.28+i*.105,y+height/2+.025,z+.03,.07,height,.19,[0xc2aed4,0xd7deed,0xf5ecea,0xdcd4ec][i%4]);}}}
 function plant(x,z){box(x,.15,z,.25,.3,.25,0xf3eceb);for(let i=0;i<5;i++){const a=i*Math.PI*.4;const leaf=sphere(x+Math.cos(a)*.1,.43+(i%2)*.1,z+Math.sin(a)*.1,.14,0xc2aed4);leaf.scale.set(.6,1.35,.55);}}
 function windowFrame(){box(0,1.65,2.56,1.65,1.25,.045,0xdcd4ec);box(0,1.65,2.51,1.5,1.1,.025,0xf3eceb);for(const x of [-.8,0,.8])box(x,1.65,2.45,.035,1.28,.065,0xffffff);box(0,1.65,2.45,1.65,.035,.065,0xffffff);box(0,1.0,2.42,1.85,.07,.24,0xd7deed);for(const x of [-1,1])box(x,1.62,2.42,.22,1.6,.07,0xdcd4ec);for(let i=0;i<5;i++)sphere(-.55+i*.26,1.34+Math.sin(i)*.07,2.48,.14,0xd7deed);}
 function lamp(x,z){box(x,.73,z,.48,.04,.46,0xd7deed);for(const dx of [-.18,.18])for(const dz of [-.17,.17])box(x+dx,.34,z+dz,.035,.72,.035,0xdcd4ec);box(x,.78,z,.18,.04,.18,0xdcd4ec);box(x,1,z,.025,.4,.025,0xc2aed4);const shade=new T.Mesh(new T.ConeGeometry(.17,.22,20,1,true),material(0xf3eceb));shade.position.set(x,1.22,z);root.add(shade);}
 function release(){root.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});for(const t of textures)t.dispose();textures.clear();finishes.clear();root.clear();}
 function loungeSeat(x,z,angle=0){
  const seatGroup=new T.Group();root.add(seatGroup);
  // Reparent before moving the group so all pieces rotate around the seat.
  const base=finish(box(0,.16,0,.75,.22,.62,0xb8a9bb),'fabric');
  const seat=finish(box(0,.31,.03,.64,.15,.55,0xd7cbd8),'fabric');
  const back=finish(box(0,.56,-.25,.76,.49,.16,0xc9bacd),'fabric');back.rotation.x=-.09;
  seatGroup.add(base,seat,back);
  for(const sign of [-1,1]){
   seatGroup.add(finish(box(sign*.35,.39,0,.12,.29,.62,0xd3c5d6),'fabric'));
   for(const depth of [-.22,.23])seatGroup.add(box(sign*.28,.015,depth,.073,.11,.073,0xa39492));
  }
  seatGroup.position.set(x,0,z);seatGroup.rotation.y=angle;
  contacts.add(x,z,.68,.53,.34,angle);
  return seatGroup;
 }
 function diningRoom(){
  // Dishes and cabinet doors make the dining setting readable from the seat.
  box(-1.25,.45,-2.29,1.58,.90,.53,0xcbbcb6);
  finish(box(-1.25,.925,-2.29,1.66,.06,.61,0xf5ecea),'wood');
  for(const x of [-1.63,-.87]){
    box(x,.47,-2.01,.72,.76,.038,0xe7ddd7);box(x+.20,.59,-1.98,.028,.12,.026,0xb4a5a7);
  }
  for(let i=0;i<4;i++){
    const plate=new T.Mesh(new T.CylinderGeometry(.17,.14,.02,32),material(0xfff8ec));
    plate.material.roughness=.32;plate.castShadow=plate.receiveShadow=true;
    plate.position.set(-1.53,.966+i*.021,-2.25);root.add(plate);
  }
  finish(box(1.72,.70,-1.45,.96,.07,.72,0xd7c4b8),'wood');
  contacts.add(-1.25,-2.28,1.12,.52,.39);contacts.add(1.72,-1.45,.75,.58,.18);
  for(const x of [1.32,2.12])for(const z of [-1.72,-1.18]){
   box(x,.31,z,.045,.71,.045,0xb5a7a4).castShadow=true;contacts.add(x,z,.16,.14,.32);
  }
  plant(1.94,1.74);
 }
 function build(activityId){release();const {room:id}=lookup(activityId)||contexts[0];
  root.userData.context=activityId;root.userData.room=id;
  box(0,-.09,0,5.7,.08,5.7,0xf3eceb);
  for(let i=-6;i<=6;i++)box(i*.42,-.047,0,.009,.003,5.7,0xd7deed);
  contacts=contactSheet(root);textures.add(contacts.map);
  if(entrance){
   const lounge=id==='lounge',x=lounge?.85:0;
   contacts.add(0,0,.46,.40,.28);contacts.add(x,.56,lounge?.40:.78,lounge?.34:.56,.19);
   contacts.add(-.78,.05,.34,.24,.30,.4);
   for(const sx of [-1,1])for(const sz of [-1,1]){
    contacts.add(x+sx*(lounge?.165:.48),.56+sz*(lounge?.155:.315),.13,.11,.32);
   }
  }
  // Single-sided inward walls disappear when inspected from outside the room.
  for(const [x,z,ry] of [[0,2.7,Math.PI],[-2.7,0,Math.PI/2],[2.7,0,-Math.PI/2]]){const wall=new T.Mesh(new T.PlaneGeometry(5.7,2.8),material(0xf5ecea));wall.position.set(x,1.35,z);wall.rotation.y=ry;root.add(wall);}
  box(0,.08,2.65,5.6,.16,.06,0xd7deed);windowFrame();
  const rear=new T.Mesh(new T.PlaneGeometry(5.7,2.8),material(0xf5ecea));rear.position.set(0,1.35,-2.7);root.add(rear);
  if(id!=='dining' && id!=='lounge'){
  shelf(-1.65,-1.85,id==='classroom'?1.35:1.85);
  box(1.65,.48,-1.8,.65,.96,.48,0xd7deed);for(const y of [.2,.5,.8]){box(1.65,y,-1.54,.55,.23,.025,0xf3eceb);box(1.65,y,-1.52,.13,.025,.02,0xdcd4ec);}
  box(.25,1.85,-2.63,1.25,.7,.035,id==='classroom'?0xc2aed4:0xd7deed);
  for(let i=0;i<3;i++)box(-.1+i*.3,1.8,-2.60,.16,.16+i*.09,.01,0xf5ecea);
  }
  if(id==='bedroom'){
   if(activityId==='computer'){
    // A low equipment bay along the side wall keeps the screen sightline open.
    const bay=finish(box(1.88,.70,.64,.85,.07,1.38,0xc9b7a9),'wood');
    for(const x of [1.53,2.23])for(const z of [.07,1.21])box(x,.31,z,.055,.71,.055,0xb4a8a4);
    const tower=box(1.91,.32,.75,.31,.68,.53,0x9c9eab);
    for(let i=0;i<6;i++)box(1.91,.18+i*.041,.478,.19,.012,.012,0xcdd2de);
    box(1.91,.56,.478,.031,.02,.012,0xf5ecea);
    contacts.add(bay.position.x,.65,.72,1.0,.20);tower.castShadow=true;
    lamp(-1.94,1.6);label('电脑工作区',-1.7,2.25,2.5);
   }else if(activityId==='phone'){
    loungeSeat(1.69,-.87,-.80);
    lamp(2.04,.20);plant(-1.91,1.65);
    // Charging ledge beside the window.
    finish(box(-1.65,1.04,2.31,1.08,.05,.31,0xe0ccc1),'wood');
    box(-1.39,1.086,2.30,.085,.036,.108,0xf3eceb);
    label('窗边消息角',-1.7,2.25,2.5);
   }else{
    shelf(-1.95,2.25);lamp(1.85,1.8);plant(-1.95,-1.7);
    box(2.04,.35,-.9,1.0,.62,1.7,0xd7deed);box(2.04,.72,-1.45,.85,.2,.5,0xf5ecea);box(2.04,.7,-.6,.88,.12,1.0,0xdcd4ec);
    box(-1.8,.24,.8,.38,.48,.24,0xc2aed4);box(-1.8,.3,.66,.28,.2,.06,0xf3eceb);
    label('我的学习角',-1.7,2.25,2.5);
   }
  }else if(id==='library'){
   shelf(-1.85,2.3);shelf(1.85,2.3);shelf(-2.32,.45);lamp(1.9,.65);plant(1.9,-1.9);
   box(-1.85,.32,-1.5,.95,.45,.85,0xdcd4ec);box(-1.85,.78,-1.88,.95,.55,.12,0xd7deed);for(const x of [-2.3,-1.4])box(x,.54,-1.5,.12,.35,.8,0xd7deed);
   label('READ · 想象力在这里',0,2.43,2.5,1.3,.22);
  }else if(id==='dining'){
   diningRoom();
  }else if(id==='lounge'){
   const armchair=loungeSeat(-1.33,-1.82,activityId==='chat'?.64:.24);
   if(activityId==='chat')loungeSeat(1.34,-1.77,-.7);
   else{
    lamp(1.48,-1.65);
    const cushion=finish(box(0,.466,-.114,.48,.175,.16,0xd4c7b4),'fabric');
    cushion.rotation.x=-.18;armchair.add(cushion);
   }
   plant(1.97,1.65);plant(-2.20,-1.95);
   box(.2,1.55,-2.63,1.02,.74,.05,0xc0adae);box(.2,1.55,-2.59,.9,.62,.022,0xe3d9d0);
  }else{
   box(-1.8,1.75,2.48,1.2,.8,.08,0xc2aed4);label('今日任务 · 学会照顾自己',-1.8,1.78,2.425,1.1,.35);
   shelf(1.95,2.3,1.4);for(let i=0;i<4;i++){box(-2.2,.35,-1.6+i*.48,.65,.7,.43,0xdcd4ec);box(-2.21,.35,-1.84+i*.48,.5,.5,.035,0xf3eceb);}
   box(2.6,1.7,.4,.035,.9,1.25,0xd7deed);for(let i=0;i<4;i++)box(2.57,1.48+(i%2)*.4,.1+Math.floor(i/2)*.5,.01,.28,.32,0xf5ecea);
   plant(1.9,-1.8);
  }
 }
 build(currentContext(kind).id);
 const change=e=>{if(e.detail.kind!==kind)return;build(e.detail.id);redraw();};window.addEventListener('hv-context-change',change);
 return {dispose(){window.removeEventListener('hv-context-change',change);release();root.removeFromParent();}};
}
