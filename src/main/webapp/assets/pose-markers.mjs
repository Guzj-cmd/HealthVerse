// Coordinates are in CSS pixels. Both camera and studio use the same visual vocabulary.
export const blue='#2079ed',orange='#f36a32';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function surface(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return null;
  const scale=Math.min(2,window.devicePixelRatio||1);
  const px=Math.round(w*scale),py=Math.round(h*scale);
  if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;}
  const ctx=canvas.getContext('2d');
  ctx.setTransform(px/w,0,0,py/h,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.lineCap='round';ctx.lineJoin='round';
  return {ctx,w,h};
}
export function stroke({ctx},points,color,width=2.6){
  if(points.length<2||points.some(p=>!p))return;
  ctx.beginPath();ctx.moveTo(...points[0]);
  points.slice(1).forEach(p=>ctx.lineTo(...p));
  ctx.lineWidth=width+3;ctx.strokeStyle='#fffffff0';ctx.stroke();
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
export function pin({ctx},point,color,r=5){
  if(!point)return;
  ctx.beginPath();ctx.arc(...point,r,0,Math.PI*2);
  ctx.fillStyle=color;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='white';ctx.stroke();
}
// Keep the chosen side until the subject moves far enough to need another one.
export function callout(layer,target,text,color,avoid=[],layout={},bottom=8){
  const {ctx,w,h}=layer;
  if(!target||!text||w<125||h<65)return;
  const [x,y]=target;
  if(x<0||y<0||x>w||y>h)return;
  const font=clamp(w*.027,14,19);
  ctx.font='bold '+font+'px "Microsoft YaHei", sans-serif';
  const width=Math.min(w-16,Math.ceil(ctx.measureText(text).width)+26),height=font+18;
  const gap=clamp(w*.095,28,76);
  let best;
  for(const side of [-1,1]){
    for(const offset of [-1,1,0,-2,2]){
      const left=clamp(side<0?x-gap-width:x+gap,8,w-width-8);
      const top=clamp(y-height/2+offset*height*1.5,8,h-height-bottom);
      const end=[side<0?left+width:left,top+height/2];
      let score=Math.hypot(x-end[0],y-end[1])*.12+(offset===0?6:0);
      if((end[0]-x)*side<12)score+=80;
      if(layout.side!==undefined&&layout.side!==side)score+=38;
      if(layout.offset!==undefined&&layout.offset!==offset)score+=15;
      for(const p of [target,...avoid]){
        if(!p)continue;
        const d=Math.hypot(p[0]-clamp(p[0],left,left+width),p[1]-clamp(p[1],top,top+height));
        const radius=p[2]||15;
        if(d<radius)score+=(1-d/radius)*350;
      }
      if(!best||score<best.score)best={left,top,end,score,side,offset};
    }
  }
  const {left,top,end,side,offset}=best;
  Object.assign(layout,{side,offset});
  stroke(layer,[target,[end[0]-side*12,end[1]],end],color,2);
  pin(layer,target,color,5.5);
  ctx.save();
  ctx.shadowColor='#153f743d';ctx.shadowBlur=13;ctx.shadowOffsetY=4;
  ctx.fillStyle='white';ctx.beginPath();ctx.roundRect(left,top,width,height,14);ctx.fill();
  ctx.shadowColor='transparent';ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle=color===orange?'#a93909':'#114c93';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,left+width/2,top+height/2+1,width-14);
  ctx.restore();
}
