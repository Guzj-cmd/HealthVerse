import * as THREE from 'three';
import { observedGeometry } from './reflection-observed-geometry.mjs?v=reference3';
import { furnitureBoxes } from './reflection-collision.mjs?v=reference3';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// All dimensions describe a teaching set in metres. Recorded object classes
// select the props; the monocular detector cannot measure their real depth.
const deskTop = .745;
const aliases = {
  tv:'screen', '显示屏':'screen', '笔记本电脑':'laptop', '座椅':'chair', '沙发':'couch',
  '桌面':'table', 'dining table':'table', '床':'bed', '键盘':'keyboard', '鼠标':'mouse',
  '水杯':'cup', '水瓶':'bottle', '书本':'book', '手机':'phone', 'cell phone':'phone',
  '遥控器':'remote', '背包':'bag', backpack:'bag', '包袋':'bag', handbag:'bag',
  '绿植':'plant', 'potted plant':'plant', '时钟':'clock',
  '音箱':'speaker','音响':'speaker','电脑主机':'computer_tower','主机':'computer_tower','computer tower':'computer_tower',
  '镜子':'mirror','窗户':'window','窗帘':'curtain','风扇':'fan','落地扇':'fan',
  '空调':'air_conditioner','air conditioner':'air_conditioner','柜子':'cabinet','垃圾桶':'bin'
};

