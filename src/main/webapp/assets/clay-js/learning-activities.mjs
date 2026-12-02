import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {createFairyCharacter} from './fairy-character.mjs?v=reference3';
import {getActivity} from './activity-scenes.mjs?v=scenes91';
// These ranges describe the adjustable virtual rig, not a camera measurement.
export const activities = {
  computer: {...getActivity('computer'), forward:16, neck:30, focus:'screen', intro:'让屏幕容易看清，键盘放在容易够到的位置。', support:'双脚有支撑，双手能轻松够到键盘。', action:'输入一行', unit:'行'},
  writing: {...getActivity('writing'), forward:32, neck:48, focus:'hands', intro:'把本子移到手边，给前臂留出支撑空间。', support:'可以随笔尖轻微前倾，一手扶纸，另一手书写。', action:'写下一行', unit:'行'},
  reading: {...getActivity('reading'), forward:28, neck:46, focus:'reading', intro:'把书摆到看得清的位置，可以平放或使用书架。', support:'视线随书页移动，脚下找到支撑。', action:'翻过一页', unit:'页'},
  phone: {...getActivity('phone'), forward:23, neck:38, focus:'hands', intro:'把手机架在桌上，让屏幕朝向自己。', support:'让手臂靠近桌面，手机放到不用长时间低头的位置。', action:'滑动一页', unit:'页'},
  classroom: {...getActivity('classroom'), forward:22, neck:29, focus:'head', intro:'面向讲台，给双脚留下落脚空间。', support:'可以坐直或稍靠椅背，视线朝向讲台。', action:'听完一段', unit:'段'},
  eating: {...getActivity('eating'), forward:32, neck:45, focus:'hands', intro:'把餐碗放到方便取食的位置。', support:'可以随着取食适度前倾，肩膀放松，双脚有支撑。', action:'用餐一口', unit:'口'},
  chat: {...getActivity('chat'), forward:24, neck:34, focus:'head', intro:'找个有支撑的位置，转向交谈对象。', support:'可以靠着椅背，避免一直扭着身体。', action:'回应一句', unit:'句'},
  rest: {...getActivity('rest'), forward:21, neck:34, focus:'seat', intro:'放下手里物品，看看座椅与双脚的支撑。', support:'可以靠向椅背休息，再换个舒服的位置。', action:'放松一下', unit:'次'}
};
export function activityFromEvent(event) {
  const id=event?.detail?.id || event?.detail?.activity || globalThis.HVPostureContext?.currentActivity?.();
  return Object.hasOwn(activities,id) ? id : null;
}
export function usesWorkSurface(id) {
  return ['computer','writing','reading','phone','eating'].includes(id);
}

