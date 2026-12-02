import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const wallZ=-1.35, yaw=1.02;
const tau=Math.PI*2;
const group=parent=>{const child=new THREE.Group();parent.add(child);return child;};
function seeded(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function painted(width,height,draw){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}
// Painted scenery sits behind the window sash. It contains no captured video.
function landscape(kitchen) {
  return painted(512,512,(c,w,h)=>{
    const rnd=seeded(kitchen?409:724);
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,kitchen?'#738cc4':'#76a6cd');
    sky.addColorStop(.38,'#d3dceb');sky.addColorStop(.67,'#ede5e8');sky.addColorStop(1,'#b8bebc');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const sx=kitchen?320:158,sy=185;
    const glow=c.createRadialGradient(sx,sy,4,sx,sy,125);
    glow.addColorStop(0,'rgba(255,247,220,.83)');glow.addColorStop(1,'rgba(255,244,225,0)');
    c.fillStyle=glow;c.fillRect(0,0,w,h);
    c.fillStyle='#f5ecea';c.beginPath();c.arc(sx,sy,17,0,tau);c.fill();
    c.filter='blur(7px)';
    for(let i=0;i<11;i++){
      const x=rnd()*w,y=85+rnd()*150,span=19+rnd()*37;
      c.fillStyle='rgba(255,248,235,.49)';
      for(let j=0;j<4;j++){
        c.beginPath();c.ellipse(x+j*span*.40,y-rnd()*3,span*(.35+rnd()*.45),2+rnd()*5,0,0,tau);c.fill();
      }
    }
    c.filter='none';
    for(const [baseline,amp,tint] of [[286,28,'#acc0cc'],[314,32,'#8faab8'],[341,24,'#738cc4']]){
      const phase=rnd()*6;
      c.beginPath();c.moveTo(-1,h);
      for(let x=-1;x<=w+2;x+=2){
        c.lineTo(x,baseline+amp*Math.sin(x*.009+phase)+9*Math.sin(x*.024+phase)+3*Math.sin(x*.055));
      }
      c.lineTo(w+2,h);c.closePath();c.fillStyle=tint;c.fill();
    }
    const lake=c.createLinearGradient(0,347,0,490);
    lake.addColorStop(0,'#d3dceb');lake.addColorStop(1,'#b0a9ae');
    c.fillStyle=lake;c.fillRect(0,350,w,165);
    for(let i=0;i<280;i++){
      c.strokeStyle='rgba(250,243,221,'+(.1+rnd()*.35)+')';
      const x=rnd()*w,y=352+rnd()*148;c.beginPath();c.moveTo(x,y);c.lineTo(x+2+rnd()*15,y);c.stroke();
    }
    // Two wooded banks give a readable horizon even in a narrow window.
    for(const [base,depth,color] of [[393,40,'#86818b'],[454,33,'#86818b']]){
      const phase=rnd()*4;c.fillStyle=color;
      for(let x=-5;x<w+5;x+=3){
        const y=base+depth*Math.sin(x*.010+phase)+8*Math.sin(x*.023+phase);
        const crown=3+rnd()*10;
        c.beginPath();c.moveTo(x-4,y+3);c.lineTo(x+1,y-crown);c.lineTo(x+5,y+4);c.fill();
        c.fillRect(x,y,4.2,h-y);
      }
    }
  });
}
function wovenRug(kitchen){
  return painted(640,400,(c,w,h)=>{
    const rnd=seeded(31),blue=kitchen?'#a4b7bc':'#b0a9ae';
    const inset=(pad,radius)=>{
      c.beginPath();c.roundRect(pad,pad,w-2*pad,h-2*pad,radius);
    };
    inset(4,111);c.fillStyle='#b8bebc';c.fill();c.save();c.clip();
    inset(11,105);c.fillStyle=blue;c.fill();
    for(const [pad,line,color] of [[17,2,'#ede5e8'],[26,1,'#ede5e8'],[32,3,'#738cc4'],[39,1,'#ede5e8']]){
      inset(pad,110-pad);c.strokeStyle=color;c.lineWidth=line;c.stroke();
    }
    c.lineWidth=1;
    for(let i=0;i<18000;i++){
      const x=rnd()*w,y=rnd()*h;
      c.strokeStyle=i%2?'rgba(246,238,216,.27)':'rgba(62,84,111,.17)';
      c.beginPath();c.moveTo(x,y);c.lineTo(x+1.8+rnd()*3,y-.65);c.stroke();
    }
    c.restore();
  });
}
function arch(w,h){
  const r=w/2,shape=new THREE.Shape();
  shape.moveTo(-r,0);shape.lineTo(r,0);shape.lineTo(r,h-r);
  shape.absarc(0,h-r,r,0,Math.PI,false);shape.lineTo(-r,0);
  return shape;
}

