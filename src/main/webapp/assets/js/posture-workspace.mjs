import { classifyPose } from './posture-inference.mjs';
import * as Core from './wellbeing-core.mjs?v=questions3';
import { QUESTION_STEPS } from './questionnaire.mjs?v=questions3';

const $ = selector => document.querySelector(selector);
const appContext = $('meta[name="app-context"]').content.replace(/\/$/, '');
const labels = { questions: '询问问题', sense: '坐姿检测', analytics: '数据分析', ranking: '排行榜' };
const postureLabels = { TUP:'躯干中性', TLF:'躯干前倾', TLB:'躯干后倾', TLL:'躯干左倾', TLR:'躯干右倾', LAP:'双腿分开', LWA:'双腿宽开', LCS:'双腿合拢', LCR:'右腿交叉', LCL:'左腿交叉', LLR:'双腿偏右', LLL:'双腿偏左' };
const advice = { TLF:'前倾已持续一段时间，可以试着放松肩膀，让背部获得支撑。', TLB:'后倾已持续一段时间，请确认椅背支撑是否舒适。', TLL:'左倾已持续一段时间，可以尝试回到身体中线，或换个舒服的姿势。', TLR:'右倾已持续一段时间，可以尝试回到身体中线，或换个舒服的姿势。' };
const connections = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[28,30],[30,32],[7,11],[8,12]];
const video = $('#visionVideo'), canvas = $('#visionCanvas'), ctx = canvas.getContext('2d');
const state = { view:null, module:null, token:0, stream:null, url:null, mode:null, raf:null, paused:false, model:null, pose:null, face:null, loading:null, lastTime:-1, lastFrame:0, candidate:null, elapsed:0, evidenceTime:null, record:null, calibration:null, collecting:null, markers:[], marking:false, smooth:[], lastSave:0 };
const setText = (selector, text) => { $(selector).textContent = text; };
const KEYS={profile:'healthverse.settings.v2',records:'healthverse.sessions.v2',timer:'healthverse.timer.v2'};
function storageWarning(){setText('#storageStatus','浏览器存储不可用或记录损坏。本次仍可使用，刷新后可能无法保留，请先导出记录。');$('#storageStatus').hidden=false;}
function read(key,fallback){try {return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch {storageWarning();return fallback;}}
function write(key,value){try {localStorage.setItem(key,JSON.stringify(value));return true;}catch {storageWarning();return false;}}
let savedProfile=read(KEYS.profile,null);
let profile=Core.validateProfile(savedProfile||{}).profile;
if(Object.keys(Core.validateProfile(profile).errors).length){profile={...Core.DEFAULT_PROFILE};savedProfile=null;storageWarning();}
const validRecord=r=>r&&typeof r.id==='string'&&['posture','distance','work','break'].includes(r.module)&&['camera','file','timer'].includes(r.source)&&Number.isFinite(r.seconds)&&r.seconds>=0&&/^\d{4}-\d{2}-\d{2}$/.test(r.day);
let records=read(KEYS.records,[]); if(!Array.isArray(records)){records=[];storageWarning();} records=records.filter(validRecord);
let timer=read(KEYS.timer,null);
if(timer && (!['work','rest','due','complete','paused'].includes(timer.phase)||!Number.isFinite(timer.lastAt)||!Number.isFinite(timer.remainingMs)||!Number.isFinite(timer.workMs)||!Number.isFinite(timer.restMs))){timer=null;storageWarning();}
const uid=()=>crypto.randomUUID();
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const minutes=seconds=>`${(seconds/60).toFixed(1)} 分钟`;
let toastTimeout;
function toast(message){clearTimeout(toastTimeout);setText('#toast',message);$('#toast').hidden=false;toastTimeout=setTimeout(()=>{$('#toast').hidden=true;},4000);}
function saveRecord(record){
  if(!record || record.seconds<1)return;
  const clean={...record};delete clean.previousTime;delete clean.previousValid;
  const stored=read(KEYS.records,[]), merged=new Map(records.map(r=>[r.id,r]));
  if(Array.isArray(stored))stored.filter(validRecord).forEach(r=>merged.set(r.id,r));
  merged.set(clean.id,clean);records=[...merged.values()].sort((a,b)=>a.endedAt-b.endedAt).slice(-2000);
  write(KEYS.records,records);
}
function recordSample(sample){
  if(!state.record)return;
  const now=Date.now();
  if(state.record.day!==Core.localDay(now)){const {target,method}=state.record;saveRecord(state.record);state.record={...Core.blankRecord(uid(),state.module,state.mode,now),target,method};}
  Core.addSample(state.record,sample);state.record.endedAt=now;
  if(now-state.lastSave>5000){saveRecord(state.record);state.lastSave=now;}
}
function resetCalibration(){
  state.calibration=null;state.collecting=null;state.markers=[];state.marking=false;state.smooth=[];
  canvas.classList.remove('marking');$('#markHint').hidden=true;$('#showSkeleton').disabled=false;
  setText('#calibrationStatus','每次启动或更换视角后，请重新校准。');
  setText('#distanceResult','—');setText('#distanceBasis','等待校准');
}

function resetContinuity() { state.candidate = null; state.elapsed = 0; state.evidenceTime = null; }
function clearResult(title = '等待画面', message = '开始检测后，这里会显示姿态判断。短暂的动作变化不会触发提醒。') {
  resetContinuity();
  for (const id of ['upperResult','lowerResult','confidenceResult','durationResult','landmarkResult']) setText('#'+id, '—');
  setText('#postureFinding', title); setText('#postureAdvice', message);
  setText('#distanceResult','—');
}
function stopInput() {
  if(state.record){state.record.endedAt=Date.now();saveRecord(state.record);state.record=null;}
  state.token++;
  cancelAnimationFrame(state.raf); state.raf = null;
  state.stream?.getTracks().forEach(track => track.stop()); state.stream = null;
  video.pause(); video.srcObject = null; video.removeAttribute('src'); video.load();
  if (state.url) URL.revokeObjectURL(state.url);
  state.url = null; state.mode = null; state.paused = false; state.lastTime = -1;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  $('#liveStage').hidden = true; $('#scenePlaceholder').hidden = false;
  $('#pauseBtn').disabled = true; $('#stopSourceBtn').disabled = true;
  $('#pauseBtn').textContent = '暂停检测'; $('#pauseBtn').setAttribute('aria-pressed', 'false');
  $('#videoFileInput').value = '';
  resetCalibration();$('#calibrateFace').disabled=true;$('#markPlane').disabled=true;
  setText('#sessionNote','');
  setText('#visionStatus', '等待输入'); setText('#sourceStatus', '尚未启用视觉输入'); clearResult();
}
function showView(route, focus = false) {
  let [view,module]=route.split('/');
  if (!Object.hasOwn(labels, view)) view = 'sense';
  if(view!=='sense'||!['posture','distance','sitting'].includes(module))module=null;
  const changed=state.view!==view||state.module!==module;
  if(changed && (state.mode||state.view==='sense'))stopInput();
  state.view = view;state.module=module;
  document.querySelectorAll('[data-screen]').forEach(section => { section.hidden = section.dataset.screen !== view; section.inert = section.hidden; });
  document.querySelectorAll('[data-view]').forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
  });
  $('#modulePicker').hidden=!!module;$('#visionWorkspace').hidden=!['posture','distance'].includes(module);$('#sittingWorkspace').hidden=module!=='sitting';
  if(['posture','distance'].includes(module)){
    const distance=module==='distance';
    setText('#visionTitle',distance?'距离检测':'坐姿检测');setText('#visionEyebrow',distance?'FIND YOUR COMFORTABLE DISTANCE':'POSTURE CHECK');
    setText('#visionDescription',distance?'先选目标与测距方式，再开启摄像头完成校准。':'让头部、双肩和髋部进入画面，实时观察姿态。');
    setText('#cameraTitle',distance?'观察眼睛与目标':'观察你的坐姿');setText('#resultTitle',distance?'当前距离':'当前坐姿');
    $('#distanceSetup').hidden=!distance;$('#postureReadings').hidden=distance;$('#distanceReadings').hidden=!distance;$('#importVideoBtn').hidden=distance;
    setText('#inputHelp',distance?'固定摄像头与目标，开启画面后按上方步骤校准。':'让头部、双肩和髋部尽量进入画面，选择一种方式开始检测。');
    if(distance)updateDistanceUI();
    else setText('#resultNote','检测结果供日常参考。有效观测时长会存入本机数据分析。');
    if(distance&&!state.mode)clearResult('等待校准','选择目标与测距方式，开启摄像头后按步骤完成校准。');
  }
  if(view==='analytics')renderAnalytics();if(view==='ranking')renderRanking();renderProfileSummary();renderTimer();
  const routeName=module?({posture:'坐姿检测',distance:'距离检测',sitting:'久坐提醒'}[module]):labels[view];
  setText('#crumb',routeName);document.title=`${routeName} · HealthVerse`;
  const canonical=view+(module?'/'+module:'');
  if(location.hash!=='#'+canonical)history.replaceState(null,'','#'+canonical);
  if(focus){(module==='sitting'?$('#sittingTitle'):module?$('#visionTitle'):$(`[data-screen="${view}"] h1`)).focus();window.scrollTo({top:0,behavior:'instant'});}
}
function navigate(route){if(location.hash!=='#'+route)history.pushState(null,'','#'+route);showView(route,true);}
document.querySelectorAll('[data-view],[data-route],[data-module]').forEach(button=>button.addEventListener('click',()=>navigate(button.dataset.view||button.dataset.route||'sense/'+button.dataset.module)));
window.addEventListener('hashchange', () => showView(location.hash.slice(1)));
window.addEventListener('popstate', () => showView(location.hash.slice(1)));

