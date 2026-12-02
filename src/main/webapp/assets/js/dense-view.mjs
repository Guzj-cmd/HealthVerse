import {playbackStep} from './reflection-clock.mjs?v=seatcontact3';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const dialog=document.querySelector('#denseScene');
const el=name=>dialog.querySelector('[data-d="'+name+'"]');
const host='http://127.0.0.1:18769';
const app=document.querySelector('meta[name="app-context"]').content;
const storageKey='hv-dense-video-jobs';
const entries=new Map();
try { for(const r of JSON.parse(localStorage.getItem(storageKey)||'[]'))entries.set(r.id,r); } catch {}
const blobs=new Map(), sourceVideo=document.createElement('video');
sourceVideo.muted=true; sourceVideo.preload='auto';sourceVideo.playsInline=true;
const colorCanvas=document.createElement('canvas'), brush=colorCanvas.getContext('2d',{willReadFrequently:true});
let layer='scene',abstractRenderer,recordTask,roomApi,roomReady=false,roomFailed=false,needsWide=false,priming=false,frameValues;
let colorSourceTask,recordTimes;
let roomMessage='正在把视频元素建成立体物件…';
let viewer, meta, active='@sample', index=-1, frame, objectURL, sourceReady=false, sampleBlob;
let playVersion=0, animation=0;
let session=0, loadSeq=0, pickSeq=0, poll, timer, playing=false, priorHash='';
let sessionAbort=new AbortController(), frameAbort, cached;
const signal=()=>sessionAbort.signal;
const note=text=>{el('status').textContent=text;};
const validId=id=>typeof id==='string' && /^[a-zA-Z0-9_-]+$/.test(id);
function persist(){try{localStorage.setItem(storageKey,JSON.stringify([...entries.values()]));}catch{}}
function options(){
  const s=el('library');s.replaceChildren(new Option('书桌视频示例','@sample'));
  for(const e of entries.values())s.add(new Option(e.name,e.id));
  s.value=active;
}
async function api(path,opts={}){
  let r;
  try{r=await fetch(host+path,{credentials:'omit',redirect:'error',cache:'no-store',signal:signal(),...opts});}
  catch(e){if(e.name==='AbortError')throw e;throw Error('连接不到本机深度服务，请检查服务后刷新。');}
  if(!r.ok){
    const body=await r.json().catch(()=>({}));
    const error=Error(body.error||('本机服务返回 HTTP '+r.status));error.status=r.status;throw error;
  }
  return r.json();
}
function stop(){++playVersion;playing=false;cancelAnimationFrame(animation);clearTimeout(timer);el('play').textContent='播放';}
function revoke(){
  sourceReady=false;sourceVideo.removeAttribute('src');sourceVideo.load();
  if(objectURL)URL.revokeObjectURL(objectURL);objectURL=null;
}
function resetSession(){
  ++session;++loadSeq;++pickSeq;stop();clearTimeout(poll);sessionAbort.abort();sessionAbort=new AbortController();
  frameAbort?.abort();meta=null;frame=null;index=-1;cached=null;revoke();
  recordTimes=null;el('coverage').hidden=true;
  abstractRenderer?.dispose();abstractRenderer=null;recordTask=null;roomReady=false;roomFailed=false;needsWide=false;priming=false;frameValues=null;colorSourceTask=null;
  roomMessage='正在把视频元素建成立体物件…';updateLayer();viewer?.clear();el('point').hidden=true;el('legend').hidden=true;
  el('range').value=el('range').max=0;el('frame').textContent='等待读取帧';el('metrics').textContent='';
  controls();return session;
}
function updateLayer(){
  const abstract=layer==='scene';
  el('sceneTab').setAttribute('aria-pressed',String(abstract));el('evidenceTab').setAttribute('aria-pressed',String(!abstract));
  el('stage').hidden=abstract;el('room').hidden=!abstract;el('tools').hidden=abstract;
  el('roomState').hidden=!abstract||roomReady;el('roomState').textContent=roomMessage;
  if(abstract){el('legend').hidden=true;el('point').hidden=true;}
}
function changeLayer(name){
  if(layer===name)return;stop();layer=name;updateLayer();
  if(name==='evidence')ensureColorSource(session);
  if(index>=0)showFrame(index);
  else if(meta?.frames)showFrame(0);
}
el('sceneTab').onclick=()=>changeLayer('scene');
el('evidenceTab').onclick=()=>changeLayer('evidence');
function updateAlignment(){
  if(!recordTimes||!meta)return;
  const timeline=meta.timestamps||[];
  const paired=recordTimes.reduce((n,r)=>n+Number(Number.isInteger(r.index)&&
    Number.isFinite(timeline[r.index])&&Math.abs(timeline[r.index]-r.t)<.001),0);
  const total=meta.status==='complete'?timeline.length:meta.totalFrames;
  const matched=meta.status==='complete'&&total===paired&&paired===recordTimes.length;
  el('alignment').textContent=matched?'全部 '+paired+' 帧已与原片时间戳逐一对齐。':
    '已核对 '+paired+' 帧的原片时间戳'+(total?'，原片共 '+total+' 帧。':'。');
}
function describeCoverage(raw){
  const seen=p=>p && Number.isFinite(p.x)&&Number.isFinite(p.y)&&
    p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&(p.visibility??0)>=.6;
  const count=fn=>raw.reduce((n,f)=>n+Number(Boolean(fn(f))),0);
  recordTimes=raw.map(f=>({index:f.sourceFrameIndex,t:f.t}));
  el('counts').textContent='共 '+raw.length+' 条动作记录。双肩可见 '+count(f=>[11,12].every(i=>seen(f.landmarks?.[i])))+
    ' 帧，左腕可见 '+count(f=>seen(f.landmarks?.[15]))+' 帧，右腕可见 '+count(f=>seen(f.landmarks?.[16]))+
    ' 帧，脸部朝向可估 '+count(f=>f.faceObservation?.head)+' 帧，虹膜方向可估 '+count(f=>f.faceObservation?.gaze)+
    ' 帧。环境类别模型分析了 '+count(f=>Array.isArray(f.sceneObservation?.detections))+' 个关键帧。';
  el('coverage').hidden=false;updateAlignment();
}
async function loadRoom(generation){
  if(recordTask)return recordTask;
  const id=meta.id,example=active==='@sample';
  recordTask=(async()=>{
    if(!window.HealthVerseSceneArchive?.forJob)throw Error('三维场景采集器尚未载入，请刷新页面重试。');
    if(!roomApi){
      const [core,native]=await Promise.all([
        import('./reflection-3d.mjs?v=sourcealign5'),import('./reflection-native-objects.mjs?v=sourcealign5')
      ]);
      roomApi={...core,...native};
    }
    if(generation!==session)return;
    const raw=await window.HealthVerseSceneArchive.forJob(id,example?null:(blobs.get(id)||null),{
      example,signal:signal(),onProgress(progress){
        if(generation!==session)return;
        roomMessage=typeof progress==='string'?progress:Number.isFinite(progress)?'正在把视频元素建成立体物件 · '+Math.round(progress)+'%':'正在从视频恢复人物和三维物件…';
        el('roomState').textContent=roomMessage;
      }
    });
    if(generation!==session)return;
    if(!raw?.length)throw Error('缺少可用于重建的场景记录，请关联原视频。');
    describeCoverage(raw);
    const prepared=roomApi.prepareReflectionFrames(raw);
    const renderer=await roomApi.createReflection3D(el('room'));
    if(generation!==session){renderer.dispose();return;}
    abstractRenderer=renderer;roomReady=true;needsWide=true;updateLayer();return prepared;
  })().catch(e=>{
    if(generation===session && e.name!=='AbortError'){
      roomFailed=true;roomMessage=e.message;el('roomState').textContent=roomMessage;
      el('roomState').hidden=layer!=='scene';
    }
    return null;
  });
  return recordTask;
}
function controls(){
  const last=(meta?.frames||0)-1;
  el('play').disabled=last<1; el('prev').disabled=index<=0;el('next').disabled=index<0||index>=last;
  el('range').disabled=last<1;el('range').max=Math.max(0,last);el('reset').disabled=!frame;el('oblique').disabled=!frame;
  el('color').disabled=!frame;el('mode').disabled=!frame;
  el('delete').hidden=active==='@sample'||!entries.has(active);
  el('attachLabel').hidden=active==='@sample'||!!blobs.get(active);
}
function stateText(m){
  const total=m.totalFrames?'/'+m.totalFrames:'';
  if(m.status==='complete')return '已完成 · 共 '+m.frames+' 帧，可逐帧查看。';
  if(m.status==='failed')return '任务失败 · '+(m.error||'请重新导入视频。');
  return (m.status==='queued'?'排队等待分析':'本机模型正在逐帧分析')+' · 已生成 '+(m.frames||0)+total+' 帧';
}
function waitForVideo(event,action,abort){
  return new Promise((resolve,reject)=>{
    let timeout;
    const done=(error)=>{clearTimeout(timeout);sourceVideo.removeEventListener(event,success);
      sourceVideo.removeEventListener('error',fail);abort?.removeEventListener('abort',cancel);
      error?reject(error):resolve();};
    const success=()=>done(),fail=()=>done(Error('该视频无法在浏览器中解码')),cancel=()=>done(new DOMException('Aborted','AbortError'));
    if(abort?.aborted)return cancel();
    sourceVideo.addEventListener(event,success,{once:true});sourceVideo.addEventListener('error',fail,{once:true});
    abort?.addEventListener('abort',cancel,{once:true});timeout=setTimeout(fail,12000);
    try{action();}catch(e){done(e);}
  });
}
function ensureColorSource(generation){
  colorSourceTask??=loadSource(generation).catch(()=>{});
}
async function loadSource(generation) {
  let file;
  if(active==='@sample'){
    if(!sampleBlob){
      const r=await fetch(app+'/demo/workspace.mp4',{signal:signal()});
      if(!r.ok || !r.headers.get('Content-Type')?.startsWith('video/'))throw Error('原示例视频无法读取');
      sampleBlob=await r.blob();
    }
    file=sampleBlob;
  } else file=blobs.get(active);
  if(!file||session!==generation)return;
  objectURL=URL.createObjectURL(file);
  await waitForVideo('loadeddata',()=>{sourceVideo.src=objectURL;sourceVideo.load();},signal());
  if(session!==generation)return;
  sourceReady=true;
  const entry=entries.get(active);
  if(entry && Number.isFinite(sourceVideo.duration)){entry.duration=sourceVideo.duration;persist();}
  if(frame && layer==='evidence' && el('color').value==='color')await showFrame(index);
}
async function colorsFor(f,abort){
  if(el('color').value!=='color'||!sourceReady)return null;
  if(sourceVideo.videoWidth!==f.sourceWidth||sourceVideo.videoHeight!==f.sourceHeight)return null;
  const next=meta?.timestamps?.[f.index+1];
  const nominal=(f.index>0?f.t-meta.timestamps?.[f.index-1]:0)||1/30;
  const end=Number.isFinite(next)?next:meta?.status==='complete'&&f.index===meta.frames-1
    ?sourceVideo.duration:Math.min(sourceVideo.duration,f.t+nominal);
  const target=Math.max(0,Math.min((f.t+Math.max(f.t,end))/2,Math.max(0,sourceVideo.duration-.00001)));
  if(sourceVideo.seeking || Math.abs(sourceVideo.currentTime-target)>.00008){
    await waitForVideo('seeked',()=>{sourceVideo.currentTime=target;},abort);
  }
  if(abort.aborted)throw new DOMException('Aborted','AbortError');
  if(colorCanvas.width!==f.width||colorCanvas.height!==f.height){colorCanvas.width=f.width;colorCanvas.height=f.height;}
  brush.drawImage(sourceVideo,0,0,f.width,f.height);
  return brush.getImageData(0,0,f.width,f.height).data;
}
function decode(f){
  const w=Number(f.width),h=Number(f.height);
  if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<=0||h<=0)throw Error('深度栅格尺寸无效');
  const bytes=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(f.depth):Uint8Array.from(atob(f.depth),c=>c.charCodeAt(0));
  if(bytes.length!==2*w*h)throw Error('深度数据未完整接收，请刷新。');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),out=new Uint16Array(w*h);
  for(let i=0;i<out.length;i++)out[i]=v.getUint16(i*2,true);
  return out;
}
async function showFrame(n,buffered){
  if(!meta?.frames || !dialog.open)return;
  n=Math.max(0,Math.min(meta.frames-1,Math.round(n)));
  const seq=++loadSeq,version=session,id=meta.id;
  frameAbort?.abort();const abort=new AbortController();frameAbort=abort;
  ++pickSeq;el('point').hidden=true;
  try{
    const old=buffered?.n===n && buffered.id===id ? buffered : cached?.n===n&&cached?.id===id?cached:null;
    const f=old?.f || await api('/jobs/'+id+'/frames/'+n,{signal:abort.signal});
    if(seq!==loadSeq||session!==version)return;
    f.index=n;const values=old?.values||decode(f);cached={id,n,f,values};

    if(layer==='scene'){
      const prepared=await loadRoom(version);
      if(seq!==loadSeq||session!==version)return;
      if(prepared && abstractRenderer){
        const sourceFrame=roomApi.frameAtSceneTime(prepared,f.t,{depth:values,width:f.width,height:f.height,index:n});
        abstractRenderer.show(sourceFrame);
        if(needsWide){abstractRenderer.setFullSceneView?.();needsWide=false;}
        el('metrics').textContent='独立三维人物与物件 · 拖动可环绕房间，滚轮可缩放；点击物件查看重建依据。';
      } else el('metrics').textContent='可切换到空间证据查看本帧的图像深度。';
    } else{
      let rgb=null;
      try {rgb=await colorsFor(f,abort.signal);}catch(e){if(e.name==='AbortError')throw e;}
      if(seq!==loadSeq||session!==version)return;
      viewer??=makeViewer(el('stage'),pick);
      viewer.set(f,values,rgb,el('mode').value);
      el('metrics').textContent=(rgb?'原片颜色':'相对深度着色')+' · '+f.width+' × '+f.height+' = '+values.length.toLocaleString('zh-CN')+' 个采样点'
        +(f.depthWidth?' · 模型预测栅格 '+f.depthWidth+' × '+f.depthHeight:'')+' · '+(viewer.surface?'可见面':'点云')+' · 拖动旋转，滚轮缩放，点击查看坐标与相邻帧位移。';
      el('legend').hidden=!!rgb;
    }
    frame=f;frameValues=values;index=n;el('range').value=n;el('frame').textContent='第 '+(n+1)+' 帧 · '+Number(f.t).toFixed(3)+' 秒';
    controls();
  }catch(e){if(e.name!=='AbortError'&&seq===loadSeq){note(e.message);stop();}}
}
async function refresh(version=session){
  clearTimeout(poll);
  try{
    const m=await api(active==='@sample'?'/example':'/jobs/'+active);
    if(session!==version||!dialog.open)return;
    if(!validId(m.id))throw Error('此场景尚未准备好，请稍后刷新。');
    meta=m;note(stateText(m));controls();updateAlignment();
    if(m.frames>0 && index<0 && !priming){priming=true;showFrame(0).finally(()=>{if(version===session)priming=false;});}
    if(session===version && !['failed','complete'].includes(m.status))poll=setTimeout(()=>refresh(version),1200);
  }catch(e){if(e.name!=='AbortError'&&session===version)note(e.message);}
}
async function choose(id){
  const v=resetSession();active=id;options();controls();note('正在读取场景…');
  ensureColorSource(v);await refresh(v);
}
async function pick(i){
  const f=frame;if(!f||!frameValues)return;
  stop();viewer?.showTrack([]);
  const token=++pickSeq, gx=i%f.width,gy=Math.floor(i/f.width),u=(gx+.5)/f.width,v=(gy+.5)/f.height;
  const x=Math.min(f.sourceWidth-1,Math.floor(u*f.sourceWidth)),y=Math.min(f.sourceHeight-1,Math.floor(v*f.sourceHeight));
  const distance=depthDistance(frameValues[i]/65535),aspect=f.sourceWidth/f.sourceHeight;
  const xyz=[(2*u-1)*tanHalfFov*aspect*distance,(1-2*v)*tanHalfFov*distance,distance];
  const text='原片像素 ('+x+', '+y+') · 归一化 (u, v, 相对逆深度) = ('+
    [u,v,frameValues[i]/65535].map(n=>n.toFixed(4)).join(', ')+') · 相机相对 XYZ ('+xyz.map(n=>n.toFixed(3)).join(', ')+')';
  el('point').textContent=text;el('point').hidden=false;
  if(index+1>=meta.frames)return;
  try{
    const r=await api('/jobs/'+meta.id+'/track/'+index+'?x='+x+'&y='+y);
    if(token!==pickSeq)return;
    const path=r.points||[];viewer?.showTrack(path);
    const next=path[1];
    const tracking=next?' · 下一帧估计位移 ('+(next.x-x).toFixed(2)+', '+(next.y-y).toFixed(2)+') px · 轨迹覆盖 '+path.length+' 帧':'';
    const stopped=['window','end'].includes(r.stop)?'':' · 此后匹配不可靠，轨迹在此截止';
    el('point').textContent=text+tracking+stopped;
  }catch(e){if(token===pickSeq&&e.name!=='AbortError')el('point').textContent=text+' · 暂时无法读取连续运动轨迹';}
}
function holdEnd(retry){
  if(meta.status==='running'||meta.status==='queued'){
    timer=setTimeout(retry,120);
    return;
  }
  const last=frame?.t??0;
  const duration=(sourceReady && Number.isFinite(sourceVideo.duration)?sourceVideo.duration:entries.get(active)?.duration??meta.duration)??last;
  const token=playVersion;
  timer=setTimeout(()=>{
    if(token!==playVersion)return;
    if(duration>last)el('frame').textContent='第 '+(index+1)+' 帧 · '+duration.toFixed(3)+' 秒（结束）';
    stop();
  },Math.max(0,(duration-last)*1000));
}
async function tick(){
  if(!playing||!meta?.frames)return;
  if(index>=meta.frames-1){holdEnd(tick);return;}
  const start=performance.now(),last=frame?.t;
  await showFrame(index+1);
  if(!playing)return;
  const duration=1000*Math.max(.001,(frame?.t??0)-(last??0));timer=setTimeout(tick,Math.max(0,duration-(performance.now()-start)));
}
async function playScene(token){
  const prepared=await loadRoom(session);
  if(token!==playVersion)return;
  if(!prepared || !abstractRenderer || !frame){stop();return;}
  let pending,ready,time=frame.t,lastDrawn=frame.t,previous=performance.now();
  function activePlay(){return token===playVersion && playing;}
  function prefetch(n){
    const id=meta.id;
    ready=null;pending=n;
    api('/jobs/'+id+'/frames/'+n).then(f=>{
      if(activePlay() && pending===n)ready={id,n,f,values:decode(f)};
    }).catch(e=>{if(activePlay()){stop();note(e.message);}});
  }
  async function step(now){
    if(!activePlay())return;
    const next=index+1;
    if(next>=meta.frames){holdEnd(()=>{if(activePlay()){previous=performance.now();animation=requestAnimationFrame(step);}});return;}
    if(pending!==next)prefetch(next);
    const end=meta.timestamps?.[next]??ready?.f.t;
    if(Number.isFinite(end)){
      const dt=playbackStep(now-previous,1,Math.max(.001,end-frame.t));
      time=ready?time+dt:Math.min(end,time+dt);
      if(time>=end && ready){
        await showFrame(next,ready);
        if(!activePlay())return;
        lastDrawn=frame.t;
        if(index+1<meta.frames)prefetch(index+1);
      } else if(time>frame.t && end>frame.t && time!==lastDrawn){
        lastDrawn=time;
        const grid={depth:frameValues,width:frame.width,height:frame.height,index};
        const pose=roomApi.frameAtSceneTime(prepared,time<end?time:Math.max(frame.t,end-.00001),grid);
        abstractRenderer.show(pose);
      }
    }
    previous=now;
    animation=requestAnimationFrame(step);
  }
  if(index+1<meta.frames)prefetch(index+1);
  animation=requestAnimationFrame(step);
}
el('play').onclick=async()=>{
  if(playing){stop();return;}
  const token=++playVersion;
  if(index<0 || index===meta.frames-1)await showFrame(0);
  if(token!==playVersion)return;
  playing=true;el('play').textContent='暂停';
  if(layer==='scene')playScene(token).catch(e=>{if(token===playVersion){stop();note(e.message);}});
  else tick();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden && playing)stop();});
