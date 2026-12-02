(() => {
  'use strict';
  // Only the exterior of known, non-sensitive objects can be fitted. Unknown
  // categories and reflective/display surfaces deliberately have no geometry sample.
  const allowed = new Set(['speaker','keyboard','mouse','lamp','table','chair','couch','bed','cabinet','shelf',
    'book','cup','bottle','fan','plant','bin','bag','backpack','computer_tower','remote','clock',
    'air_conditioner','headphones','desk','drawer','stool','sofa','stand','bookshelf','storage','box']);
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const quant=n=>Math.round(clamp(n,0,1)*100)/100;
  const finiteBox=b=>b && [b.x,b.y,b.width,b.height].every(Number.isFinite) && b.width>0 && b.height>0;
  function bounds(d) {
    const b=d?.box || d?.boundingBox || d;
    return b && {x:b.x??b.originX,y:b.y??b.originY,width:b.width,height:b.height};
  }
  function overlaps(a,b) {
    return a.x<b.x+b.width && a.x+a.width>b.x && a.y<b.y+b.height && a.y+a.height>b.y;
  }
  const contrast=(a,b)=>Math.sqrt(a.reduce((v,c,i)=>v+(c-b[i])**2,0)/3);
  function sampler(image,b) {
    const px=b.x*image.width,py=b.y*image.height,w=b.width*image.width,h=b.height*image.height;
    const radius=clamp(Math.round(Math.min(w,h)/38),1,3);
    function rgb(x,y) {
      const cx=Math.round(px+x*w),cy=Math.round(py+y*h),v=[0,0,0];
      if(cx<radius||cy<radius||cx>=image.width-radius||cy>=image.height-radius)return null;
      for(const [dx,dy] of [[0,0],[-radius,0],[radius,0],[0,-radius],[0,radius]]){
        const i=((cy+dy)*image.width+cx+dx)*4;
        for(let c=0;c<3;c++)v[c]+=image.data[i+c]/5;
      }
      return v;
    }
    function luminance(x,y) {
      const c=rgb(x,y);return c?c[0]*.299+c[1]*.587+c[2]*.114:NaN;
    }
    return {w,h,rgb,luminance};
  }
  function boundary(read) {
    const candidates=[],rayCount=24;
    for(let k=0;k<rayCount;k++) {
      const angle=2*Math.PI*k/rayCount,dx=Math.cos(angle),dy=Math.sin(angle),m=2*Math.max(Math.abs(dx),Math.abs(dy));
      const rx=dx/m,ry=dy/m,len=Math.hypot(rx*read.w,ry*read.h);
      const step=clamp(1.6/len,.023,.09);
      let best=null;
      for(let t=.58;t<=1.035;t+=step*.55) {
        const x=.5+rx*t,y=.5+ry*t;
        // Agree across neighbouring parallel samples. Isolated strokes inside the box give
        // little support and never become separate points or stored colours.
        const contrasts=[];
        for(const offset of [-1.5,0,1.5]) {
          const ox=-dy*offset/read.w,oy=dx*offset/read.h;
          const inward=read.rgb(x+ox-rx*step,y+oy-ry*step);
          const outward=read.rgb(x+ox+rx*step,y+oy+ry*step);
          if(inward && outward)contrasts.push(contrast(inward,outward));
        }
        if(contrasts.length<3)continue;
        const edge=contrasts.sort((a,b)=>a-b)[1];
        const score=edge*(.66+.34*t);
        if(edge>=15&&(!best||score>best.score))best={x:quant(x),y:quant(y),score,k};
      }
      if(best)candidates.push(best);
    }
    if(candidates.length<16)return null;
    let gap=0,sum=0,area=0,cx=0,cy=0;
    for(let i=0;i<candidates.length;i++) {
      const p=candidates[i],q=candidates[(i+1)%candidates.length];
      gap=Math.max(gap,(q.k+rayCount-p.k)%rayCount);sum+=p.score;area+=p.x*q.y-q.x*p.y;
      cx+=p.x;cy+=p.y;
    }
    if(gap>5||area/2<.42||sum/candidates.length<23||
      Math.abs(cx/candidates.length-.5)>.16||Math.abs(cy/candidates.length-.5)>.16)return null;
    const confidence=quant(Math.min(.97,(candidates.length/rayCount)*.60+Math.min(sum/candidates.length/65,1)*.37));
    // Remove close-to-linear vertices to keep the persisted silhouette sparse.
    while(candidates.length>4) {
      let min=Infinity,drop=0;
      for(let i=0;i<candidates.length;i++){
        const p=candidates[i],a=candidates[(i+candidates.length-1)%candidates.length],b=candidates[(i+1)%candidates.length];
        const dist=Math.abs((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x))/Math.max(.001,Math.hypot(b.x-a.x,b.y-a.y));
        if(dist<min){min=dist;drop=i;}
      }
      if(candidates.length<=12&&min>=.03)break;
      candidates.splice(drop,1);
    }
    return {points:candidates.map(({x,y})=>({x,y})),confidence};
  }
  function drivers(read) {
    if(Math.min(read.w,read.h)<24)return [];
    const directions=Array.from({length:16},(_,n)=>[Math.cos(n*Math.PI/8),Math.sin(n*Math.PI/8)]);
    const found=[],span=Math.min(read.w,read.h);
    for(let x=.20;x<=.81;x+=.10)for(let y=.13;y<=.88;y+=.075)
      for(const fraction of [.13,.19,.25,.32])for(const ratio of [.78,1]) {
        const rx=span*fraction*ratio/read.w,ry=span*fraction/read.h;
        if(x-rx<.04||x+rx>.96||y-ry<.04||y+ry>.96)continue;
        let positive=0,negative=0,strength=0;
        for(const [dx,dy] of directions) {
          const a=read.luminance(x+rx*.80*dx,y+ry*.80*dy),b=read.luminance(x+rx*1.20*dx,y+ry*1.20*dy);
          const outer=read.luminance(x+rx*1.35*dx,y+ry*1.35*dy);
          const delta=b-a;
          if(!Number.isFinite(delta)||!Number.isFinite(outer)||Math.abs(delta)<15||Math.abs(outer-b)>Math.abs(delta))continue;
          if(delta>0)positive++;else negative++;
          strength+=Math.min(80,Math.abs(delta));
        }
        const votes=Math.max(positive,negative);
        if(votes>=14 && strength/16>=24)found.push({x,y,rx,ry,score:votes*2+strength/16});
      }
    const result=[];
    for(const d of found.sort((a,b)=>b.score-a.score)) {
      if(result.some(p=>Math.hypot((p.cx-d.x)*read.w,(p.cy-d.y)*read.h)<(p.ry+d.ry)*read.h))continue;
      result.push({kind:'driver',cx:quant(d.x),cy:quant(d.y),rx:quant(d.rx),ry:quant(d.ry)});
      if(result.length===2)break;
    }
    return result;
  }
  function measure(imageData,detection,personBoxes=[]) {
    if(!imageData?.data || !allowed.has(detection?.type))return null;
    const b=bounds(detection);
    if(!finiteBox(b)||b.width*imageData.width<10||b.height*imageData.height<10)return null;
    // Include the sampling kernel outside the proposed silhouette in the safety margin.
    const marginX=b.width*.025+8/imageData.width,marginY=b.height*.025+8/imageData.height;
    const footprint={x:b.x-marginX,y:b.y-marginY,width:b.width+2*marginX,height:b.height+2*marginY};
    if(personBoxes.map(bounds).some(p=>finiteBox(p)&&overlaps(footprint,p)))return null;
    const read=sampler(imageData,b),outline=boundary(read);
    if(!outline)return null;
    return {...outline,features:detection.type==='speaker'?drivers(read):[],method:'observed-outline'};
  }
  window.ReflectionShape={measure};
})();
