import {showReview} from '../review-hub.mjs?v=layout23';
import {buildTeachingLessons} from './reflection-lessons.mjs?v=reference3';
import {requestedReturn,finishReturn} from './practice-return.mjs?v=reference3';
import {withMediaBounds} from './reflection-time-axis.mjs?v=reference3';
import {workspaceDigest,missingRanges,matchesLegacyWorkspace,restoreSourceMotion} from './reflection-source-gaps.mjs?v=reference3';
import {originalPlayer} from './reflection-original.mjs?v=review5';
import {prepareFrameFeedback} from './reflection-frame-feedback.mjs?v=reference3';
import {seatCue} from './reflection-subject.mjs?v=reference3';
import {playbackObservation} from './pose-agreement.mjs?v=reference3';
import {attachFairySpeech} from './fairy-speech.mjs?v=reference3';

const root=document.getElementById('reflectionRoot');
function clock(time, precision=false){
  const ticks=Math.round(Math.max(0,time)*(precision?10:1));
  const secs=precision?Math.floor(ticks/10):ticks;
  return [Math.floor(secs/60),secs%60].map(v=>String(v).padStart(2,'0')).join(':')+(precision?'.'+ticks%10:'');
}
if(root){
  root.innerHTML=`
    <div class="review-empty" data-r="empty" hidden>
      <h2>还没有保存的视频</h2>
      <p>点击上方「导入视频」，或在视频分析中开启保存后再来回看。</p>
      <button type="button" data-r="analyze">去视频分析 →</button>
    </div>
    <div class="review-source" data-r="source" hidden>
      <label>当前视频<select data-r="records" aria-label="选择回看视频"></select></label>
      <button type="button" data-r="remove" hidden>删除记录</button>
    </div>
    <p data-r="notice" role="status"></p>
    <div data-r="workspace" class="review-grid" hidden>
      <article class="ref-card review-player">
        <div class="ref-stage" data-r="scene" aria-label="带动作标记的原片"></div>
        <div class="ref-teacher ref-teaching-stop" data-r="teachingCard" hidden>
          <div class="ref-cloud" data-teaching-note>
            <strong data-r="lessonTitle"></strong>
            <div class="ref-teaching-actions"><button type="button" data-r="continue">继续播放</button></div>
          </div>
        </div>
        <label class="review-seek">
          <input type="range" data-r="seek" aria-label="回放位置" min="0" max="0" step="0.001" value="0">
          <output data-r="position"></output>
        </label>
        <div class="ref-controls">
          <button type="button" data-r="play" disabled>播放</button>
          <select data-r="speed" aria-label="播放速度">
            <option value="0.25">0.25 倍速</option><option value="0.5">0.5 倍速</option><option value="1" selected>原速</option>
          </select>
          <label><input type="checkbox" data-r="autopause" checked>关键处暂停</label>
        </div>
      </article>
      <aside class="ref-card review-points">
        <header><h2>关键时刻</h2><span data-r="count"></span></header>
        <div class="review-list" data-r="lessons" aria-label="定位到原片中的观察点"></div>
        <div class="review-tip" data-r="tip" hidden><strong>调整建议</strong><p data-r="advice"></p></div>
        <p data-r="noPoints" hidden>这段视频没有清晰、连续的动作提示，可以直接回看原片。</p>
      </aside>
    </div>`;
  const el=key=>root.querySelector('[data-r="'+key+'"]');
  const store=window.ReflectionStore;
  const fairy=attachFairySpeech(el('teachingCard'),root.querySelector('[data-teaching-note]'),{
    page:root.closest('.view'),key:'reflection',text:()=>el('lessonTitle').textContent
  });
  let data=[],lessons=[],records=[],scene,visible=false,revision=0,listRevision=0;
  let playTime=0,active=-1,ready=false;
  function reset(){
    revision++;
    scene?.dispose();scene=null;
    ready=false;data=[];lessons=[];playTime=0;active=-1;
    el('teachingCard').hidden=true;el('tip').hidden=true;
    el('workspace').hidden=true;
    el('play').disabled=true;
    el('notice').textContent='';
  }
  function updatePlayButton(){
    const ended=data.length && playTime>=data.at(-1).t-.001;
    el('play').textContent=scene?.playing?'暂停':ended?'重播':playTime>0?'继续播放':'播放';
  }
  function updateClock(time){
    playTime=time;
    el('seek').value=time;
    el('position').value=clock(time,true)+' / '+clock(data.at(-1).t,true);
    updatePlayButton();
  }
  function stop(){scene?.pause();updatePlayButton();}
  function selectPoint(i,showCue=false){
    if(i!==active){
      const list=el('lessons');
      list.children[active]?.removeAttribute('aria-current');
      active=i;
      const current=list.children[i];
      el('tip').hidden=!current;
      el('advice').textContent=current?(lessons[i].suggestion||lessons[i].text):'';
      if(current){
        current.setAttribute('aria-current','true');
        if(current.offsetTop<list.scrollTop || current.offsetTop+current.offsetHeight>list.scrollTop+list.clientHeight)
          list.scrollTop=current.offsetTop;
      }
    }
    if(!showCue)return;
    const n=lessons[i];
    el('teachingCard').hidden=!n;
    el('lessonTitle').textContent=n?.title||'';
    scene?.setTeachingCue(n?.issue||null);
    if(n)fairy.update('reflection',true);
  }
  function jump(time,point=-1){
    if(!data.length)return;
    stop();
    // The range control uses milliseconds, while media timestamps are fractional.
    const exact=point<0?lessons.find(n=>Math.abs(data[n.index].t-time)<=.00051):null;
    const t=exact?data[exact.index].t:Math.min(data.at(-1).t,Math.max(data[0].t,time));
    const i=point>=0?point:lessons.findLastIndex(n=>data[n.index].t<=t);
    if(i>=0&&Math.abs(t-data[lessons[i].index].t)<.1)selectPoint(i,true);
    else{selectPoint(i);scene?.setTeachingCue(null);}
    scene?.seek(t);
    updateClock(t);
  }
  function chapterButtons(){
    const list=el('lessons');
    list.replaceChildren();
    el('count').textContent=lessons.length+' 处';
    el('noPoints').hidden=Boolean(lessons.length);
    lessons.forEach((n,i)=>{
      const button=document.createElement('button');
      button.type='button';
      const time=data[n.index].t;
      const stamp=document.createElement('time'),title=document.createElement('strong');
      stamp.textContent=clock(time,true);title.textContent=n.title;
      button.append(stamp,title);
      button.onclick=()=>{
        jump(time,i);
        const rect=el('scene').getBoundingClientRect();
        if(rect.top<75||rect.bottom>innerHeight)el('scene').scrollIntoView({block:'center'});
      };
      list.append(button);
    });
  }
  function onVideoTime(time){
    if(!data.length||!scene)return;
    const t=Math.min(data.at(-1).t,Math.max(0,time));
    const next=lessons.findIndex(n=>data[n.index].t>playTime+.001&&data[n.index].t<=t+.001);
    if(scene.playing && el('autopause').checked && next>=0){
      jump(data[lessons[next].index].t,next);return;
    }
    updateClock(t);
    selectPoint(lessons.findLastIndex(n=>data[n.index].t<=t+.001));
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
  async function loadRecord(){
    reset();
    const key=revision,id=el('records').value;
    el('remove').hidden=!id||id===sampleId;
    if(!id)return;
    el('notice').textContent='正在载入视频…';
    const frames=await timelineFor(id);
    if(key!==revision||!visible)return;
    if(!frames.length){el('notice').textContent='没有可回看的采样，请重新导入原视频。';return;}
    const src=await sourceFor(id,frames);
    if(key!==revision||!visible)return;
    data=frames;
    lessons=buildTeachingLessons(data).filter(n=>n.issue);
    chapterButtons();
    el('workspace').hidden=false;
    const seek=el('seek');
    seek.min=data[0].t;seek.max=data.at(-1).t;
    scene=originalPlayer(el('scene'),src,data,onVideoTime,updatePlayButton,{teaching:true});
    scene.setTeachingCard(el('teachingCard'));
    ready=!!src;
    for(const k of ['play','speed','autopause'])el(k).disabled=!ready;
    el('seek').disabled=!ready;
    el('scene').querySelector('video').addEventListener('play',updatePlayButton);
    if(document.getElementById('expandReflectionVideo'))document.getElementById('expandReflectionVideo').hidden=!ready;
    const resume=requestedReturn();
    if(resume?.id===id){
      el('speed').value=String(resume.speed||1);
      if(!el('speed').value)el('speed').value='1';
      jump(resume.time||0);
      finishReturn();
    }else jump(data[0].t);
    el('notice').textContent=frames.missingTime!=null?'从 '+clock(frames.missingTime,true)+' 起有部分动作缺少记录，可重新导入原片。':'';
  }
  async function refresh(preferSample=false,completedId=null){
    const key=++listRevision,selected=el('records').value;
    if(!store)throw Error('本机记录暂时不可用。');
    const items=preferSample?[]:await store.list();
    if(!visible||key!==listRevision)return;
    records=preferSample?[{id:sampleId}]:items;
    el('empty').hidden=!!records.length;
    el('source').hidden=!items.length;
    const options=items.map(r=>new Option(r.sourceName+' · '+new Date(r.startedAt).toLocaleString('zh-CN'),r.id));
    if(preferSample)options.push(new Option('书桌示例 · 使用电脑',sampleId));
    if('HTMLSelectedContentElement' in window && CSS.supports('appearance: base-select')){
      const button=document.createElement('button');
      button.type='button';button.append(document.createElement('selectedcontent'));options.unshift(button);
    }
    const picker=el('records');
    picker.replaceChildren(...options);
    picker.disabled=!items.length;
    const resume=requestedReturn();
    const id=resume?.id||completedId||(preferSample?sampleId:selected);
    if(records.some(r=>r.id===id))picker.value=id;
    else if(resume){finishReturn();await loadRecord();el('notice').textContent='原视频记录已删除，已切换到可用视频。';return;}
    await loadRecord();
  }
  function safe(fn){
    return ()=>Promise.resolve().then(fn).catch(error=>{if(visible)el('notice').textContent=error?.message||'暂时无法回看，请重试。';});
  }
  el('records').onchange=safe(loadRecord);
  el('seek').oninput=()=>jump(Number(el('seek').value));
  el('speed').onchange=()=>scene?.speed(Number(el('speed').value));
  el('play').onclick=safe(async()=>{
    if(!ready)return;
    if(scene.playing)return stop();
    if(playTime>=data.at(-1).t-.001)jump(data[0].t);
    scene.dismissTeaching();
    await scene.play(Number(el('speed').value));updatePlayButton();
  });
  el('continue').onclick=()=>el('play').click();
  el('remove').onclick=safe(async()=>{
    const id=el('records').value;
    if(!id||id===sampleId||!window.confirm('删除这条记录和保存在当前浏览器中的原片？'))return;
    await store.remove(id);await refresh();
  });
  el('analyze').onclick=()=>{location.hash='#sense';};
  function openReview(event){
    if(!root.closest('.view')?.classList.contains('active'))return;
    const resume=requestedReturn();
    if(resume && location.hash==='#reflection'){
      location.hash=resume.id===sampleId?'#reflection-example':'#reflection-mine';
      return;
    }
    const mode=showReview(location.hash);
    listRevision++;
    reset();
    visible=mode==='mine'||mode==='example';
    if(visible)safe(()=>refresh(mode==='example',event?.detail?.completedId))();
  }
  window.addEventListener('reflection-open',openReview);
  window.addEventListener('reflection-close',()=>{visible=false;listRevision++;reset();showReview(null);});
  window.addEventListener('reflection-store-error',e=>{el('notice').textContent=e.detail?.message||'本机存储写入失败。';});
  openReview();
}
