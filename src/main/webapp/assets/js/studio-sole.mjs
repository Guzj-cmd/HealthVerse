import * as T from 'three';
const vec=()=>new T.Vector3(),up=new T.Vector3(0,1,0);
const at=b=>b.getWorldPosition(vec()),mid=(a,b)=>a.clone().lerp(b,.5);
const floor=-.005;
function orient(b,q){b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));}
function aim(b,child,target){
  const origin=at(b),a=at(child).sub(origin),c=target.clone().sub(origin);
  if(a.lengthSq()&&c.lengthSq())orient(b,new T.Quaternion().setFromUnitVectors(a.normalize(),c.normalize()).multiply(b.getWorldQuaternion(new T.Quaternion())));
}

export function createSoleContacts(model,bones){
  let floorActive=false;
  const feet=['L','R'].map(side=>({side,vertices:[],groups:null,q:null,dy:0}));
  for(const f of feet){
    model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh)return;
      const indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
      const foot=bones[f.side+'Foot'],toe=bones[f.side+'Toe0'];
      if(!mesh.skeleton.bones.includes(foot))return;
      const seen=new Set();
      const pos=mesh.geometry.attributes.position;
      for(let i=0;i<indices.count;i++){
        let contribution=0;
        for(let c=0;c<4;c++){
          const b=mesh.skeleton.bones[indices.getComponent(i,c)];
          if(b===foot||b===toe)contribution+=weights.getComponent(i,c);
        }
        if(contribution<.6)continue;
        const key=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(n=>Math.round(n*1e4)).join(',');
        if(!seen.has(key)){seen.add(key);f.vertices.push({mesh,i});}
      }
    });
    if(f.vertices.length<6)throw Error('三维学生的鞋底网格缺少可用顶点。');
  }
  function vertex(v){return v.mesh.localToWorld(v.mesh.getVertexPosition(v.i,vec()));}
  function patches(f){
    const forward=at(bones[f.side+'Toe0']).sub(at(bones[f.side+'Foot']));forward.y=0;forward.normalize();
    const lateral=up.clone().cross(forward).normalize();
    const samples=f.vertices.map(v=>{const p=vertex(v);return {v,p,z:p.dot(forward),x:p.dot(lateral)};});
    const zmin=Math.min(...samples.map(a=>a.z)),zmax=Math.max(...samples.map(a=>a.z));
    const groups=[];
    for(const [low,high] of [[.04,.32],[.58,.88]]){
      const band=samples.filter(a=>(a.z-zmin)/(zmax-zmin)>=low&&(a.z-zmin)/(zmax-zmin)<=high);
      const xmin=Math.min(...band.map(a=>a.x)),xmax=Math.max(...band.map(a=>a.x));
      for(const outer of [false,true]){
        const half=band.filter(a=>outer?a.x>=(xmin+xmax)/2:a.x<(xmin+xmax)/2);
        const valid=half.length?half:band;
        groups.push(valid.sort((a,b)=>a.p.y-b.p.y).slice(0,Math.max(1,Math.ceil(valid.length*.05))).map(a=>a.v));
      }
    }
    return groups;
  }
  const centroid=g=>g.reduce((v,item)=>v.add(vertex(item)),vec()).divideScalar(g.length);
  function level(){
    for(const f of feet){
      const foot=bones[f.side+'Foot'];
      for(let pass=0;pass<3;pass++){
        const p=patches(f).map(centroid);
        const normal=mid(p[2],p[3]).sub(mid(p[0],p[1])).cross(mid(p[1],p[3]).sub(mid(p[0],p[2]))).normalize();
        if(normal.y<0)normal.negate();
        orient(foot,new T.Quaternion().setFromUnitVectors(normal,up).multiply(foot.getWorldQuaternion(new T.Quaternion())));
      }
      f.groups=patches(f);
      const axis=at(bones[f.side+'Toe0']).sub(at(foot));axis.y=0;axis.normalize();
      const z=f.vertices.map(v=>vertex(v).dot(axis)),min=Math.min(...z),max=Math.max(...z);
      f.ends=[[],[]];
      f.vertices.forEach((v,i)=>f.ends[Number(z[i]>min+.45*(max-min))].push(v));
      // Level the two actual contact extrema, which may lie near the heel edge or the toe.
      for(let n=0;n<3;n++){
        const [heel,fore]=f.ends.map(lowest),delta=fore.sub(heel);
        const level=new T.Vector3(delta.x,0,delta.z);
        if(!level.lengthSq()||!delta.lengthSq())break;
        orient(foot,new T.Quaternion().setFromUnitVectors(delta.normalize(),level.normalize())
          .multiply(foot.getWorldQuaternion(new T.Quaternion())));
        model.updateMatrixWorld(true);
      }
      f.q=foot.getWorldQuaternion(new T.Quaternion());
    }
    const h=heights();return (h[0].heel+h[0].fore+h[1].heel+h[1].fore)/4;
  }
  function lowest(vertices){
    const p=vec();p.y=Infinity;
    for(const v of vertices){const q=vertex(v);if(q.y<p.y)p.copy(q);}
    return p;
  }
  function contactPoints(){
    return feet.flatMap(f=>f.ends?f.ends.map(lowest):[vec(),vec()]);
  }
  function heights(){
    const p=contactPoints();
    return [0,2].map(i=>({heel:p[i].y-floor,fore:p[i+1].y-floor}));
  }
  function rememberHeight(){
    heights().forEach((h,i)=>feet[i].dy=-(h.heel+h.fore)/2);
    floorActive=true;
  }
  function shiftAnkle(f,amount){
    const thigh=bones[f.side+'Thigh'],calf=bones[f.side+'Calf'],foot=bones[f.side+'Foot'];
    const h=at(thigh),k=at(calf),a=at(foot),goal=a.clone();goal.y+=amount;
    const l=h.distanceTo(k),r=k.distanceTo(a),axis=goal.clone().sub(h);
    const d=T.MathUtils.clamp(axis.length(),Math.abs(l-r)+1e-6,l+r-1e-6);
    axis.normalize();const pole=k.clone().sub(h);pole.addScaledVector(axis,-pole.dot(axis));
    if(pole.lengthSq()<1e-8){pole.set(0,0,1);pole.addScaledVector(axis,-pole.dot(axis));}
    pole.normalize();const u=(l*l-r*r+d*d)/(2*d);
    aim(thigh,calf,h.clone().addScaledVector(axis,u).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-u*u))));
    aim(calf,foot,h.clone().addScaledVector(axis,d));
  }
  function apply(){
    for(const f of feet){
      if(!f.q)continue;
      if(Math.abs(f.dy)>.00001)shiftAnkle(f,f.dy);
      orient(bones[f.side+'Foot'],f.q.clone());
    }
  }
  function enforceFloor(){
    if(!floorActive)return;
    model.updateMatrixWorld(true);
    for(const f of feet){
      const foot=bones[f.side+'Foot'],q=foot.getWorldQuaternion(new T.Quaternion());
      for(let pass=0;pass<3;pass++){
        let bottom=Infinity;
        for(const v of f.vertices)bottom=Math.min(bottom,vertex(v).y);
        if(bottom>=floor-.00005)break;
        shiftAnkle(f,floor-bottom);orient(foot,q);
        model.updateMatrixWorld(true);
      }
    }
  }
  return {level,heights,contactPoints,rememberHeight,apply,enforceFloor};
}