// Contact patches sit just above the supporting surface and follow their props.
// Vertex alpha gives a soft falloff even in the lightweight practice renderer.
export function contactPatch(T, width, depth, strength=.32) {
  const geometry=new T.PlaneGeometry(width,depth,20,20);
  const uv=geometry.attributes.uv, colors=[];
  for(let i=0;i<uv.count;i++){
    const r=Math.hypot(2*uv.getX(i)-1,2*uv.getY(i)-1);
    colors.push(1,1,1, strength * (1-T.MathUtils.smoothstep(r,.23,1)));
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  const material=new T.MeshBasicMaterial({color:0x524552,vertexColors:true,transparent:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const patch=new T.Mesh(geometry,material);
  patch.rotation.x=-Math.PI/2;
  patch.raycast=()=>{};
  return patch;
}

// Props are measured in the same metre-scale frame as the desk and avatar.
export function createActivityProps(T,desk,scene,chatPartner=null) {
  function piece(parent,geometry,color,x,y,z,finish={}){
    const material=new T.MeshPhysicalMaterial({color,roughness:.7,...finish});
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  function rounded(parent,w,h,d,r,color,x,y,z,finish){
    return piece(parent,new RoundedBoxGeometry(w,h,d,3,r),color,x,y,z,finish);
  }
  const phone=new T.Group(),meal=new T.Group(),board=new T.Group(),partner=chatPartner||new T.Group();
  desk.add(phone,meal);scene.add(board);
  const anodized={roughness:.48,metalness:.32};
  rounded(phone,.118,.012,.129,.005,0xb5a5ad,0,.006,.004,anodized);
  const handset=rounded(phone,.084,.16,.014,.006,0x5e5862,0,.088,-.012,{roughness:.59,metalness:.16});
  handset.rotation.x=.32;
  const display=rounded(handset,.073,.136,.003,.0014,0xb8c3c8,0,0,-.008,
    {roughness:.24,clearcoat:.76,clearcoatRoughness:.18,emissive:0x192025,emissiveIntensity:.12});
  for(let i=0;i<3;i++)rounded(display,.050-i*.005,.0026,.001,.0004,0x697783,0,.034-i*.019,-.002,{roughness:.49});
  // A satin rear panel and a separate lens give the tilted handset thickness from behind.
  rounded(handset,.078,.152,.003,.0013,0x948995,0,0,.007,{roughness:.61,metalness:.22});
  const lens=piece(handset,new T.CylinderGeometry(.006,.006,.004,20),0x4f4a54,-.025,.060,.011,{roughness:.28,metalness:.3});
  lens.rotation.x=Math.PI/2;
  rounded(phone,.084,.013,.013,.004,0xb8a9ac,0,.015,-.049,anodized);
  const upright=rounded(phone,.048,.076,.008,.003,0xb4a3a7,0,.043,.013,anodized);
  upright.rotation.x=-.30;

  // The foot, flared wall, rolled rim and inner glaze share one continuous silhouette.
  const section=[[.001,.002],[.033,.002],[.038,.004],[.038,.009],[.051,.015],[.068,.032],
    [.083,.052],[.087,.061],[.088,.065],[.087,.068],[.084,.069],[.081,.066],
    [.076,.056],[.060,.039],[.046,.028],[.029,.024],[.001,.024]];
  piece(meal,new T.LatheGeometry(section.map(([r,y])=>new T.Vector2(r,y)),56),
    0xe7d6c5,0,0,0,{roughness:.32,clearcoat:.65,clearcoatRoughness:.2});
  const band=piece(meal,new T.TorusGeometry(.084,.0018,8,64),0xb3a198,0,.0565,0,{roughness:.48});
  band.rotation.x=Math.PI/2;
  const spoon=new T.Group();meal.add(spoon);spoon.position.set(-.04,.056,-.07);
  const metal={roughness:.23,metalness:.55,clearcoat:.32};
  const spoonHead=piece(spoon,new T.SphereGeometry(.021,24,14,0,Math.PI*2,Math.PI/2,Math.PI/2),
    0xc9c8c8,0,.006,.071,{...metal,side:T.DoubleSide});
  spoonHead.scale.set(.73,.34,1.12);
  rounded(spoon,.009,.004,.096,.0018,0xbcb8b8,0,.005,.017,metal);

  rounded(board,1.18,.56,.034,.012,0x617871,0,0,0,{roughness:.96});
  const chalkLines=[];
  for(let i=0;i<3;i++)chalkLines.push(rounded(board,.43-i*.05,.007,.003,.001,0xe7e0d6,-.19,.10-i*.09,-.019,{roughness:1}));
  const wood={roughness:.67,clearcoat:.16,clearcoatRoughness:.62};
  // Grain runs lengthwise on each rail and fades below a screen pixel.
  function woodGrain(mesh,vertical){
    mesh.material.onBeforeCompile=shader=>{
      shader.uniforms.grainAxis={value:new T.Vector2(vertical?1:0,vertical?0:1)};
      shader.vertexShader='varying vec3 woodPosition;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nwoodPosition=position;');
      shader.fragmentShader='varying vec3 woodPosition;uniform vec2 grainAxis;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          float along=dot(woodPosition.xy,grainAxis.yx);
          float phase=dot(woodPosition.xy,grainAxis)*960.0+woodPosition.z*350.0+1.4*sin(along*11.0);
          float grain=sin(phase)*.045*(1.0-smoothstep(.4,3.0,fwidth(phase)));
          diffuseColor.rgb*=1.0+grain;`);
    };
  }
  for(const y of [-.283,.283])woodGrain(rounded(board,1.23,.031,.057,.005,0xb29b83,0,y,0,wood),false);
  for(const x of [-.602,.602])woodGrain(rounded(board,.03,.566,.057,.005,0xb6a187,x,0,0,wood),true);
  woodGrain(rounded(board,.50,.016,.076,.004,0xb8a08b,-.09,-.282,-.039,wood),false);
  for(const x of [-.42,.42]){
    rounded(board,.035,.92,.035,.005,0x9d9297,x,-.72,0,anodized);
    rounded(board,.12,.025,.20,.008,0xaa9ba2,x,-1.17,0,anodized);
  }
  board.scale.setScalar(.87);board.rotation.y=-.48;board.position.set(.06,1.05,1.32);

  const conversationDots=[];
  if(!chatPartner){
    scene.add(partner);
    const listener=createFairyCharacter().group;
    listener.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
    listener.scale.setScalar(2);listener.rotation.y=2.26;listener.position.set(-.15,-.14,0);partner.add(listener);
    const bubbleHeight=.115;
    const bubble=piece(partner,new T.SphereGeometry(.135,32,24),0xc6b6cb,0,bubbleHeight,0,
      {roughness:.53,clearcoat:.18,clearcoatRoughness:.5});
    bubble.scale.set(1.2,.62,.26);
    for(const side of [-1,1])for(let i=-1;i<=1;i++){
      conversationDots.push(piece(partner,new T.SphereGeometry(.010,14,10),0x756977,i*.05,bubbleHeight,side*.034,{roughness:.56}));
    }
    partner.position.set(.27,1.12,1.03);
  }

  const phoneContact=contactPatch(T,.202,.195,.34),bowlContact=contactPatch(T,.184,.166,.39);
  phone.add(phoneContact);meal.add(bowlContact);
  phoneContact.position.set(.004,.0007,.006);bowlContact.position.set(.004,.001,.002);
  const objects={phone,eating:meal,classroom:board};
  if(!chatPartner)objects.chat=partner;
  function show(id,z){
    for(const [key,object] of Object.entries(objects))object.visible=key===id;
    phone.position.set(0,.005,z);meal.position.set(0,.005,z);
  }
  show('',.5);
  return {show,phone,meal,spoon,board,partner,display,chalkLines,conversationDots,contactShadows:[phoneContact,bowlContact]};
}
