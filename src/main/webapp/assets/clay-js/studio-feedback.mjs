import {focusScene} from './scene-focus.mjs?v=reference3';
// One persistent, centered feedback surface. No timer dismisses a reading user.
import {attachFairySpeech} from './fairy-speech.mjs?v=reference3';
export function createStudioFeedback(page,{id='studioFeedbackCard'}={}){
 const dialog=document.createElement('dialog');dialog.id=id;dialog.className='studio-feedback-card fairy-feedback';
 dialog.setAttribute('aria-labelledby','studioFeedbackTitle');dialog.setAttribute('aria-describedby','studioFeedbackText');
 dialog.innerHTML='<div class="feedback-sparkles" aria-hidden="true"><i>✧</i><i>✦</i><i>✧</i><i>✦</i></div><button type="button" class="feedback-close" aria-label="关闭反馈">×</button><div class="feedback-emblem" aria-hidden="true"></div><p class="feedback-eyebrow"></p><h2 id="studioFeedbackTitle"></h2><p id="studioFeedbackText"></p><p class="feedback-progress"></p><div class="feedback-actions"></div>';
 document.body.append(dialog);
 const conversation=document.createElement('div'),bubble=document.createElement('div');
 for(const selector of ['.feedback-emblem','.feedback-eyebrow','h2','#studioFeedbackText','.feedback-progress','.feedback-actions'])bubble.append(dialog.querySelector(selector));
 bubble.querySelector('h2').id=id+'Title';bubble.querySelector('#studioFeedbackText').id=id+'Text';bubble.querySelector('p[id]').classList.add('fairy-feedback-text');
 dialog.setAttribute('aria-labelledby',id+'Title');dialog.setAttribute('aria-describedby',id+'Text');conversation.append(bubble);dialog.append(conversation);
 const fairy=attachFairySpeech(conversation,bubble,{page,text:()=>bubble.querySelector('.fairy-feedback-text').textContent,onFinished:close});
 const details=document.createElement('details');details.className='fairy-more';const summary=document.createElement('summary');summary.textContent='补充说明';details.append(summary,bubble.querySelector('.fairy-feedback-text'));bubble.querySelector('h2').after(details);
 const concise=document.createElement('p');concise.className='fairy-primary-message';details.before(concise);
 details.addEventListener('toggle',()=>{fairy.update(dialog.dataset.kind||'info');requestAnimationFrame(place);});
 let returnFocus=null,revision=0;
 const q=s=>dialog.querySelector(s);
 let stage=null,stageResize=null;const markerChanges=new MutationObserver(place);
 const ring=document.createElement('span');ring.className='fairy-focus-ring';ring.hidden=true;
 function place(){if(!dialog.open||!stage)return;const r=stage.getBoundingClientRect();dialog.style.width=Math.min(420,r.width-20)+'px';dialog.classList.toggle('compact-width',Math.min(420,r.width-20)<360);dialog.style.maxHeight=Math.max(250,Math.min(r.height-20,innerHeight-100))+'px';const marker=stage.querySelector('.studio-selection-point:not([hidden]),.fairy-observed-ring:not([hidden])');const mr=marker?.getBoundingClientRect();
  if(mr&&id==='studioFeedbackCard'){ring.hidden=false;Object.assign(ring.style,{left:(mr.left-r.left-24)+'px',top:(mr.top-r.top-24)+'px',width:(mr.width+48)+'px',height:(mr.height+48)+'px'});}else ring.hidden=true;
  focusScene(stage,stage.querySelector('.fairy-person-focus:not([hidden])')||(mr?(id==='studioFeedbackCard'?ring:marker):null),!!mr&&dialog.dataset.kind!=='complete');
  const w=dialog.offsetWidth,h=dialog.offsetHeight,spots=[[r.left+10,r.top+10],[r.right-w-10,r.top+10],[r.left+10,r.bottom-h-10],[r.right-w-10,r.bottom-h-10]];
  const overlap=([x,y])=>mr?Math.max(0,Math.min(x+w,mr.right+30)-Math.max(x,mr.left-30))*Math.max(0,Math.min(y+h,mr.bottom+30)-Math.max(y,mr.top-30)):0;
  spots.sort((a,b)=>overlap(a)-overlap(b));dialog.style.left=Math.max(10,Math.min(innerWidth-w-10,spots[0][0]))+'px';dialog.style.top=Math.max(78,Math.min(innerHeight-h-12,spots[0][1]))+'px';dialog.dataset.overlap=String(Math.round(overlap(spots[0])));
 }
 window.addEventListener('resize',()=>{if(dialog.open)stage?.scrollIntoView({block:'center',behavior:'instant'});place();});
 function close(){fairy.stop();focusScene(stage,null,false);ring.hidden=true;if(dialog.open)dialog.close();}
 q('.feedback-close').onclick=close;
 dialog.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();e.stopPropagation();if(e.key.toLowerCase()==='z'&&!e.shiftKey)q('[data-feedback-action=undo]')?.click();}});
 dialog.addEventListener('close',()=>{fairy.stop();focusScene(stage,null,false);ring.hidden=true;stageResize?.disconnect();markerChanges.disconnect();if(returnFocus?.isConnected&&!returnFocus.disabled&&page.classList.contains('active'))returnFocus.focus({preventScroll:true});});
 new MutationObserver(()=>{if(!page.classList.contains('active'))close();}).observe(page,{attributes:true,attributeFilter:['class']});
 function show({type='info',title,text,steps,budget,actions=[],voiceKey=type,narration=text}){
  if(!page.classList.contains('active'))return;
  if(!dialog.open)returnFocus=document.activeElement;
  dialog.dataset.kind=type;dialog.dataset.update=String(++revision);
  q('.feedback-emblem').textContent=type==='complete'?'★':type==='correct'?'✓':type==='budget'?'↶':type==='wrong'?'↗':'·';
  q('.feedback-eyebrow').textContent=type==='complete'?'CHALLENGE COMPLETE':type==='correct'?'NICE MOVE':type==='budget'?'TRY FEWER STEPS':type==='wrong'?'TRY AGAIN':'YOUR NEXT MOVE';
  q('h2').textContent=title;q('.fairy-feedback-text').textContent=narration;
  const brief=text.split(/[。；]/)[0];concise.textContent=/[。！？!?]$/.test(brief)?brief:brief+'。';details.hidden=false;details.open=false;
  q('.feedback-progress').textContent=Number.isFinite(steps)?'已用 '+steps+' 步 / 本关 '+budget+' 步':'';
  q('.feedback-actions').replaceChildren(...actions.map((action,i)=>{
   const b=document.createElement('button');b.type='button';b.textContent=action.label;b.dataset.feedbackAction=action.id;b.className=i===0?'primary':'';
   b.onclick=()=>{close();action.run?.();};return b;
  }));
  stage=id==='layoutFeedbackCard'?page.querySelector('.hv-room-stage'):id==='judgmentFeedbackCard'?page.querySelector('[data-j=scene]'):page.querySelector('#studioScene');
  if(stage){stage.append(ring,dialog);stage.scrollIntoView({block:'center',behavior:'instant'});}
  if(!dialog.open)dialog.showModal();place();stageResize?.disconnect();if(stage){stageResize=new ResizeObserver(place);stageResize.observe(stage);markerChanges.disconnect();const target=stage.querySelector('.studio-selection-point,.fairy-observed-ring');if(target)markerChanges.observe(target,{attributes:true,attributeFilter:['style','hidden']});}
  fairy.update(voiceKey,true);
  // Replaying this short entrance makes repeated attempts visible without flashing.
  dialog.classList.remove('feedback-enter');void dialog.offsetWidth;dialog.classList.add('feedback-enter');
  (q('.feedback-actions button')||q('.feedback-close')).focus({preventScroll:true});
 }
 return {show,close};
}
