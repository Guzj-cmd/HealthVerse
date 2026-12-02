import * as T from 'three';

// Closest distance of two finite segments, including parallel and zero-length cases.
export function segmentDistance(p1,q1,p2,q2){
 const d1=q1.clone().sub(p1),d2=q2.clone().sub(p2),r=p1.clone().sub(p2);
 const a=d1.dot(d1),e=d2.dot(d2),f=d2.dot(r),clamp=T.MathUtils.clamp;let s=0,t=0;
 if(a<1e-12&&e<1e-12)return p1.distanceTo(p2);
 if(a<1e-12)t=clamp(f/e,0,1);
 else{const c=d1.dot(r);if(e<1e-12)s=clamp(-c/a,0,1);else{const b=d1.dot(d2),den=a*e-b*b;s=den>1e-12?clamp((b*f-c*e)/den,0,1):0;t=(b*s+f)/e;if(t<0){t=0;s=clamp(-c/a,0,1);}else if(t>1){t=1;s=clamp((b-c)/a,0,1);}}}
 return p1.clone().addScaledVector(d1,s).distanceTo(p2.clone().addScaledVector(d2,t));
}

export function capsuleContacts(parts){
 const hits=[];
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
  const a=parts[i],b=parts[j];
  // Adjacent bones naturally meet at a joint. Central body volumes also overlap.
  if(a.region==='core'&&b.region==='core')continue;
  if(a.joints.some(n=>b.joints.includes(n)))continue;
  if(a.ignore?.includes(b.id)||b.ignore?.includes(a.id))continue;
  const depth=a.r+b.r-segmentDistance(a.a,a.b,b.a,b.b);
  if(depth>.0015)hits.push({key:'self/'+a.id+'/'+b.id,text:a.name+'与'+b.name,depth,self:true});
 }
 return hits.sort((a,b)=>b.depth-a.depth);
}

export function createSelfCollision(bones){
 const v=()=>new T.Vector3(),at=n=>bones[n].getWorldPosition(v());
 const definitions=[
  {id:'torso',name:'躯干',joints:['Pelvis','Spine2'],r:.075,region:'core',trim:.30},
  {id:'pelvis',name:'骨盆',joints:['LThigh','RThigh'],r:.060,region:'core'},
  {id:'head',name:'头部',joints:['Head','MNose'],r:.060,region:'head'}
 ];
 for(const [s,label]of [['L','左'],['R','右']]){
  const add=(id,name,a,b,r,extra={})=>definitions.push({id:s+id,name:label+name,joints:[s+a,s+b],r,region:s+id,...extra});
  // Trim shoulder/hip attachment zones; keep the free part of each limb solid.
  add('upper','上臂','UpperArm','Forearm',.032,{trim:.20});
  add('fore','前臂','Forearm','Hand',.027);
  add('palm','手掌','Hand','Finger2',.027);
  add('thigh','大腿','Thigh','Calf',.053,{trim:.35,ignore:['pelvis']});
  add('calf','小腿','Calf','Foot',.038);
  add('foot','脚掌','Foot','Toe0',.035);
  // Finger roots join the palm; distinguish every finger in collision keys.
  for(let i=0;i<5;i++)add('finger'+i,'手指'+(i+1),'Finger'+i,'Finger'+i+'2',.007,{ignore:[s+'palm',...Array.from({length:5},(_,j)=>s+'finger'+j)]});
 }
 return ()=>capsuleContacts(definitions.filter(d=>d.joints.every(j=>bones[j])).map(d=>{
  const a=at(d.joints[0]),b=at(d.joints[1]);if(d.trim)a.lerp(b,d.trim);return {...d,a,b};
 }));
}
