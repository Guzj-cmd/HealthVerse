import * as T from 'three';
import {createFairyCharacter} from './fairy-character.mjs?v=reference3';

// Short voiced prompts accompany (and never replace) the exact contextual feedback.
export const fairyPrompts={
 practice:'一起试试吧！先看这次的小目标，再选一个部位或物品来调整。',
 wrong:'这一步还需要调整哦。看看气泡里的线索，我们换个方向再试试吧！',
 correct:'这一步有进步啦！看看还有哪里需要调整，我们慢慢来。',
 complete:'太棒啦，你完成了这次挑战！看看自己的进步，也可以再试一个新任务哦。',
 budget:'这次的步数用完啦。别着急，撤销一步，或者重新想一想调整顺序吧。',
 info:'我来给你一点提示！先看看目标和现在的姿势，再小幅调整哦。',
 reflection:'先停在这里，跟小伴一起看。观察身体和周围的物品，再试试气泡里的建议吧！',
 unknown:'这里还看不清楚呢。我们先观察原画面，不着急把动作判断成错误。',
 question:'仔细看看这个场景吧！换个角度找线索，想好以后再选你的答案。',
 answerRight:'你找对线索啦！再看看为什么这样判断，把这个发现记下来吧。',
 answerWrong:'没关系，我们再找一找线索。看看这次的解释，下一题再试试吧！'
};
let activeSpeaker=null;
// Silent guidance: no audio context, synthesis jobs or automatic lesson completion.
export function unlockFairyVoice(){}
export function stopFairyVoice(){}
export async function prepareFairyVoice(){return null;}
export async function speakFairy(text,key='info',status=()=>{}){status('');return 'muted';}

// Existing lesson/action nodes remain intact, so this changes presentation, not judgment logic.
export function attachFairySpeech(container,bubble,{page,key='info',text=()=>bubble.textContent,onFinished=()=>{}}={}){
 container.classList.add('fairy-conversation');bubble.classList.add('fairy-speech-bubble');
 const avatar=document.createElement('div');avatar.className='fairy-avatar';avatar.setAttribute('role','img');avatar.setAttribute('aria-label','立体小伴小精灵');container.prepend(avatar);
 const tag=document.createElement('span');tag.className='fairy-name';tag.textContent='小精灵 · 小伴';bubble.prepend(tag);
 const controls=document.createElement('div');controls.className='fairy-voice-controls';controls.innerHTML='<small role="status"></small>';controls.hidden=true;bubble.append(controls);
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
 function visibility(){const on=enabled();if(on&&!renderer){try{renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0,0);avatar.append(renderer.domElement);scene=new T.Scene();scene.add(new T.HemisphereLight(0xffffff,0x7394d4,2.5));const light=new T.DirectionalLight(0xffffff,3);light.position.set(-1,2,3);scene.add(light);camera=new T.OrthographicCamera(-.105,.105,.105,-.105,.01,10);camera.position.z=1;character=createFairyCharacter();scene.add(character.group);resize();avatar.dataset.ready='true';}catch{avatar.textContent='小伴';avatar.dataset.ready='fallback';}}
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
