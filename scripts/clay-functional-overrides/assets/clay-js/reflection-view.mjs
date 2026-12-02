import {buildTeachingLessons} from './reflection-lessons.mjs?v=reference3';
import {beginPractice,requestedReturn,finishReturn} from './practice-return.mjs?v=reference3';
import {sampleIndexAt,withMediaBounds} from './reflection-time-axis.mjs?v=reference3';
import {workspaceDigest,missingRanges,matchesLegacyWorkspace,restoreSourceMotion} from './reflection-source-gaps.mjs?v=reference3';
import {originalPlayer} from './reflection-original.mjs?v=framecue94';
import {prepareFrameFeedback} from './reflection-frame-feedback.mjs?v=reference3';
import {seatCue} from './reflection-subject.mjs?v=reference3';
import {playbackObservation} from './pose-agreement.mjs?v=reference3';
import { requestCoachNote } from './reflection-coach.mjs?v=reference3';
import {attachFairySpeech,speakFairy,stopFairyVoice,prepareFairyVoice} from './fairy-speech.mjs?v=reference3';

const root = document.querySelector('#reflectionRoot');
const names = {TUP:'躯干中性', TLF:'躯干前倾', TLB:'躯干后倾', TLL:'躯干左倾', TLR:'躯干右倾',
  LAP:'双腿分开', LWA:'双腿宽开', LCS:'双腿合拢', LCR:'右腿交叉', LCL:'左腿交叉', LLR:'双腿偏右', LLL:'双腿偏左'};
const guidance = {
  TLF:'持续向前探身时，可以看看书本或显示器是否离你太远，试试把正在看的内容移近。',
  TLB:'持续后靠时，留意手是否还得向前够。试着靠稳椅背，把正在操作的物品移近。',
  TLL:'连续向左倾时，看看常用物品是否都在左侧。试着将其中一件移到更容易够到的位置。',
  TLR:'连续向右倾时，看看常用物品是否都在右侧。试着将其中一件移到更容易够到的位置。'
};
function labelOf(frame) {
  const prediction = frame?.posture?.upper;
  if (!prediction) return null;
  return prediction.confidence >= (frame.posture.confidenceThreshold ?? .65) ? prediction.label : null;
}
function episodes(frames) {
  const result = [];
  let current;
  frames.forEach((frame, i) => {
    const label = labelOf(frame);
    if (!guidance[label]) { current = null; return; }
    if (!current || current.label !== label || frame.t - frames[i - 1].t > 2) {
      current = {start:i, end:i, label};
      result.push(current);
    } else current.end = i;
  });
  return result;
}
function clock(t) {
  const ms=Math.max(0,Math.round(t*1000));
  return Math.floor(ms/60000)+'′'+((ms%60000)/1000).toFixed(3).padStart(6,'0')+'″';
}
function describe(frame) {
  const upper = frame?.posture?.upper;
  if (!upper) return '此刻缺少可用的人体姿势结果。';
  const confidence = Math.round(100 * upper.confidence) + '%';
  const label = labelOf(frame);
  if (!label) return '识别把握较低（' + confidence + '），这一次采样不足以判断姿势。';
  return (names[label] || label) + ' · 模型置信度 ' + confidence +
    (frame.posture.lower?.label && frame.posture.lower.confidence >= (frame.posture.confidenceThreshold ?? .65)
      ? ' · ' + (names[frame.posture.lower.label] || frame.posture.lower.label) : '');
}
function message(error) { return error?.message || '请刷新后重试。'; }


