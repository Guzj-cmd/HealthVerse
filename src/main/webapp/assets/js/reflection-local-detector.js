(() => {
  'use strict';
  const endpoint='http://127.0.0.1:18768';
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const switches=[...document.querySelectorAll('[data-scene-detector]')];
  const indicators=[...document.querySelectorAll('[data-scene-status]')];
  let enabled=local, health=null, lastCheck=-Infinity;
  const samples=new Map();
  const status=text=>indicators.forEach(el=>{el.textContent=text;});
  function ready(offlineImport){
    if(!local||!enabled)return Promise.resolve(false);
    if(health && performance.now()-lastCheck<30000)return health;
    lastCheck=performance.now();
    health=fetch(endpoint+'/health',{signal:AbortSignal.timeout(offlineImport?12000:2200),credentials:'omit',redirect:'error'})
      .then(async r=>r.ok&&(await r.json()).ready===true).catch(()=>false)
      .then(result=>{if(!result)health=null;return result;});
    return health;
  }
  switches.forEach(box=>{
    box.checked=enabled;box.disabled=!local;
    box.addEventListener('change',()=>{
      enabled=box.checked;switches.forEach(other=>{other.checked=enabled;});
      health=null;status(enabled?'准备本机模型':'仅使用浏览器识别');
    });
  });
  status(local?'本机模型可用时会分析归档关键帧':'使用浏览器识别');

  async function observe(video,ref,signal,offlineImport=false,privacyBoxes=[]){
    if(!ref||!enabled||!local||signal?.aborted)return;
    let state=samples.get(ref.sessionId);
    if(!state){
      state={lastSample:-Infinity,pending:false};samples.set(ref.sessionId,state);
      if(samples.size>32){
        for(const [id,item] of samples)if(!item.pending&&id!==ref.sessionId){samples.delete(id);break;}
      }
    }
    // Short imports need more than one look at a partly occluded or moving prop.
    const interval=offlineImport && Number.isFinite(video.duration)?Math.max(.8,Math.min(4,video.duration/3)):4;
    if(ref.t-state.lastSample+1e-5<interval || (state.pending&&!offlineImport))return;
    state.lastSample=ref.t;
    // Freeze this timestamp synchronously before the video advances or the model responds.
    const canvas=document.createElement('canvas');
    canvas.width=Math.min(960,video.videoWidth);canvas.height=Math.max(1,Math.round(canvas.width*video.videoHeight/video.videoWidth));
    canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
    state.pending=true;
    try{
      if(!await ready(offlineImport)){if(enabled)status('本机扩展模型未连接，已保留浏览器物体与轮廓');return;}
      if(!enabled||signal?.aborted)return;
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.87));
      if(!blob||!enabled||signal?.aborted)return;
      const timeout=AbortSignal.timeout(offlineImport?300000:90000);
      const requestSignal=signal?AbortSignal.any([signal,timeout]):timeout;
      let response;
      status('本机模型正在识别 '+ref.t.toFixed(1)+' 秒处的环境');
      for(let attempt=0;;attempt++){
        if(!enabled||signal?.aborted)return;
        response=await fetch(endpoint+'/detect',{method:'POST',body:blob,headers:{'Content-Type':offlineImport?'image/jpeg; purpose=archive':'image/jpeg'},credentials:'omit',redirect:'error',signal:requestSignal});
        if(response.status!==429||!offlineImport)break;
        status('等待本机模型处理 '+ref.t.toFixed(1)+' 秒处画面');
        await new Promise(resolve=>setTimeout(resolve,Math.min(4500,750*(attempt+1))+Math.random()*350));
        requestSignal.throwIfAborted();
      }
      if(!response.ok)throw Error(String(response.status));
      const result=await response.json();
      if(!Array.isArray(result.detections)||!enabled||signal?.aborted)return;
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height),image=pixels.data;
      const masks=[...privacyBoxes,...result.detections.filter(d=>['phone','mirror','screen','laptop'].includes(d.type)).map(d=>d.box)];
      for(const item of result.detections){
        if(['screen','laptop','mirror','phone'].includes(item.type))continue;
        const shape=window.ReflectionShape?.measure(pixels,item,masks);
        if(shape)item.shape=shape;
        const box=item.box, samples=[];
        if(!box||![box.x,box.y,box.width,box.height].every(Number.isFinite))continue;
        for(const dy of [.35,.5,.65])for(const dx of [.35,.5,.65]){
          const x=Math.max(0,Math.min(canvas.width-1,Math.floor((box.x+dx*box.width)*canvas.width)));
          const y=Math.max(0,Math.min(canvas.height-1,Math.floor((box.y+dy*box.height)*canvas.height)));
          samples.push(image.subarray((y*canvas.width+x)*4,(y*canvas.width+x)*4+3));
        }
        item.color='#'+[0,1,2].map(c=>samples.map(rgb=>rgb[c]).sort((a,b)=>a-b)[4].toString(16).padStart(2,'0')).join('');
      }
      await window.ReflectionStore.saveSceneObservation(ref,result);
      if(enabled)status('本机扩展模型已分析 '+ref.t.toFixed(1)+' 秒处画面');
    }catch{
      if(!signal?.aborted&&enabled)status('此关键帧的扩展识别未完成，已保留浏览器结果');
    }finally{state.pending=false;canvas.width=canvas.height=0;}
  }
  window.ReflectionLocalDetector={observe};
})();