let visionPromise;
async function visionRuntime(){
  if(!visionPromise)visionPromise=(async()=>{const vision=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/+esm');return {vision,files:await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm')};})().catch(e=>{visionPromise=null;throw e;});
  return visionPromise;
}
async function ensureModels() {
  const face=state.module==='distance'&&$('#distanceMethod').value==='face';
  if(face&&state.face)return;
  if(!face&&state.pose&&(state.module!=='posture'||state.model))return;
  if(state.loading){await state.loading;return ensureModels();}
  const module=state.module;
  state.loading=(async()=>{
    const {vision,files}=await visionRuntime();
    if(face){state.face=await vision.FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:`${appContext}/assets/models/mediapipe/face_landmarker.task`},runningMode:'IMAGE',numFaces:1,minFaceDetectionConfidence:.6,minFacePresenceConfidence:.6});return;}
    if(!state.pose)state.pose=await vision.PoseLandmarker.createFromOptions(files, {
      baseOptions:{ modelAssetPath:`${appContext}/assets/models/mediapipe/pose_landmarker_full.task` },
      runningMode:'IMAGE', numPoses:1, minPoseDetectionConfidence:.30, minPosePresenceConfidence:.45
    });
    if(module==='posture'&&!state.model){const response=await fetch(`${appContext}/assets/models/posture-classifiers-v1.json`);if(!response.ok)throw Error('坐姿分类模型读取失败');state.model=await response.json();}
  })().finally(() => { state.loading = null; });
  return state.loading;
}
function visible(point) { return point && (point.visibility ?? 1) >= .35; }
function renderPose(result, time) {
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const points = result.landmarks?.[0];
  if (!points || ![0,11,12,23,24].every(i => visible(points[i]))) {
    clearResult('等待清晰的人体画面', '请让头部、双肩和髋部进入画面，保持光线充足。');recordSample({time,valid:false}); return;
  }
  if ($('#showSkeleton').checked) {
    ctx.strokeStyle = '#9cb6ff'; ctx.fillStyle = '#fff6eb'; ctx.lineWidth = Math.max(2, canvas.width / 360);
    connections.forEach(([a,b]) => {
      if (!visible(points[a]) || !visible(points[b])) return;
      ctx.beginPath(); ctx.moveTo(points[a].x*canvas.width, points[a].y*canvas.height); ctx.lineTo(points[b].x*canvas.width, points[b].y*canvas.height); ctx.stroke();
    });
    points.filter(visible).forEach(p => { ctx.beginPath(); ctx.arc(p.x*canvas.width,p.y*canvas.height,Math.max(3,canvas.width/300),0,Math.PI*2); ctx.fill(); });
  }
  const prediction = classifyPose(state.model, points), {upper,lower,confidenceThreshold} = prediction;
  setText('#landmarkResult', `${points.filter(visible).length} / 33`);
  setText('#confidenceResult', `${Math.round(upper.confidence*100)}%`);
  const lowerVisible = [23,24,25,26,27,28].every(i => visible(points[i]));
  setText('#lowerResult', lowerVisible && lower.confidence >= confidenceThreshold ? postureLabels[lower.label] : '证据不足');
  if (upper.confidence < confidenceThreshold) {
    recordSample({time,valid:false});
    resetContinuity(); setText('#upperResult', '证据不足'); setText('#durationResult', '—');
    setText('#postureFinding', '正在确认姿态'); setText('#postureAdvice', '当前置信度不足，请调整视角或继续观察。'); return;
  }
  recordSample({time,valid:true,neutral:upper.label==='TUP'});
  const gap = state.evidenceTime == null ? 0 : time - state.evidenceTime;
  if (state.candidate !== upper.label || gap < 0 || gap > 1.5) { state.candidate = upper.label; state.elapsed = 0; }
  else state.elapsed += gap;
  state.evidenceTime = time;
  setText('#upperResult', postureLabels[upper.label]); setText('#durationResult', `${state.elapsed.toFixed(1)} 秒`);
  setText('#postureFinding', upper.label === 'TUP' ? '当前躯干关系较稳定' : state.elapsed >= profile.postureDelay ? `${postureLabels[upper.label]}持续出现` : `正在观察${postureLabels[upper.label]}`);
  setText('#postureAdvice', upper.label === 'TUP' ? '保持自然，也可以适时活动，不必长时间固定在同一种姿势。' : state.elapsed >= profile.postureDelay ? advice[upper.label] : `持续 ${profile.postureDelay} 秒后再给出提醒，短暂的变化很正常。`);
}
function loop(timestamp) {
  if (!state.mode) return;
  if (!state.paused && !video.paused && !video.seeking && video.readyState >= 2 && video.currentTime !== state.lastTime && timestamp-state.lastFrame >= 100) {
    state.lastFrame = timestamp; state.lastTime = video.currentTime;
    try { if(state.module==='distance')renderDistance(video.currentTime);else renderPose(state.pose.detect(video), video.currentTime); }
    catch (error) { console.error('Posture inference failed', error); stopInput(); setText('#visionStatus', '检测中断'); setText('#sourceStatus', '检测失败，请重新选择输入'); return; }
  }
  state.raf = requestAnimationFrame(loop);
}
function waitForVideo(token) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(Error('视频加载超时')), 20000);
    const check = () => finish(state.token === token ? null : Error('输入已切换'));
    const fail = () => finish(Error('无法解码视频'));
    function finish(error) { clearTimeout(timer); video.removeEventListener('loadeddata', check); video.removeEventListener('error', fail); error ? reject(error) : resolve(); }
    video.addEventListener('loadeddata', check); video.addEventListener('error', fail);
    if (video.readyState >= 2) check();
  });
}
async function startInput(kind, file) {
  stopInput(); const token = state.token;
  $('#stopSourceBtn').disabled = false;
  setText('#visionStatus', '准备中'); setText('#sourceStatus', kind === 'camera' ? '正在请求摄像头权限…' : '正在读取视频…');
  let phase = 'source';
  try {
    if (kind === 'camera') {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('浏览器不支持摄像头');
      const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280},height:{ideal:720}},audio:false});
      if (token !== state.token) { stream.getTracks().forEach(track => track.stop()); return; }
      state.stream = stream; video.srcObject = stream;
    } else {
      state.url = URL.createObjectURL(file); video.src = state.url;
      video.load();
    }
    await waitForVideo(token); if (token !== state.token) return;
    $('#liveStage').hidden = false; $('#scenePlaceholder').hidden = true;
    phase = 'model'; setText('#sourceStatus', '正在加载检测模型，首次使用可能需要一些时间…');
    await ensureModels(); if (token !== state.token) return;
    phase = 'play'; await video.play(); if (token !== state.token) return;
    state.mode = kind; $('#pauseBtn').disabled = false;
    state.record=Core.blankRecord(uid(),state.module,kind);
    if(state.module==='distance'){state.record.target=$('#distanceTarget').value;state.record.method=$('#distanceMethod').value;}
    $('#calibrateFace').disabled=false;$('#markPlane').disabled=false;if(state.module==='distance')updateDistanceUI();
    setText('#sessionNote',kind==='file'?'导入视频仅用于分析，不计入每日榜。':'停止检测或切换模块时自动保存有效观测摘要。');
    setText('#visionStatus', '检测中');
    setText('#sourceStatus', kind === 'camera' ? '摄像头实时画面 · 本机处理' : `本地视频 · ${file.name}`);
    state.raf = requestAnimationFrame(loop);
  } catch (error) {
    if (token !== state.token) return;
    console.error('Posture input failed', error); stopInput(); setText('#visionStatus', '启动失败');
    setText('#sourceStatus', phase === 'model' ? '模型加载失败，请检查网络后重试' : error.name === 'NotAllowedError' ? '未获得摄像头或播放权限，可重新选择输入' : '输入无法读取，请检查设备或更换视频');
  }
}
$('#startCameraBtn').addEventListener('click', () => startInput('camera'));
$('#importVideoBtn').addEventListener('click', () => $('#videoFileInput').click());
$('#videoFileInput').addEventListener('change', event => { const file = event.target.files[0]; if (file) startInput('file', file); });
$('#stopSourceBtn').addEventListener('click', stopInput);
$('#showSkeleton').addEventListener('change', () => { canvas.hidden = !$('#showSkeleton').checked; });
$('#pauseBtn').addEventListener('click', async () => {
  if (!state.mode) return;
  const token = state.token;
  if(state.marking)return;
  state.paused = !state.paused; resetContinuity();state.collecting=null;
  if(state.record)state.record.previousValid=false;
  if (state.paused) video.pause();
  else { try { await video.play(); } catch { state.paused = true; } }
  if (state.token !== token) return;
  $('#pauseBtn').textContent = state.paused ? '继续检测' : '暂停检测';
  $('#pauseBtn').setAttribute('aria-pressed', String(state.paused));
  setText('#visionStatus', state.paused ? '检测已暂停' : '检测中');
  clearResult(state.paused ? '检测已暂停' : '正在恢复检测', state.paused ? '画面与检测已暂停，点击继续检测即可恢复。' : '正在等待新的视频帧。');
});
video.addEventListener('seeking', () => {resetContinuity();if(state.record)state.record.previousValid=false;});
video.addEventListener('ended', () => { if (state.mode) { stopInput(); setText('#sourceStatus', '视频已结束，可重新选择输入'); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && state.mode && !state.paused) $('#pauseBtn').click(); });
window.addEventListener('pagehide', () => {stopInput();write(KEYS.timer,timer);});

