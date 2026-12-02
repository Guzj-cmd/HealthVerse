// MMPose RTMPose-m, official body7 SimCC ONNX. The crop and normalization
// follow the supplied MMDeploy pipeline. Frames and tensors stay in this browser.
import * as ort from '../vendor/ort-1.20.1/ort.wasm.min.mjs?v=reference3';
let pending;
async function session(){
  ort.env.wasm.numThreads=1;
  ort.env.wasm.wasmPaths=new URL('../vendor/ort-1.20.1/',import.meta.url).href;
  return ort.InferenceSession.create(new URL('../models/rtmpose/rtmpose-m.onnx',import.meta.url).href,{executionProviders:['wasm']});
}
export async function createSecondPose(){
  if(!pending)pending=session().catch(error=>{pending=null;throw error;});
  const model=await pending,w=192,h=256,size=w*h;
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const input=new Float32Array(size*3),mean=[123.675,116.28,103.53],std=[58.395,57.12,57.375];
  return async function observe(image,box){
    const W=image.videoWidth||image.width,H=image.videoHeight||image.height;
    if(!box || !W || !H || !(box.width>0 && box.height>0))return null;
    const crop=1.25*Math.max(box.height*H,box.width*W*h/w),scale=h/crop;
    const dx=w/2-(box.x+box.width/2)*W*scale,dy=h/2-(box.y+box.height/2)*H*scale;
    ctx.fillStyle='#171717';ctx.fillRect(0,0,w,h);ctx.drawImage(image,dx,dy,W*scale,H*scale);
    const pixels=ctx.getImageData(0,0,w,h).data;
    for(let c=0;c<3;c++)for(let i=0;i<size;i++)input[c*size+i]=(pixels[i*4+c]-mean[c])/std[c];
    const tensor=new ort.Tensor('float32',input,[1,3,h,w]);
    let output;
    try{
      output=await model.run({[model.inputNames[0]]:tensor});
      const axes=model.outputNames.map(k=>output[k]);
      const joints=[];
      for(let j=0;j<17;j++){
        const peaks=axes.map(a=>{
          const stride=a.dims.at(-1),offset=j*stride;let best=0;
          for(let k=1;k<stride;k++)if(a.data[offset+k]>a.data[offset+best])best=k;
          return [best/2,a.data[offset+best]];
        });
        joints.push([(peaks[0][0]-dx)/(scale*W),(peaks[1][0]-dy)/(scale*H),Math.min(peaks[0][1],peaks[1][1])].map(v=>+v.toFixed(5)));
      }
      return joints;
    }finally{tensor.dispose();if(output)for(const t of Object.values(output))t.dispose();}
  };
}