if (root) {
  root.innerHTML = `
    <div class="ref-library"><label>我的记录<select data-r="records" aria-label="选择历史记录"></select></label>
      <button type="button" data-r="refresh">刷新记录</button><button type="button" data-r="sample">查看书桌示例</button><button type="button" data-r="remove" disabled>删除这次记录</button></div>
    <p data-r="notice" role="status"></p>
    <button type="button" data-r="reanalyze" hidden>选择原视频，重新生成动作记录</button>
    <div data-r="empty" class="ref-empty"><h2>还没有可回看的记录</h2><p>用下方「从旧视频生成反思记录」补录以前的学习场景，也可以在首页开启记录并使用摄像头。</p><button type="button" data-r="home">去首页采集</button></div>
    <div data-r="workspace" hidden>
      <div class="ref-layout">
        <article class="ref-card"><h2>我的姿势小课堂</h2>
          <div class="ref-stage" data-r="scene" aria-label="带局部标记的原始视频"></div>
          <div class="ref-teacher ref-teaching-stop" data-r="teachingCard">
            <div data-reflection-teacher><img src="" alt="姿势指导老师"></div>
            <div class="ref-cloud" data-teaching-note><small data-r="teachingState" role="status">先观察，再试着调整</small>
            <div class="ref-cloud-title"><strong data-r="lessonTitle"></strong><span data-r="part"></span></div>
            <p data-r="words" aria-live="polite"></p><p data-r="suggestion"></p>
            <div class="ref-teaching-actions"><button type="button" data-r="teachPractice">我来试着调整</button><button type="button" data-r="continue">我看完了，继续观看</button><button type="button" data-r="readAgain">听老师讲解</button></div>
            <small data-r="aiState"></small><button type="button" data-r="showAI" hidden>查看 AI 补充讲解</button><p data-r="aiWords" hidden></p></div>
          </div><strong data-r="liveNote" hidden></strong>
          <label class="ref-time">回放位置 <output data-r="position"></output><input type="range" data-r="seek" min="0" max="0" value="0" step="0.001"></label>
          <div class="ref-rail" data-r="markers" aria-label="教学时间轴"></div>
          <div class="ref-controls"><button type="button" data-r="prev">上一讲</button><button type="button" data-r="play">播放</button><button type="button" data-r="next">下一讲</button>
            <select data-r="speed" aria-label="播放速度"><option value=".25">0.25 倍速</option><option value=".5">0.5 倍速</option><option value="1" selected>原速</option></select>
          </div><div class="ref-switches"><label><input type="checkbox" data-r="autopause" checked> 到观察点暂停，等我看完</label>
            <label><input type="checkbox" data-r="voice"> 朗读讲解</label>
            <label><input type="checkbox" data-r="ai"> AI 扩展讲解（发送节点摘要）</label></div><small data-r="voiceState" role="status"></small>
        </article>
        <aside class="ref-card"><h2>这节课的观察点</h2><div class="ref-lessons" data-r="lessons" aria-label="选择教学节点"></div>
          <h3>本讲的证据</h3><p data-r="finding"></p><p data-r="reason"></p><p class="ref-note" data-r="objects"></p>
          <h3>姿势片段</h3><label><input type="checkbox" data-r="short"> 包含不足 5 秒的动作</label>
          <select data-r="clips" aria-label="跳转姿势片段" size="6"></select></aside>
      </div>
      <article class="ref-card ref-compare"><h2>看自己的变化</h2><p>先暂停在想比较的姿势，再选同一次或另一次记录作对照。</p>
        <label>对照记录<select data-r="compare"><option value="">选择对照记录</option></select></label>
        <div data-r="comparison" hidden>
          <div class="ref-stage" data-r="otherScene" aria-label="另一时刻的原视频"></div>
          <label class="ref-time">对照位置 <output data-r="otherTime"></output><input type="range" data-r="otherSeek" step="0.001" min="0" max="0" value="0"></label>
          <p data-r="difference"></p></div></article>
    </div>`;
  const el = key => root.querySelector('[data-r="' + key + '"]');
  const store=window.ReflectionStore;
  const teacher=root.querySelector('[data-teaching-note]');
  root.querySelector('[data-reflection-teacher]').remove();
  const more=document.createElement('details');more.className='fairy-more';more.innerHTML='<summary>补充说明</summary><p data-r="explanation"></p>';more.append(el('suggestion'));el('words').after(more);
  const fairy=attachFairySpeech(el('teachingCard'),teacher,{page:root.closest('.view'),key:'reflection',text:()=>el('lessonTitle').textContent+'。'+el('explanation').textContent+' '+el('suggestion').textContent,onFinished:()=>{scene?.dismissTeaching();}});
  more.addEventListener('toggle',()=>fairy.update('reflection'));
  const aside=el('workspace').querySelector('.ref-layout>aside'),evidence=document.createElement('details');evidence.className='reflection-evidence';evidence.innerHTML='<summary>观察点与证据</summary>';aside.before(evidence);evidence.append(aside);
  el('readAgain').hidden=true;
  el('voice').closest('label').hidden=true;
  let lessons = [], activeLesson = -1, controller, speechVersion = 0;
  let queuedLesson = null, playTime = 0, readingCue=null,seekTimer=null,seekingPreview=false;
  const noteCache = new Map();
  let visible = false, revision = 0, compareRevision = 0, listRevision = 0;
  let data = [], clips = [], index = 0, other = [], otherIndex = 0, records = [];
  let scene, otherScene;
  function silence() {
    speechVersion++;
    queuedLesson = null;
    teacher.dataset.speaking = 'false';
    stopFairyVoice();
    el('voiceState').textContent = '';
  }
  function stop(keepSpeech = false) {
    scene?.pause();
    if (!keepSpeech) silence();
    updatePlayButton();
  }
  function updatePlayButton() {
    const ended=data.length>0 && playTime>=data.at(-1).t;
    el('play').textContent=scene?.playing?'暂停':ended?'重新播放':playTime>0?'继续观看':'开始观看';
    el('continue').textContent=scene?.playing?'暂停观看':ended?'重新观看这一段':'我看完了，继续观看';
    el('teachingState').textContent=scene?.playing?'正在观看 · 这段讲解会保留到下一观察点':'已暂停 · 慢慢看完，再选择调整或继续';
  }
  function closeCompare() {
    compareRevision++;
    otherScene?.dispose(); otherScene = null; other = [];
    el('comparison').hidden = true;
    el('compare').value = '';
  }
  function reset() {
    revision++; clearTimeout(seekTimer);seekingPreview=false;readingCue=null;stop(); closeCompare(); el('reanalyze').hidden=true;
    controller?.abort(); activeLesson = -1; lessons = []; noteCache.clear();
    for (const key of ['lessonTitle','words','part','suggestion','aiWords','aiState']) el(key).textContent='';
    el('showAI').hidden=true;el('aiWords').hidden=true;
    scene?.dispose(); scene = null; data = []; clips = [];
    el('workspace').hidden = true;
  }
  function compareText() {
    if (!other.length || !data.length) return;
    const a = data[index], b = other[otherIndex];
    let change = '';
    if (guidance[labelOf(a)] && labelOf(b) === 'TUP') {
      change = ' 对照时刻的躯干更接近中性。可结合两个场景中的桌椅位置和当时的任务一起看。';
    } else if (labelOf(a) && labelOf(a) === labelOf(b)) change = ' 两个时刻的躯干分类相同。';
    el('difference').textContent = '回放时刻 ' + describe(a) + '。对照时刻 ' + describe(b) + '。' + change;
  }
  function narrate(node, interrupt = false) {
    if (interrupt || !el('voice').checked) silence();
    if (!el('voice').checked || !node) return;
    if (teacher.dataset.speaking === 'true') {
      queuedLesson = node;
      return;
    }
    const version = speechVersion;
    const status = text => { if (speechVersion === version) el('voiceState').textContent = text; };
    const key = node.kind === 'sustained' ? 'sustained-' + node.label : node.kind;
    teacher.dataset.speaking = 'true';
    speakFairy(el('words').textContent,node.kind==='unknown'?'unknown':'reflection',status)
      .then(result => { if (result === 'unavailable') status('此设备暂时无法朗读，可以阅读画面下方的讲解。'); })
      .catch(() => status('此次朗读失败，可以重新勾选朗读讲解。'))
      .finally(() => {
        if (version !== speechVersion) return;
        teacher.dataset.speaking = 'false';
        const next = queuedLesson;
        queuedLesson = null;
        if (next && next === lessons[activeLesson]) narrate(next);
      });
  }
  function jumpLesson(i) {
    if (!lessons[i]) return;
    const repeat = activeLesson === i;
    stop(); show(lessons[i].index);
    if (repeat) presentLesson(i,true);
  }
  function chapterButtons() {
    const list = el('lessons'), rail = el('markers');
    list.replaceChildren(); rail.replaceChildren();
    // Horizontal overflow preserves distinct click targets on dense timelines.
    lessons.forEach((n,i) => {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = clock(data[n.index].t) + ' · ' + n.title;
      button.onclick = () => jumpLesson(i); list.append(button);
      const marker = document.createElement('button');
      marker.type = 'button'; marker.textContent = String(i + 1); marker.title = button.textContent;
      marker.setAttribute('aria-label','跳到' + button.textContent);
      marker.onclick = button.onclick; rail.append(marker);
    });
  }
  function presentLesson(i, force = false) {
    if (!force && i === activeLesson && el('lessonTitle').textContent) return;
    controller?.abort();
    activeLesson = i;
    const n = lessons[i];
    if (!n){el('lessonTitle').textContent='先看原画面';el('words').textContent='到观察点时会停下来，小伴再陪你分析。';el('part').textContent='';el('suggestion').textContent='';el('teachPractice').disabled=true;readingCue=null;scene?.setTeachingCue(null);fairy.update('unknown');return;}
    el('prev').disabled = i <= 0; el('next').disabled = i >= lessons.length-1;
    for (const id of ['lessons','markers']) {
      Array.from(el(id).children).forEach((b,j) => b.setAttribute('aria-current', String(i === j)));
    }
    more.open=false;el('lessonTitle').textContent = n.title;
    el('part').textContent = n.part;
    el('words').textContent = '';el('words').hidden=true;el('explanation').textContent=n.text;
    el('suggestion').textContent=n.suggestion?'可以试试：'+n.suggestion:'先看清实际动作和支撑情况，再决定是否需要调整。';
    el('teachPractice').disabled=!n.issue;
    readingCue=n.issue?{...n.issue,x:data[n.index].landmarks?.[11]?.x||.5,y:data[n.index].landmarks?.[11]?.y||.5}:null;
    el('teachPractice').textContent=n.issue?'试着调整':'继续观察';
    scene?.setTeachingCue(readingCue||{title:n.title,detail:n.text,start:data[n.index].t,x:.5,y:.5});
    el('showAI').hidden=true;el('aiWords').hidden=true;el('aiWords').textContent='';
    el('aiState').textContent = '';
    let spokenVersion;
    if (el('ai').checked) {
      const cached = noteCache.get(i);
      if (cached) {
        el('aiState').textContent = '补充讲解已准备好，可按需查看。';el('showAI').hidden=false;
      } else {
        const task = new AbortController(); controller = task;
        el('aiState').textContent = '正在准备扩展讲解…';
        requestCoachNote(n,data[n.index],task.signal).then(text => {
          if (task.signal.aborted) return;
          if (text) {
            noteCache.set(i,text);el('aiState').textContent='补充讲解已准备好，不会替换正在阅读的文字。';el('showAI').hidden=false;
          } else el('aiState').textContent = '本次使用本机讲解';
        }).catch(() => { if (!task.signal.aborted) el('aiState').textContent = '本次使用本机讲解'; });
      }
    }
    silence();fairy.update(n.kind==='unknown'?'unknown':'reflection',true);
    spokenVersion = speechVersion;
  }
  function showTime(t){
    const i=sampleIndexAt(data,t);
    show(i,false);
    scene?.seek(t);updateClock(t);
  }
  function updateClock(t){
    playTime=t;el('seek').value=t;
    updatePlayButton();
    el('position').value=clock(t)+' / '+(data.hasSourceDuration?'原片 ':'记录至 ')+clock(data.at(-1).t);
  }
  function show(i, renderFrame = true) {
    index = i;
    const f = data[i];
    if(renderFrame)scene?.seek(f.t);
    playTime=f.t;
    const cue=f.feedbackIssues?.find(issue=>issue.region===f.highlightRegion);
    el('liveNote').textContent=cue?cue.title+'。'+cue.detail:'';
    updateClock(f.t);
    el('finding').textContent = f.coverageGap?'这一段没有采集到动作。可用「从旧视频生成反思记录」重新分析原文件。':describe(f);
    const objects = [...new Set((f.detections || []).map(o => o.label).filter(Boolean))];
    el('objects').textContent = objects.length ? '画面中识别到 ' + objects.join('、') + '。' : '此刻没有识别到可定位的物体。';
    const label = labelOf(f);
    const clip = clips.find(c => c.start <= i && i <= c.end);
    if (clip) {
      const span = f.t - data[clip.start].t;
      el('reason').textContent = span >= 5 ? '截至此刻已连续识别约 ' + span.toFixed(1) + ' 秒。' + guidance[label]
        : '截至此刻，这次姿势变化尚未持续满 5 秒。';
    } else el('reason').textContent = label === 'TUP' ? '这个时刻模型识别到中性躯干姿势。可以用它和另一段自己的动作作对照。' : '';
    compareText();
    const lesson = lessons.findLastIndex(n => n.index <= i);
    presentLesson(lesson);
  }
  function enterPractice(cue,position={time:playTime,speed:Number(el('speed').value)}){
    if(!cue)return;stop();clearTimeout(seekTimer);seekingPreview=false;
    position={...position,time:cue.start};scene?.seek(cue.start);updateClock(cue.start);
    const frame=data[sampleIndexAt(data,position.time)];
    const observation=frame?{t:frame.t,landmarks:frame.landmarks,worldLandmarks:frame.worldLandmarks,posture:frame.posture,subjectVisible:frame.subjectVisible,coverageGap:frame.coverageGap}:null;
    beginPractice({id:el('records').value,name:el('records').selectedOptions[0].textContent,...position,frame:observation},cue);
  }
  function showClips() {
    const choices = clips.filter(c => el('short').checked || data[c.end].t - data[c.start].t >= 5);
    el('clips').replaceChildren(...choices.map(c => new Option(clock(data[c.start].t) + ' – ' + clock(data[c.end].t) + '  ' + names[c.label], c.start)));
    if (!choices.length) el('clips').add(new Option(el('short').checked ? '没有可识别的偏移动作' : '没有持续满 5 秒的片段', ''));
    el('clips').selectedIndex = -1;
  }
  function onVideoTime(time){
    if(!data.length)return;
    const t=Math.min(data.at(-1).t,Math.max(0,time)),next=sampleIndexAt(data,t);
    const chapter=lessons.find(n=>n.index>index&&n.index<=next&&n.index>(lessons[activeLesson]?.index??-1));
    if(scene?.playing && el('autopause').checked && chapter && chapter.index>index && chapter.index<=next){
      stop(true);show(chapter.index);el('scene').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;
    }
    if(seekingPreview){updateClock(t);return;}
    index=next;
    updateClock(t);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  async function timelineFor(id){
    let raw=await readFrames(id);
    const item=records.find(r=>r.id===id);
    const bundled=id===sampleId;
    const known=item?.sourceDigest===workspaceDigest;
    const legacy=/^(教学示例 · 书桌场景|(?:本地视频 · )?MUAR4)\.mp4$/i.test(item?.sourceName||'');
    const sourceDuration=item?.sourceDuration??((bundled||known||legacy)?await exampleDuration():null);
    let duration=item?.sourceDuration??((bundled||known)?sourceDuration:null);
    let repaired=false;
    const gaps=missingRanges(raw,sourceDuration);
    const sameLength=Number.isFinite(item?.sourceDuration) && Math.abs(item.sourceDuration-30.139)<.005;
    if(!bundled && (known||legacy||sameLength) && (gaps.length || raw.length<sourceDuration*18)){
      const reference=await readFrames(sampleId);
      if(item?.sourceDigest===workspaceDigest || (Math.abs(sourceDuration-30.139)<.05 && matchesLegacyWorkspace(raw,reference))){
        raw=restoreSourceMotion(raw,reference,gaps);duration=sourceDuration;
        repaired=raw.some(f=>f.recoveredFromSource);
      }
    }
    const observed=raw.map(playbackObservation).map(f=>({...f,seatedPreview:seatCue(f)}));
    prepareFrameFeedback(observed);
    const bounded=withMediaBounds(observed,duration);
    bounded.example=bundled||known||repaired;
    bounded.hasSourceDuration=Number.isFinite(duration) && duration>0;
    bounded.sourceRepaired=repaired;
    bounded.missingTime=missingRanges(raw,duration)[0]?.[0]??(duration>0 && raw[0]?.t>1?0:null);
    return bounded;
  }
  let exampleMedia;
  function readExampleMedia(){
    if(!exampleMedia)exampleMedia=fetch(new URL('../../demo/workspace.mp4',import.meta.url)).then(response=>{
      if(!response.ok)throw Error('书桌示例原片未能读取。');
      return response.blob();
    }).catch(error=>{exampleMedia=null;throw error;});
    return exampleMedia;
  }
  let sampleMetadata;
  function exampleDuration(){
    if(!sampleMetadata)sampleMetadata=new Promise(resolve=>{
      const video=document.createElement('video');
      const done=value=>{clearTimeout(timer);video.onloadedmetadata=video.onerror=null;video.removeAttribute('src');video.load();resolve(value);};
      const timer=setTimeout(()=>done(null),5000);
      video.onloadedmetadata=()=>done(Number.isFinite(video.duration)?video.duration:null);
      video.onerror=()=>done(null);video.preload='metadata';
      video.src=new URL('../../demo/workspace.mp4',import.meta.url).href;
    }).then(duration=>{if(!duration)sampleMetadata=null;return duration;});
    return sampleMetadata;
  }
  const sampleId = 'workspace-model-example';
  let sampleRequest;
  async function readFrames(id) {
    if (id !== sampleId) return store.frames(id);
    if (!sampleRequest) {
      sampleRequest = fetch(new URL('../examples/workspace-scene.json?v=sourcevideo4', import.meta.url))
        .then(response => {
          if (!response.ok) throw Error('书桌实测记录加载失败，请重新打开。');
          return response.json();
        }).catch(error => { sampleRequest = null; throw error; });
    }
    return structuredClone(await sampleRequest);
  }
  async function sourceFor(id,frames){
    const media=id!==sampleId?await store.media(id):null;
    return media?.blob?media:frames.example?{blob:await readExampleMedia()}:null;
  }
  async function loadRecord() {
    reset();
    const key = revision;
    const id = el('records').value;
    el('empty').hidden = Boolean(id); el('remove').disabled = !id || id === sampleId;
    if (!id) return;
    el('notice').textContent = '正在读取本机记录…';
    const frames = await timelineFor(id);
    if (key !== revision || !visible) return;
    if (!frames.length) { el('notice').textContent = '这次记录暂时没有可回放的采样。'; return; }
    data = frames; clips = episodes(data); lessons = buildTeachingLessons(data); chapterButtons();
    for(const n of lessons)prepareFairyVoice(n.title+'。'+n.text+' '+(n.suggestion?'可以试试：'+n.suggestion:'先看清实际动作和支撑情况，再决定是否需要调整。'),true).catch(()=>{});
    el('workspace').hidden = false;
    el('seek').min = data[0].t; el('seek').max = data.at(-1).t; el('seek').value = data[0].t;
    el('play').disabled = data.length < 2;
    showClips();
    show(0);
    const src=await sourceFor(id,frames);
    if(key!==revision||!visible)return;
    scene=originalPlayer(el('scene'),src,data,onVideoTime,updatePlayButton,(cue,position)=>{
      enterPractice(cue,position);
    },{teaching:true});
    scene.setTeachingCard(el('teachingCard'));
    el('play').disabled=!src;show(index);presentLesson(activeLesson,true);
    const resume=requestedReturn();
    if(resume?.id===id){
      if(src){
        const time=Math.min(data.at(-1).t,Math.max(data[0].t,resume.time));
        el('speed').value=[...el('speed').options].find(o=>Number(o.value)===resume.speed)?.value||'1';scene.speed(resume.speed);
        showTime(time);
      }
      finishReturn();
    }
    const gap=frames.missingTime;
    el('reanalyze').hidden=gap===null && !!src;
    el('notice').textContent=gap!==null?'原记录在 '+clock(gap)+' 缺少动作采样；可选择原视频重新分析。':
      frames.sourceRepaired?'已用同一原片的逐帧观测补齐缺失动作。':'';
  }
  async function refresh(preferSample = false, completedId = null) {
    const listKey = ++listRevision, selected = el('records').value;
    if (!store) throw Error('本机历史记录模块尚未加载。');
    const items = await store.list();
    if (!visible || listKey !== listRevision) return;
    const includeSample = requestedReturn()?.id===sampleId || preferSample || selected === sampleId || location.hash === '#reflection-example';
    records = includeSample ? [...items, { id: sampleId }] : items;
    const options = () => records.map(r => r.id === sampleId ? new Option('书桌实测场景 · 内置只读记录', sampleId) : new Option(new Date(r.startedAt).toLocaleString('zh-CN') + ' · ' + r.sourceName + ' · ' + r.issueCount + ' 个持续片段', r.id));
    el('records').replaceChildren(...options());
    el('compare').replaceChildren(new Option('选择对照记录',''), ...options());
    const resume=requestedReturn();
    if(resume && !records.some(r=>r.id===resume.id)){
      reset();el('empty').hidden=false;el('records').value='';
      el('notice').textContent='这段原片记录已被删除，无法返回。请选择另一条记录。';
      finishReturn();return;
    }
    if(resume) el('records').value=resume.id;
    else if(completedId && items.some(r=>r.id===completedId)) el('records').value=completedId;
    else if (preferSample || (!selected && location.hash === '#reflection-example')) el('records').value = sampleId;
    else if (records.some(r => r.id === selected)) el('records').value = selected;
    el('notice').textContent = '';
    await loadRecord();
  }
  async function compare() {
    const id = el('compare').value;
    closeCompare(); stop(); el('compare').value = id;
    if (!id) return;
    const key = compareRevision;
    const fs = await timelineFor(id);
    if (key !== compareRevision || !visible) return;
    if (!fs.length) { el('notice').textContent = '对照记录暂时没有可回放的采样。'; return; }
    other = fs;
    const same = el('records').value === id;
    const neutral = fs.findIndex(f => labelOf(f) === 'TUP' && (!same || f.t > data[index].t));
    otherIndex = neutral >= 0 ? neutral : same ? fs.length - 1 : 0;
    el('otherSeek').min = fs[0].t; el('otherSeek').max = fs.at(-1).t;
    el('comparison').hidden = false;
    showOther(otherIndex);
    const src=await sourceFor(id,fs);
    if(key!==compareRevision||!visible)return;
    otherScene=originalPlayer(el('otherScene'),src,fs);showOther(otherIndex);
  }
  function showOther(i) {
    otherIndex = i; otherScene?.seek(other[i].t);
    el('otherSeek').value = other[i].t; el('otherTime').value = clock(other[i].t); compareText();
  }
  function safe(fn) {
    return () => Promise.resolve().then(fn).catch(error => { if (visible) el('notice').textContent = message(error); });
  }
  el('reanalyze').onclick = () => document.getElementById('reflectionImports')?.click();
  el('records').onchange = safe(loadRecord); el('refresh').onclick = safe(refresh);
  el('sample').onclick = safe(async () => {
    if (location.hash === '#reflection-example') await refresh(true);
    else location.hash = 'reflection-example';
  });
  el('home').onclick = () => document.querySelector('[data-view="sense"]')?.click();
  el('short').onchange = showClips;
  el('clips').onchange = () => { stop(); if (el('clips').value !== '') show(Number(el('clips').value)); };
  el('seek').oninput=()=>{stop();seekingPreview=true;clearTimeout(seekTimer);const t=Number(el('seek').value);scene?.seek(t);updateClock(t);seekTimer=setTimeout(()=>{seekingPreview=false;showTime(t);},250);};
  el('speed').onchange=()=>scene?.speed(Number(el('speed').value));
  el('prev').onclick = () => jumpLesson(activeLesson-1);
  el('next').onclick = () => jumpLesson(activeLesson+1);
  el('ai').onchange = () => { if (activeLesson >= 0) presentLesson(activeLesson,true); };
  el('voice').onchange = () => narrate(lessons[activeLesson], true);
  el('play').onclick=safe(async()=>{
    if(scene?.playing)return stop();
    if(index===data.length-1)show(0);
    silence();scene?.dismissTeaching();await scene?.play(Number(el('speed').value));updatePlayButton();
  });
  el('continue').onclick=()=>el('play').click();
  el('teachPractice').onclick=()=>enterPractice(readingCue);
  el('readAgain').onclick=()=>{stop();el('voice').checked=true;narrate(lessons[activeLesson],true);};
  el('showAI').onclick=()=>{stop();el('aiWords').textContent=noteCache.get(activeLesson)||'';el('aiWords').hidden=false;el('showAI').hidden=true;};
  el('compare').onchange = safe(compare);
  el('otherSeek').oninput = () => showOther(sampleIndexAt(other,Number(el('otherSeek').value)));
  el('remove').onclick = safe(async () => {
    const id = el('records').value;
    if (!id || id === sampleId || !window.confirm('从这台设备删除本次反思记录？')) return;
    reset(); await store.remove(id); await refresh();
  });
  window.addEventListener('reflection-open', event => {
    const completedId=event.detail?.completedId;
    safe(async () => {
      visible=true;
      await refresh(location.hash==='#reflection-example' && !completedId,completedId);
    })();
  });
  window.addEventListener('reflection-close', () => { visible = false; listRevision++; reset(); });
  window.addEventListener('reflection-store-error', e => { el('notice').textContent = e.detail?.message || '本机存储写入失败。'; });
  if (root.closest('.view')?.classList.contains('active')) { visible = true; safe(refresh)(); }
}
