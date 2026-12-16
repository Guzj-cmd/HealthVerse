import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export function makeStudy(scene,rig) {
  const group=(p,x=0,y=0,z=0)=>{
    const g=new T.Group(); g.position.set(x,y,z);p.add(g);return g;
  };
  const paints=new Map(),sphere=new T.SphereGeometry(1,32,20);
  function mesh(p,geo,color,x,y,z){
    if(!paints.has(color))paints.set(color,new T.MeshStandardMaterial({color,roughness:.63}));
    const m=new T.Mesh(geo,paints.get(color));
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m;
  }
  const ball=(p,c,x,y,z,w,h=w,d=w)=>{
    const m=mesh(p,sphere,c,x,y,z);m.scale.set(w,h,d);return m;
  };
  const box=(p,c,x,y,z,w,h,d,r=.04)=>mesh(p,new RoundedBoxGeometry(w,h,d,3,r),c,x,y,z);
  const drum=(p,c,x,y,z,a,b,h)=>mesh(p,new T.CylinderGeometry(a,b,h,40),c,x,y,z);
  const tube=(p,c,r,...pts)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q))),18,r,12),c,0,0,0);
  const ring=(p,c,x,y,z,a,b)=>mesh(p,new T.TorusGeometry(a,b,12,40),c,x,y,z);
  const blue=0x3275e2, navy=0x233c68, sky=0x7dc8ff, sun=0xffae27, apricot=0xff7651,
    white=0xfffcf0, leg=0xffb972, pants=0x36548d, skin=0xffbc90, hair=0x442c34, dark=0x241c2c;
  const island=group(scene);
  // Rolled turf edge, clusters of leaves, and a birch platform.
  ball(island,0x53b793,0,-.65,0,3.34,.55,2.72);
  ball(island,0x9cda77,0,-.39,0,3.23,.32,2.65);
  drum(island,0xd78658,0,-.115,0,2.23,2.16,.13);
  drum(island,0xffda9c,0,-.051,0,2.23,2.23,.1);
  ring(island,0xffedbb,0,-.033,0,2.21,.034).rotation.x=Math.PI/2;
  function tree(x,z,h,color) {
    const y=-.35;
    drum(island,0xb7724a,x,y+h*.28,z,.051,.09,h*.62);
    ball(island,color,x,y+h*.73,z,h*.19,h*.34,h*.19);
  }
  tree(1.79,-1.71,3.12,0x34b898);tree(2.41,-.72,2.09,0x64c982);
  tree(-1.89,-1.37,1.55,0x67c682);
  const buds=[0x4bbca1,0x96d957,0x34a89c,0x6ccc8c];
  for(let i=0;i<39;i++){
    const a=i*2.4, r=.14+.15*(Math.sin(36*i)+1)/2;
    const x=Math.cos(a)*2.68,z=Math.sin(a)*2.13;
    ball(island,buds[i%4],x,-.24+(z<.3?.16:0),z,r*1.25,r*(z<.3?2:1),r);
    if(i%3===0)for(let n=0;n<3;n++)ball(island,[white,sun,apricot][i%7%3],x+n*.093,-.04+n*.037,z+.07*Math.sin(n*3.7),.05);
  }
  // Desk, books, reading light and laptop.
  const desk=group(island,-.79,0,0);
  for(const a of [-1,1])for(const b of [-1,1]){
    const g=group(desk,a*.71,.735,b*1.02);
    g.rotation.z=-a*.052;g.rotation.x=b*.06;
    drum(g,leg,0,0,0,.085,.069,1.45);
    drum(g,blue,0,-.66,0,.074,.074,.13);
  }
  box(desk,0xe09359,0,1.43,0,1.73,.15,2.31,.065);
  box(desk,0xffcf8d,0,1.545,0,2.02,.15,2.66,.073);
  const pc=group(island,0,1.62,0);
  box(pc,0x91bfff,0,.036,0,.83,.072,1.11,.036);
  box(pc,navy,-.069,.073,0,.43,.014,.97,.008);
  const keys=new T.InstancedMesh(new RoundedBoxGeometry(.068,.016,.076,1,.006),
    new T.MeshStandardMaterial({color:0x7798bc}),55);
  const keyPosition=new T.Matrix4();
  for(let i=0;i<55;i++)keys.setMatrixAt(i,keyPosition.makeTranslation(-.22+Math.floor(i/11)*.079,.085,(i%11-5)*.085));
  keys.receiveShadow=true;pc.add(keys);
  box(pc,sky,.262,.074,0,.204,.009,.36,.004);
  const screen=group(pc,-.4,.047,0);screen.rotation.z=.21;
  box(screen,blue,0,.38,0,.072,.79,1.13,.035);
  box(screen,0x19365b,.036,.38,0,.017,.775,1.114,.008);
  ball(screen,0x07162e,.046,.749,0,.003,.012,.012);
  ball(screen,0x90cfff,.049,.752,.003,.001,.003,.003);
  const display=new T.Mesh(new T.PlaneGeometry(1.04,.691),new T.MeshBasicMaterial({color:0xdff5ff}));
  display.position.set(.045,.38,0);
  display.rotation.y=Math.PI/2;
  screen.add(display);
  const crest=group(screen,-.043,.39,0);crest.rotation.y=-Math.PI/2;
  ring(crest,white,0,0,0,.146,.015);
  tube(crest,white,.012,[-.117,0,0],[-.06,0,0],[-.028,.052,0],[.014,-.058,0],[.052,0,0],[.116,0,0]);
  for(let i=0;i<3;i++){
    const book=group(desk,-.27,1.686+i*.114,.95);
    book.userData.studyBook=true;
    book.rotation.y=.12*Math.cos(i*2);
    const color=[blue,apricot,sun][i];
    box(book,color,0,0,0,.76,.11,.5,.02);
    box(book,white,-.014,0,.008,.757,.068,.474,.01);
    box(book,color,0,0,.24,.76,.114,.044,.02);
  }
  const pot=group(desk,.49,1.63,.985);
  drum(pot,0xfff5d3,0,.143,0,.161,.125,.286);
  drum(pot,0xb3603c,0,.284,0,.145,.145,.012);
  for(let i=0;i<9;i++){
    const leaf=group(pot,0,.27,0);leaf.rotation.y=i*2.4;
    ball(leaf,buds[i%4],.113,.144+i*.008,0,.074,.235,.053).rotation.z=-.58;
  }
  const lamp=group(desk,-.56,1.62,-.96);
  drum(lamp,apricot,0,.045,0,.239,.25,.09);
  tube(lamp,0xe95634,.038,[0,.05,0],[-.2,.69,0],[-.17,.79,0],[.29,1.07,0]);
  const shade=group(lamp,.34,1.02,0);shade.rotation.z=.65;
  drum(shade,apricot,0,-.04,0,.124,.285,.302);
  ball(shade,0xffedb1,0,-.18,0,.24,.105,.24);
  // Chair and feet remain planted throughout the shot.
  const chair=group(island,1.05,0,0);
  for(const a of [-1,1])for(const b of [-1,1]){
    const g=group(chair,a*.37,.46,b*.41);
    g.rotation.z=-a*.12;g.rotation.x=b*.11;
    drum(g,leg,0,0,0,.067,.057,.91);
  }
  box(chair,blue,0,.931,0,1.18,.185,1.18,.09);
  const back=box(chair,blue,.52,1.47,0,.18,1.21,1.15,.09);back.rotation.z=-.107;
  const pad=box(chair,sky,.42,1.6,0,.14,.89,1.035,.068);pad.rotation.z=-.107;
  const furniture=chair.children.slice(),thighs=[],shins=[],feet=[];
  for(const s of [-1,1]){
    const z=.235*s;
    thighs.push(box(chair,pants,-.328,1.157,z,1.133,.38,.405,.185));
    const shin=box(chair,pants,-.801,.788,z,.377,1.084,.386,.184);
    shin.rotation.z=.055;
    shins.push(shin);
    const footStart=chair.children.length;
    drum(chair,navy,-.826,.425,z,.199,.194,.128);
    drum(chair,white,-.826,.302,z,.143,.14,.16);
    box(chair,apricot,-.926,.184,z,.607,.273,.363,.129);
    box(chair,white,-.948,.083,z,.669,.132,.393,.065);
    for(let i=0;i<3;i++) box(chair,white,-1.09+i*.068,.321,z,.035,.033,.211,.016);
    feet.push(...chair.children.slice(footStart));
  }
  Object.assign(island.userData,{pc,chair,pot,desk});
  const body=group(chair,-.034,1.153,0);
  box(body,sun,0,.496,0,.663,1.058,.846,.311);
  box(body,0xf7951f,0,.204,0,.68,.196,.875,.097);
  ball(body,0xf79125,.146,.877,0,.332,.2,.479);
  drum(body,skin,0,1.015,0,.158,.169,.22);
  const head=group(body,-.027,1.42,0);
  // Face in local +Z, with a softly rounded jaw, separate fringe and glasses.
  ball(head,skin,0,.015,0,.509,.536,.482);
  ball(head,hair,0,.148,-.1,.555,.562,.513);
  const eyes=[];
  for(const s of [-1,1]){
    ball(head,skin,.49*s,-.045,.01,.104,.134,.083);
    ball(head,0xee906a,.532*s,-.047,.064,.047,.068,.025);
    ball(head,hair,.443*s,.146,.114,.084,.18,.139);
    const eye=group(head,s*.192,-.028,.451);
    eyes.push(eye);
    ball(eye,dark,0,0,0,.032,.058,.026);
    ball(eye,white,-.007,.021,.024,.009);
    ball(head,0xf79279,s*.284,-.146,.371,.061,.029,.022).rotation.y=s*.63;
    ring(head,0x273652,.194*s,-.012,.466,.158,.015).rotation.y=s*.26;
    tube(head,0x273652,.014,[s*.342,-.007,.428],[s*.424,.01,.31],[s*.523,.028,.02]);
    tube(head,hair,.019,[s*.105,.116,.467],[s*.178,.149,.435],[s*.246,.132,.39]);
  }
  tube(head,0x273652,.013,[-.04,0,.51],[0,.019,.515],[.04,0,.51]);
  ball(head,0xffaf82,0,-.118,.466,.044,.037,.04);
  tube(head,0xa64637,.012,[-.079,-.211,.427],[0,-.237,.423],[.079,-.211,.427]);
  for(const [x,y,z,w,h,r] of [[-.365,.35,.252,.17,.244,-.73],[-.12,.478,.317,.29,.205,.17],[.098,.41,.386,.194,.31,-.95],[.323,.336,.302,.139,.236,.65]]){
    ball(head,hair,x,y,z,w,h,.169).rotation.z=r;
  }
  const arms=[-1,1].map(s=>{
    const upper=box(chair,sun,0,0,0,.297,.74,.3,.146);
    const lower=box(chair,sun,0,0,0,.256,.84,.26,.125);
    const wrist=group(chair);
    drum(wrist,0xf58e1e,0,0,0,.13,.131,.137).rotation.z=Math.PI/2;
    ball(wrist,skin,-.154,0,0,.159,.083,.108);
    const thumb=ball(wrist,skin,-.122,.019,-s*.08,.086,.055,.05);
    return {s,upper,lower,wrist,thumb};
  });
  const up=new T.Vector3(0,1,0);
  function segment(part,a,b,len,width){
    part.position.lerpVectors(a,b,.5);
    part.scale.y=(a.distanceTo(b)+width)/len;
    part.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
  }
  if(rig)Object.assign(rig,{island,chair,body,head,arms,thighs,shins,feet,furniture,pc,display,desk,back,pad,pot,lamp,segment,group,box,drum,ball,tube});
  return function pose(t,adjust,look) {
    const lean=1-adjust;
    body.rotation.z=.034+lean*.268+Math.sin(t*2.6)*.008;
    pc.position.x=-.38-.354*lean;
    head.rotation.order='YXZ';
    head.rotation.y=-1.37+.43*look;
    head.rotation.x=.17+.18*lean-.134*look;
    const blink=Math.pow(Math.max(0,Math.cos(t*2.08)),220);
    eyes.forEach(e=>e.scale.y=1-blink*.94);
    for(const {s,upper,lower,wrist} of arms){
      const shoulder=new T.Vector3(-.065,.837,s*.404).applyQuaternion(body.quaternion).add(body.position);
      const elbow=new T.Vector3(-.285-.359*lean,.636,s*.485).add(new T.Vector3(0,1.13,0));
      wrist.position.set(pc.position.x-.693,1.78+Math.sin(t*6+s)*.012,s*.308);
      segment(upper,shoulder,elbow.clone(),.74,.265);
      segment(lower,elbow,wrist.position.clone(),.84,.17);
    }
  }
}
