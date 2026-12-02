import * as T from 'three';
import {createFairyCharacter} from './fairy-character.mjs?v=rollback63';

// Short voiced prompts accompany (and never replace) the exact contextual feedback.
export const fairyPrompts={
 practice:'一起试试吧！先看这次的小目标，再选一个部位或物品来调整。',
 wrong:'这一步还需要调整哦。看看气泡里的线索，我们换个方向再试试吧！',
 correct:'这一步有进步啦！看看还有哪里需要调整，我们慢慢来。',
 complete:'太棒啦，你完成了这次挑战！看看自己的进步，也可以再试一个新任务哦。',
 budget:'这次的步数用完啦。别着急，撤销一步，或者重新想一想调整顺序吧。',
 info:'我来给你一点提示！先看看目标和现在的姿势，再小幅调整哦。',
 reflection:'先停在这里，跟蓝蓝一起看。观察身体和周围的物品，再试试气泡里的建议吧！',
 unknown:'这里还看不清楚呢。我们先观察原画面，不着急把动作判断成错误。',
 question:'仔细看看这个场景吧！换个角度找线索，想好以后再选你的答案。',
 answerRight:'你找对线索啦！再看看为什么这样判断，把这个发现记下来吧。',
 answerWrong:'没关系，我们再找一找线索。看看这次的解释，下一题再试试吧！'
};
let audio=null,cancelPlayback=null,manifestPromise,voiceContext=null,activeSpeaker=null;
const prepared=new Map(),endpoint=new URL('../../api/fairy-voice.jsp',import.meta.url);
// Resume on normal navigation/play/adjustment gestures, not a separate voice choice.
function context(){return voiceContext??=new (window.AudioContext||window.webkitAudioContext)();}
export function unlockFairyVoice(){try{if(context().state==='suspended')context().resume().catch(()=>{});}catch{}}
for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,unlockFairyVoice,{capture:true,passive:true});
const manifest=()=>manifestPromise??=fetch(new URL('../audio/fairy/manifest.json?v=rollback63',import.meta.url),{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
export function stopFairyVoice(){cancelPlayback?.();}
export async function prepareFairyVoice(text,prefetch=true){
 text=String(text||'').trim();if(!text)return null;
 const exact=(await manifest())?.clips?.[text];
 if(exact)return {state:'ready',src:new URL('../audio/fairy/'+exact,import.meta.url).href};
 if(prefetch&&prepared.has(text))return prepared.get(text);
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,prefetch})});
 if(!r.ok)throw Error('童声服务暂不可用');const job=await r.json();prepared.set(text,job);return job;
}
export async function speakFairy(text,key='info',status=()=>{}){
 stopFairyVoice();text=String(text||'').trim();
 return new Promise(resolve=>{
  let cancelled=false,timer=null,wake=null;const abort=new AbortController();
  const finish=result=>{if(cancelled)return;cancelled=true;abort.abort();clearTimeout(timer);wake?.();if(audio){audio.onended=null;try{audio.stop();}catch{}audio.disconnect();audio=null;}if(cancelPlayback===cancel)cancelPlayback=null;resolve(result);};
  const cancel=()=>finish('cancelled');cancelPlayback=cancel;
  const pause=()=>new Promise(r=>{wake=r;timer=setTimeout(r,1200);});
  (async()=>{
   const clips=await manifest();if(cancelled)return;
   const exact=clips?.clips?.[text];let src;
   if(exact)src=new URL('../audio/fairy/'+exact,import.meta.url).href;
   else{
    status('正在为这段讲解准备童声…');let job=await prepareFairyVoice(text,false);if(cancelled)return;
    const start=Date.now();
    while(job?.state!=='ready'){
     if(cancelled)return;if(job?.state==='error'||job?.state==='missing'||Date.now()-start>300000)throw Error('童声尚未准备完成，文字会保留，请稍后重听');
     status(job.state==='generating'?'正在合成当前气泡的童声…':'当前讲解正在排队准备童声…');
     await pause();if(cancelled)return;
     const r=await fetch(endpoint+'?id='+job.id,{signal:abort.signal,cache:'no-store'});if(!r.ok)throw Error('童声服务暂不可用');job=await r.json();
    }
    src=endpoint+'?audio=1&id='+job.id;
   }
   if(cancelled)return;
   const response=await fetch(src,{signal:abort.signal});if(!response.ok)throw Error('童声音频未能载入');
   const buffer=await context().decodeAudioData(await response.arrayBuffer());if(cancelled)return;
   if(context().state!=='running'){status('等待页面操作后自动讲解');await context().resume();}
   if(cancelled)return;
   const clip=context().createBufferSource();clip.buffer=buffer;clip.connect(context().destination);audio=clip;
   clip.onended=()=>{status('讲解结束');finish('ended');};clip.start();status('蓝蓝正在讲解');
  })().catch(e=>{if(!cancelled){status(e.message||'童声未完成，讲解文字会保留');finish('unavailable');}});
 });
}

