import * as THREE from 'three';

// The front contour is measured. Only the hidden depth comes from a class prior.
export function observedGeometry(entry,size) {
  const points=entry.shape?.points;
  if(!Array.isArray(points)||points.length<4||points.length>20||!size)return null;
  if(!points.every(p=>[p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1)))return null;
  const [w,h,d]=size;
  const lo=Math.min(...points.map(p=>p.x)),hi=Math.max(...points.map(p=>p.x));
  const top=Math.min(...points.map(p=>p.y)),bottom=Math.max(...points.map(p=>p.y));
  if(hi-lo<.24 || bottom-top<.3)return null;
  if(['bottle','bin'].includes(entry.kind)){
    // Revolve horizontal cross-sections from the measured outline. This preserves
    // the relative widths of the neck, shoulders and base rather than imposing one bottle shape.
    const profile=[];
    for(let i=0;i<=18;i++){
      const y=bottom-(bottom-top)*THREE.MathUtils.clamp(i/18,.002,.998);
      const xs=[];
      for(let j=0;j<points.length;j++){
        const a=points[j],b=points[(j+1)%points.length];
        if((a.y<=y && b.y>y)||(b.y<=y && a.y>y))xs.push(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y));
      }
      if(xs.length>=2)profile.push(new THREE.Vector2(w*.5*(Math.max(...xs)-Math.min(...xs))/(hi-lo),h*i/18));
    }
    if(profile.length<8)return null;
    profile.unshift(new THREE.Vector2(0,0));profile.push(new THREE.Vector2(0,h));
    return new THREE.LatheGeometry(profile,32);
  }
  if(entry.kind==='book'){
    const cover=new THREE.Shape(points.map(p=>new THREE.Vector2(w*((p.x-lo)/(hi-lo)-.5),d*(.5-(p.y-top)/(bottom-top)))));
    const stack=new THREE.ExtrudeGeometry(cover,{depth:h,bevelEnabled:false,steps:1});
    stack.rotateX(-Math.PI/2);
    return stack;
  }
  if(!['computer_tower','speaker','cabinet','air_conditioner'].includes(entry.kind))return null;
  const outline=new THREE.Shape(points.map(p=>new THREE.Vector2(w*((p.x-lo)/(hi-lo)-.5),h*(bottom-p.y)/(bottom-top))));
  const geo=new THREE.ExtrudeGeometry(outline,{depth:d,bevelEnabled:false,steps:1});
  geo.translate(0,0,-d/2);
  return geo;
}
