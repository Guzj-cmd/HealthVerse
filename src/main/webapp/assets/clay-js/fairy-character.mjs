import * as T from 'three';

// The same geometric character is used in the demonstration and every lesson bubble.
export function createFairyCharacter(){
 const group=new T.Group(),shell=new T.Group();group.add(shell);
 const v=(x,y,z)=>new T.Vector3(x,y,z);
 function ball(radius,color,xyz){const m=new T.Mesh(new T.SphereGeometry(radius,24,16),new T.MeshStandardMaterial({color,roughness:.3,metalness:.08,emissive:color,emissiveIntensity:.12}));m.position.set(...xyz);shell.add(m);return m;}
 ball(.046,0xdcd4ec,[0,0,0]);ball(.026,0xdcd4ec,[0,-.046,0]);
 for(const x of [-.016,.016]){ball(.009,0xffffff,[x,.007,.041]);ball(.004,0x7589ba,[x,.007,.049]);}
 shell.add(new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:17},(_,i)=>v(-.009+.018*i/16,-.012-.005*Math.sin(Math.PI*i/16),.045))),new T.LineBasicMaterial({color:0x7589ba})));
 for(const s of [-1,1]){const wing=ball(.032,0xf3eceb,[s*.056,-.005,0]);wing.scale.set(1.2,.6,.25);wing.rotation.z=s*.45;}
 const ring=new T.Mesh(new T.TorusGeometry(.068,.0025,8,48),new T.MeshBasicMaterial({color:0xdcd4ec}));ring.rotation.x=1.1;shell.add(ring);
 return {group,shell,ring,mouth:v(0,-.016,.045)};
}
