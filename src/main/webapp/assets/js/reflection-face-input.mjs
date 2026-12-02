// Store camera axes and visible iris offsets only. Mesh vertices are transient.
const model='MediaPipe Face Landmarker';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const length=a=>Math.hypot(...a);
const unit=a=>a.map(x=>x/(length(a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
const missing=reason=>({model,head:null,gaze:null,reason});
const resolution=384;
export function createFaceObserver(landmarker){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=resolution;
  const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false});
  return {close:()=>landmarker.close(),observe(video,personBox,pose){
    const W=video.videoWidth||video.naturalWidth,H=video.videoHeight||video.naturalHeight;
    if(!W||!H || personBox===null)return missing('无人脸观测');
    let x=0,y=0,side=Math.max(W,H);
    if(personBox){
      const b=personBox,nose=pose?.[0],shoulders=[11,12].map(k=>pose?.[k]);
      const plausible=nose&&(nose.visibility??0)>.6&&nose.x>b.x-b.width*.1&&nose.x<b.x+b.width*1.1&&nose.y<b.y+b.height*.52;
      const shoulderSpan=shoulders.every(q=>q&&(q.visibility??0)>.55)?Math.abs(shoulders[0].x-shoulders[1].x)*W:0;
      side=clamp(Math.max(b.height*H*.60,b.width*W*.75,shoulderSpan*2.1),48,Math.max(W,H)*1.1);
      x=(plausible?nose.x:b.x+b.width*.5)*W-side/2;
      y=(plausible?nose.y:b.y+b.height*.23)*H-side/2;
    }else{x=(W-side)/2;y=(H-side)/2;}
    ctx.fillStyle='#808080';ctx.fillRect(0,0,resolution,resolution);
    ctx.drawImage(video,x,y,side,side,0,0,resolution,resolution);
    const mesh=landmarker.detect(canvas).faceLandmarks?.[0];
    if(!mesh||mesh.length<468)return missing('未可靠检测到面部');
    const src=i=>[x+mesh[i].x*side,y+mesh[i].y*side],cam=i=>[mesh[i].x,-mesh[i].y,-mesh[i].z];
    const inside=p=>p[0]>=0&&p[0]<W&&p[1]>=0&&p[1]<H;
    const temples=length(sub(src(234),src(454))),height=length(sub(src(10),src(152)));
    if(temples<22||height<30||![1,10,152].every(i=>inside(src(i))))return missing('面部过小或超出画面');
    const right=unit(sub(cam(263),cam(33))),forward=unit(cross(right,sub(cam(10),cam(152)))),up=unit(cross(forward,right));
    if(length(forward)<.9||forward[2]<.22)return missing('面部角度或遮挡影响估计');
    const head={right,up,forward};
    const noEyes=reason=>({model,head,gaze:null,reason});
    if(mesh.length<478||temples<57||forward[2]<.60)return noEyes('眼睛过小或侧面遮挡');
    const pixels=ctx.getImageData(0,0,resolution,resolution).data;
    function luma(p){
      const cx=clamp(Math.round((p[0]-x)*resolution/side),1,resolution-2);
      const cy=clamp(Math.round((p[1]-y)*resolution/side),1,resolution-2);
      let sum=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const j=((cy+dy)*resolution+cx+dx)*4;sum+=(pixels[j]*.299+pixels[j+1]*.587+pixels[j+2]*.114)/9;
      }return sum;
    }
    function eye(a,b,top,bottom,center){
      const A=src(a),B=src(b),C=src(center),T=src(top),D=src(bottom);
      if(![A,B,C,T,D].every(inside))return null;
      const width=length(sub(B,A)),axis=unit(sub(B,A)),vertical=[axis[1],-axis[0]];
      const aperture=dot(sub(T,D),vertical);
      const radius=Array.from({length:4},(_,j)=>length(sub(src(center+j+1),C))).reduce((s,v)=>s+v,0)/4;
      if(width<11||aperture<Math.max(2.6,width*.13)||radius<1.7||radius>width*.42)return null;
      const horizontal=2*dot(sub(C,mid(A,B)),axis)/width;
      const upRatio=2*dot(sub(C,mid(T,D)),vertical)/aperture;
      if(Math.abs(horizontal)>.87||Math.abs(upRatio)>1.05)return null;
      const towards=(p,q,r)=>p.map((v,i)=>v+(q[i]-v)*r);
      const white=Math.max(luma(towards(C,A,.73)),luma(towards(C,B,.73)));
      if(white-luma(C)<8)return null;
      return [horizontal,upRatio];
    }
    const a=eye(33,133,159,145,468),b=eye(362,263,386,374,473);
    if(!a||!b||Math.abs(a[0]-b[0])>.62||Math.abs(a[1]-b[1])>.9)return noEyes('虹膜像素、睁眼程度或双眼一致性不足');
    return {model,head,gaze:{horizontal:clamp((a[0]+b[0])/2,-1,1),vertical:clamp((a[1]+b[1])/2,-1,1)},reason:'双眼虹膜可见'};
  }};
}