export function createReflectionRoom(scene) {
  const room = new THREE.Group();
  scene.add(room);
  const materials = new Map();
  const geometries = new Map();
  const textures = [];
  function material(color) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({color,roughness:.83}));
    return materials.get(color);
  }
  function mesh(parent, shapeKey, build, color, x, y, z) {
    if (!geometries.has(shapeKey)) geometries.set(shapeKey, build());
    const item = new THREE.Mesh(geometries.get(shapeKey), material(color));
    item.position.set(x,y,z);
    parent.add(item);
    return item;
  }
  function panel(parent,x,y,z,w,h,d,r,color) {
    const radius = Math.min(r,w/2,h/2,d/2);
    return mesh(parent,[w,h,d,radius].join(':'),()=>new RoundedBoxGeometry(w,h,d,2,radius),color,x,y,z);
  }
  function cylinder(parent,x,y,z,top,bottom,h,color) {
    return mesh(parent,['c',top,bottom,h].join(':'),()=>new THREE.CylinderGeometry(top,bottom,h,28),color,x,y,z);
  }
  function ball(parent,x,y,z,rx,ry,rz,color) {
    const m = mesh(parent,'sphere',()=>new THREE.SphereGeometry(1,24,16),color,x,y,z);
    m.scale.set(rx,ry,rz);
    return m;
  }
  const group = () => {const g = new THREE.Group(); room.add(g); return g;};
  const white = '#fbf3f1', ice = '#d3dceb', veneer = '#d3dceb', metal = '#b8bebc';
  const textile = '#83a9d9', edge = '#688bbd';
  const alloy='#b0a9ae', oak='#86818b', ink='#41495c', glass='#41495c';
  const porcelain='#ede5e8', canvasBlue='#738cc4', seam='#86818b';
  // Keep component finishes distinct when tinting an instance with its archived swatch.
  function finish(color,roughness,metalness,tint) {
    const m=material(color);
    m.roughness=roughness;m.metalness=metalness;m.userData.tint=tint;
  }
  finish(alloy,.27,.66,.08);finish(oak,.52,0,.20);finish(ink,.42,.24,.08);
  finish(glass,.18,.38,.07);finish(porcelain,.25,.06,.28);
  finish(canvasBlue,.97,0,.52);finish(seam,.96,0,.44);
  finish('#86818b',.34,.51,.10);finish('#aac5d6',.22,.18,.18);
  finish('#b8bebc',.55,0,.25);finish('#ede5e8',.43,0,.19);
  finish('#41495c',.28,.16,.12);finish('#d3dceb',.25,.17,.16);
  function finishTexture(woven, finishes) {
    const tile=document.createElement('canvas');tile.width=tile.height=128;
    const brush=tile.getContext('2d');const pixels=brush.createImageData(128,128);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const index=(y*128+x)*4;
      const value=woven ? 222+((x%4<2)!==(y%4<2)?19:2) :
        Math.round(239+7*Math.sin(y*.8+1.4*Math.sin(x*Math.PI/64)) + 6*Math.sin(y*.18+Math.sin(x*Math.PI/32)));
      pixels.data.set([value,value,value,255],index);
    }
    brush.putImageData(pixels,0,0);
    const map=new THREE.CanvasTexture(tile);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.repeat.set(woven?5:2,woven?5:2);textures.push(map);
    for(const color of finishes){
      const m=material(color);m.map=map;m.bumpMap=map;m.bumpScale=woven?.0013:.0006;
    }
  }
  finishTexture(true,[canvasBlue,seam]);finishTexture(false,[oak,'#b8bebc']);
  function rod(parent,a,b,top,bottom,color) {
    const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const m=cylinder(parent,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,top,bottom,v.length(),color);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
    return m;
  }
  function turned(parent,name,profile,color) {
    return mesh(parent,'lathe:'+name,()=>new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),40),color,0,0,0);
  }
  function piping(parent,x,y,z,w,d,r,color) {
    const curve=new THREE.CurvePath();
    const points=[];
    for (const [cx,cz,start] of [[w/2-r,d/2-r,0],[-w/2+r,d/2-r,90],[-w/2+r,-d/2+r,180],[w/2-r,-d/2+r,270]]) {
      for(let i=0;i<=5;i++) {
        const angle=(start+i*18)*Math.PI/180;
        points.push(new THREE.Vector3(cx+r*Math.cos(angle),0,cz+r*Math.sin(angle)));
      }
    }
    for(let i=0;i<points.length;i++)curve.add(new THREE.LineCurve3(points[i],points[(i+1)%points.length]));
    return mesh(parent,'seam:'+w+':'+d+':'+r,()=>new THREE.TubeGeometry(curve,64,.002,5,true),color,x,y,z);
  }
  // The low stage and soft contact shadows give the whole scene a shared floor.
  const stage=group();
  panel(stage,0,-.055,.20,2.52,.10,2.24,.045,'#d3dceb');
  panel(stage,0,-.013,.20,2.50,.026,2.22,.012,'#fbf3f1').receiveShadow=true;
  const c = document.createElement('canvas');
  c.width=c.height=96;
  const ctx=c.getContext('2d');
  const gradient=ctx.createRadialGradient(48,48,0,48,48,46);
  gradient.addColorStop(0,'rgba(64,88,129,0.28)');
  gradient.addColorStop(.55,'rgba(75,97,136,0.12)');
  gradient.addColorStop(1,'rgba(75,97,136,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
  const shadowMap=new THREE.CanvasTexture(c);
  textures.push(shadowMap);
  const shadowMaterial=new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
  const shadowGeometry=new THREE.PlaneGeometry(1,1);
  function shadow(parent,x,z,w,d) {
    const m=new THREE.Mesh(shadowGeometry,shadowMaterial);
    m.position.set(x,.002,z); m.rotation.x=-Math.PI/2;m.scale.set(w,d,1);parent.add(m);
  }

  const chair=group();
  shadow(chair,0,-.015,.88,.85);
  // Shadows under each toe give the seated and standing rig a ground contact.
  const footContact=group();
  const soleShadows=[0,1].map(()=>{
    const m=new THREE.Mesh(shadowGeometry,shadowMaterial.clone());
    const pivot=new THREE.Group();footContact.add(pivot);pivot.add(m);
    m.rotation.x=-Math.PI/2;
    return m;
  });
  for(const x of [-.182,.182])for(const z of [-.18,.16]){
    rod(chair,[x*1.16,.013,z*1.18],[x*.83,.416,z*.82],.022,.013,oak);
    cylinder(chair,x*1.16,.008,z*1.18,.014,.014,.016,ink);
  }
  panel(chair,0,.416,0,.451,.044,.423,.02,oak);
  panel(chair,0,.454,.004,.471,.080,.458,.038,canvasBlue);
  piping(chair,0,.453,.004,.473,.460,.048,seam);
  for(const x of [-.16,.16])rod(chair,[x,.414,-.157],[x*.96,.835,-.24],.014,.019,alloy);
  const backrest=new THREE.Group();chair.add(backrest);backrest.position.set(0,.758,-.216);backrest.rotation.x=-.12;
  panel(backrest,0,0,-.016,.452,.345,.070,.032,oak);
  panel(backrest,0,.005,.014,.446,.327,.080,.037,canvasBlue);
  // Only one support is shown at the pelvis, even when two seating classes
  // overlap in the source image. Its upper surface is just below the hips.
  const sofa=group();
  shadow(sofa,0,-.015,1.15,.87);
  for(const x of [-.48,.48])for(const z of [-.20,.24])rod(sofa,[x*1.08,.004,z*1.07],[x,.166,z],.034,.020,oak);
  panel(sofa,0,.158,.025,1.15,.056,.613,.024,oak);
  panel(sofa,0,.282,.007,1.22,.236,.705,.09,canvasBlue);
  panel(sofa,0,.577,-.267,1.20,.55,.177,.085,canvasBlue).rotation.x=-.085;
  for(const x of [-.248,.248]){
    const cushion=panel(sofa,x,.661,-.176,.491,.385,.158,.074,canvasBlue);
    cushion.rotation.x=-.16;
    panel(sofa,x,.440,.051,.492,.110,.544,.053,canvasBlue);
    piping(sofa,x,.446,.051,.492,.545,.056,seam);
  }
  for(const x of [-.564,.564])panel(sofa,x,.492,.009,.151,.278,.644,.073,canvasBlue);
  const bed=group();
  shadow(bed,-.36,-.03,1.75,.95);
  panel(bed,-.33,.229,-.05,1.58,.448,.72,.050,veneer);
  panel(bed,-.33,.473,-.05,1.60,.045,.74,.018,white);

  const desk=group();
  shadow(desk,0,.733,1.67,.96);
  for(const x of [-.645,.645])for(const z of [.485,.991]) {
    rod(desk,[x*1.025,.012,z],[x*.94,.702,z],.030,.018,oak);
    cylinder(desk,x*1.025,.008,z,.018,.019,.014,ink);
  }
  panel(desk,0,.674,1.00,1.29,.062,.035,.012,veneer);
  panel(desk,0,deskTop-.028,.735,1.45,.047,.64,.018,oak);
  panel(desk,0,deskTop-.005,.735,1.45,.010,.64,.005,'#b8bebc');
  panel(desk,.365,.653,.73,.42,.099,.46,.014,'#ede5e8');
  panel(desk,.365,.655,.493,.404,.079,.017,.006,'#b8bebc');
  panel(desk,.365,.664,.481,.099,.008,.015,.003,alloy);

  const props = new Map();
  function prop(kind,x,z) {
    const g=group(); g.position.set(x,deskTop,z); props.set(kind,g); return g;
  }
  // Both display types face the learner (-Z), resting on the same tabletop.
  const monitor=prop('screen',-.11,.924);
  panel(monitor,0,.008,.005,.202,.016,.148,.007,alloy);
  panel(monitor,0,.105,.019,.051,.188,.038,.014,alloy).rotation.x=-.09;
  const screenBody=new THREE.Group();monitor.add(screenBody);screenBody.position.set(0,.319,0);screenBody.rotation.x=-.042;
  panel(screenBody,0,0,0,.538,.306,.025,.01,ink);
  panel(screenBody,0,.004,-.015,.524,.278,.006,.003,glass);
  panel(screenBody,0,-.142,-.013,.528,.013,.005,.002,'#86818b');
  panel(screenBody,0,-.026,.018,.330,.16,.021,.009,'#86818b');
  for(let i=0;i<10;i++)panel(screenBody,-.088+i*.019,.060,.014,.012,.002,.003,.001,ink);
  const cableCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(.058,.245,.021),new THREE.Vector3(.046,.131,.047),
    new THREE.Vector3(.052,.019,.063),new THREE.Vector3(.105,.005,.075),
    new THREE.Vector3(.164,.005,.099)]);
  mesh(monitor,'monitorCable',()=>new THREE.TubeGeometry(cableCurve,18,.0025,6,false),ink,0,0,0);
  const laptop=prop('laptop',-.12,.744);
  panel(laptop,0,.008,0,.335,.016,.22,.007,metal);
  panel(laptop,0,.017,.012,.303,.003,.109,.001,ice);
  panel(laptop,0,.110,.115,.333,.205,.014,.006,edge).rotation.x=.12;
  panel(laptop,0,.111,.107,.309,.184,.003,.001,'#d3dceb').rotation.x=.12;
  const keyboard=prop('keyboard',-.10,.528);
  panel(keyboard,0,.009,0,.32,.018,.115,.007,ice);
  for(let i=0;i<4;i++)panel(keyboard,0,.019,-.036+i*.024,.293,.004,.014,.002,'#c2aed4');
  const mouse=prop('mouse',.164,.53);
  ball(mouse,0,.018,0,.031,.022,.047,metal);
  const cup=prop('cup',.48,.894);
  turned(cup,'mug',[[.001,.003],[.029,.003],[.033,.007],[.036,.023],[.043,.093],[.042,.103],[.039,.105],[.037,.100],[.032,.025],[.001,.016]],porcelain);
  cylinder(cup,0,.085,0,.038,.036,.002,'#41495c');
  const handle=mesh(cup,'ring',()=>new THREE.TorusGeometry(.028,.0065,10,28),porcelain,.044,.059,0);
  handle.scale.set(.73,1,1);
  const bottle=prop('bottle',.59,.92);
  turned(bottle,'bottle',[[.001,.003],[.033,.003],[.037,.010],[.038,.023],[.038,.155],[.036,.171],[.028,.183],[.018,.192],[.017,.222],[.001,.222]],'#aac5d6');
  const bottleGlass=material('#aac5d6');bottleGlass.transparent=true;bottleGlass.opacity=.54;bottleGlass.depthWrite=false;
  turned(bottle,'bottleLiquid',[[.001,.008],[.033,.008],[.035,.02],[.035,.144],[.033,.147],[.001,.146]],'#96b6c5');
  cylinder(bottle,0,.093,0,.0385,.0385,.055,'#d3dceb');
  cylinder(bottle,0,.220,0,.019,.019,.027,'#41495c');
  const book=prop('book',-.48,.71);
  panel(book,0,.013,0,.181,.026,.221,.007,'#c2aed4');
  panel(book,0,.024,0,.174,.009,.214,.003,white);
  const phone=prop('phone',.34,.56), remote=prop('remote',.53,.59);
  panel(phone,0,.006,0,.065,.012,.13,.005,edge);
  panel(phone,0,.013,0,.061,.003,.124,.0015,glass);
  panel(remote,0,.007,0,.042,.014,.12,.005,metal);
  const plant=prop('plant',-.56,.935);
  cylinder(plant,0,.035,0,.043,.036,.070,white);
  for(const [x,y,z] of [[0,.112,0],[-.025,.099,.006],[.02,.101,-.008]])
    ball(plant,x,y,z,.018,.043,.018,'#738cc4');
  const clock=prop('clock',.30,.948);
  cylinder(clock,0,.062,0,.056,.056,.037,alloy).rotation.x=Math.PI/2;
  cylinder(clock,0,.062,-.022,.050,.050,.008,porcelain).rotation.x=Math.PI/2;
  panel(clock,-.007,.068,-.027,.004,.025,.004,.001,ink).rotation.z=.9;
  panel(clock,.005,.077,-.028,.003,.033,.004,.001,ink).rotation.z=-.32;
  for(const x of [-.034,.034])rod(clock,[x,.002,-.01],[x*.73,.026,.003],.006,.005,ink);
  const bag=group();
  panel(bag,-.88,.153,.38,.213,.306,.147,.052,edge);
  panel(bag,-.88,.11,.297,.158,.109,.035,.015,textile);
  const tabletop = new Set(['table',...props.keys()]);
  // Models here are scaled by each archived instance, including multiple instances of one category.
  const devices=new Map();
  function device(kind){
    const model=new THREE.Group();devices.set(kind,model);return model;
  }
  function dial(g,x,y,z,r,depth,color){
    const m=cylinder(g,x,y,z,r,r,depth,color);m.rotation.x=Math.PI/2;return m;
  }
  const speaker=device('speaker');
  panel(speaker,0,.143,0,.158,.286,.141,.013,'#41495c');
  panel(speaker,0,.144,.072,.146,.267,.008,.007,ink);
  for(const [r,y] of [[.053,.101],[.023,.211]]){
    dial(speaker,0,y,.078,r,.013,alloy);
    dial(speaker,0,y,.085,r*.89,.012,'#354253');
    ball(speaker,0,y,.092,r*.44,r*.44,r*.17,ink);
  }
  const tower=device('computer_tower');
  panel(tower,0,.255,0,.224,.49,.405,.015,'#3c4959');
  panel(tower,0,.255,.202,.213,.47,.016,.008,ink);
  for(let i=0;i<12;i++)panel(tower,0,.094+i*.016,.214,.15,.005,.004,.002,'#86818b');
  dial(tower,.061,.432,.215,.012,.004,'#9ebfcb');
  for(const x of [-.057,-.026])panel(tower,x,.421,.215,.017,.008,.003,.001,alloy);
  for(const x of [-.074,.074])for(const z of [-.152,.152])cylinder(tower,x,.008,z,.013,.014,.016,ink);
  const fan=device('fan');
  cylinder(fan,0,.022,0,.164,.176,.035,'#98a9b5');
  cylinder(fan,0,.34,0,.015,.022,.63,alloy);
  panel(fan,0,.68,0,.075,.136,.10,.024,'#aabac6');
  const blades=3,rotorY=.838;
  for(let i=0;i<blades;i++){
    const angle=i*Math.PI*2/blades;
    const blade=ball(fan,Math.sin(angle)*.065,rotorY+Math.cos(angle)*.065,.043,.039,.071,.009,'#b0a9ae');
    blade.rotation.z=-angle-.31;
  }
  for(const radius of [.059,.10,.143,.158]){
    mesh(fan,'fan-ring-'+radius,()=>new THREE.TorusGeometry(radius,.0028,6,40),alloy,0,rotorY,.066);
  }
  for(let i=0;i<12;i++){
    const a=Math.PI*i/6;
    rod(fan,[0,rotorY,.074],[Math.sin(a)*.156,rotorY+Math.cos(a)*.156,.061],.0017,.002,alloy);
  }
  dial(fan,0,rotorY,.077,.027,.016,porcelain);
  const bin=device('bin');
  turned(bin,'wastebasket',[[.001,.006],[.097,.006],[.129,.282],[.13,.29],[.122,.296],[.117,.281],[.088,.025],[.001,.025]],'#94a7b3');
  cylinder(bin,0,.031,0,.088,.087,.005,'#41495c');
  const cabinetModel=device('cabinet');
  panel(cabinetModel,0,.45,0,.82,.87,.38,.017,'#b0a9ae');
  for(const x of [-.199,.199]){
    panel(cabinetModel,x,.46,.194,.389,.80,.019,.008,'#b0a9ae');
    panel(cabinetModel,x*.19,.505,.215,.013,.106,.024,.005,alloy);
  }
  panel(cabinetModel,0,.898,0,.85,.025,.399,.009,oak);
  const deviceSize={speaker:[.158,.286,.15],computer_tower:[.224,.5,.419],fan:[.352,1,.35],
    bin:[.26,.296,.26],cabinet:[.85,.91,.40]};
  function showDefault(frame,seated,seatBlend) {
    const kinds=new Set((frame?.detections||[]).map(d=>
      aliases[d.sourceLabel] || aliases[d.label] || d.type || d.sourceLabel));
    const haveSeat = seated || kinds.has('chair') || kinds.has('couch') || kinds.has('bed');
    chair.visible=haveSeat && (kinds.has('chair') || (!kinds.has('couch') && !kinds.has('bed')));
    sofa.visible=haveSeat && !chair.visible && kinds.has('couch');
    bed.visible=haveSeat && !chair.visible && !sofa.visible;
    // A free-standing learner needs clear space at the feet.
    const seatZ=-.44*(1-seatBlend);
    for(const support of [chair,sofa,bed])support.position.z=seatZ;
    desk.visible=[...kinds].some(k=>tabletop.has(k));
    for(const [kind,g] of props)g.visible=kinds.has(kind);
    if(laptop.visible && monitor.visible) {
      monitor.position.x=-.29;laptop.position.x=.18;
    } else {
      monitor.position.x=-.11;laptop.position.x=-.12;
    }
    bag.visible=kinds.has('bag');
  }
  const frontMeshes=[];
  const ghostMaterials=new Map();
  for(const group of [desk,...props.values()]) group.traverse(node=>{
    if(!node.isMesh || node.material===shadowMaterial)return;
    const solid=node.material;
    if(!ghostMaterials.has(solid)) {
      const ghost=solid.clone();
      ghost.transparent=true;ghost.opacity=.14;ghost.depthWrite=false;
      ghostMaterials.set(solid,ghost);
    }
    frontMeshes.push({node,solid,ghost:ghostMaterials.get(solid)});
  });
  let faded=false;
  function setFrontCutaway(enabled){
    if(enabled===faded)return;
    faded=enabled;
    for(const {node,solid,ghost} of frontMeshes)node.material=faded?ghost:solid;
  }
  const back=group(), recorded=group(), floor=group();
  const prototypeGroups=[chair,sofa,bed,desk,bag,...props.values()];
  function markSolids(group,kind){
    group.traverse(node=>{
      if(!node.isMesh || node.material===shadowMaterial)return;
      const type=node.geometry?.type;
      if(!['BoxGeometry','RoundedBoxGeometry','CylinderGeometry','LatheGeometry'].includes(type))return;
      node.geometry.computeBoundingBox();
      const size=node.geometry.boundingBox.getSize(new THREE.Vector3());
      // Exclude decorative key rows, cables, piping and monitor vents.
      if(Math.max(size.x,size.y,size.z)<.10 || size.length()<.16)return;
      node.userData.solidKind=kind;
    });
  }
  for(const [g,kind] of [[desk,'table'],[chair,'chair'],[sofa,'couch'],[bed,'bed'],[monitor,'screen'],[laptop,'laptop'],[bin,'bin'],[cabinetModel,'cabinet'],[bottle,'bottle'],[speaker,'speaker']])markSolids(g,kind);
  for(const node of chair.children){
    if(node.userData.solidKind==='chair' && Math.abs(node.position.y-.454)<.001 && node.isMesh)
      node.userData.solidKind='seat';
  }
  let collisionNodes=[];
  function collisionShapes(location,yaw,frame){
    const solids=furnitureBoxes(collisionNodes,location,yaw,primaryChair);
    if(frame?.foregroundSeat>0){
      const weight=frame.foregroundSeat*(1-.72*THREE.MathUtils.smoothstep(frame.seatBlend??1,.12,.97));
      const inverse=yaw.clone().invert();
      if(weight>0)solids.cameraPassage={weight,side:frame.foregroundSeatSide||0,
        toward:new THREE.Vector3(towardX,0,towardZ).applyQuaternion(inverse),
        across:new THREE.Vector3(rightX,0,rightZ).applyQuaternion(inverse)};
    }
    return solids;
  }
  const supportTypes={chair,couch:sofa,bed};
  const boardWidth=4.5, boardHeight=2.18, boardZ=-1.35, viewAngle=1.02;
  const rightX=Math.cos(viewAngle), rightZ=-Math.sin(viewAngle);
  const towardX=Math.sin(viewAngle), towardZ=Math.cos(viewAngle);
  back.rotation.y=floor.rotation.y=viewAngle;
  const limit=THREE.MathUtils.clamp;
  const shotMaterials=[],shotGeometry=[],shotTextures=[],cutaways=[];
  const permanentShapes=new Set(geometries.keys());
  let currentShot, activeSupport, inferredSupport, hasRecordedRoom=false;
  let workYaw=null;
  const objectModels=new Map();
  const contactSurfaces=[];
  let requestedSeatHeight=.494,primaryChair=null;
  const contactBounds={
    table:[-.725,.415,.725,1.055,deskTop],
    keyboard:[-.15,-.054,.15,.054,.021],
    laptop:[-.15,-.043,.15,.065,.019],
    mouse:[-.023,-.031,.023,.031,.039],
    armrest:[-.035,-.155,.035,.155,.024]
  };
  function registerSurface(object,kind,id){
    if(!Object.hasOwn(contactBounds,kind))return;
    const [xmin,zmin,xmax,zmax,y]=contactBounds[kind];
    const local=new THREE.Box3(new THREE.Vector3(xmin,y-.002,zmin),new THREE.Vector3(xmax,y,zmax));
    contactSurfaces.push({object,kind,id,box:new THREE.Box3(),update(){
      object.updateWorldMatrix(true,false);
      this.box.copy(local).applyMatrix4(object.matrixWorld);
    },closestPoint(point,out=new THREE.Vector3()){
      out.copy(point);object.worldToLocal(out);
      out.x=THREE.MathUtils.clamp(out.x,xmin,xmax);
      out.y=y;out.z=THREE.MathUtils.clamp(out.z,zmin,zmax);
      return object.localToWorld(out);
    }});
  }
  function handSupports(){
    const active=contactSurfaces.filter(s=>s.object.visible);
    for(const s of active)s.update();
    return active;
  }
  const handheld=new Set(['bottle','cup','mouse','book','phone','remote','bag']);
  const offsetWorld=new THREE.Vector3(), parentRotation=new THREE.Quaternion();
  let cameraX=0,cameraZ=3.5;
  function setCameraPosition(position) {
    cameraX=position.x;cameraZ=position.z;
    back.visible=hasRecordedRoom && cameraX*towardX+cameraZ*towardZ>boardZ+.18;
  }
  function clearRecordedRoom() {
    for(const group of [recorded,back,floor])group.clear();
    for(const m of shotMaterials)m.dispose();
    for(const g of shotGeometry)g.dispose();
    for(const t of shotTextures)t.dispose();
    for(const [key,shape] of geometries)if(!permanentShapes.has(key)){
      shape.dispose();geometries.delete(key);
    }
    shotMaterials.length=shotGeometry.length=shotTextures.length=cutaways.length=0;
    activeSupport=inferredSupport=primaryChair=null;workYaw=null;objectModels.clear();contactSurfaces.length=0;
  }
  // A small neutral fill keeps the sampled surface visible under teaching lights.
  const pigment=(hex,fallback,amount)=>new THREE.Color(hex||fallback).lerp(
    new THREE.Color(fallback),hex?amount:0);
  function surface(parent,geometry,colors) {
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors.flatMap(c=>[c.r,c.g,c.b]),3));
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93});
    const mesh=new THREE.Mesh(geometry,mat);
    parent.add(mesh);shotGeometry.push(geometry);shotMaterials.push(mat);
    return mesh;
  }
  function shell(frame) {
    const p=frame.palette||{};
    const lower=[p.middleLeft||p.upperLeft,p.middleRight||p.upperRight];
    const upper=[p.upperLeft||lower[0],p.upperRight||lower[1]];
    const colors=[...upper,...lower].map(c=>pigment(c,'#ede5e8',.55));
    const wall=surface(back,new THREE.PlaneGeometry(boardWidth,boardHeight),colors);
    wall.position.set(0,boardHeight/2,boardZ);
    const floors=[p.floorLeft,p.floorRight].map(c=>pigment(c,'#b8bebc',.41));
    const deck=surface(floor,new THREE.PlaneGeometry(boardWidth,3.2),[...floors,...floors]);
    deck.rotation.x=-Math.PI/2;deck.position.z=boardZ+1.6;
    deck.receiveShadow=true;
    // A fine matte grain anchors the reconstruction without assuming tile or wood.
    const grainCanvas=document.createElement('canvas');grainCanvas.width=grainCanvas.height=128;
    const grainCtx=grainCanvas.getContext('2d'),grainPixels=grainCtx.createImageData(128,128);
    let seed=761;
    for(let i=0;i<grainPixels.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const value=125+(seed%26);grainPixels.data.set([value,value,value,255],i);
    }
    grainCtx.putImageData(grainPixels,0,0);
    const grain=new THREE.CanvasTexture(grainCanvas);
    grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(10,7);
    deck.material.bumpMap=grain;deck.material.bumpScale=.004;shotTextures.push(grain);
    // A teaching finish on the floor, tinted by the two observed floor samples.
    const timber=document.createElement('canvas');timber.width=768;timber.height=512;
    const wood=timber.getContext('2d');
    for(let row=0;row<16;row++){
      const offset=row%3*76;
      for(let col=-1;col<5;col++){
        const x=col*224+offset,y=row*32;
        const hue=241+(Math.abs(row*7+col*3)%12);
        wood.fillStyle='rgb('+hue+','+(hue-2)+','+(hue-5)+')';wood.fillRect(x,y,224,32);
        wood.fillStyle='rgba(102,85,74,.20)';wood.fillRect(x,y,224,1.3);wood.fillRect(x,y,1.3,32);
        for(let line=0;line<8;line++){
          wood.beginPath();wood.strokeStyle='rgba(140,112,91,.12)';wood.lineWidth=.65;
          const y0=y+3+line*3.6;wood.moveTo(x+2,y0);wood.bezierCurveTo(x+65,y0-2,x+152,y0+3,x+221,y0);wood.stroke();
        }
      }
    }
    const timberMap=new THREE.CanvasTexture(timber);timberMap.colorSpace=THREE.SRGBColorSpace;
    deck.material.map=timberMap;shotTextures.push(timberMap);
    const base=panel(floor,0,-.05,boardZ+1.6,boardWidth,.092,3.2,.023,'#acb9c9');
    const molding=panel(back,0,.034,boardZ+.015,boardWidth,.068,.03,.01,'#d4d9e1');
    for(const [node,color] of [[base,floors[0]],[molding,colors[2]]]){
      node.material=node.material.clone();shotMaterials.push(node.material);
      node.material.color.copy(color).multiplyScalar(.8);
    }
    const corner=panel(back,-boardWidth/2+.013,boardHeight/2,boardZ+.18,.026,boardHeight,.36,.011,'#dadde3');
    corner.material=corner.material.clone();shotMaterials.push(corner.material);
    corner.material.color.copy(colors[0]).multiplyScalar(.92);
    const returnTrim=panel(back,-boardWidth/2+.029,.034,boardZ+.18,.026,.068,.36,.008,'#d4d9e1');
    returnTrim.material=molding.material;
    // Architectural finishes belong to the teaching set; the evidence map retains original surface colours.
    const railTone='#c4d3e4', trimTone='#ede5e8';
    const returnDepth=1.12;
    panel(back,boardWidth/2-.023,boardHeight/2,boardZ+returnDepth/2,.046,boardHeight,returnDepth,.012,'#ede5e8');
    panel(back,0,.32,boardZ+.030,boardWidth,.64,.050,.009,railTone);
    panel(back,0,.64,boardZ+.056,boardWidth,.035,.078,.009,trimTone);
    panel(back,0,.034,boardZ+.061,boardWidth,.064,.07,.008,trimTone);
    for(let i=0;i<=7;i++){
      const x=(i/7-.5)*(boardWidth-.035);
      panel(back,x,.326,boardZ+.061,.020,.57,.025,.004,'#d5deea');
    }
    panel(back,boardWidth/2-.047,.32,boardZ+returnDepth/2,.055,.64,returnDepth,.009,railTone);
    panel(back,boardWidth/2-.062,.64,boardZ+returnDepth/2,.08,.035,returnDepth,.008,trimTone);
    panel(back,boardWidth/2-.061,.035,boardZ+returnDepth/2,.07,.064,returnDepth,.007,trimTone);
    // Soft daylight across the upper wall. It adds illumination without introducing an observed window.
    const lightCanvas=document.createElement('canvas');lightCanvas.width=512;lightCanvas.height=256;
    const lightBrush=lightCanvas.getContext('2d');
    lightBrush.filter='blur(5px)';lightBrush.transform(1,-.22,-.35,1,117,43);
    const daylight=lightBrush.createLinearGradient(0,0,312,90);
    daylight.addColorStop(0,'rgba(255,247,222,.06)');daylight.addColorStop(.5,'rgba(255,249,228,.67)');daylight.addColorStop(1,'rgba(255,248,223,.08)');
    lightBrush.fillStyle=daylight;
    for(let y=0;y<2;y++)for(let x=0;x<3;x++)lightBrush.fillRect(x*99,y*79,93,73);
    const lightTex=new THREE.CanvasTexture(lightCanvas);lightTex.colorSpace=THREE.SRGBColorSpace;
    const lightMat=new THREE.MeshBasicMaterial({map:lightTex,transparent:true,depthWrite:false,opacity:.64});
    const lightGeo=new THREE.PlaneGeometry(boardWidth,1.5);
    const glow=new THREE.Mesh(lightGeo,lightMat);glow.position.set(0,1.41,boardZ+.018);glow.renderOrder=2;back.add(glow);
    shotTextures.push(lightTex);shotMaterials.push(lightMat);shotGeometry.push(lightGeo);
    // The camera's coarse contours are soft pigment on one back wall. The raw
    // boundary remains available in the evidence view, not as a physical object.
    const floorLine=.81;
    if(frame.regions?.length){
      const wash=document.createElement('canvas');wash.width=400;wash.height=200;
      const brush=wash.getContext('2d');brush.filter='blur(6px)';
      for(const region of frame.regions.slice(0,10)){
        const points=region.points||[];
        if(points.length<3 || !region.color)continue;
        brush.beginPath();brush.fillStyle=region.color;
        let a=points.at(-1),b=points[0];
        brush.moveTo((a.x+b.x)*wash.width/2,(a.y+b.y)*wash.height/(2*floorLine));
        for(let i=0;i<points.length;i++){
          a=points[i];b=points[(i+1)%points.length];
          brush.quadraticCurveTo(a.x*wash.width,a.y*wash.height/floorLine,
            (a.x+b.x)*wash.width/2,(a.y+b.y)*wash.height/(2*floorLine));
        }
        brush.closePath();brush.fill();
      }
      const texture=new THREE.CanvasTexture(wash);texture.colorSpace=THREE.SRGBColorSpace;
      const mat=new THREE.MeshStandardMaterial({map:texture,transparent:true,opacity:.30,depthWrite:false,roughness:.93});
      const relief=new THREE.Mesh(wall.geometry,mat);
      relief.position.copy(wall.position);relief.position.z+=.002;
      back.add(relief);shotTextures.push(texture);shotMaterials.push(mat);
    }
  }
  function instance(prototype,entry,front=false){
    const copy=prototype.clone(true),colored=new Map();
    const dimensions=deviceSize[entry?.kind] || ({bottle:[.066,.202,.066],book:[.181,.026,.221]})[entry?.kind];
    const hull=entry?.shape && observedGeometry(entry,dimensions);
    if(hull){
      shotGeometry.push(hull);
      const kind=entry.kind;
      const mat=material(entry.color||(['bottle','bin'].includes(kind)?'#c7d5e3':'#41495c'));
      copy.clear();const observed=new THREE.Mesh(hull,mat);
      observed.userData.solidKind=kind;copy.add(observed);
      if(kind==='speaker'){
        const [w,h,d]=dimensions;
        for(const oval of entry.shape.features||[]){
          if(oval.kind!=='driver')continue;
          const cone=ball(copy,(oval.cx-.5)*w,(1-oval.cy)*h,d*.51,w*oval.rx,h*oval.ry,.006,ink);
          cone.castShadow=true;
        }
      }
      copy.userData.geometrySource='observed-outline';
    }
    if(entry)identify(copy,entry);
    copy.position.set(0,0,0);copy.visible=true;
    copy.traverse(n=>{
      if(!n.isMesh||n.material===shadowMaterial)return;
      // The prototype may currently be cut away. Its opaque source is stable.
      const solid=frontMeshes.find(item=>item.ghost===n.material)?.solid || n.material;
      if(!colored.has(solid)){
        const m=solid.clone();
        if(entry?.color)m.color.lerp(new THREE.Color(entry.color),solid.userData.tint ?? .48);
        colored.set(solid,m);shotMaterials.push(m);
      }
      n.material=colored.get(solid);
      if(front){
        let ghost=n.material.userData.shotGhost;
        if(!ghost){
          ghost=n.material.clone();ghost.transparent=true;ghost.opacity=.14;ghost.depthWrite=false;
          // Shot-owned clones must be released when the camera cuts.
          shotMaterials.push(ghost);n.material.userData.shotGhost=ghost;
        }
        cutaways.push({node:n,solid:n.material,ghost});
        if(faded)n.material=ghost;
      }
    });
    recorded.add(copy);
    return copy;
  }
  function identify(group,entry){
    group.name=entry.id||entry.kind;
    registerSurface(group,entry.kind,entry.id);
    if(entry.id)objectModels.set(entry.id,group);
    group.userData.observation={id:entry.id,kind:entry.kind,label:entry.label,modelHits:entry.modelHits||0,
      box:entry.boundingBox,needsReview:entry.needsReview,observedShape:group.userData.geometrySource==='observed-outline'};
  }
  function architecturalItem(item){
    const mount=new THREE.Group();
    identify(mount,item);back.add(mount);
    const w=limit(item.width*boardWidth,.19,boardWidth-.06);
    const h=limit(item.height*boardHeight/.81,.17,boardHeight-.08);
    mount.position.set(limit((item.cx-.5)*boardWidth,(-boardWidth+w)/2,(boardWidth-w)/2),
      limit((1-item.cy/.81)*boardHeight,h/2+.032,boardHeight-h/2),boardZ+.09);
    function tinted(node,amount){
      if(!item.color)return;
      const m=node.material.clone();m.color.lerp(new THREE.Color(item.color),amount);
      shotMaterials.push(m);node.material=m;
    }
    if(item.kind==='air_conditioner'){
      const d=limit(w*.17,.09,.235);
      const hull=item.shape&&observedGeometry(item,[w,h,d]);
      if(hull){
        hull.translate(0,-h/2,d/2);
        const unit=new THREE.Mesh(hull,material(porcelain));mount.add(unit);tinted(unit,.25);
        shotGeometry.push(hull);mount.userData.observation.observedShape=true;
      }else tinted(panel(mount,0,0,d/2,w,h,d,Math.min(h*.17,.055),porcelain),.25);
      panel(mount,0,-h*.29,d*.98,w*.85,h*.16,.014,.006,'#86818b');
      for(let i=0;i<2;i++)
        panel(mount,0,-h*(.25+i*.065),d,w*.80,.008,.022,.003,'#bcc9cf').rotation.x=-.22;
      panel(mount,w*.369,h*.07,d*.99,w*.062,.008,.01,.003,'#a9cbd3');
      return;
    }
    if(item.kind==='curtain'){
      const cols=28,rows=7,positions=[],indices=[];
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const u=i/cols,v=j/rows,wave=Math.cos(u*Math.PI*11);
        positions.push((u-.5)*w*(1-.04*v),(.5-v)*h+wave*.012*v**6,.05+wave*Math.min(.04,w*.06));
        if(j<rows && i<cols){
          const p=j*(cols+1)+i,q=p+cols+1;indices.push(p,q,p+1,p+1,q,q+1);
        }
      }
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geo.setIndex(indices);geo.computeVertexNormals();shotGeometry.push(geo);
      const cloth=new THREE.MeshStandardMaterial({color:pigment(item.color,'#a4b8c7',.12),side:THREE.DoubleSide,roughness:.96});
      shotMaterials.push(cloth);mount.add(new THREE.Mesh(geo,cloth));
      rod(mount,[-w*.51,h/2+.009,.065],[w*.51,h/2+.009,.065],.008,.008,alloy);
      return;
    }
    const mirror=item.kind==='mirror',rim=limit(w*.036,.016,.041);
    tinted(panel(mount,0,0,.022,w,h,.043,.014,mirror?alloy:'#b3c0c5'),.19);
    const pane=panel(mount,0,0,.045,w-2*rim,h-2*rim,.012,.005,mirror?'#b0a9ae':'#d3dceb');
    tinted(pane,mirror?.12:.24);
    const sheen=pane.material.clone();sheen.metalness=mirror?.12:.08;sheen.roughness=mirror?.22:.36;
    pane.material=sheen;shotMaterials.push(sheen);
    if(mirror){
      // Reflect diffuse room tones rather than inventing a second person in a captured mirror.
      const gradient=document.createElement('canvas');gradient.width=96;gradient.height=128;
      const c=gradient.getContext('2d'),light=c.createLinearGradient(0,0,90,128);
      [[0,'#f2f4f0'],[.34,'#fbf3f1'],[.39,'#d3dceb'],[.57,'#d3dceb'],[.59,'#b8c8d0'],[1,'#ede5e8']].forEach(([at,color])=>light.addColorStop(at,color));
      c.fillStyle=light;c.fillRect(0,0,96,128);
      const texture=new THREE.CanvasTexture(gradient);texture.colorSpace=THREE.SRGBColorSpace;
      sheen.color.set('#d3dceb');sheen.map=texture;shotTextures.push(texture);
    } else {
      panel(mount,0,0,.059,rim*.54,h-rim,.024,.003,'#b0a9ae');
      panel(mount,0,-h*.17,.059,w-rim,rim*.54,.024,.003,'#b0a9ae');
      panel(mount,0,-h/2,.059,w+rim,.025,.116,.008,'#d3dceb');
      panel(mount,w*.04,-h*.05,.079,.010,Math.min(.055,h*.16),.015,.004,alloy);
    }
  }
  function floorDevice(entry,ax,ay){
    const proto=devices.get(entry.kind),[w,h,d]=deviceSize[entry.kind];
    const obj=instance(proto,entry);
    const widthScale=limit(entry.width*boardWidth/w,.61,1.75);
    const heightScale=limit(entry.height*boardHeight/.81/h,.68,1.7);
    obj.scale.set(widthScale,heightScale,Math.sqrt(widthScale*heightScale));
    const side=entry.cx-ax,half=w*widthScale/2;
    const x=limit(side*boardWidth,-boardWidth/2+half+.06,boardWidth/2-half-.06);
    let z=limit((entry.bottom-ay)*1.53-.50,boardZ+d*.65+.11,.89);
    // A side overlap in 2-D can represent different depth. Preserve the side and
    // keep an occluded floor object behind the pelvis instead of through the learner.
    if(Math.abs(x)<half+.32)z=Math.min(z,-.59-d*.5);
    obj.position.set(x*rightX+z*towardX,0,x*rightZ+z*towardZ);
    obj.rotation.y=viewAngle;
  }
  function contents(frame) {
    const entries=frame.placements.map(p=>({...p,kind:aliases[p.sourceLabel]||aliases[p.label]||p.type}));
    const ax=frame.anchor?.x??.5,ay=frame.anchor?.y??.6;
    const workstation=new THREE.Group();recorded.add(workstation);
    const seats=entries.filter(p=>Object.hasOwn(supportTypes,p.kind)).sort((a,b)=>
      Math.hypot(a.cx-ax,(a.cy-ay)*.6)-Math.hypot(b.cx-ax,(b.cy-ay)*.6));
    const main=seats.shift();
    const screensAtDesk=entries.filter(p=>['screen','laptop'].includes(p.kind) &&
      Math.abs(p.cx-ax)<.60 && p.cy<ay+.11 && p.cy>ay-.52);
    const workEvidence=main?.kind==='chair' || (entries.some(p=>p.kind==='table') &&
      entries.some(p=>['keyboard','mouse','computer_tower'].includes(p.kind)));
    if(screensAtDesk.length && workEvidence){
      // Image x locates the display relative to the student. Depth and yaw are
      // underconstrained by a monocular image: use an oblique, away-facing
      // workstation, with the clearest displays carrying more weight.
      let weight=0,delta=0;
      for(const screen of screensAtDesk){
        const w=Math.max(.02,screen.width)*(screen.score||.5);
        weight+=w;delta+=(screen.cx-ax)*w;
      }
      delta/=weight;
      const lateral=Math.sign(delta)*Math.min(.88,Math.abs(delta)*3.4);
      const forward=Math.sqrt(1-lateral*lateral);
      workYaw=Math.atan2(rightX*lateral-towardX*forward,rightZ*lateral-towardZ*forward);
      workstation.rotation.y=workYaw;
    }
    activeSupport=instance(supportTypes[main?.kind] || chair,main);
    if(!main||main.kind==='chair')primaryChair=activeSupport;
    if(main?.armrest?.box && main.kind==='chair'){
      const armBox=main.armrest.box,sideProjection=Math.cos((workYaw??0)-viewAngle);
      const side=Math.sign((armBox.x+armBox.width/2-main.cx)*sideProjection)||1;
      for(const sign of [-1,1]){
        const arm=new THREE.Group();activeSupport.add(arm);
        arm.position.set(sign*.235,.642,.01);
        panel(arm,0,-.085,0,.079,.194,.37,.031,canvasBlue);
        panel(arm,0,0,0,.085,.048,.377,.021,canvasBlue);
        markSolids(arm,'armrest');
        if(sign===side)registerSurface(arm,'armrest',main.id+'-armrest');
      }
    }
    workstation.add(activeSupport);
    inferredSupport=!main;
    const occupied=[{x:0,z:0}];
    for(const seat of seats){
      const side=Math.sign(seat.cx-ax)||1;
      let offset=side*limit(Math.abs(seat.cx-ax)*boardWidth,.75,1.72);
      let distance=limit((seat.bottom-ay)*.75-.42,-.78,.16);
      if(occupied.some(p=>Math.abs(p.x-offset)<.51&&Math.abs(p.z-distance)<.47)){
        const options=[-1.7,-1.12,-.62,.62,1.12,1.7].flatMap(x=>[-.83,-.22,.39].map(z=>({x,z})));
        const free=options.filter(o=>occupied.every(p=>Math.abs(p.x-o.x)>.51||Math.abs(p.z-o.z)>.47));
        free.sort((a,b)=>Math.hypot(a.x-offset,a.z-distance)-Math.hypot(b.x-offset,b.z-distance));
        if(free[0]){offset=free[0].x;distance=free[0].z;}
      }
      occupied.push({x:offset,z:distance});
      const other=instance(supportTypes[seat.kind],seat);
      other.position.set(offset*rightX+distance*towardX,0,offset*rightZ+distance*towardZ);
      other.rotation.y=viewAngle;
      other.scale.x=limit(seat.width*boardWidth/(seat.kind==='chair'?.5:1.2),.76,1.38);
    }
    const tables=entries.filter(p=>p.kind==='table').sort((a,b)=>b.supportFrames-a.supportFrames);
    const [table,...extraTables]=tables;
    for(const sideTable of extraTables){
      const g=instance(desk,sideTable);
      const x=limit((sideTable.cx-ax)*boardWidth,-1.74,1.74);
      const z=limit((sideTable.bottom-ay)*1.3-.66,-.94,.2);
      g.scale.x=limit(sideTable.width*boardWidth/1.45,.46,1.2);g.scale.z=.68;
      g.rotation.y=viewAngle;
      g.position.set(x*rightX+(z-.735*g.scale.z)*towardX,0,x*rightZ+(z-.735*g.scale.z)*towardZ);
    }
    const objects=[];
    const wallTypes=['window','mirror','air_conditioner','curtain'];
    for(const item of entries){
      if(wallTypes.includes(item.kind)){architecturalItem(item);continue;}
      if(devices.has(item.kind)){
        const desktopFamily=item.kind==='speaker'||item.kind==='computer_tower';
        const onTable=desktopFamily && (table?item.bottom<table.bottom-.05 &&
          Math.abs(item.cx-table.cx)<table.width/2+.07 : item.bottom<ay+.16);
        if(onTable)objects.push(item);
        else floorDevice(item,ax,ay);
        continue;
      }
      if(!props.has(item.kind))continue;
      // A small display aligned with the person's seated workspace is a plausible
      // desktop monitor even when a detector missed the tabletop. Mount an isolated
      // high or distant display separately; neither case measures an actual support.
      const atSeat = main?.kind==='chair' && Math.abs(item.cx-ax)<.32 &&
        item.cy<ay+.06 && item.cy>ay-.35 && item.width<.38;
      if((item.kind==='clock' && item.cy<.52) || (item.kind==='screen' && !table && !atSeat && item.cy<.54)){
        const mount=new THREE.Group();back.add(mount);
        identify(mount,item);
        const w=limit(item.width*boardWidth,.16,item.kind==='screen'?1.3:.45);
        const h=item.kind==='screen'?limit(item.height*boardHeight/.81,.18,.85):w;
        mount.position.set(limit((item.cx-.5)*boardWidth,(-boardWidth+w)/2,(boardWidth-w)/2),
          limit((1-item.cy/.81)*boardHeight,h/2+.1,boardHeight-h/2),boardZ+.027);
        if(item.kind==='clock'){
          cylinder(mount,0,0,.02,w/2,w/2,.032,metal).rotation.x=Math.PI/2;
          cylinder(mount,0,0,.038,w*.45,w*.45,.009,white).rotation.x=Math.PI/2;
          panel(mount,-w*.063,w*.05,.046,w*.017,w*.17,.006,.002,edge).rotation.z=.83;
          panel(mount,w*.043,w*.105,.046,w*.014,w*.23,.006,.002,edge).rotation.z=-.4;
        } else {
          panel(mount,0,0,.018,w,h,.042,.014,ink);
          panel(mount,0,.003,.041,w*.976,h*.946,.009,.003,glass);
          panel(mount,0,-h*.478,.043,w*.95,.008,.004,.002,alloy);
          panel(mount,w*.395,-h*.465,.046,w*.032,.003,.005,.001,'#d3dceb');
        }
      } else objects.push(item);
    }
    const activeInput=o=>o.kind==='keyboard'&&frame.handContactIds?.has(o.id);
    objects.sort((a,b)=>Number(activeInput(b))-Number(activeInput(a)) || Number(b.kind==='screen')-Number(a.kind==='screen') ||
      ((a.kind==='screen'&&b.kind==='screen')?a.cx-b.cx:b.width-a.width));
    if(table || objects.length){
      const sideDisplay=!table && !objects.some(p=>['keyboard','mouse','laptop','screen','computer_tower','speaker'].includes(p.kind));
      const cx=table?.cx??objects.reduce((total,p)=>total+p.cx,0)/objects.length;
      const projectedX=(cx-ax)*boardWidth;
      // The rig's lateral axis reverses when seen from behind. Preserve the
      // source image's left-to-right ordering even on a rotated desktop.
      const rightProjection=workYaw===null?1:Math.cos(workYaw-viewAngle);
      const forwardProjection=workYaw===null?0:Math.sin(workYaw-viewAngle);
      const tx=sideDisplay?(Math.sign(projectedX)||1)*limit(Math.abs(projectedX),.66,1.13):
        (workYaw===null?limit(projectedX,-1.13,1.13):limit((projectedX-.735*forwardProjection)/rightProjection,-.43,.43));
      const screens=objects.filter(p=>p.kind==='screen');
      const wide=sideDisplay?limit(Math.max(...objects.map(p=>p.cx+p.width/2))-Math.min(...objects.map(p=>p.cx-p.width/2)),.18,.34)*boardWidth :
        limit(Math.max((table?.width??.38)*boardWidth,screens.length*.53+.14),1.05,2.54);
      const closeWork=!sideDisplay && (frame.handContactIds?.has(table?.id) ||
        objects.some(o=>['keyboard','mouse','laptop'].includes(o.kind)&&frame.handContactIds?.has(o.id)));
      // A person's hand at a desk constrains its front edge more tightly than
      // a projected box containing both the tabletop and its legs.
      const dz=closeWork?-.14:limit(((table?.bottom??ay)-ay)*.48,-.12,.28);
      const height=sideDisplay?limit((1-Math.max(...objects.map(p=>p.bottom)))*1.65,.57,.79):deskTop;
      if(sideDisplay){
        const cabinet=group();recorded.add(cabinet);
        cabinet.position.set(tx,0,dz+.74);
        panel(cabinet,0,.042,0,wide-.1,.084,.53,.012,'#86818b');
        panel(cabinet,0,(height+.052)/2,0,wide-.034,height-.10,.60,.018,'#bac9d2');
        const leaf=(wide-.062)/2,frontHeight=height-.135;
        for(const x of [-1,1]){
          panel(cabinet,x*(leaf/2+.003),.08+frontHeight/2,.307,leaf,frontHeight,.02,.008,'#d3dceb');
          panel(cabinet,x*.061,height-.111,.323,.081,.008,.015,.003,alloy);
        }
        panel(cabinet,0,height-.017,0,wide,.034,.654,.014,'#ede5e8');
        panel(cabinet,0,height-.036,0,wide-.008,.009,.64,.004,oak);
        markSolids(cabinet,'cabinet');
        shadow(cabinet,0,.05,wide*1.11,.88);
      }else{
        const top=instance(desk,table,true);
        if(!table)registerSurface(top,'table','inferred-desk');
        workstation.add(top);
        top.position.set(tx,0,dz);top.scale.x=wide/1.45;
      }
      const placed=[],overflow=[];
      for(const object of objects){
        const prototype=props.get(object.kind)||devices.get(object.kind);
        const g=instance(prototype,object,true);
        const baseWidth=deviceSize[object.kind]?.[0] || ({screen:.55,laptop:.34,keyboard:.32,
          cup:.12,book:.18,phone:.08,plant:.12,clock:.11,bottle:.07,mouse:.07,remote:.06}[object.kind]);
        let scale=limit(object.width*boardWidth/baseWidth,.78,1.28);
        if(object.kind==='screen')scale=Math.min(scale,(wide-.08)/(screens.length*(baseWidth+.022)));
        const half=baseWidth*scale/2;
        const available=wide/2-half-.025;
        const desired=limit(activeInput(object)?-tx:(object.cx-cx)*boardWidth/rightProjection,-available,available);
        const preferredZ=limit((props.has(object.kind)?prototype.position.z:.85)+(.5-object.cy)*.10,.535,.95);
        const grid=[desired,...Array.from({length:31},(_,i)=>available*(i/15-1))];
        const positions=[];
        for(const z of [preferredZ,.535,.74,.95])for(const x of grid){
          const margin=placed.every(p=>Math.abs(p.z-z)>.19 || Math.abs(p.x-x)>p.half+half+.008);
          if(margin)positions.push({x,z,cost:Math.abs(x-desired)+1.25*Math.abs(z-preferredZ)});
        }
        const best=positions.sort((a,b)=>a.cost-b.cost)[0];
        if(!best){
          // Dense perspective projections can exhaust the teaching tabletop. Give
          // each overflow instance its own support at its observed wall projection.
          const w=baseWidth*scale+.06;
          const targetX=limit((object.cx-.5)*boardWidth,(-boardWidth+w)/2,(boardWidth-w)/2);
          const targetY=limit((1-object.bottom/.86)*boardHeight,.29,boardHeight-.49);
          const height=(object.kind==='screen'?.52:deviceSize[object.kind]?.[1]||.19)*scale;
          const coexists=(x,y)=>overflow.every(p=>Math.abs(x-p.x)>(w+p.w)/2+.012 ||
            y>p.y+p.h+.022||p.y>y+height+.022);
          const slots=[];
          for(const y of [targetY,.29,.67,1.05,1.43,1.78]){
            const span=(boardWidth-w)/2;
            for(const x of [targetX,...Array.from({length:29},(_,i)=>span*(i/14-1))])
              if(coexists(x,y))slots.push({x,y,cost:Math.hypot(x-targetX,y-targetY)});
          }
          const slot=slots.sort((a,b)=>a.cost-b.cost)[0];
          const sx=slot?.x??targetX,sy=slot?.y??targetY;
          overflow.push({x:sx,y:sy,w,h:height});
          const sz=boardZ+.25;
          const ledge=panel(back,sx,sy-.017,sz,w,.034,.38,.01,oak);
          ledge.name='教学摆放支撑';
          back.add(g);g.position.set(sx,sy,sz);
          g.rotation.y=props.has(object.kind)?Math.PI:0;g.scale.setScalar(scale);
          continue;
        }
        const {x,z}=best;
        if(!sideDisplay){
          workstation.add(g);
          if(workYaw!==null && devices.has(object.kind))g.rotation.y=Math.PI;
        }
        g.position.set(tx+x,height,dz+z);g.scale.setScalar(scale);
        placed.push({x,z,half});
      }
    }
    for(const obj of entries.filter(p=>p.kind==='bag')){
      const g=instance(bag,obj);
      const x=(obj.cx-ax)*boardWidth,z=limit((obj.bottom-ay)*1.2,-.52,.9);
      g.position.set(x*rightX+z*towardX+.88,0,x*rightZ+z*towardZ-.38);
    }
  }
  function show(frame,seated=false,seatBlend=Number(seated)) {
    footContact.visible=false;
    if(frame!==currentShot){
      clearRecordedRoom();currentShot=frame;
      hasRecordedRoom=Array.isArray(frame?.placements) && (frame.placements.length>0 ||
        Object.values(frame.palette||{}).some(Boolean) || frame.regions?.length>0);
      stage.visible=!hasRecordedRoom;
      floor.visible=recorded.visible=hasRecordedRoom;
      if(hasRecordedRoom){
        for(const g of prototypeGroups)g.visible=false;
        shell(frame);contents(frame);
        for(const obj of objectModels.values())obj.userData.layoutPosition=obj.position.clone();
      }else{
        registerSurface(desk,'table','teaching-desk');
        for(const [kind,obj] of props)registerSurface(obj,kind,'teaching-'+kind);
      }
      setCameraPosition({x:cameraX,z:cameraZ});
      collisionNodes=[];
      room.traverse(node=>{if(node.userData.solidKind)collisionNodes.push(node);});
    }
    if(!hasRecordedRoom){showDefault(frame,seated,seatBlend);primaryChair=chair.visible?chair:null;}
    if(primaryChair)primaryChair.scale.y=requestedSeatHeight/.494;
    if(!hasRecordedRoom)return;
    activeSupport.visible=!inferredSupport || seated || seatBlend>.02;
    activeSupport.position.z=inferredSupport?-.44*(1-seatBlend):0;
  }
  function applyObservations(observations){
    if(!observations)return;
    const table=Array.from(observations.values()).find(o=>o.type==='table' && o.depth);
    for(const [id,obj] of objectModels){
      const item=observations.get(id),base=obj.userData.layoutPosition;
      if(!base||!item)continue;
      obj.userData.observation.frameDepth=item.depth;
      if(!handheld.has(item.type))continue;
      if(!item.recent){
        obj.position.copy(base);
        continue;
      }
      // Small detections jitter inside boxes. An item can move independently
      // of the desk after its displacement exceeds that uncertainty.
      const dead=(v,d)=>Math.sign(v)*Math.max(0,Math.abs(v)-d);
      const horizontal=limit(dead(item.dx,Math.max(.01,item.b.w*.12))*boardWidth,-1.2,1.2);
      const vertical=limit(-dead(item.dy,Math.max(.014,item.b.h*.12))*boardHeight,-.03,.6);
      const depth=table && item.depth ? limit((item.depth.center-table.depth.center)*.46,-.07,.07) : 0;
      offsetWorld.set(horizontal*rightX+depth*towardX,vertical,horizontal*rightZ+depth*towardZ);
      obj.parent.getWorldQuaternion(parentRotation);
      offsetWorld.applyQuaternion(parentRotation.invert());
      obj.position.copy(base).add(offsetWorld);
    }
  }
  show(null);
  function updateFootShadows(legs,transform){
    footContact.visible=Boolean(legs?.length);
    for(const [i,m] of soleShadows.entries()){
      const leg=legs?.[i];m.visible=Boolean(leg?.soleHeel&&leg?.soleBall);
      if(!m.visible)continue;
      const heel=leg.soleHeel.clone().applyMatrix4(transform),ball=leg.soleBall.clone().applyMatrix4(transform);
      const height=Math.max(0,Math.min(heel.y,ball.y));
      const span=Math.hypot(heel.x-ball.x,heel.z-ball.z);
      m.parent.position.set((heel.x+ball.x)/2,.002,(heel.z+ball.z)/2);
      m.parent.rotation.y=Math.atan2(ball.x-heel.x,ball.z-heel.z);
      m.scale.set(.14+height*.3,Math.max(.18,span+.08)+height*.25,1);
      m.material.opacity=.84*Math.exp(-12*height);
    }
  }
  return {show,contactShadow:footContact,setCameraPosition,handSupports,collisionShapes,applyObservations,objectModels,updateFootShadows,
    setSeatHeight(height){if(Number.isFinite(height))requestedSeatHeight=limit(height,.30,.49);},
    get seatHeight(){return primaryChair?.visible?requestedSeatHeight:null;},
    walkDepth(frame){
      const depth=frame?.forwardOffset??0;
      if(!frame?.walk?.weight || !frame.foregroundSeat)return depth;
      // The source puts the standing person on the camera side of the seat.
      // Walk around the visible floor furniture on that side, leaving shoulder clearance.
      const right=new THREE.Vector3(rightX,0,rightZ),toward=new THREE.Vector3(towardX,0,towardZ);
      let required=depth;
      for(const box of furnitureBoxes(collisionNodes,new THREE.Vector3(rightX*frame.lateralOffset,0,rightZ*frame.lateralOffset),new THREE.Quaternion(),primaryChair)){
        if(!['table','bin','cabinet','chair','armrest','seat'].includes(box.kind))continue;
        const extent=axis=>box.basis.reduce((sum,b,i)=>sum+Math.abs(b.dot(axis))*box.half.getComponent(i),0);
        const gap=Math.abs(box.center.dot(right))-extent(right);
        const approach=1-THREE.MathUtils.smoothstep(gap,.26,.72);
        const front=box.center.dot(toward)+extent(toward)+.31;
        required=Math.max(required,depth+approach*Math.max(0,front-depth));
      }
      return THREE.MathUtils.lerp(depth,required,frame.foregroundSeat*frame.walk.weight);
    },
    placeSubject(position,offset,present,depth=0){
    return position.set(rightX*offset+towardX*depth,0,rightZ*offset+towardZ*depth);
  },get cameraYaw(){return viewAngle;},get workYaw(){return workYaw;},setFrontCutaway(enabled){
    if(enabled===faded)return;
    setFrontCutaway(enabled);
    for(const {node,solid,ghost} of cutaways)node.material=enabled?ghost:solid;
  },dispose() {
    clearRecordedRoom();
    scene.remove(room);
    for(const g of geometries.values())g.dispose();
    for(const m of materials.values())m.dispose();
    for(const m of ghostMaterials.values())m.dispose();
    for(const t of textures)t.dispose();
    for(const mesh of soleShadows)mesh.material.dispose();
    shadowGeometry.dispose();shadowMaterial.dispose();
  }};
}
