// Compare an observed joint patch at its previous and reported new image position.
// Only a scalar agreement per joint is archived. Raw samples live in session memory.
(function(root){
  const width=192,height=144,ids=[11,12,13,14,15,16,23,24,25,26,27,28,29,30,31,32];
  function measure(previous,current,points,time){
    if(!previous || time<=previous.time || time-previous.time>.55)return {};
    const scores={};
    for(const id of ids){
      const a=previous.points[id],b=points[id];
      if(!a||!b||Math.min(a.visibility??0,b.visibility??0)<.52)continue;
      const x=Math.round(a.x*width),y=Math.round(a.y*height);
      const u=Math.round(b.x*width),v=Math.round(b.y*height);
      if(Math.min(x,u,y,v)<4||Math.max(x,u)>=width-4||Math.max(y,v)>=height-4)continue;
      // Large jumps can switch to a different body part in a single view.
      const distance=Math.hypot(x-u,y-v);
      if(distance>width*.33)continue;
      let stationary=0,best=Infinity;
      for(const [cx,cy] of [[x,y],[u,v],[u+1,v],[u-1,v],[u,v+1],[u,v-1]]){
        let delta=0;
        for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++)
          delta+=Math.abs(previous.gray[(y+j)*width+x+k]-current[(cy+j)*width+cx+k]);
        delta/=49;
        if(cx===x && cy===y)stationary=delta;
        else best=Math.min(best,delta);
      }
      const agreement=Math.max(0,Math.min(1,(stationary-best-1)/Math.max(4,stationary*.55)));
      scores[id]=distance<=1?0:Math.round(100*agreement*Math.min(1,(distance-.8)/3))/100;
    }
    // Camera-image change around the actual upper body independently tests
    // whether it is safe to keep a seated support fixed.
    const shoulders=[previous.points[11],previous.points[12]].filter(p=>p?.visibility>.6);
    if(shoulders.length){
      const cx=shoulders.reduce((s,p)=>s+p.x,0)/shoulders.length,cy=shoulders.reduce((s,p)=>s+p.y,0)/shoulders.length;
      let sum=0,n=0;
      for(let y=Math.max(0,Math.floor(cy*height)-6);y<Math.min(height,Math.ceil(cy*height)+18);y++)
        for(let x=Math.max(0,Math.floor(cx*width)-12);x<Math.min(width,Math.ceil(cx*width)+13);x++){
          sum+=Math.abs(current[y*width+x]-previous.gray[y*width+x]);n++;
        }
      if(n)scores.body=+(sum/n).toFixed(2);
    }
    return scores;
  }
  let canvas,ctx;
  function capture(session,video,points,time){
    if(!ctx){
      canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      ctx=canvas.getContext('2d',{willReadFrequently:true});
    }
    if(!ctx)return;
    try{
      ctx.drawImage(video,0,0,width,height);
      const data=ctx.getImageData(0,0,width,height).data,gray=new Uint8Array(width*height);
      for(let i=0;i<gray.length;i++)gray[i]=(77*data[4*i]+150*data[4*i+1]+29*data[4*i+2])>>8;
      const last=session.limbSample,result=measure(last,gray,points,time);
      if(!last||time-last.time>=.16||time<=last.time)session.limbSample={gray,points,time};
      return result;
    }catch{return undefined;}finally{ctx.clearRect(0,0,width,height);}
  }
  const api={measure,capture};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ReflectionLimbObservation=api;
})(globalThis);
