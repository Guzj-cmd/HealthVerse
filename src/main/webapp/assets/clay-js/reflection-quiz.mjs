import {focusScene} from './scene-focus.mjs?v=reference3';
import { buildJudgmentRound, shuffleQuestionOptions } from './reflection-questions.mjs?v=scenes91';
import {currentContext} from './context-scenes.mjs?v=scenes91';
import {attachFairySpeech} from './fairy-speech.mjs?v=reference3';
import {createStudioFeedback} from './studio-feedback.mjs?v=reference3';

const root = document.getElementById('judgmentRoot');
const kindLabel = {identify:'辨认姿势',layout:'环境与支撑',timing:'判断时机',verify:'结合任务确认'};
const viewHint = {identify:'把肩和髋连成一条线，看看它朝哪个方向。',layout:'看看人物和活动对象的位置，再考虑座位能提供什么支撑。',timing:'留意题干里的持续时间和动作目的。',verify:'结合题干中的时间、任务和本人感受作答。'};
const poseClue = {TLF:'从侧面看，肩比髋更靠近书桌',TLB:'从侧面看，肩比髋更靠近椅背',TLR:'面对同学看，肩的中点落在髋部中点的画面左侧',TLL:'面对同学看，肩的中点落在髋部中点的画面右侧',TUP:'从正面和侧面看，肩部中点和髋部中点大致在一条竖线上'};
const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const ord = n => String(n).padStart(2,'0');

// Build display-only teaching landmarks in the camera coordinates used by the shared student rig.
function teachingFrame(scene) {
  const rad = Math.PI / 180, trunk = scene.trunk * rad, lean = scene.lean * rad, neck = scene.neck * rad;
  const chest = [-.33 * Math.sin(lean), .33 * Math.cos(lean) * Math.cos(trunk), .33 * Math.sin(trunk)];
  const landmarks = [];
  const put = (i,x,y,z) => { landmarks[i] = {x,y:-y,z:-z/.65,visibility:1}; };
  for (let i=0; i<2; i++) {
    const side=i===0?1:-1;
    put(23+i,side*.095,0,0);
    put(11+i,chest[0]+side*.145,chest[1],chest[2]);
    put(7+i,chest[0]+side*.06,chest[1]+.13*Math.cos(neck),chest[2]+.13*Math.sin(neck));
  }
  return {seatedPreview:true,seatBlend:1,aspect:1,landmarks,activity:scene.activity,
    detections:(scene.objects || []).filter(label=>label!=='book'||!['reading','writing'].includes(scene.activity)).map(label=>({type:label,label})),motionStatus:'教学示意姿势'};
}