export function createTeachingInterior(scene) {
  const root=group(scene);root.name='教学布景';root.rotation.y=yaw;
  const fixtures=group(root),rugs=group(root);
  const study=group(fixtures),kitchen=group(fixtures);
  const studyFloor=group(rugs),kitchenFloor=group(rugs);
  const materials=new Set(),textures=new Set(),geometries=new Set(),swatches=new Map();
  const own=m=>{materials.add(m);if(m.map)textures.add(m.map);return m;};
  function paint(color,roughness=.68,metalness=0){
    const key=[color,roughness,metalness].join('/');
    if(!swatches.has(key))swatches.set(key,own(new THREE.MeshStandardMaterial({color,roughness,metalness})));
    return swatches.get(key);
  }
  const trim=paint('#ede5e8',.59),wood=paint('#86818b',.58),woodEdge=paint('#86818b',.64);
  const bronze=paint('#86818b',.42,.38),cream=paint('#ede5e8',.72),blue=paint('#7896b1'),blueDark=paint('#41495c');
  function solid(parent,geometry,mat,x,y,z){
    geometries.add(geometry);
    const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  function box(parent,x,y,z,w,h,d,r,mat){
    return solid(parent,new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2,h/2,d/2)),mat,x,y,z);
  }
  function tube(parent,a,b,r,mat,endRadius=r){
    const v=new THREE.Vector3().subVectors(b,a),mid=new THREE.Vector3().addVectors(a,b).multiplyScalar(.5);
    const m=solid(parent,new THREE.CylinderGeometry(endRadius,r,v.length(),12),mat,mid.x,mid.y,mid.z);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return m;
  }
  function bar(parent,x1,y1,z1,x2,y2,z2,r,mat){
    return tube(parent,new THREE.Vector3(x1,y1,z1),new THREE.Vector3(x2,y2,z2),r,mat);
  }
  function turn(parent,profile,mat,x,y,z){
    return solid(parent,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),28),mat,x,y,z);
  }
  function archTrim(p,w,h,bottom,lip,depth,mat,z){
    const outline=arch(w,h),r=w/2-lip,inner=new THREE.Path();
    inner.moveTo(-r,lip);inner.lineTo(-r,h-w/2);
    inner.absarc(0,h-w/2,r,Math.PI,0,true);
    inner.lineTo(r,lip);inner.closePath();outline.holes.push(inner);
    return solid(p,new THREE.ExtrudeGeometry(outline,{depth,curveSegments:32,bevelEnabled:true,
      bevelSegments:2,bevelSize:.004,bevelThickness:.004}),mat,0,bottom,z);
  }
  function windowSet(parent,isKitchen){
    const frame=group(parent);frame.position.set(-1.29,.51,wallZ+.02);
    const w=isKitchen?1.03:1.34,h=isKitchen?1.23:1.47;
    const glassShape=new THREE.ShapeGeometry(arch(w,h),38);
    const pos=glassShape.attributes.position,uv=glassShape.attributes.uv;
    for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/w+.5,pos.getY(i)/h);
    const light=own(new THREE.MeshBasicMaterial({map:landscape(isKitchen),toneMapped:false}));
    solid(frame,glassShape,light,0,0,.012);
    archTrim(frame,w+.085,h+.069,-.026,.057,.092,trim,.012);
    archTrim(frame,w-.024,h-.024,.013,.022,.036,isKitchen?wood:blueDark,.044);
    const muntin=isKitchen?woodEdge:blue;
    box(frame,0,h*.49,.064,.020,h*.955,.026,.003,muntin);
    box(frame,0,h-w/2,.068,w-.03,.022,.026,.004,muntin);
    box(frame,0,-.03,.116,w+.17,.054,.245,.019,wood);
    box(frame,0,-.062,.093,w+.095,.022,.160,.009,trim);
    if(isKitchen){
      // Slats hang above eye level, exposing the lake through the lower lights.
      for(let i=0;i<4;i++){
        const y=h-.11-i*.049;
        const span=2*Math.sqrt(Math.max(0,(w/2)**2-(y-(h-w/2))**2))-.04;
        box(frame,0,y,.107,span,.019,.057,.005,wood).rotation.x=-.15;
      }
      for(const x of [-.13,.13])bar(frame,x,h-.07,.103,x,h-.285,.103,.003,trim);
    }else{
      const rodY=h+.025;
      bar(frame,-w*.58,rodY,.142,w*.58,rodY,.142,.010,bronze);
      const linen=own(new THREE.MeshStandardMaterial({color:'#adc3d5',side:THREE.DoubleSide,roughness:.93}));
      for(const sign of [-1,1]){
        const cols=26,rows=18,vertices=[],indices=[];
        for(let j=0;j<=rows;j++){
          const v=j/rows,pinch=Math.exp(-((v-.66)**2)/.031);
          const width=.115+.065*(1-v)+.048*v-.067*pinch;
          for(let i=0;i<=cols;i++){
            const u=i/cols,wave=Math.cos(u*Math.PI*6.2);
            vertices.push(sign*(w*.536-u*width),rodY-.014-v*(h+.096)+.014*v**8*wave,
              .144+(.016+.01*v)*wave+.025*pinch);
            if(i<cols && j<rows){
              const a=j*(cols+1)+i,b=a+cols+1;
              indices.push(a,b,a+1,a+1,b,b+1);
            }
          }
        }
        const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        geo.setIndex(indices);geo.computeVertexNormals();solid(frame,geo,linen,0,0,0);
        const y=rodY-.014-.66*(h+.096);
        box(frame,sign*w*.506,y,.180,.078,.015,.016,.005,bronze).rotation.z=sign*.12;
      }
    }
    return frame;
  }
  function wallLamp(parent,x,y){
    const lamp=group(parent);lamp.position.set(x,y,wallZ+.028);
    const disc=turn(lamp,[[.002,0],[.068,0],[.078,.008],[.071,.025],[.002,.028]],bronze,0,0,0);
    disc.rotation.x=Math.PI/2;
    bar(lamp,0,0,.025,0,.02,.145,.012,bronze);
    bar(lamp,0,.02,.145,0,.112,.145,.013,bronze);
    const opal=own(new THREE.MeshStandardMaterial({color:'#f5ecea',emissive:'#ede5e8',emissiveIntensity:.24,roughness:.45}));
    turn(lamp,[[.018,0],[.043,.012],[.077,.041],[.081,.079],[.069,.119],[.044,.142],[.006,.15]],opal,0,.08,.145);
    turn(lamp,[[.024,0],[.034,.007],[.033,.018],[.022,.023]],bronze,0,.072,.145);
  }
  function foliage(parent,x,y,z,s){
    const pot=group(parent);pot.position.set(x,y,z);pot.scale.setScalar(s);
    const ceramic=paint('#b0a9ae',.57),dark=paint('#41495c');
    turn(pot,[[.001,.003],[.051,.003],[.06,.02],[.072,.114],[.071,.13],[.062,.134],[.06,.123]],ceramic,0,0,0);
    turn(pot,[[0,.12],[.061,.12]],dark,0,0,0);
    const stem=paint('#86818b'),leafColors=['#86818b','#86818b','#b0a9ae'].map(c=>{
      const m=paint(c,.75);m.side=THREE.DoubleSide;return m;
    });
    const rnd=seeded(99);
    for(let i=0;i<11;i++){
      const ang=i*2.4,spread=.036+rnd()*.06,top=.18+rnd()*.105;
      const end=new THREE.Vector3(spread*Math.sin(ang),top,spread*Math.cos(ang));
      tube(pot,new THREE.Vector3(0,.12,0),end,.0026,stem,.002);
      const leaf=new THREE.Shape();
      leaf.moveTo(0,0);leaf.bezierCurveTo(-.029,.016,-.027,.052,0,.082);
      leaf.bezierCurveTo(.022,.058,.023,.023,0,0);
      const geo=new THREE.ShapeGeometry(leaf,6);
      const positions=geo.attributes.position;
      for(let j=0;j<positions.count;j++)positions.setZ(j,Math.sin(positions.getY(j)/.082*Math.PI)*.007);
      geo.computeVertexNormals();
      const m=solid(pot,geo,leafColors[i%3],end.x,end.y,end.z);
      m.rotation.order='YXZ';m.rotation.y=ang;m.rotation.x=.48+rnd()*.7;
    }
  }
  function book(p,x,y,z,w,h,d,mat,lean=0){
    const cover=group(p);cover.position.set(x,y,z);cover.rotation.z=lean;
    box(cover,0,h/2,0,w-.008,h-.007,d-.010,.002,cream);
    for(const side of [-1,1])box(cover,side*(w/2-.002),h/2,0,.005,h,d,.002,mat);
    box(cover,0,h/2,d/2-.005,w,h,.013,.004,mat);
    for(const dy of [.15,.70])box(cover,0,h*dy,d/2+.002,w*.68,.005,.002,.0005,trim);
    box(cover,0,h*.52,d/2+.002,w*.36,.022,.002,.0006,trim);
  }
  function shelf(parent,isKitchen){
    const s=group(parent);s.position.set(1.37,isKitchen?1.15:1.04,wallZ+.10);
    box(s,0,0,.04,.94,.041,.228,.014,wood);
    for(const x of [-.32,.32]){
      bar(s,x,-.14,-.055,x,-.018,.11,.008,bronze);
      box(s,x,-.077,-.07,.022,.148,.016,.005,bronze);
    }
    if(isKitchen){
      const stone=paint('#b8bebc',.42),matte=paint('#b0a9ae',.52);
      for(const [i,x] of [-.28,-.12,.02].entries()){
        const h=.13+i%2*.035;
        turn(s,[[0,.001],[.043,.001],[.05,.013],[.05,h-.018],[.045,h],[.037,h+.005]],i===1?matte:stone,x,.023,.045);
        box(s,x,h+.029,.045,.088,.014,.088,.007,woodEdge);
      }
    }else{
      const colors=[blueDark,trim,blue,woodEdge,blueDark,blue],heights=[.23,.19,.247,.213,.19,.21];
      for(let i=0;i<6;i++)book(s,-.37+i*.053,.021,.043,.043,heights[i],.125,colors[i],i===5?-.19:0);
    }
    foliage(s,.259,.021,.057,.86);
  }
  function rug(parent,isKitchen){
    const mat=own(new THREE.MeshStandardMaterial({map:wovenRug(isKitchen),alphaTest:.43,roughness:1}));
    const g=solid(parent,new THREE.PlaneGeometry(isKitchen?1.84:2.48,isKitchen?.79:1.54),mat,isKitchen?.16:0,.006,isKitchen?.03:.11);
    g.rotation.x=-Math.PI/2;g.receiveShadow=true;
  }
  function build(parent,floor,isKitchen){
    const window=group(parent),lamp=group(parent),ledge=group(parent);
    windowSet(window,isKitchen);wallLamp(lamp,isKitchen?.64:.42,1.54);
    shelf(ledge,isKitchen);rug(floor,isKitchen);
    return {window,lamp,ledge};
  }
  const studyParts=build(study,studyFloor,false),kitchenParts=build(kitchen,kitchenFloor,true);
  // Flatten the static fixture geometry per material: shelves, window mullions
  // and book covers use one draw call per finish on mobile GPUs.
  function batch(parent){
    root.updateMatrixWorld(true);
    const inverse=new THREE.Matrix4().copy(parent.matrixWorld).invert(),bins=new Map();
    parent.traverse(n=>{
      if(!n.isMesh)return;
      const geo=n.geometry.index?n.geometry.toNonIndexed():n.geometry.clone();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,n.matrixWorld));
      // Flat-color joinery and textiles need only positions and normals.
      if(!n.material.map)geo.deleteAttribute('uv');
      if(!bins.has(n.material))bins.set(n.material,[]);
      bins.get(n.material).push(geo);
    });
    parent.clear();
    for(const [mat,items] of bins){
      const combined=mergeGeometries(items,false);
      if(combined){const m=solid(parent,combined,mat,0,0,0);m.receiveShadow=true;}
      for(const item of items)item.dispose();
    }
  }
  const original=[...geometries];
  for(const part of [...Object.values(studyParts),...Object.values(kitchenParts)])batch(part);
  for(const geometry of original){
    if(geometry===studyFloor.children[0].geometry||geometry===kitchenFloor.children[0].geometry)continue;
    geometry.dispose();geometries.delete(geometry);
  }
  let profile,enabled=true;
  function show(next){
    if(next===profile)return;
    profile=next;
    const entries=next?.placements||next?.detections||[];
    const has=kinds=>entries.some(p=>[p.type,p.sourceLabel,p.label].some(s=>kinds.includes(s)));
    const useKitchen=has(['cup','bottle','水杯','水瓶']) && !has(['screen','tv','book','laptop','keyboard','书本','笔记本电脑','显示屏']);
    kitchen.visible=kitchenFloor.visible=useKitchen;study.visible=studyFloor.visible=!useKitchen;
    const wallKinds=['window','curtain','mirror','air_conditioner','air conditioner','clock','screen','tv','cabinet','窗户','窗帘','镜子','空调','时钟','显示屏','柜子'];
    const anchor=next?.anchor||{x:.5,y:.6};
    const wallEntries=entries.filter(p=>{
      const tags=[p.type,p.sourceLabel,p.label];
      if(!tags.some(s=>wallKinds.includes(s)))return false;
      if(tags.some(s=>['screen','tv','显示屏'].includes(s))){
        const atSeat=has(['chair','座椅']) && Math.abs(p.cx-anchor.x)<.32 &&
          p.cy<anchor.y+.06 && p.cy>anchor.y-.35 && p.width<.38;
        return !has(['table','dining table','桌面']) && !atSeat && p.cy<.54;
      }
      return true;
    });
    function overlaps(x,y,w,h){
      const centerX=x/4.5+.5,centerY=.81*(1-y/2.18);
      return wallEntries.some(obj=>{
        const box=obj.boundingBox;if(!box)return false;
        const dx=Math.abs(box.originX+box.width/2-centerX),dy=Math.abs(box.originY+box.height/2-centerY);
        return dx < box.width/2+w/9+.012 && dy < box.height/2+.81*h/(2*2.18)+.012;
      });
    }
    for(const [parts,isKitchen] of [[studyParts,false],[kitchenParts,true]]){
      parts.window.visible=!has(['window','curtain','窗户','窗帘']) && !overlaps(-1.29,1.20,isKitchen?1.17:1.48,1.5);
      parts.ledge.visible=!overlaps(1.37,isKitchen?1.24:1.13,1.01,.48);
      parts.lamp.visible=!overlaps(isKitchen?.64:.42,1.64,.18,.32);
    }
  }
  function setCameraPosition(p){
    fixtures.visible=p.x*Math.sin(yaw)+p.z*Math.cos(yaw)>wallZ+.22;
  }
  show(null);
  return {show,setCameraPosition,setEnabled(flag){enabled=!!flag;root.visible=enabled;},dispose(){
    scene.remove(root);
    for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();
  }};
}