el('prev').onclick=()=>{stop();showFrame(index-1);};el('next').onclick=()=>{stop();showFrame(index+1);};
el('range').oninput=()=>{stop();showFrame(Number(el('range').value));};
el('reset').onclick=()=>viewer?.reset();el('oblique').onclick=()=>viewer?.oblique();el('color').onchange=el('mode').onchange=()=>{stop();showFrame(index);};
el('library').onchange=e=>choose(e.target.value);el('reload').onclick=()=>{if(roomFailed)choose(active);else refresh();};
async function uploadFile(file){
  if(!file)return;
  const v=resetSession();note('正在将视频提交给本机模型…');el('upload').disabled=true;
  try{
    const m=await api('/jobs',{method:'POST',headers:{'Content-Type':file.type||'application/octet-stream'},body:file,signal:new AbortController().signal});
    if(!validId(m.id))throw Error('服务未返回任务编号。');
    entries.set(m.id,{id:m.id,name:file.name,size:file.size,lastModified:file.lastModified});persist();blobs.set(m.id,file);options();
    if(v===session)await choose(m.id);
  }catch(ex){if(v===session&&ex.name!=='AbortError')note(ex.message);}
  finally{el('upload').disabled=false;}
};
el('upload').onchange=e=>{const file=e.target.files[0];e.target.value='';uploadFile(file);};
window.addEventListener('dense-video-selected',e=>{const file=e.detail?.file;if(!file)return;if(!dialog.open)openButton.click();uploadFile(file);});
el('attach').onchange=e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const r=entries.get(active);
  if(!r||file.size!==r.size||file.name!==r.name||file.lastModified!==r.lastModified){note('文件信息与该任务不匹配，请选择最初导入的文件。');return;}
  blobs.set(active,file);choose(active);
};
el('delete').onclick=async()=>{
  const id=active;if(!entries.has(id)||!confirm('删除本机保存的这段视频的逐帧深度结果？'))return;
  try{await api('/jobs/'+id+'/delete',{method:'POST'}).catch(e=>{if(e.status!==404)throw e;});await window.HealthVerseSceneArchive?.removeJob(id);entries.delete(id);blobs.delete(id);persist();await choose('@sample');}
  catch(e){note(e.message);}
};
function open(){
  if(dialog.open)return;layer='scene';dialog.showModal();choose(entries.has(active)?active:'@sample');
}
const openButton=document.querySelector('#openDenseScene');
openButton.onclick=()=>{priorHash=location.hash;open();};
let denseFullscreen=false;
el('fullscreen').onclick=async()=>{
  try {
    if(document.fullscreenElement){await document.exitFullscreen();denseFullscreen=false;}
    else{await document.documentElement.requestFullscreen();denseFullscreen=true;}
  }catch {note('当前浏览器已使用整页视图。');}
};
document.addEventListener('fullscreenchange',()=>{el('fullscreen').textContent=document.fullscreenElement?'退出全屏':'全屏查看';});
el('close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{
  resetSession();viewer?.dispose();viewer=null;if(denseFullscreen && document.fullscreenElement)document.exitFullscreen().catch(()=>{});denseFullscreen=false;
  if(location.hash==='#dense-scene')history.replaceState(null,'',location.pathname+location.search+priorHash);
});
function hash(){if(location.hash==='#dense-scene')open();else if(dialog.open)dialog.close();}
window.addEventListener('hashchange',hash);window.addEventListener('popstate',hash);
// The model encodes disparity as u=d/(d+6). Invert this mapping and use
// a fixed floor on disparity to keep the zero-disparity far ray finite.
function depthDistance(u){return Math.max(.018,(1-u)/(.12+5.88*u));}
const tanHalfFov=Math.tan(55*Math.PI/360);
function makeViewer(stage,onPick){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  renderer.domElement.ariaLabel='可旋转的视频深度场景';
  stage.append(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.015,60);
  const orbit=new OrbitControls(camera,renderer.domElement);orbit.enablePan=true;orbit.minDistance=.025;orbit.maxDistance=22;
  const ray=new THREE.Raycaster(), pointer=new THREE.Vector2();
  const vertex=`
    attribute vec3 sampleColor;
    varying vec3 shade;
    varying float rel;
    uniform float pixelSize;
    void main(){
      shade=sampleColor; float z=max(.018,-position.z); rel=clamp((1.0-.12*z)/(1.0+5.88*z),0.0,1.0);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      gl_PointSize=pixelSize;
    }`;
  const fragment=`
    varying vec3 shade; varying float rel;
    uniform bool sourceColor;
    void main(){
      vec3 far=vec3(0.76,0.87,1.0),mid=vec3(0.40,0.65,0.94),near=vec3(0.13,0.27,0.49);
      vec3 ramp=mix(mix(far,mid,clamp(rel*2.0,0.0,1.0)),near,clamp(rel*2.0-1.0,0.0,1.0));
      gl_FragColor=vec4(sourceColor?shade:ramp,1.0);
    }`;
  const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:THREE.DoubleSide,
    uniforms:{sourceColor:{value:false},pixelSize:{value:2}}});
  const marker=new THREE.Mesh(new THREE.SphereGeometry(.013,12,8),
    new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false}));
  marker.renderOrder=5;marker.visible=false;scene.add(marker);
  const trail=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x5488f0,depthTest:false}));
  trail.renderOrder=6;trail.visible=false;scene.add(trail);
  function showTrack(samples){
    trail.visible=samples.length>1;
    if(trail.visible){
      const path=samples.map(p=>{
        const z=depthDistance(p.depth);
        return new THREE.Vector3((2*(p.x+.5)/p.w-1)*tanHalfFov*p.w/p.h*z,
          (1-2*(p.y+.5)/p.h)*tanHalfFov*z,-z);
      });
      trail.geometry.dispose();trail.geometry=new THREE.BufferGeometry().setFromPoints(path);
    }
    draw();
  }
  let geometry,pointGeometry, mesh,points,pickObject,positions,colors,triangles,w=0,h=0,sourceAspect=1,pivotDepth=1,closed=false;
  function draw(){
    if(closed)return;
    if(marker.visible){
      const perPixel=2*marker.position.distanceTo(camera.position)*Math.tan(camera.fov*Math.PI/360)/Math.max(1,stage.clientHeight);
      marker.scale.setScalar(perPixel*3.5/.013);
    }
    renderer.render(scene,camera);
  }
  orbit.addEventListener('change',draw);
  function resize(){
    const W=stage.clientWidth,H=stage.clientHeight;
    if(W<=0||H<=0)return;
    renderer.setSize(W,H,false);camera.aspect=W/H;camera.fov=360/Math.PI*Math.atan(tanHalfFov*Math.max(1,sourceAspect/camera.aspect));camera.updateProjectionMatrix();
    material.uniforms.pixelSize.value=Math.min(5,Math.max(1.45,renderer.getPixelRatio()*W/Math.max(1,w)*1.23));draw();
  }
  const observer=new ResizeObserver(resize);observer.observe(stage);
  function reset(tilt=false){
    orbit.target.set(0,0,-pivotDepth);
    camera.position.set(0,0,pivotDepth);
    if(tilt)camera.position.applyEuler(new THREE.Euler(-.055,-.15,0,'YXZ'));
    camera.position.add(orbit.target);orbit.update();draw();
  }
  function clear(){
    mesh?.removeFromParent();points?.removeFromParent();geometry?.dispose();pointGeometry?.dispose();
    geometry=null;pointGeometry=null;mesh=null;points=null;positions=null;colors=null;triangles=null;
    pickObject=null;w=0;h=0;marker.visible=false;trail.visible=false;draw();
  }
  function set(f,depth,rgb,mode){
    const first=!w;const W=f.width,H=f.height,count=W*H;
    const isSurface=mode==='surface' && count<=1500000 && W>=2 && H>=2;
    if(W!==w||H!==h){
      clear();w=W;h=H;
      sourceAspect=f.sourceWidth/f.sourceHeight;
      positions=new Float32Array(count*3);colors=new Uint8Array(count*3);
      geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('sampleColor',new THREE.BufferAttribute(colors,3,true).setUsage(THREE.DynamicDrawUsage));
      geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,-4.17),Math.hypot(8.34*tanHalfFov*sourceAspect,8.34*tanHalfFov,4.17));
      const sample=[];
      for(let i=0;i<count;i+=Math.max(1,Math.floor(count/600)))sample.push(depth[i]);
      sample.sort((a,b)=>a-b);pivotDepth=depthDistance(sample[Math.floor(sample.length/2)]/65535);
      pointGeometry=new THREE.BufferGeometry();
      pointGeometry.setAttribute('position',geometry.attributes.position);
      pointGeometry.setAttribute('sampleColor',geometry.attributes.sampleColor);
      pointGeometry.boundingSphere=geometry.boundingSphere;
      mesh=new THREE.Mesh(geometry,material);points=new THREE.Points(pointGeometry,material);
      scene.add(mesh,points);resize();
    }
    let n=0,k=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++,n++,k+=3){
      const z=depthDistance(depth[n]/65535);
      positions[k]=((x+.5)/w*2-1)*z*tanHalfFov*sourceAspect;
      positions[k+1]=(1-(y+.5)/h*2)*z*tanHalfFov;positions[k+2]=-z;
      if(rgb){colors[k]=rgb[n*4];colors[k+1]=rgb[n*4+1];colors[k+2]=rgb[n*4+2];}
    }
    geometry.attributes.position.needsUpdate=true;if(rgb)geometry.attributes.sampleColor.needsUpdate=true;
    let faceCount=0;
    if(isSurface){
      if(!triangles)triangles=new THREE.BufferAttribute(new Uint32Array((w-1)*(h-1)*6),1).setUsage(THREE.DynamicDrawUsage);
      const ids=triangles.array;
      function triangle(a,b,c){
        const za=-positions[a*3+2],zb=-positions[b*3+2],zc=-positions[c*3+2];
        const near=Math.min(za,zb,zc),diff=Math.max(za,zb,zc)-near;
        // Adjacent image rays do not establish a surface across an occlusion.
        // Limit depth slope relative to the pixel footprint as well as range.
        if(diff>near*Math.min(.075,14*tanHalfFov/h))return;
        ids[faceCount++]=a;ids[faceCount++]=b;ids[faceCount++]=c;
      }
      for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){const a=y*w+x;triangle(a,a+w,a+1);triangle(a+1,a+w,a+w+1);}
      triangles.needsUpdate=true;geometry.setIndex(triangles);geometry.setDrawRange(0,faceCount);
    } else {geometry.setIndex(null);geometry.setDrawRange(0,count);}
    mesh.visible=isSurface;points.visible=true;pickObject=isSurface?mesh:points;api.surface=isSurface;
    material.uniforms.sourceColor.value=!!rgb;marker.visible=false;trail.visible=false;
    if(first)reset(false);draw();
  }
  let press;
  renderer.domElement.addEventListener('pointerdown',e=>{press=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!press||Math.hypot(e.clientX-press[0],e.clientY-press[1])>4||!pickObject)return;
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.params.Points.threshold=Math.max(.005,2/h);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObject(pickObject)[0] || (mesh.visible?ray.intersectObject(points)[0]:null);if(!hit)return;
    let i=hit.index;
    if(hit.face){const p=new THREE.Vector3(),best=[hit.face.a,hit.face.b,hit.face.c];
      i=best.sort((a,b)=>p.fromArray(positions,a*3).distanceToSquared(hit.point)-p.fromArray(positions,b*3).distanceToSquared(hit.point))[0];}
    marker.position.fromArray(positions,i*3);marker.visible=true;draw();onPick(i);
  });
  function dispose(){
    closed=true;observer.disconnect();orbit.dispose();clear();marker.geometry.dispose();marker.material.dispose();trail.geometry.dispose();trail.material.dispose();material.dispose();
    renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
  }
  const api={set,reset:()=>reset(false),oblique:()=>reset(true),clear,dispose,showTrack,surface:false};resize();return api;
}
hash();
