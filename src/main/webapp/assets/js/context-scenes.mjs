import * as T from 'three';
export const contexts=[
 {id:'bedroom',name:'放学后的书桌',en:'AFTER SCHOOL',story:'书包刚放下，今天的学习时间开始了。先给身体和常用物品找个舒服的位置。',items:'窗边书桌 · 书包 · 收纳柜 · 休息角'},
 {id:'library',name:'图书馆的午后',en:'A QUIET AFTERNOON',story:'找到一本想读的书，在安静的阅读角坐下。看清书页，也给肩颈留一点轻松。',items:'整墙藏书 · 阅读灯 · 窗景 · 沙发'},
 {id:'classroom',name:'教室里的新任务',en:'A NEW CHALLENGE',story:'下一项课堂任务开始了。观察同学的工位，再试着安排适合自己的学习空间。',items:'黑板 · 公告栏 · 书架 · 储物格'}
];
const defaults={studio:'bedroom',judgment:'classroom',demonstration:'library',firstperson:'bedroom'};
export function currentContext(kind){let id;try{id=sessionStorage.getItem('hv-context-'+kind);}catch{}return contexts.find(c=>c.id===id)||contexts.find(c=>c.id===defaults[kind])||contexts[0];}
export function chooseContext(kind,id){if(!contexts.some(c=>c.id===id))return;try{sessionStorage.setItem('hv-context-'+kind,id);}catch{}window.dispatchEvent(new CustomEvent('hv-context-change',{detail:{kind,id}}));}
// Authored surroundings only. Keep every prop outside the editable workstation envelope.
export function installContextRoom(scene,{kind,redraw=()=>{}}){
 const root=new T.Group();root.name='learning-context-room';root.userData.teachingScenery=true;scene.add(root);
 const textures=new Set();
 function material(color){return new T.MeshStandardMaterial({color,roughness:.88});}
 function box(x,y,z,w,h,d,color){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);m.receiveShadow=true;root.add(m);return m;}
 function sphere(x,y,z,r,color){const m=new T.Mesh(new T.SphereGeometry(r,12,8),material(color));m.position.set(x,y,z);root.add(m);return m;}
 function label(text,x,y,z,w=.7,h=.25){const c=document.createElement('canvas');c.width=512;c.height=160;const g=c.getContext('2d');g.fillStyle='#f3f7ff';g.fillRect(0,0,512,160);g.fillStyle='#5476a8';g.font='36px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,80);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;textures.add(map);const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));mesh.position.set(x,y,z);mesh.rotation.y=Math.PI;root.add(mesh);}
 function shelf(x,z,tall=1.85){box(x,tall/2,z-.16,.78,tall,.035,0xb6cbed);for(const side of [-1,1])box(x+side*.38,tall/2,z,.035,tall,.35,0xb6cbed);box(x,tall,z,.78,.04,.35,0xb6cbed);for(const y of [.15,.61,1.08,1.55]){if(y+.32>tall)continue;box(x,y,z,.72,.035,.35,0xf3f7ff);for(let i=0;i<6;i++){const height=.23+(i%3)*.04;box(x-.28+i*.105,y+height/2+.025,z+.03,.07,height,.19,[0x84a9dc,0xc1d5f0,0xf1f6ff,0xa2b8d8][i%4]);}}}
 function plant(x,z){box(x,.15,z,.25,.3,.25,0xd4e3fa);for(let i=0;i<5;i++){const a=i*Math.PI*.4;const leaf=sphere(x+Math.cos(a)*.1,.43+(i%2)*.1,z+Math.sin(a)*.1,.14,0x9ab6cd);leaf.scale.set(.6,1.35,.55);}}
 function windowFrame(){box(0,1.65,2.56,1.65,1.25,.045,0xa9cbed);box(0,1.65,2.51,1.5,1.1,.025,0xe5f3ff);for(const x of [-.8,0,.8])box(x,1.65,2.45,.035,1.28,.065,0xffffff);box(0,1.65,2.45,1.65,.035,.065,0xffffff);box(0,1.0,2.42,1.85,.07,.24,0xc7dafa);for(const x of [-1,1])box(x,1.62,2.42,.22,1.6,.07,0xb8cfee);for(let i=0;i<5;i++)sphere(-.55+i*.26,1.34+Math.sin(i)*.07,2.48,.14,0xc6dcef);}
 function lamp(x,z){box(x,.73,z,.48,.04,.46,0xc5d9f4);for(const dx of [-.18,.18])for(const dz of [-.17,.17])box(x+dx,.34,z+dz,.035,.72,.035,0xadc5e8);box(x,.78,z,.18,.04,.18,0x8fafdd);box(x,1,z,.025,.4,.025,0x89a7d4);const shade=new T.Mesh(new T.ConeGeometry(.17,.22,20,1,true),material(0xe8f1ff));shade.position.set(x,1.22,z);root.add(shade);}
 function release(){root.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});for(const t of textures)t.dispose();textures.clear();root.clear();}
 function build(id){release();root.userData.context=id;
  box(0,-.09,0,5.7,.08,5.7,0xe4edf9);
  for(let i=-6;i<=6;i++)box(i*.42,-.047,0,.009,.003,5.7,0xd3e0f1);
  // Single-sided inward walls disappear when inspected from outside the room.
  for(const [x,z,ry] of [[0,2.7,Math.PI],[-2.7,0,Math.PI/2],[2.7,0,-Math.PI/2]]){const wall=new T.Mesh(new T.PlaneGeometry(5.7,2.8),material(0xf0f5ff));wall.position.set(x,1.35,z);wall.rotation.y=ry;root.add(wall);}
  box(0,.08,2.65,5.6,.16,.06,0xc5d7f0);windowFrame();
  const rear=new T.Mesh(new T.PlaneGeometry(5.7,2.8),material(0xeaf2ff));rear.position.set(0,1.35,-2.7);root.add(rear);
  shelf(-1.65,-1.85,id==='classroom'?1.35:1.85);
  box(1.65,.48,-1.8,.65,.96,.48,0xc1d7f5);for(const y of [.2,.5,.8]){box(1.65,y,-1.54,.55,.23,.025,0xe8f2ff);box(1.65,y,-1.52,.13,.025,.02,0x96b6e2);}
  const rearArt=box(.25,1.85,-2.63,1.25,.7,.035,id==='classroom'?0x88acd9:0xc3ddfa);
  for(let i=0;i<3;i++)box(-.1+i*.3,1.8,-2.60,.16,.16+i*.09,.01,0xf4f8ff);
  if(id==='bedroom'){
   shelf(-1.95,2.25);lamp(1.85,1.8);plant(-1.95,-1.7);
   box(2.04,.35,-.9,1.0,.62,1.7,0xc0d6f5);box(2.04,.72,-1.45,.85,.2,.5,0xf4f8ff);box(2.04,.7,-.6,.88,.12,1.0,0xa5c5f1);
   box(-1.8,.24,.8,.38,.48,.24,0x87a9dc);box(-1.8,.3,.66,.28,.2,.06,0xd4e4fc);
   label('我的学习角',-1.7,2.25,2.5);
  }else if(id==='library'){
   shelf(-1.85,2.3);shelf(1.85,2.3);shelf(-2.32,.45);lamp(1.9,.65);plant(1.9,-1.9);
   box(-1.85,.32,-1.5,.95,.45,.85,0xabc9ef);box(-1.85,.78,-1.88,.95,.55,.12,0xc7dcf8);for(const x of [-2.3,-1.4])box(x,.54,-1.5,.12,.35,.8,0xb8d0f1);
   label('READ · 想象力在这里',0,2.43,2.5,1.3,.22);
  }else{
   box(-1.8,1.75,2.48,1.2,.8,.08,0x7d9fc5);label('今日任务 · 学会照顾自己',-1.8,1.78,2.425,1.1,.35);
   shelf(1.95,2.3,1.4);for(let i=0;i<4;i++){box(-2.2,.35,-1.6+i*.48,.65,.7,.43,0xb6cfee);box(-2.21,.35,-1.84+i*.48,.5,.5,.035,0xe4efff);}
   box(2.6,1.7,.4,.035,.9,1.25,0xb7d2f4);for(let i=0;i<4;i++)box(2.57,1.48+(i%2)*.4,.1+Math.floor(i/2)*.5,.01,.28,.32,0xf7faff);
   plant(1.9,-1.8);
  }
 }
 build(currentContext(kind).id);
 const change=e=>{if(e.detail.kind!==kind)return;build(e.detail.id);redraw();};window.addEventListener('hv-context-change',change);
 return {dispose(){window.removeEventListener('hv-context-change',change);release();root.removeFromParent();}};
}