// Personal setup: saved once, editable at any time.
const form=$('#profileForm');let questionStep=0;
const skippedQuestions=new Set(profile.skipped||[]);
const questions=QUESTION_STEPS.flatMap(step=>step.questions);
$('#questionStepLabels').innerHTML=QUESTION_STEPS.map((step,i)=>`<li data-step-label="${i}"><span>0${i+1}</span> ${step.label}</li>`).join('');
$('#questionSteps').innerHTML=QUESTION_STEPS.map((step,i)=>`<fieldset data-question-step="${i}" ${i?'hidden':''}><legend id="questionLegend${i}" tabindex="-1">${step.title}</legend><p class="question-explanation">${step.intro}</p><div class="questions-grid">${step.questions.map(q=>{
  const range=Core.PROFILE_RANGES[q.key],described=`help-${q.key} answer-${q.key} error-${q.key}`;
  const control=q.options?`<select id="profile-${q.key}" name="${q.key}" aria-describedby="${described}"><option value="">请选择，也可跳过</option>${q.options.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select>`:`<input id="profile-${q.key}" name="${q.key}" type="number" min="${range[0]}" max="${range[1]}" step="${Core.INTEGER_FIELDS.includes(q.key)?1:.1}" placeholder="${q.placeholder||''}" aria-describedby="${described}">`;
  return `<div class="question-item" data-question="${q.key}"><label for="profile-${q.key}">${q.label}</label>${control}<small id="help-${q.key}">${q.help}</small><div class="answer-actions"><button type="button" class="skip-button" data-skip-field="${q.key}" aria-pressed="false">不回答，跳过</button><span id="answer-${q.key}" data-answer-state="${q.key}"></span></div><span class="field-error" id="error-${q.key}" data-error="${q.key}"></span></div>`;
}).join('')}</div></fieldset>`).join('');
function renderSkipState(key){
  const skipped=skippedQuestions.has(key),q=questions.find(q=>q.key===key),field=form.elements.namedItem(key);
  field.disabled=skipped;field.closest('.question-item').classList.toggle('is-skipped',skipped);
  const button=form.querySelector(`[data-skip-field="${key}"]`);button.textContent=skipped?'重新填写':'不回答，跳过';button.setAttribute('aria-pressed',String(skipped));button.setAttribute('aria-label',`${q.label}：${button.textContent}`);
  form.querySelector(`[data-answer-state="${key}"]`).textContent=skipped?`已跳过 · ${q.skip}`:'';
}
function fillProfile(){
  skippedQuestions.clear();(profile.skipped||[]).forEach(key=>skippedQuestions.add(key));
  for(const q of questions){form.elements.namedItem(q.key).value=skippedQuestions.has(q.key)?'':profile[q.key]??'';renderSkipState(q.key);}
  $('#workMinutes').value=timer?timer.workMs/60000:profile.workMinutes;$('#restMinutes').value=timer?timer.restMs/60000:profile.restMinutes;
}
function setSkipped(key,skipped){
  if(skipped)skippedQuestions.add(key);else skippedQuestions.delete(key);
  const field=form.elements.namedItem(key);field.value=skipped?'':Core.DEFAULT_PROFILE[key]??'';field.removeAttribute('aria-invalid');
  form.querySelector(`[data-error="${key}"]`).textContent='';renderSkipState(key);
}
form.querySelectorAll('[data-skip-field]').forEach(button=>button.addEventListener('click',()=>{
  const key=button.dataset.skipField;setSkipped(key,!skippedQuestions.has(key));setText('#profileMessage','');renderQuestionStep();if(!skippedQuestions.has(key))form.elements.namedItem(key).focus();
}));
function renderQuestionStep(){
  document.querySelectorAll('[data-question-step]').forEach(el=>{el.hidden=Number(el.dataset.questionStep)!==questionStep;});
  document.querySelectorAll('[data-step-label]').forEach(el=>{const active=Number(el.dataset.stepLabel)===questionStep;el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
  const last=questionStep===QUESTION_STEPS.length-1;
  $('#questionPrev').hidden=questionStep===0;$('#questionNext').hidden=last;$('#saveProfile').hidden=!last;
  $('#skipQuestionStep').textContent=last?'本步不回答并保存':'本步不回答';
  setText('#questionProgress',`第 ${questionStep+1} / ${QUESTION_STEPS.length} 步 · ${skippedQuestions.size} 项已选择跳过`);
}
function formValues(){return {...Object.fromEntries(new FormData(form)),skipped:[...skippedQuestions]};}
function checkQuestions(all=false){
  const result=Core.validateProfile(formValues());
  document.querySelectorAll('[data-error]').forEach(el=>{el.textContent=result.errors[el.dataset.error]||'';});
  const keys=Object.keys(result.errors).filter(key=>all||form.elements.namedItem(key)?.closest('fieldset')?.dataset.questionStep===String(questionStep));
  for(const input of form.querySelectorAll('input,select'))input.setAttribute('aria-invalid',String(!!result.errors[input.name]));
  if(keys.length){const input=form.elements.namedItem(keys[0]);questionStep=Number(input.closest('fieldset').dataset.questionStep);renderQuestionStep();input.focus();setText('#profileMessage','请检查标出的设置。');return null;}
  setText('#profileMessage','');return result.profile;
}
function moveQuestionStep(step){questionStep=step;renderQuestionStep();$(`#questionLegend${step}`).focus();$('#questionProgress').scrollIntoView({block:'start',behavior:'instant'});}
$('#questionNext').addEventListener('click',()=>{if(checkQuestions())moveQuestionStep(questionStep+1);});
$('#questionPrev').addEventListener('click',()=>moveQuestionStep(Math.max(0,questionStep-1)));
function saveProfile(){
  const next=checkQuestions(true);if(!next)return;
  profile=next;savedProfile=next;const stored=write(KEYS.profile,profile);fillProfile();setDistanceDefaults();renderProfileSummary();
  toast(stored?'设置已保存；跳过的项目可随时补充。':'设置本次生效，但无法写入浏览器存储。');navigate('sense');
}
form.addEventListener('submit',event=>{
  event.preventDefault();if(questionStep<QUESTION_STEPS.length-1){$('#questionNext').click();return;}saveProfile();
});
$('#skipQuestionStep').addEventListener('click',()=>{
  QUESTION_STEPS[questionStep].questions.forEach(q=>setSkipped(q.key,true));setText('#profileMessage','');
  if(questionStep===QUESTION_STEPS.length-1)saveProfile();else moveQuestionStep(questionStep+1);
});
$('#skipRemaining').addEventListener('click',()=>{
  QUESTION_STEPS.slice(questionStep).flatMap(step=>step.questions).forEach(q=>setSkipped(q.key,true));saveProfile();
});
function renderProfileSummary(){
  const skipped=profile.skipped?.length||0;
  setText('#profileStatus',savedProfile?`已保存 · ${skipped} 项跳过`:'均可跳过');
  setText('#setupSummary',savedProfile?'按你的回答与选择开始':'先了解你的设备与习惯');
  setText('#setupDetail',savedProfile?`久坐 ${profile.workMinutes} 分钟提醒 · 休息 ${profile.restMinutes} 分钟 · ${skipped} 项跳过，提醒偏好使用标明的默认值。`:'回答几个问题，让测距和提醒使用你的设置；也可以跳过，直接使用。');
  const hasReference=['screenWidth','screenHeight','bookLength','bookWidth','referenceLength'].some(key=>profile[key]>0);
  setText('#setupAvailability',`坐姿检测与久坐计时可直接使用。${hasReference?'侧面测距已提供参照，进入后仍需三点标定。':'侧面测距还需补充一项实际参照长度。'}${profile.headWidth&&profile.cameraFov?'已提供头宽与相机参数，可选择正面粗估。':'正面测距可在现场填写实测距离并校准。'}`);
}

// Distance calibration deliberately stays within a single input session.
function setDistanceDefaults(){
  $('#distanceTarget').value=profile.task==='book'?'book':'screen';
  $('#distanceMethod').value=profile.task==='book'||profile.camera!=='screen'?'plane':'face';
  $('#referenceType').value=Core.preferredReference(profile,$('#distanceTarget').value);
  $('#baselineCm').value=profile.baselineDistance??'';
  $('#faceCalibrationSource').value='measured';
  updateDistanceUI();
}
function updateDistanceUI(){
  const screen=$('#distanceTarget').value==='screen';
  $('#distanceMethod option[value="face"]').disabled=!screen;
  if(!screen)$('#distanceMethod').value='plane';
  const front=$('#distanceMethod').value==='face';
  const dimensions=$('#faceCalibrationSource').value==='dimensions';
  $('#faceSetup').hidden=!front;$('#planeSetup').hidden=front;
  $('#baselineField').hidden=dimensions;$('#measuredCalibrationHelp').hidden=dimensions;$('#headCalibrationHelp').hidden=!dimensions;
  setText('#headCalibrationHelp',profile.headWidth&&profile.cameraFov?`头宽 ${profile.headWidth} 厘米 · 水平视场角 ${profile.cameraFov}°。保持正对镜头采集 2 秒。结果仅为粗估，头宽测量、镜头畸变和画面裁剪都可能带来误差；不确定参数时请改用实测校准。`:'此方式需要同时填写头宽和当前摄像头的水平视场角。你可以补充信息，或切换到实测距离校准；不会根据默认头宽猜测距离。');
  setText('#baselineProfileHint',dimensions?'':profile.baselineDistance?`已带入问卷中的 ${profile.baselineDistance} 厘米；请确认当前实际距离一致后再采集。`:'未填写或已跳过实测距离；可以现在测量后填写，也可以返回使用坐姿检测或久坐提醒。');
  $('#calibrateFace').disabled=!state.mode||(dimensions&&!(profile.headWidth&&profile.cameraFov));
  setText('#referenceValue',profile[$('#referenceType').value]?`${profile[$('#referenceType').value]} 厘米`:'尚未填写，请修改尺寸');
  setText('#distanceRange',`${screen?profile.screenMin:profile.bookMin}–${screen?profile.screenMax:profile.bookMax} 厘米`);
  setText('#resultNote',front?(dimensions?'使用填写的头宽、相机水平视场角与画面比例进行粗估，不是精确测距。相机、裁剪或变焦变化后需重新确认参数和采集。':'根据本次实测距离与人脸大小变化估算，作为屏幕距离参考。转头、俯仰或移动摄像头会影响结果。'):'仅是侧视画面内的平面距离估算。参照线、眼睛和目标不共面时会产生误差。');
}
for(const selector of ['#distanceTarget','#distanceMethod','#referenceType'])$(selector).addEventListener('change',()=>{
  stopInput();
  if(selector==='#distanceTarget'){
    const target=$('#distanceTarget').value;
    $('#referenceType').value=Core.preferredReference(profile,target);
  }
  updateDistanceUI();clearResult('等待校准','选择目标与测距方式，开启摄像头后按步骤完成校准。');
});
$('#faceCalibrationSource').addEventListener('change',()=>{resetCalibration();if(state.record)state.record.previousValid=false;updateDistanceUI();clearResult('等待重新校准','按照所选方式补充信息并采集画面。');});
function prepareCanvas(){if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){canvas.width=video.videoWidth;canvas.height=video.videoHeight;resetCalibration();}ctx.clearRect(0,0,canvas.width,canvas.height);}
function line(a,b,color='#9cb6ff'){ctx.strokeStyle=color;ctx.lineWidth=Math.max(2,canvas.width/300);ctx.beginPath();ctx.moveTo(a.x*canvas.width,a.y*canvas.height);ctx.lineTo(b.x*canvas.width,b.y*canvas.height);ctx.stroke();}
function dot(p,label=''){ctx.fillStyle='#fff3bd';ctx.beginPath();ctx.arc(p.x*canvas.width,p.y*canvas.height,6,0,Math.PI*2);ctx.fill();if(label){ctx.font=`${Math.max(15,canvas.width/40)}px sans-serif`;ctx.fillText(label,p.x*canvas.width+10,p.y*canvas.height-10);}}
function noDistance(time,title,message){state.smooth=[];resetContinuity();setText('#distanceResult','—');setText('#postureFinding',title);setText('#postureAdvice',message);recordSample({time,valid:false});}
function renderDistance(time){
  prepareCanvas();let cm=null;
  const front=$('#distanceMethod').value==='face';
  if(front){
    const mesh=state.face.detect(video).faceLandmarks?.[0];const measure=Core.faceMeasure(mesh,canvas.width,canvas.height);
    if(measure&&$('#showSkeleton').checked){line(mesh[33],mesh[263]);dot(measure.center);}
    if(state.collecting){
      const collection=state.collecting;
      if(performance.now()-collection.started>8000){state.collecting=null;setText('#calibrationStatus','采集不够稳定，请正对镜头后重新校准。');}
      else if(!measure){collection.samples=[];collection.validSince=null;}
      else{
        collection.samples.push(measure);if(collection.validSince==null)collection.validSince=performance.now();
        const elapsed=(performance.now()-collection.validSince)/1000;
        setText('#calibrationStatus',`保持正对镜头与当前距离，正在采集 ${Math.min(2,elapsed).toFixed(1)} / 2.0 秒`);
        if(elapsed>=2){
          state.calibration=collection.method==='dimensions'?Core.calibrateFaceFromWidth(collection.samples,profile.headWidth,profile.cameraFov):Core.calibrateFace(collection.samples,collection.cm);state.collecting=null;
          if(state.record)state.record.calibrationMethod=collection.method;
          setText('#calibrationStatus',state.calibration?(collection.method==='dimensions'?`已采集：起始粗估约 ${Math.round(state.calibration.cm)} 厘米。移动相机或变焦后请重新确认参数。`:`已校准：起始距离 ${collection.cm} 厘米。移动相机后请重新采集。`):'未完成校准：画面不稳定或参数不能得到有效范围，请检查信息后重试。');
        }
      }
    }
    if(!state.calibration){noDistance(time,'等待距离校准',$('#faceCalibrationSource').value==='dimensions'?'需要头宽与当前相机水平视场角，然后点击采集；也可改用实测距离校准。':'填入实测眼睛到摄像头距离，然后点击采集。');return;}
    cm=Core.screenDistance(measure,state.calibration);
    if(cm==null){noDistance(time,'暂时无法估算','请正对镜头、保持头部角度接近校准时，确保眼睛清晰可见。');return;}
  }else{
    const points=state.pose.detect(video).landmarks?.[0];
    const eyes=points?[2,5].map(i=>points[i]).filter(p=>p&&(p.visibility??0)>=.6):[];
    // In a side view use the more visible eye, not the hidden eye's prediction.
    const eye=eyes.sort((a,b)=>(b.visibility??0)-(a.visibility??0))[0];
    if($('#showSkeleton').checked){drawMarkers();if(eye&&state.markers.length===3){dot(eye,'眼睛');line(eye,state.markers[2],'#b3d7ba');}}
    if(state.markers.length!==3){noDistance(time,'等待侧面标定','点击标定按钮，依次选择参照线两端与阅读位置。');return;}
    cm=Core.planeDistance(eye,state.markers,profile[$('#referenceType').value],canvas.width,canvas.height);
    if(cm==null){noDistance(time,'暂时无法估算','请确保侧面眼睛可见；参照线需要足够长，且与目标位于同一平面。');return;}
  }
  state.smooth.push(cm);if(state.smooth.length>7)state.smooth.shift();
  const sorted=[...state.smooth].sort((a,b)=>a-b);cm=sorted[Math.floor(sorted.length/2)];
  const screen=$('#distanceTarget').value==='screen',min=screen?profile.screenMin:profile.bookMin,max=screen?profile.screenMax:profile.bookMax;
  const band=Core.distanceBand(cm,min,max),gap=Core.evidenceDelta(state.evidenceTime,time);
  if(state.candidate!==band||!gap){state.candidate=band;state.elapsed=0;}else state.elapsed+=gap;
  state.evidenceTime=time;
  setText('#distanceResult',`约 ${Math.round(cm)} 厘米`);setText('#distanceBasis',front?(state.calibration?.method==='dimensions'?'头宽 + 相机参数 · 粗估':'摄像头距离 · 屏幕参考'):'侧视平面估算');
  setText('#postureFinding',band==='within'?'在你的设定范围内':state.elapsed<2?'正在确认远近变化':band==='near'?'比你的设定更近':'比你的设定更远');
  setText('#postureAdvice',band==='within'?'保持舒适，也记得适时活动。':state.elapsed<2?'持续偏离 2 秒后显示提示。':band==='near'?'可以试着与目标拉开一点距离，或按实际需要修改参考范围。':'可以试着靠近一些，或按实际需要修改参考范围。');
  recordSample({time,valid:true,cm,band});
}
$('#calibrateFace').addEventListener('click',()=>{
  if(!state.mode||state.paused)return toast('请先开启并继续摄像头检测。');
  const method=$('#faceCalibrationSource').value,cm=Number($('#baselineCm').value);
  if(method==='measured'&&(!Number.isFinite(cm)||cm<15||cm>200)){$('#baselineCm').focus();setText('#calibrationStatus','请填写 15–200 厘米之间的实测距离。');return;}
  if(method==='dimensions'&&!(profile.headWidth&&profile.cameraFov))return toast('请补充头宽和水平视场角，或改用实测距离校准。');
  state.calibration=null;state.smooth=[];state.collecting={started:performance.now(),validSince:null,method,cm,samples:[]};if(state.record)state.record.previousValid=false;
  setText('#calibrationStatus',method==='dimensions'?'请保持正对镜头，开始采集头部宽度比例。':'请保持正对镜头与刚才测量的距离，开始采集。');
});
function drawMarkers(){state.markers.forEach((p,i)=>dot(p,String(i+1)));if(state.markers.length>=2)line(state.markers[0],state.markers[1],'#fff3bd');}
const markPrompts=['点击参照线的第一个端点','点击参照线的第二个端点','点击屏幕 / 书本上你正在阅读的位置'];
function drawMarking(){ctx.clearRect(0,0,canvas.width,canvas.height);drawMarkers();if(state.cursor)dot(state.cursor,'+');setText('#markHint',markPrompts[state.markers.length]+'（Esc 取消）');}
async function cancelMarking(){state.marking=false;state.markers=[];canvas.classList.remove('marking');canvas.hidden=!$('#showSkeleton').checked;$('#showSkeleton').disabled=false;$('#markHint').hidden=true;$('#pauseBtn').disabled=false;await video.play().catch(()=>{state.paused=true;$('#pauseBtn').textContent='继续检测';setText('#visionStatus','检测已暂停');});setText('#calibrationStatus','标定已取消，可以重新开始。');}
$('#markPlane').addEventListener('click',()=>{
  if(!state.mode||state.paused)return toast('请先开启并继续摄像头检测。');
  if(!profile[$('#referenceType').value]){setText('#calibrationStatus','请先在询问问题中补充选定的参照长度。');return;}
  state.markers=[];state.smooth=[];state.marking=true;state.cursor={x:.5,y:.5};state.collecting=null;
  if(state.record)state.record.previousValid=false;
  video.pause();canvas.hidden=false;canvas.classList.add('marking');$('#showSkeleton').disabled=true;$('#markHint').hidden=false;$('#pauseBtn').disabled=true;drawMarking();canvas.focus();
});
async function acceptMarker(point){
  if(!state.marking)return;state.markers.push(point);
  if(state.markers.length===2&&Math.hypot((point.x-state.markers[0].x)*canvas.width,(point.y-state.markers[0].y)*canvas.height)<Math.max(30,canvas.width*.04)){
    state.markers.pop();toast('参照线太短，请选取更清晰、更长的一段。');
  }
  if(state.markers.length<3){drawMarking();return;}
  state.marking=false;canvas.classList.remove('marking');canvas.hidden=!$('#showSkeleton').checked;$('#showSkeleton').disabled=false;$('#markHint').hidden=true;$('#pauseBtn').disabled=false;
  setText('#calibrationStatus','已完成 3 点标定。相机、参照线或目标移动后，请重新标定。');
  await video.play().catch(()=>{state.paused=true;setText('#visionStatus','请继续检测');$('#pauseBtn').textContent='继续检测';});
}
canvas.addEventListener('click',event=>{if(!state.marking)return;const rect=canvas.getBoundingClientRect();acceptMarker({x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height});});
canvas.addEventListener('keydown',event=>{
  if(!state.marking)return;
  if(event.key==='Escape'){event.preventDefault();cancelMarking();return;}
  if(event.key==='Enter'){event.preventDefault();acceptMarker({...state.cursor});return;}
  const delta={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]}[event.key];
  if(delta){event.preventDefault();state.cursor={x:Math.max(0,Math.min(1,state.cursor.x+delta[0])),y:Math.max(0,Math.min(1,state.cursor.y+delta[1]))};drawMarking();}
});

// The timer is independent of navigation and camera permission.
function applyTimer(result,persist=true){timer=result.timer;result.events.forEach(saveRecord);if(persist)write(KEYS.timer,timer);renderTimer();if(state.view==='analytics')renderAnalytics();if(state.view==='ranking')renderRanking();}
function tickTimer(){if(!timer)return;const previous=timer.phase;const result=Core.advanceTimer(timer);timer=result.timer;if(previous!==timer.phase||result.events.length){applyTimer(result);if(timer.phase==='due')toast('本轮坐姿计时已到，给自己一点活动时间。');}else renderTimer();}
function clockText(ms){const s=Math.max(0,Math.ceil(ms/1000));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;}
function renderTimer(){
  const phase=timer?.phase||'idle',names={idle:'尚未开始',work:'专注计时中',paused:'计时已暂停',due:'该休息一下了',rest:'休息计时中',complete:'本轮休息计时完成'};
  setText('#timerPhase',names[phase]);setText('#timerClock',clockText(timer?.remainingMs??Number($('#workMinutes').value||profile.workMinutes)*60000));
  const hints={idle:'确认已坐下后开始，按你的节奏安排休息。',work:'保持自然，随时可以暂停或结束本轮。',paused:'已暂停，不会把暂停时间计入本轮。',due:'这一轮时间到了。准备活动时，点击开始休息。',rest:'离开屏幕，活动一下身体。',complete:'已记录一次完成的休息计时。准备好后再开始下一轮。'};
  setText('#timerHint',hints[phase]);$('#startTimer').hidden=!['idle','complete'].includes(phase);$('#startTimer').textContent=phase==='complete'?'开始新一轮':'我已坐下，开始计时';
  $('#pauseTimer').hidden=!['work','rest','paused'].includes(phase);$('#pauseTimer').textContent=phase==='paused'?'继续计时':'暂停';$('#startRest').hidden=phase!=='due';$('#endTimer').hidden=phase==='idle';
  $('#workMinutes').disabled=!!timer&&phase!=='complete';$('#restMinutes').disabled=!!timer&&phase!=='complete';
  if(timer&&phase!=='complete'){$('#workMinutes').value=timer.workMs/60000;$('#restMinutes').value=timer.restMs/60000;}
  $('#timerBanner').hidden=!timer||(state.view==='sense'&&state.module==='sitting');$('#timerBanner').classList.toggle('due',phase==='due');
  if(timer)setText('#timerBannerText',`${names[phase]}${['work','rest','paused'].includes(phase)?' · '+clockText(timer.remainingMs):''}`);
}
$('#startTimer').addEventListener('click',()=>{
  const work=Number($('#workMinutes').value),rest=Number($('#restMinutes').value);
  if(!Number.isInteger(work)||work<1||work>120||!Number.isInteger(rest)||rest<1||rest>30){setText('#timerError','久坐请输入 1–120 的整数分钟，休息请输入 1–30 的整数分钟。');return;}
  setText('#timerError','');applyTimer({timer:Core.createTimer({...profile,workMinutes:work,restMinutes:rest},Date.now(),uid()),events:[]});
});
$('#pauseTimer').addEventListener('click',()=>applyTimer(timer?.phase==='paused'?{timer:Core.resumeTimer(timer),events:[]}:Core.pauseTimer(timer)));
$('#startRest').addEventListener('click',()=>applyTimer({timer:Core.restTimer(timer),events:[]}));
$('#endTimer').addEventListener('click',()=>{applyTimer(Core.finishTimer(timer));toast('本轮已结束，计时摘要已保存。');});
$('#workMinutes').addEventListener('input',renderTimer);
setInterval(tickTimer,1000);
window.addEventListener('storage',event=>{
  if(event.key===KEYS.timer){timer=read(KEYS.timer,null);renderTimer();}
  if(event.key===KEYS.records){const incoming=read(KEYS.records,[]);if(Array.isArray(incoming))records=incoming.filter(validRecord);if(state.view==='analytics')renderAnalytics();if(state.view==='ranking')renderRanking();}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickTimer();else write(KEYS.timer,timer);});

function filteredRecords(){
  const range=$('#analyticsRange').value;const today=Core.localDay(Date.now());const from=new Date();from.setDate(from.getDate()-6);const first=Core.localDay(from);
  return records.filter(r=>range==='all'||range==='today'&&r.day===today||range==='week'&&r.day>=first&&r.day<=today);
}
function renderAnalytics(){
  const selected=filteredRecords(),s=Core.summarize(selected);
  const screen=Core.summarize(selected.filter(r=>r.target==='screen')),book=Core.summarize(selected.filter(r=>r.target==='book'));
  const average=s=>s.distanceSeconds?`约 ${Math.round(s.distanceSum/s.distanceSeconds)} 厘米`:'—';
  const cards=[['坐姿有效观测',minutes(s.postureSeconds)],['躯干中性占比',s.postureSeconds?`${Math.round(s.neutralSeconds/s.postureSeconds*100)}%`:'—'],['屏幕平均估算距离',average(screen)],['书本平均平面距离',average(book)],['手动久坐计时',minutes(s.workSeconds)],['完成休息计时',`${s.breaks} 次`]];
  $('#analyticsCards').innerHTML=cards.map(([label,value])=>`<article class="panel stat-card"><span>${label}</span><strong>${value}</strong></article>`).join('');
  const days=[...new Set(selected.map(r=>r.day))].sort().slice(-7);
  const sums=days.map(day=>({day,live:selected.filter(r=>r.day===day&&r.source==='camera').reduce((s,r)=>s+r.seconds,0),file:selected.filter(r=>r.day===day&&r.source==='file').reduce((s,r)=>s+r.seconds,0)}));
  const max=Math.max(60,...sums.map(d=>d.live+d.file));
  $('#dailyChart').innerHTML=sums.length?sums.map(d=>`<div class="chart-row"><span>${d.day.slice(5)}</span><div class="bar-track"><i style="width:${d.live/max*100}%" title="摄像头 ${minutes(d.live)}"></i><b style="width:${d.file/max*100}%" title="导入视频 ${minutes(d.file)}"></b></div><small>${minutes(d.live+d.file)}${d.file?' · 含导入':''}</small></div>`).join(''):'<p class="empty-state">还没有记录。完成一次检测或计时后，在这里查看变化。</p>';
  const moduleNames={posture:'坐姿检测',distance:'距离检测',work:'久坐计时',break:'休息计时'},sourceNames={camera:'摄像头',file:'导入视频',timer:'手动计时'},targetNames={screen:'屏幕',book:'书本',other:'其他物体'};
  $('#sessionRecords').innerHTML=selected.length?`<div class="table-wrap"><table><thead><tr><th>时间</th><th>模块 / 目标</th><th>来源</th><th>有效时长</th></tr></thead><tbody>${[...selected].sort((a,b)=>b.endedAt-a.endedAt).slice(0,30).map(r=>`<tr><td>${escape(new Date(r.endedAt).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}))}</td><td>${moduleNames[r.module]}${r.target?' · '+(targetNames[r.target]||'其他'):''}</td><td>${sourceNames[r.source]}</td><td>${minutes(r.seconds)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty-state">当前时间范围内暂无记录。</p>';
  $('#exportRecords').disabled=!records.length;
  setText('#recordsStatus',`保留最近 2000 条摘要，当前共 ${records.length} 条。暂停、低置信度或无人体的画面不计入有效观测。`);
}
function renderRanking(){
  setText('#rankingRules',`当前目标 ${profile.dailyGoal} 分钟：摄像头有效观测最多 60 分；每次完成休息计时加 10 分，最多 40 分。每日上限 100 分。`);
  const rows=Core.dailyRanking(records,profile.dailyGoal);
  $('#rankingList').innerHTML=rows.length?`<div class="table-wrap"><table><thead><tr><th>名次</th><th>日期</th><th>有效观测</th><th>休息次数</th><th>进度分</th></tr></thead><tbody>${rows.slice(0,30).map((r,i)=>`<tr><td><span class="rank-badge">${i+1}</span></td><td>${r.day}${r.day===Core.localDay(Date.now())?' · 今天':''}</td><td>${minutes(r.liveSeconds)}</td><td>${r.breaks} 次</td><td><strong>${r.score}</strong> / 100</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty-state"><h2>从第一条记录开始</h2><p>完成摄像头检测或一次休息计时，就能看到你的每日进度。</p></div>';
}
$('#analyticsRange').addEventListener('change',renderAnalytics);
$('#exportRecords').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify({schema:'healthverse.sessions.v2',exportedAt:new Date().toISOString(),records},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=`HealthVerse-${Core.localDay(Date.now())}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
fillProfile();renderQuestionStep();setDistanceDefaults();tickTimer();showView(location.hash.slice(1));