if (root) {
  const page=root.closest('.view'),feedback=createStudioFeedback(page,{id:'judgmentFeedbackCard'});
  let fairy=null,guideResize=null;
  let opened=false, generation=0, renderer=null, sceneGeneration=0;
  let questions=[], queue=[], position=0, answers=new Map(), reviewing=false, finished=false;
  let roundSummary='', adjustment='original',roundActivity=null;
  const get=name=>root.querySelector('[data-j="'+name+'"]');
  const active=()=>questions[queue[position]];
  function releaseScene() {
    sceneGeneration++;
    renderer?.dispose();renderer=null;
  }
  function updateScene() {
    if (!active())return;
    const q=active(), original=q.scene;
    let scene=original;
    if(q.kind==='identify' && answers.has(q.id) && adjustment!=='original') {
      const scale=adjustment==='support'?0:-1;
      const opposite={TLF:'TLB',TLB:'TLF',TLL:'TLR',TLR:'TLL'};
      scene={...original,label:scale===0?'TUP':opposite[original.label],trunk:scale*original.trunk,lean:scale*original.lean,neck:scale*original.neck};
    }
    get('description').textContent=(poseClue[scene.label]||'观察躯干与桌椅的位置')+'。'+viewHint[q.kind];
    if (renderer){renderer.show(teachingFrame(scene));renderer.setLessonHighlight(q.kind==='identify');focusScene(get('scene'),get('scene').querySelector('.fairy-person-focus'),!get('scene').querySelector('.jq-fairy-intro')?.hidden);}
  }
  function updateAdjustment() {
    const preview=get('preview');
    const show=active().kind==='identify' && answers.has(active().id);
    preview.hidden=!show;
    if(!show)return;
    for(const b of preview.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.preview===adjustment));
    const messages={
      original:'当前是题中的示意姿势。换一种试试，对比肩膀和髋部的位置。',
      support:'肩膀现在位于髋部上方。可与原姿势对照，询问本人哪种更方便当前活动。',
      opposite:'肩部移到了另一边。换个视角看看活动对象在哪里，再询问本人支撑和舒适度。'
    };
    get('previewNote').textContent=messages[adjustment];
  }
  async function addScene() {
    const key=++sceneGeneration;
    const host=get('scene');
    try {
      const {createReflection3D}=await import('./reflection-3d.mjs?v=single92');
      if(key!==sceneGeneration)return;
      const result=await createReflection3D(host);
      if(key!==sceneGeneration){result.dispose();return;}
      renderer=result;updateScene();get('loading')?.remove();if(!answers.has(active().id))fairy?.update('question',true);
    } catch {
      if(key!==sceneGeneration)return;
      get('loading').textContent='三维场景暂不可用，可展开下方的文字线索继续作答。';
      get('clues').open=true;
    }
  }
  function renderShell() {
    root.innerHTML=`<div class="jq-desk"><div class="jq-round"><strong data-j="round"></strong><div data-j="progress" class="jq-progress"></div><span data-j="score"></span></div>
      <div class="jq-work"><figure class="jq-figure"><div class="jq-frame" data-j="scene"><p class="jq-loading" data-j="loading" role="status">正在布置三维观察室…</p></div>
      <figcaption><div><strong>三维观察室</strong><span>拖动人物周围，或切换观察视角</span></div><details data-j="clues"><summary>文字线索</summary><p data-j="description"></p></details>
      <section class="jq-preview" data-j="preview" hidden><strong>对比肩髋的位置</strong><div role="group" aria-label="选择三维预演方案"><button type="button" data-preview="original">保持原姿势</button><button type="button" data-preview="support">试试自然直立</button><button type="button" data-preview="opposite">朝相反方向倾斜</button></div><p role="status" data-j="previewNote"></p></section></figcaption></figure>
      <article class="jq-sheet"><div data-j="content"></div></article></div></div>`;
    renderQuestion(false);addScene();
  }
  function renderQuestion(focus) {
    fairy?.dispose();fairy=null;guideResize?.disconnect();
    const q=active(), a=answers.get(q.id), answered=a!==undefined, good=a===q.answerIndex;
    get('round').textContent=(reviewing?'错题再挑战':'坐姿观察挑战')+' · '+currentContext('judgment').name;
    get('progress').innerHTML=queue.map((qi,i)=>`<i class="${i===position?'now':i<position?'done':''}"></i>`).join('');
    get('score').textContent='第 '+(position+1)+' / '+queue.length+' 题';
    updateAdjustment();
    const details=get('clues');
    if(focus && renderer)details.open=false;
    get('content').innerHTML=`<div class="jq-meta"><span>${escape(kindLabel[q.kind])}</span><span>${escape(q.source)}</span></div>
      <h3 tabindex="-1" data-j="title">${escape(q.title)}</h3><p class="jq-prompt">${escape(q.prompt)}</p>
      <div class="jq-options" role="group" aria-label="选择你的判断">${q.options.map((o,i)=>`<button type="button" data-choice="${i}" class="jq-option ${answered&&i===q.answerIndex?'right':answered&&i===a?'miss':''}" ${answered?'disabled':''}><span>${String.fromCharCode(65+i)}</span><b>${escape(o)}</b>${answered&&i===q.answerIndex?'<small>参考答案</small>':answered&&i===a?'<small>你的选择</small>':''}</button>`).join('')}</div>
      <div class="jq-response" role="status" aria-live="polite">${answered?`<strong>${good?'判断正确':'再看一眼线索'}</strong><p>${escape(q.explanation)}</p></div><button type="button" class="jq-primary" data-action="next">${position+1===queue.length?'查看本轮小结':'下一题'} <span aria-hidden="true">→</span></button>`:'</div>'}`;
    get('scene').querySelector('.jq-fairy-intro')?.remove();get('scene').querySelector('.jq-reopen-guide')?.remove();
    const content=get('content'),intro=document.createElement('div'),bubble=document.createElement('div');intro.className='jq-fairy-intro fairy-scene-guide';
    const title=get('title'),prompt=content.querySelector('.jq-prompt'),sceneTitle=document.createElement('h3');sceneTitle.textContent=q.title;const more=document.createElement('details');more.className='fairy-more';more.innerHTML='<summary>补充说明</summary>';more.append(prompt.cloneNode(true));bubble.append(sceneTitle,more);intro.append(bubble);get('scene').append(intro);
    if(answered){const response=content.querySelector('.jq-response');more.append(response);}
    fairy=attachFairySpeech(intro,bubble,{page,key:answered?(good?'answerRight':'answerWrong'):'question',text:()=>answered?q.explanation:q.prompt+' '+viewHint[q.kind],onFinished:()=>ready.click()});
    const ready=document.createElement('button');ready.type='button';ready.className='fairy-guide-ready';ready.textContent=answered?'我看懂了':'我来观察和作答';bubble.append(ready);
    const reopen=document.createElement('button');reopen.type='button';reopen.className='jq-reopen-guide';reopen.textContent='小伴，讲讲题目';get('scene').append(reopen);
    ready.onclick=()=>{intro.hidden=true;fairy.stop();focusScene(get('scene'),null,false);reopen.hidden=false;};reopen.onclick=()=>{intro.hidden=false;reopen.hidden=true;focusScene(get('scene'),get('scene').querySelector('.fairy-person-focus'),true);fairy.update(answered?(good?'answerRight':'answerWrong'):'question',true);};reopen.hidden=true;
    if(answered){intro.hidden=true;reopen.hidden=false;}
    if(focus)get('title').focus({preventScroll:true});
    updateScene();if(renderer&&!answered)fairy.update('question',true);guideResize=new ResizeObserver(()=>renderer?.refreshGuide());guideResize.observe(intro);
  }
  function presentSummary() {
    fairy?.dispose();fairy=null;feedback.close();
    finished=true;releaseScene();
    const misses=questions.filter(q=>answers.get(q.id)!==q.answerIndex);
    root.innerHTML=`<article class="jq-summary"><span class="jq-summary-kicker">挑战小结</span><h3 tabindex="-1" data-j="title">${misses.length?'把这几个线索再看一遍':'你完成了这一轮观察！'}</h3><div class="jq-result"><b>${questions.length-misses.length}</b><span> / ${questions.length} 题判断正确</span></div>
    <p>${escape(roundSummary)}</p><ul>${questions.map(q=>`<li><span>${answers.get(q.id)===q.answerIndex?'已掌握':'待复习'}</span><strong>${escape(q.title)}</strong></li>`).join('')}</ul>
    <div class="jq-actions">${misses.length?'<button type="button" class="jq-primary" data-action="retry">重做错题</button>':''}<button type="button" data-action="restart">开始新一轮</button></div></article>`;
    const intro=document.createElement('div'),bubble=document.createElement('div');intro.className='jq-fairy-intro';const title=get('title');title.before(intro);bubble.append(title,root.querySelector('.jq-summary>p'));intro.append(bubble);
    // Summary is a record, not a speaking character outside the scene.
    intro.className='jq-summary-copy';
    get('title').focus({preventScroll:true});
  }
  async function newRound() {
    fairy?.dispose();fairy=null;feedback.close();
    releaseScene();const key=++generation;
    questions=[];finished=false;reviewing=false;answers=new Map();position=0;adjustment='original';
    root.innerHTML='<p class="jq-status" role="status">正在准备本轮学习线索…</p>';
    try {
      roundActivity=currentContext('judgment').id;
      const round=await buildJudgmentRound(roundActivity);
      if(key!==generation || !opened)return;
      if(!round.questions?.length)throw Error();
      questions=round.questions;roundSummary=round.summary;queue=questions.map((_,i)=>i);renderShell();
    } catch {
      if(key===generation)root.innerHTML='<p class="jq-status" role="alert">暂时无法读取题目。</p><button type="button" data-action="restart">重新读取</button>';
    }
  }
  root.addEventListener('click',e=>{
    const choice=e.target.closest('[data-choice]'),btn=e.target.closest('[data-action]');
    const preview=e.target.closest('[data-preview]');
    if(preview){adjustment=preview.dataset.preview;updateAdjustment();updateScene();return;}
    if(choice&&!choice.disabled){
      answers.set(active().id,Number(choice.dataset.choice));renderQuestion(false);
      const q=active(),good=answers.get(q.id)===q.answerIndex;
      feedback.show({type:good?'correct':'wrong',voiceKey:good?'answerRight':'answerWrong',title:good?'你找到线索啦！':'我们再看一眼线索',text:q.explanation,actions:[{id:'review',label:'看懂了，再看看场景'},{id:'next',label:position+1===queue.length?'查看本轮小结':'下一题',run:()=>root.querySelector('[data-action="next"]').click()}]});
      return;
    }
    if(!btn)return;
    if(btn.dataset.action==='next'){
      if(position+1===queue.length)presentSummary();
      else{position++;adjustment='original';renderQuestion(true);}
    }else if(btn.dataset.action==='retry'){
      queue=questions.map((_,i)=>i).filter(i=>answers.get(questions[i].id)!==questions[i].answerIndex);
      queue.forEach(i=>{answers.delete(questions[i].id);questions[i]=shuffleQuestionOptions(questions[i]);});
      position=0;adjustment='original';reviewing=true;finished=false;renderShell();
      get('title').focus({preventScroll:true});
    }else if(btn.dataset.action==='restart')newRound();
  });
  let archiveChanged=false;
  window.addEventListener('reflection-store-change',()=>{archiveChanged=true;});
  window.addEventListener('hv-context-change',event=>{
    if(event.detail.kind==='judgment' && opened && event.detail.id!==roundActivity)newRound();
  });
  function open() {
    if(opened)return;opened=true;
    if(!questions.length||archiveChanged||roundActivity!==currentContext('judgment').id){archiveChanged=false;newRound();}
    else if(finished)presentSummary();
    else renderShell();
  }
  window.addEventListener('judgment-open',open);
  window.addEventListener('judgment-close',()=>{feedback.close();fairy?.dispose();fairy=null;if(opened){opened=false;generation++;releaseScene();}});
  if(root.closest('.view')?.classList.contains('active'))open();
}