// Existing lesson/action nodes remain intact, so this changes presentation, not judgment logic.
export function attachFairySpeech(container,bubble,{page,key='info',text=()=>bubble.textContent,onFinished=()=>{}}={}){
 container.classList.add('fairy-conversation');bubble.classList.add('fairy-speech-bubble');
 const avatar=document.createElement('div');avatar.className='fairy-avatar';avatar.setAttribute('role','img');avatar.setAttribute('aria-label','立体蓝蓝小精灵');container.prepend(avatar);
 const tag=document.createElement('span');tag.className='fairy-name';tag.textContent='小精灵 · 蓝蓝';bubble.prepend(tag);
 const controls=document.createElement('div');controls.className='fairy-voice-controls';controls.innerHTML='<small role="status">蓝蓝会自动讲解</small>';bubble.append(controls);
 const note=controls.querySelector('small'),speaker=Symbol('fairy');
 let activeKey=key,currentText='',disposed=false,raf=0,born=performance.now(),renderer,scene,camera,character,visible=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const ns='http://www.w3.org/2000/svg',tail=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');tail.classList.add('fairy-mouth-tail');tail.setAttribute('aria-hidden','true');tail.append(path);container.append(tail);
 function enabled(){return !disposed&&container.isConnected&&container.getClientRects().length>0&&(!page||page.classList.contains('active'))&&!document.hidden;}
 function stop(){if(activeSpeaker===speaker){stopFairyVoice();activeSpeaker=null;}}
 function say(){activeSpeaker=speaker;return speakFairy(currentText,activeKey,s=>{if(!disposed){note.textContent=s;container.dataset.voiceState=s;}}).then(result=>{if(result==='ended'&&!disposed&&enabled())onFinished();return result;});}
 function tick(now){raf=0;if(!enabled())return;
  if(renderer){const age=(now-born)/1000;character.shell.rotation.y=reduced.matches?0:Math.min(1,age/1.1)*Math.PI*2;character.ring.rotation.z=reduced.matches?0:age*.6;scene.updateMatrixWorld(true);renderer.render(scene,camera);}
  const r=container.getBoundingClientRect(),a=avatar.getBoundingClientRect(),b=bubble.getBoundingClientRect();
  let m={x:a.left-r.left+a.width*.5,y:a.top-r.top+a.height*.57};
  if(character){const p=character.shell.localToWorld(character.mouth.clone()).project(camera);m={x:a.left-r.left+(p.x+1)*a.width/2,y:a.top-r.top+(1-p.y)*a.height/2};}
  const stacked=b.top>=a.bottom-5,x=stacked?Math.min(b.right-r.left-18,Math.max(b.left-r.left+18,m.x)):b.left-r.left,y=stacked?b.top-r.top:Math.min(b.bottom-r.top-20,Math.max(b.top-r.top+20,m.y));
  tail.setAttribute('viewBox',`0 0 ${r.width} ${r.height}`);path.setAttribute('d',stacked?`M ${x-8} ${y} L ${m.x} ${m.y} L ${x+8} ${y}`:`M ${x} ${y-9} L ${m.x} ${m.y} L ${x} ${y+9}`);
  raf=requestAnimationFrame(tick);
 }
 function resize(){if(!renderer)return;const w=avatar.clientWidth||140,h=avatar.clientHeight||140;renderer.setSize(w,h,false);camera.left=-.105*w/h;camera.right=.105*w/h;camera.top=.105;camera.bottom=-.105;camera.updateProjectionMatrix();}
 function visibility(){const on=enabled();if(on&&!renderer){try{renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0,0);avatar.append(renderer.domElement);scene=new T.Scene();scene.add(new T.HemisphereLight(0xffffff,0x7394d4,2.5));const light=new T.DirectionalLight(0xffffff,3);light.position.set(-1,2,3);scene.add(light);camera=new T.OrthographicCamera(-.105,.105,.105,-.105,.01,10);camera.position.z=1;character=createFairyCharacter();scene.add(character.group);resize();avatar.dataset.ready='true';}catch{avatar.textContent='蓝蓝';avatar.dataset.ready='fallback';}}
  if(on&&!raf)raf=requestAnimationFrame(tick);if(!on&&visible){cancelAnimationFrame(raf);raf=0;stop();}visible=on;
 }
 const io=new IntersectionObserver(visibility),ro=new ResizeObserver(()=>{resize();visibility();});io.observe(container);ro.observe(avatar);
 const po=page?new MutationObserver(visibility):null;po?.observe(page,{attributes:true,attributeFilter:['class']});
 const dialog=container.closest('dialog'),mo=dialog?new MutationObserver(visibility):null;mo?.observe(dialog,{attributes:true,attributeFilter:['open']});
 document.addEventListener('visibilitychange',visibility);
 function update(nextKey=activeKey,autoplay=false){activeKey=nextKey;currentText=typeof text==='function'?text():text;born=performance.now();visibility();if(enabled()&&currentText?.trim()){if(autoplay)say();else prepareFairyVoice(currentText,true).catch(()=>{});}}
 update(key);
 return {update,speak:say,stop,dispose(){disposed=true;stop();cancelAnimationFrame(raf);io.disconnect();ro.disconnect();po?.disconnect();mo?.disconnect();document.removeEventListener('visibilitychange',visibility);scene?.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});renderer?.dispose();avatar.remove();tail.remove();controls.remove();tag.remove();}};
}
