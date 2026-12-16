(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const appContext = document.querySelector('meta[name="app-context"]')?.content?.replace(/\/$/, '') || '';

  const labels = {sense:'视频分析',body:'动作反思纠正',analytics:'数据分析',ranking:'排行榜',mine:'设置'};

  const state = {
    view: 'sense',
    paused: false,
    selectedPlan: 'a',
    tourIndex: -1,
    experimentPhase: 'ready',
    appliedPlan: false,
    timerSeconds: 180,
    timerHandle: null,
    storyboardHandle: null,
    lastFocus: null,
    mediaStream: null,
    mediaObjectUrl: null,
    visionRaf: null,
    poseLandmarker: null,
    poseModelPromise: null,
    visionModulePromise: null,
    visionFilesetPromise: null,
    objectDetector: null,
    objectModelPromise: null,
    objectTracker: null,
    lastObjectInferenceAt: 0,
    objectDetections: [],
    latestLandmarks: null,
    spatialRelations: [],
    spatialRuntime: null,
    spatialRuntimePromise: null,
    temporalSnapshot: null,
    latestPosture: null,
    sessionStartedAt: null,
    experimentBaseline: null,
    experimentCandidateStart: null,
    experimentResult: null,
    sessionCorrections: [],
    federatedBackend: null,
    localProfile: null,
    visionMode: null,
    visionLabel: null,
    visionSessionToken: 0,
    lastVideoTime: -1,
    lastInferenceAt: 0,
    inferenceFrames: 0,
    inferenceWindowStarted: 0,
    postureModel: null,
    postureRuntime: null,
    postureModelPromise: null,
  };

  const crumb = $('#crumb');
  const mainContent = $('#mainContent');
  const toastNode = $('#toast');
  const modalBackdrop = $('#modalBackdrop');
  const modalBody = $('#modalBody');
  const modalClose = $('#modalClose');
  const startCameraBtn = $('#startCameraBtn');
  const videoFileInput = $('#videoFileInput');
  const stopSourceBtn = $('#stopSourceBtn');
  const visionVideo = $('#visionVideo');
  const visionCanvas = $('#visionCanvas');
  const liveVisionStage = $('#liveVisionStage');
  const scenePlaceholder = $('#scenePlaceholder');
  const sourceStatus = $('#sourceStatus');
  const archiveToggle = $('#archiveMotion');
  const sessionArchiveIds = new Set();
  let importBatch = null;

  function cancelBatch() {
    if (!importBatch) return;
    importBatch.abort();
    importBatch = null;
    $('#cancelReflectionImports').hidden = true;
    $('#importReview').disabled = false;
    $('#reflectionImportStatus').textContent = '补录已停止，已分析的部分可以回看。';
  }

  const POSTURE_LABELS = {
    TUP: '躯干中性', TLF: '躯干前倾', TLB: '躯干后倾', TLL: '躯干左倾', TLR: '躯干右倾',
    LAP: '双腿分开', LWA: '双腿宽开', LCS: '双腿合拢', LCR: '右腿交叉',
    LCL: '左腿交叉', LLR: '双腿偏右', LLL: '双腿偏左'
  };

  const PROFILE_STORAGE_KEY = 'healthverse.profile.v1' + (document.body.dataset.member || '');

  function emptyLocalProfile() {
    return {
      schema: 'healthverse.local-profile.v1',
      privacy: { saveExperiments: true, personalization: true, federatedOptIn: false },
      calibration: null,
      memories: [],
      experiments: [],
      updatedAt: null
    };
  }

  function loadLocalProfile() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) || 'null');
      if (parsed?.schema !== 'healthverse.local-profile.v1') return emptyLocalProfile();
      return {
        ...emptyLocalProfile(), ...parsed,
        privacy: { ...emptyLocalProfile().privacy, ...(parsed.privacy || {}) },
        memories: Array.isArray(parsed.memories) ? parsed.memories : [],
        experiments: Array.isArray(parsed.experiments) ? parsed.experiments : []
      };
    } catch (error) {
      return emptyLocalProfile();
    }
  }

  function persistLocalProfile() {
    if (!state.localProfile) return;
    state.localProfile.updatedAt = new Date().toISOString();
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(state.localProfile));
    renderMemories();
  }

  function addConfirmedMemory(title, source, detail) {
    if (!state.localProfile?.privacy.personalization) return;
    const id = `memory-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    state.localProfile.memories.push({ id, title, source, detail, enabled: true, createdAt: new Date().toISOString() });
    persistLocalProfile();
  }

  function renderMemories() {
    const container = $('#memoryItems');
    if (!container || !state.localProfile) return;
    const memories = state.localProfile.memories;
    updateVisionMetric('#memoryCount', `已保存 ${memories.length} 条偏好`);
    const legacy=$('#legacyExperiments');
    if ($('#savedPreferences')) $('#savedPreferences').hidden = !memories.length && !state.localProfile.experiments.length;
    if(legacy)legacy.replaceChildren(...state.localProfile.experiments.map(item=>{
      const p=document.createElement('p');p.textContent='旧版体验记录 · '+(item.startedAt||item.createdAt||'日期未记录')+' · '+(Number.isFinite(item.comfort)?'舒适度 '+item.comfort+'/10':'未填写感受');return p;
    }));

    renderPersonalModelSummary();
    if (!memories.length) {
      container.innerHTML = '<p class="empty-memory">尚无经用户确认的个人记忆。</p>';
      return;
    }
    container.innerHTML = memories.map((memory) => `
      <div class="memory-item" data-memory-id="${escapeHtml(memory.id)}">
        <div><b>${escapeHtml(memory.title)}</b><small>${escapeHtml(memory.source)} · ${memory.enabled ? '已启用' : '已停用'}</small></div>
        <button class="toggle ${memory.enabled ? 'on' : ''}" data-memory-toggle="${escapeHtml(memory.id)}" type="button" aria-label="${memory.enabled ? '停用' : '启用'}该记忆"><i></i></button>
        <button class="delete-memory" data-memory-delete="${escapeHtml(memory.id)}" type="button">删除</button>
      </div>`).join('');
  }

  function renderPersonalModelSummary() {
    if (!state.localProfile) return;
    const calibration = state.localProfile.calibration;
    const enabledMemories = state.localProfile.memories.filter((memory) => memory.enabled).length;
    const latestExperiment = state.localProfile.experiments.at?.(-1)
      || state.localProfile.experiments[state.localProfile.experiments.length - 1];
    updateVisionMetric('#profileGraphCalibration', calibration ? `${calibration.sampleCount} 次校准` : '尚未校准');
    updateVisionMetric('#profileGraphTask', state.sessionStartedAt ? '当前视觉会话' : '尚未确认');
    updateVisionMetric('#profileGraphEnvironment', state.objectDetections.length ? `${state.objectDetections.length} 个物体` : '等待输入');
    updateVisionMetric('#profileGraphMemories', `${enabledMemories} 条启用`);
    updateVisionMetric('#profileGraphExperiment', latestExperiment?.evidenceStatus === 'qualified'
      ? `舒适度 ${latestExperiment.comfort}/10`
      : (latestExperiment ? '证据不足记录' : '尚无记录'));
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    })[character]);
  }

  let toastTimeout;
  function toast(message, duration = 2600) {
    if (!toastNode) return;
    window.clearTimeout(toastTimeout);
    toastNode.textContent = message;
    toastNode.classList.add('show');
    toastTimeout = window.setTimeout(() => toastNode.classList.remove('show'), duration);
  }

  function setSourceStatus(text, mode = 'idle') {
    if (!sourceStatus) return;
    sourceStatus.textContent = text;
    sourceStatus.title = text;
    sourceStatus.dataset.state = mode;
    $('#launchStatus').textContent = mode==='idle'?'':text;
  }

  function updateVisionMetric(id, text) {
    const node = $(id);
    if (node) node.textContent = text;
  }

  function updateAgentStatus(summary, detail) {
    updateVisionMetric('#agentStatusSummary', summary);
    updateVisionMetric('#agentStatusDetail', detail);
  }

  async function ensureVisionRuntime() {
    try {
      if (!state.visionModulePromise) {
        state.visionModulePromise = import(`${appContext}/assets/vendor/vision/vision_bundle.mjs`);
      }
      const visionModule = await state.visionModulePromise;
      if (!state.visionFilesetPromise) {
        state.visionFilesetPromise = visionModule.FilesetResolver.forVisionTasks(
          `${appContext}/assets/vendor/vision/wasm`
        );
      }
      return { visionModule, vision: await state.visionFilesetPromise };
    } catch (error) {
      state.visionModulePromise = null;
      state.visionFilesetPromise = null;
      throw error;
    }
  }

  async function ensureSpatialRuntime() {
    if (state.spatialRuntime) return state.spatialRuntime;
    if (!state.spatialRuntimePromise) {
      const runtimeUrl = appContext ? `${appContext}/assets/js/spatial-inference.mjs?v=instances2` : './spatial-inference.mjs?v=reference3';
      state.spatialRuntimePromise = import(runtimeUrl).then((runtime) => {
        state.spatialRuntime = runtime;
        state.objectTracker = new runtime.ObjectEvidenceTracker({ minimumHits: 2, ttlMs: 1800 });
        return runtime;
      });
    }
    return state.spatialRuntimePromise;
  }

  async function ensurePoseLandmarker() {
    if (state.poseLandmarker) return state.poseLandmarker;
    if (state.poseModelPromise) return state.poseModelPromise;
    state.poseModelPromise = (async () => {
      const { visionModule, vision } = await ensureVisionRuntime();
      const poseInput = await import(`${appContext}/assets/js/reflection-pose-input.mjs?v=scene1`);
      state.selectPerson = poseInput.selectPerson;
      const landmarker = await visionModule.PoseLandmarker.createFromOptions(vision, {
        baseOptions: {modelAssetPath: `${appContext}/assets/models/mediapipe/pose_landmarker_full.task`},
        runningMode: 'IMAGE',
        numPoses: 1,
        minPoseDetectionConfidence: .30,
        minPosePresenceConfidence: .45
      });
      const subject=poseInput.createSubjectPose(landmarker);
      let face=null;
      try {
        const {createFaceObserver}=await import(`${appContext}/assets/js/reflection-face-input.mjs`);
        const detector=await visionModule.FaceLandmarker.createFromOptions(vision,{
          baseOptions:{modelAssetPath:`${appContext}/assets/models/mediapipe/face_landmarker.task`},
          runningMode:'IMAGE',numFaces:1,minFaceDetectionConfidence:.55,minFacePresenceConfidence:.60
        });
        face=createFaceObserver(detector);
      } catch(error){console.warn('HealthVerse face model unavailable.',error);}
      state.poseLandmarker={
        detect(video,box,live){
          const camera=live&&state.visionMode==='camera';
          const scene=$('#hvScene')?.value||'auto';
          const out=subject.detect(video,box,live,camera,scene);
          if(camera)out.coverage=poseInput.cameraCoverage(out.landmarks[0],video.videoWidth/video.videoHeight,scene);
          out.faceObservation=face?.observe(video,box,out.landmarks[0]) ??
            {model:'MediaPipe Face Landmarker',head:null,gaze:null,reason:'人脸模型未就绪'};
          return out;
        },
        close(){subject.close();face?.close();}
      };
      return state.poseLandmarker;
    })();
    try {
      return await state.poseModelPromise;
    } catch (error) {
      state.poseModelPromise = null;
      throw error;
    }
  }

  async function ensureObjectDetector() {
    if (state.objectDetector) return state.objectDetector;
    if (state.objectModelPromise) return state.objectModelPromise;
    state.objectModelPromise = (async () => {
      const { visionModule, vision } = await ensureVisionRuntime();
      const options = {
        baseOptions: {
          modelAssetPath: `${appContext}/assets/models/mediapipe/efficientdet_lite0.tflite`
        },
        runningMode: 'VIDEO',
        maxResults: 24,
        scoreThreshold: 0.18,
        categoryAllowlist: [
          'person','tv', 'laptop', 'chair', 'dining table', 'keyboard', 'mouse', 'cup', 'bottle', 'book', 'cell phone',
          'remote', 'backpack', 'handbag', 'couch', 'bed', 'clock', 'potted plant'
        ]
      };
      state.objectDetector = await visionModule.ObjectDetector.createFromOptions(vision, options);
      return state.objectDetector;
    })();
    try {
      return await state.objectModelPromise;
    } catch (error) {
      state.objectModelPromise = null;
      throw error;
    }
  }

  async function ensurePostureClassifier() {
    if (state.postureModel && state.postureRuntime) return state.postureModel;
    if (state.postureModelPromise) return state.postureModelPromise;
    const runtimeUrl = appContext ? `${appContext}/assets/js/posture-inference.mjs` : './posture-inference.mjs?v=reference3';
    const modelUrl = `${appContext}/assets/models/posture-classifiers-v1.json`;
    state.postureModelPromise = Promise.all([
      import(runtimeUrl),
      fetch(modelUrl).then((response) => {
        if (!response.ok) throw new Error(`model HTTP ${response.status}`);
        return response.json();
      })
    ]).then(([runtime, artifact]) => {
      state.postureRuntime = runtime;
      state.postureModel = artifact;
      updateVisionMetric('#modelEvidence', `真实模型 ${artifact.version} · 已加载`);
      return artifact;
    }).catch((error) => {
      state.postureModelPromise = null;
      updateVisionMetric('#modelEvidence', '真实姿态模型 · 加载失败');
      throw error;
    });
    return state.postureModelPromise;
  }

  function resetPostureInference() {
    updateVisionMetric('#confidenceText', '—');
    const bar = $('#confidenceBar');
    if (bar) bar.style.width = '0%';
    state.latestPosture = null;
  }

  function formatDuration(milliseconds) {
    const seconds = Math.max(0, Math.round((milliseconds || 0) / 1000));
    if (seconds < 60) return `${seconds}秒`;
    return `${Math.floor(seconds / 60)}分${String(seconds % 60).padStart(2, '0')}秒`;
  }

  window.addEventListener('hv-coach-evidence', e => { state.temporalSnapshot = e.detail; });

  function rawPrivacyBoxes(result,video){
    return (result?.detections||[]).filter(d=>['person','tv','laptop','cell phone'].includes(d.categories?.[0]?.categoryName))
      .map(d=>({x:d.boundingBox.originX/video.videoWidth,y:d.boundingBox.originY/video.videoHeight,
        width:d.boundingBox.width/video.videoWidth,height:d.boundingBox.height/video.videoHeight}));
  }
  function recordObservation(landmarks, posture) {
    window.dispatchEvent(new CustomEvent('hv-coach-sample', {detail: {
      source: state.visionMode, time: visionVideo.currentTime, posture, points: landmarks, objects: state.objectDetections, person: !!state.personBox, stamp: state.lastInferenceAt
    }}));
    if (archiveToggle.checked) {
      captureLive(landmarks, posture);
      return;
    }
    window.dispatchEvent(new CustomEvent('hv-summary-sample', {detail: {
      source: state.visionMode, time: visionVideo.currentTime, posture
    }}));
  }
  function captureLive(landmarks,posture){
    const ref=window.ReflectionStore.capture(visionVideo,landmarks,posture,state.objectDetections,state.scenePrivacyBoxes||[],state.poseEvidence);
    void window.ReflectionLocalDetector.observe(visionVideo,ref,undefined,false,state.scenePrivacyBoxes||[]);
  }
  function applyPostureInference(landmarks,coverage,shoulderAngle) {
    if(coverage==='head'||coverage==='partial'){
      const head=coverage==='head';
      const left=landmarks[11],right=landmarks[12];
      if(head&&Math.abs(left.z-right.z)>Math.hypot(left.x-right.x,(left.y-right.y)*visionVideo.videoHeight/visionVideo.videoWidth))shoulderAngle=null;
      state.latestPosture={coverage,shoulderAngle,at:Date.now(),sourceTime:visionVideo.currentTime};
      updateVisionMetric('#confidenceText','—');
      $('#confidenceBar').style.width='0%';
      updateVisionMetric('#modelEvidence',head?'根据头部和双肩观察变化，不判断腰背和下肢。':
        $('#hvScene')?.value==='wide'?'全景检测需要看清双肩和髋部。':'请让脸和双肩同时入镜。');
      return;
    }
    if (!state.postureModel || !state.postureRuntime) return;
    const prediction = state.postureRuntime.classifyPose(state.postureModel, landmarks);
    const upper = prediction.upper;
    const lower = coverage==='trunk'?null:prediction.lower;
    state.latestPosture = { upper, lower, confidenceThreshold: prediction.confidenceThreshold, at: Date.now(), sourceTime: visionVideo.currentTime };
    const confidence = Math.round(upper.confidence * 100);
    updateVisionMetric('#confidenceText', `${confidence}%`);
    const bar = $('#confidenceBar');
    if (bar) bar.style.width = `${confidence}%`;
    updateVisionMetric('#modelEvidence', `${POSTURE_LABELS[upper.label] || upper.label} ${confidence}%`+(lower?' · 下身：'+(POSTURE_LABELS[lower.label] || lower.label):''));

  }

  function updateSpatialEvidence() {
    if (!state.spatialRuntime) return;
    if(state.visionMode==='camera'&&['head','partial'].includes(state.latestPosture?.coverage)){
      state.spatialRelations=[];
      const head=state.latestPosture.coverage==='head';
      updateVisionMetric('#objectMetric',head?'头肩观测无需拍到桌面或屏幕':'等待人物入镜');
      updateVisionMetric('#relationMetric','不推断座椅或桌面支撑');
      updateVisionMetric('#spatialSummary',head?'头肩观测':'取景不完整');
      updateVisionMetric('#spatialSummaryDetail',head?'根据实际入镜部位分析，不推断下半身位置。':'请按拍摄准备调整机位。');
      return;
    }
    const objectsCopy = state.objectDetections;
    updateVisionMetric('#objectMetric', objectsCopy.length
      ? `物体 ${objectsCopy.length}：${state.spatialRuntime.summarizeObjects(objectsCopy)}`
      : '支持的工作区物体 0');
    state.spatialRelations = state.latestLandmarks
      ? state.spatialRuntime.inferSpatialRelations(state.latestLandmarks, objectsCopy)
      : [];
    if(state.latestLandmarks){
      const l=state.latestLandmarks[11],r=state.latestLandmarks[12];
      if(l&&r&&Math.abs(l.z-r.z)>Math.abs(l.x-r.x)){
        // Horizontal separation in a side view is expected, not lateral misalignment.
        state.spatialRelations=state.spatialRelations.filter(item=>!['screen_off_center','table_work_area_off_center'].includes(item.type));
      }
    }
    const review = state.spatialRelations.find((item) => item.severity === 'review');
    const relation = review || state.spatialRelations[0];
    updateVisionMetric('#relationMetric', relation ? relation.label : '等待人–物关系');
    updateVisionMetric('#spatialSummary', relation ? relation.label : '尚未建立关系');
    updateVisionMetric('#spatialSummaryDetail', relation
      ? `${relation.evidence}；置信度 ${Math.round(relation.confidence * 100)}%`
      : '需要同时看到人体和支持的工作区物体');
    renderPersonalModelSummary();
  }

  function setLiveStage(active) {
    if (liveVisionStage) liveVisionStage.hidden = !active;
    $('[data-screen="sense"]').classList.toggle('is-monitoring',active);
    $('#senseTitle + p').textContent=active?'根据画面查看姿态与环境建议。':'选择一种方式开始。保存后，可在「动作反思纠正」中回看关键时刻。';
    if (scenePlaceholder) scenePlaceholder.hidden = active;
    $('#scene')?.classList.toggle('has-live-input', active);
    if (stopSourceBtn) stopSourceBtn.disabled = !active;
    if (startCameraBtn) startCameraBtn.setAttribute('aria-pressed', String(active && state.visionMode === 'camera'));
    const objectOverlay = $('[data-overlay="objects"]');
    if (objectOverlay) {
      objectOverlay.disabled = false;
      objectOverlay.title = active ? '显示或隐藏 EfficientDet 真实检测框' : '';
    }
  }

  function resetVisionMetrics() {
    updateVisionMetric('#poseMetric', '等待人体');
    updateVisionMetric('#neckMetric', '头颈偏移 —');
    updateVisionMetric('#shoulderMetric', '肩线角度 —');
    updateVisionMetric('#visionPoseMetric', '姿态关键点 —');
    updateVisionMetric('#visionFpsMetric', '分析帧率 —');
    updateVisionMetric('#objectMetric', '工作区物体 —');
    updateVisionMetric('#relationMetric', '等待人–物关系');
    updateVisionMetric('#temporalMetric', '时序事件等待中');
  }

  const denseRecordButton = $('#denseCameraRecord');
  let denseRecorder;
  denseRecordButton?.addEventListener('click', () => {
    if (denseRecorder?.state === 'recording') {
      denseRecorder.stop();
      return;
    }
    if (state.visionMode !== 'camera' || !state.mediaStream?.active) return;
    try {
      const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/mp4'].find(type=>MediaRecorder.isTypeSupported(type));
      const videoOnly = new MediaStream(state.mediaStream.getVideoTracks());
      const recorder = new MediaRecorder(videoOnly, mimeType ? {mimeType} : {});
      const chunks = [];
      denseRecorder = recorder;
      recorder.ondataavailable = e => { if(e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        denseRecorder = null;
        denseRecordButton.setAttribute('aria-pressed','false');
        denseRecordButton.textContent = '录制空间片段';
        if(!chunks.length) { toast('这次录制没有可用的视频帧。'); return; }
        const type = recorder.mimeType || chunks[0].type;
        const ext = type.includes('mp4') ? '.mp4' : '.webm';
        const file = new File(chunks, '摄像头空间片段'+ext, {type});
        window.dispatchEvent(new CustomEvent('dense-video-selected',{detail:{file}}));
      };
      recorder.start(1000);
      denseRecordButton.setAttribute('aria-pressed','true');
      denseRecordButton.textContent='结束录制并逐帧重建';
    } catch { toast('浏览器未能开始录制，可导入视频进行逐帧重建。'); }
  });

  function stopVisionInput({ announce = true } = {}) {
    if(denseRecorder?.state === 'recording') denseRecorder.stop();
    if(denseRecordButton) denseRecordButton.hidden = true;
    cancelBatch();
    state.visionSessionToken += 1;
    window.dispatchEvent(new CustomEvent('hv-vision-state',{detail:{stopped:true}}));
    endReflection();
    if (state.visionRaf) cancelVision();
    state.visionRaf = null;
    if (visionVideo) {
      visionVideo.pause();
      visionVideo.srcObject = null;
      visionVideo.removeAttribute('src');
      visionVideo.controls = false;
      visionVideo.load();
    }
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach((track) => track.stop());
      state.mediaStream = null;
    }
    if (state.mediaObjectUrl) {
      URL.revokeObjectURL(state.mediaObjectUrl);
      state.mediaObjectUrl = null;
    }
    if (visionCanvas) {
      const context = visionCanvas.getContext('2d');
      context?.clearRect(0, 0, visionCanvas.width, visionCanvas.height);
    }
    state.visionMode = null;state.reviewFile=null;
    state.visionLabel = null;
    state.paused = false;
    state.lastVideoTime = -1;
    state.inferenceFrames = 0;
    state.lastObjectInferenceAt = 0;
    state.objectDetections = [];
    state.objectTracker?.reset();
    state.latestLandmarks = null;
    state.spatialRelations = [];
    resetPostureInference();
    setLiveStage(false);
    resetVisionMetrics();
    updateVisionMetric('#visionSourceMetric', '尚未启用视觉输入');
    updateVisionMetric('#visionSummary', '等待连接');
    updateVisionMetric('#visionSummaryDetail', '启用摄像头或导入视频后开始本地分析');
    updateVisionMetric('#modelEvidence', state.postureModel ? `真实模型 ${state.postureModel.version} · 等待视觉输入` : '真实姿态模型 · 等待视觉输入');
    setSourceStatus('等待真实输入 · 本地处理', 'idle');
    $('#scene')?.classList.remove('paused');
    $('.status-pill.live')?.classList.remove('paused');
    if (pauseBtn) {
      pauseBtn.textContent = '暂停分析';
      pauseBtn.setAttribute('aria-pressed', 'false');
      pauseBtn.disabled = true;
    }
    updateVisionMetric('#visionStatusPill', '等待视觉输入');
    updateVisionMetric('#taskDuration', '当前会话：等待真实输入');
    updateAgentStatus('等待证据', '尚未形成建议');
    state.sessionStartedAt = null;
    renderPersonalModelSummary();
    if (videoFileInput) videoFileInput.value = '';
    if (announce) toast('视觉输入已停止，摄像头轨道与视频缓存已释放。');
  }

  function landmarkVisible(landmark) {
    return landmark && (landmark.visibility == null || landmark.visibility > 0.35)
      && landmark.x>=0 && landmark.x<=1 && landmark.y>=0 && landmark.y<=1;
  }

  function midpoint(first, second) {
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
  }

  function renderPose(result) {
    if (!visionCanvas || !visionVideo) return;
    const width = visionVideo.videoWidth || 1280;
    const height = visionVideo.videoHeight || 720;
    state.poseEvidence={personBox:result?.personBox||null,worldLandmarks:result?.worldLandmarks?.[0]||[],
      faceObservation:result?.faceObservation};
    const landmarks = result?.landmarks?.[0];
    window.dispatchEvent(new CustomEvent('hv-live-observation',{detail:{points:landmarks||[],mode:state.visionMode,session:state.visionSessionToken,time:visionVideo.currentTime,stamp:performance.now()}}));
    if (!landmarks) {
      state.latestLandmarks = null;
      state.latestPosture=null;
      updateVisionMetric('#neckMetric','头颈偏移 —');
      updateVisionMetric('#shoulderMetric','肩线角度 —');
      updateVisionMetric('#confidenceText','—');
      updateVisionMetric('#modelEvidence','等待有效姿态');
      $('#confidenceBar').style.width='0%';
      recordObservation([], null);
      updateVisionMetric('#poseMetric', '画面中未检测到人体');
      updateVisionMetric('#visionPoseMetric', '姿态关键点 0');
      updateSpatialEvidence();
      return;
    }
    state.latestLandmarks = landmarks;

    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];
    const leftEar = landmarks[7];
    const rightEar = landmarks[8];
    const nose = landmarks[0];
    let neckAngle = null;
    let shoulderAngle = null;
    if (landmarkVisible(leftShoulder) && landmarkVisible(rightShoulder)) {
      const shoulders = midpoint(leftShoulder, rightShoulder);
      const head = landmarkVisible(leftEar) && landmarkVisible(rightEar) ? midpoint(leftEar, rightEar) : nose;
      if (landmarkVisible(head)) {
        const dx = Math.abs(head.x - shoulders.x);
        const dy = Math.max(0.001, Math.abs(shoulders.y - head.y));
        neckAngle = Math.round(Math.atan2(dx * width, dy * height) * 180 / Math.PI);
      }
      shoulderAngle = Math.round(Math.abs(Math.atan2((rightShoulder.y - leftShoulder.y)*height, Math.abs(rightShoulder.x - leftShoulder.x)*width) * 180 / Math.PI));
    }
    const count=landmarks.filter(landmarkVisible).length;
    updateVisionMetric('#poseMetric', '画面内可见 '+count+' 个姿态关键点');
    updateVisionMetric('#visionPoseMetric', result.coverage==='head'?'头肩观测':'姿态关键点 '+count);
    updateVisionMetric('#visionSummaryDetail', 'MediaPipe 已从当前真实画面检测到人体姿态');
    updateVisionMetric('#neckMetric', neckAngle == null ? '头颈偏移 —' : `头颈偏移 ${neckAngle}°`);
    updateVisionMetric('#shoulderMetric', shoulderAngle == null ? '肩线角度 —' : `肩线角度 ${shoulderAngle}°`);
    applyPostureInference(landmarks,result.coverage,shoulderAngle);
    const recent = Date.now() - (state.latestPosture?.at || 0) < 320 ? state.latestPosture : null;
    recordObservation(landmarks, recent);
    updateSpatialEvidence();
  }

  // Hidden desktop windows stop receiving animation frames. Keep a single
  // low-frequency camera loop alive until pause or stop, never start a camera here.
  let visionTimer=false;
  function cancelVision(){
    if(visionTimer)clearTimeout(state.visionRaf);
    else cancelAnimationFrame(state.visionRaf);
  }
  function scheduleVision(){
    visionTimer=!!window.healthVerseDesktop&&state.visionMode==='camera'&&document.hidden;
    return visionTimer?setTimeout(()=>visionLoop(performance.now()),180):requestAnimationFrame(visionLoop);
  }
  document.addEventListener('visibilitychange',()=>{
    if(window.healthVerseDesktop&&state.visionMode==='camera'&&state.visionRaf){
      cancelVision();state.visionRaf=scheduleVision();
    }
  });
  function visionLoop(timestamp) {
    if (!visionVideo || !state.visionMode) return;
    if (!state.paused && !visionVideo.seeking && !visionVideo.ended && visionVideo.readyState >= 2 && visionVideo.currentTime !== state.lastVideoTime && timestamp - state.lastInferenceAt >= 66) {
      state.lastVideoTime = visionVideo.currentTime;
      state.lastInferenceAt = timestamp;
      if (!state.inferenceWindowStarted) state.inferenceWindowStarted = timestamp;
      if (state.objectDetector && timestamp - state.lastObjectInferenceAt >= 500) {
        state.lastObjectInferenceAt = timestamp;
        try {
          const rawObjects = state.objectDetector.detectForVideo(visionVideo, performance.now());
          state.personBox=state.selectPerson?.(rawObjects,visionVideo,state.personBox);
          state.scenePrivacyBoxes=rawPrivacyBoxes(rawObjects,visionVideo);
          const normalizedObjects = state.spatialRuntime
            ? state.spatialRuntime.normalizeDetections(rawObjects, visionVideo.videoWidth, visionVideo.videoHeight, 0.18)
            : [];
          state.objectDetections = state.objectTracker
            ? state.objectTracker.update(normalizedObjects, timestamp)
            : normalizedObjects;
          updateSpatialEvidence();
        } catch (error) {
          console.warn('HealthVerse object inference failed for the current frame.', error);
        }
      }
      if (state.poseLandmarker) {
        try {
          renderPose(state.poseLandmarker.detect(visionVideo, state.personBox, true));
          state.inferenceFrames += 1;
          const elapsed = timestamp - state.inferenceWindowStarted;
          if (elapsed >= 1000) {
            updateVisionMetric('#visionFpsMetric', `分析帧率 ${Math.round(state.inferenceFrames * 1000 / elapsed)} fps`);
            state.inferenceFrames = 0;
            state.inferenceWindowStarted = timestamp;
          }
        } catch (error) {
          console.warn('Pose observation unavailable',error);
          renderPose(null);
          setSourceStatus('画面播放中 · 姿态分析暂不可用', 'warning');
        }
      }
    }
    state.visionRaf = scheduleVision();
  }

  async function sourceDigest(file){
    const {identifyWorkspace}=await import(`${appContext}/assets/js/reflection-source-gaps.mjs`);
    return identifyWorkspace(file);
  }
  let reflectionRecorder=null;
  function endReflection(){
    if(reflectionRecorder && reflectionRecorder.state!=='inactive')reflectionRecorder.stop();
    reflectionRecorder=null;
    window.ReflectionStore.end();
  }
  function beginReflection(){
    const id=window.ReflectionStore.begin(state.visionLabel,state.visionSourceDigest,state.visionMode==='file'?state.reviewFile:null);
    sessionArchiveIds.add(id);
    if(state.visionMode!=='camera' || !state.mediaStream || !window.MediaRecorder)return;
    const chunks=[],offset=visionVideo.currentTime;
    try{
      const videoOnly=new MediaStream(state.mediaStream.getVideoTracks());
      const recorder=new MediaRecorder(videoOnly);reflectionRecorder=recorder;
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onstop=async()=>{
        if(!chunks.length)return;
        try{await window.ReflectionStore.saveMedia(id,new Blob(chunks,{type:recorder.mimeType}),offset);}
        catch{toast('摄像头原片未能保存到本机。');}
      };
      recorder.start(1000);
    }catch{toast('当前浏览器无法录制摄像头原片，仅保存动作记录。');}
  }
  function beginVision(mode, label, digest=null, file=null) {
    state.reviewFile=file;
    state.visionSourceDigest=digest;
    state.scenePrivacyBoxes=[];
    state.personBox=undefined;
    state.poseEvidence={};
    const sessionToken = ++state.visionSessionToken;
    state.visionMode = mode;
    if(denseRecordButton) denseRecordButton.hidden=mode !== 'camera' || !window.MediaRecorder;
    state.visionLabel = label;
    sessionArchiveIds.clear();
    window.dispatchEvent(new Event('hv-summary-start'));
    if (archiveToggle.checked) beginReflection();
    state.paused = false;
    state.lastVideoTime = -1;
    state.inferenceFrames = 0;
    state.inferenceWindowStarted = performance.now();
    state.sessionStartedAt = Date.now();
    state.lastObjectInferenceAt = 0;
    state.objectDetections = [];
    state.spatialRelations = [];
    setLiveStage(true);
    updateVisionMetric('#visionSourceMetric', label);
    updateVisionMetric('#visionSummary', mode === 'camera' ? '摄像头在线' : '视频已导入');
    updateVisionMetric('#visionSummaryDetail', '视频在本机分析');
    setSourceStatus(`${label} · 正在加载姿态模型`, 'loading');
    if (pauseBtn) {
      pauseBtn.textContent = '暂停分析';
      pauseBtn.setAttribute('aria-pressed', 'false');
      pauseBtn.disabled = false;
    }
    updateVisionMetric('#visionStatusPill', mode === 'camera' ? '摄像头在线' : '视频分析中');
    updateAgentStatus('分析中', '正在收集姿态、物体关系与持续时间');
    renderPersonalModelSummary();
    if (state.visionRaf) cancelVision();
    state.visionRaf = scheduleVision();
    ensurePoseLandmarker().then(() => {
      if (state.visionSessionToken !== sessionToken) return;
      setSourceStatus(`${label} · MediaPipe 本地分析中`, 'live');
      toast('真实视觉输入已启用，姿态关键点仅在本机浏览器中处理。', 3600);
    }).catch(() => {
      if (state.visionSessionToken !== sessionToken) return;
      setSourceStatus(`${label} · 视频正常播放，姿态模型加载失败`, 'warning');
      toast('视频输入已启用；姿态模型暂不可用，原始画面仍不会上传。', 3600);
    });
    ensurePostureClassifier().catch(() => {
      toast('MediaPipe 仍可工作，但训练后的姿态分类器没有加载成功。', 3600);
    });
    ensureSpatialRuntime().then(() => ensureObjectDetector()).then(() => {
      if (state.visionSessionToken !== sessionToken) return;
      updateVisionMetric('#objectMetric', 'EfficientDet 已加载，等待物体');
      toast('已启用本机物体识别。', 3600);
    }).catch(() => {
      if (state.visionSessionToken !== sessionToken) return;
      updateVisionMetric('#objectMetric', '物体模型加载失败');
      toast('姿态分析仍可使用，物体检测模型暂未加载。', 3600);
    });
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia || !visionVideo) {
      toast('当前浏览器不支持摄像头访问，请改用“导入视频”。', 3600);
      return;
    }
    stopVisionInput({ announce: false });
    const cameraToken = state.visionSessionToken;
    setSourceStatus('正在请求摄像头权限…', 'loading');
    if (startCameraBtn) startCameraBtn.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { ...(document.getElementById('hvDevice')?.value ? {deviceId:{exact:document.getElementById('hvDevice').value}} : {facingMode:'user'}), width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      if (cameraToken !== state.visionSessionToken) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      state.mediaStream = stream;
      visionVideo.controls = false;
      visionVideo.srcObject = stream;
      await visionVideo.play();
      if (cameraToken !== state.visionSessionToken) return;
      beginVision('camera', '摄像头实时画面');
    } catch (error) {
      if (cameraToken !== state.visionSessionToken) return;
      setSourceStatus('摄像头未启用 · 可导入视频', 'warning');
      toast(error?.name === 'NotAllowedError' ? '未获得摄像头权限，你仍可导入本地视频。' : '摄像头启动失败，请检查设备或改用视频文件。', 3800);
    } finally {
      if (startCameraBtn) startCameraBtn.disabled = false;
    }
  }

  async function importVideo(file, label) {
    if (!file || !visionVideo) return;
    const supportedExtension = /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name || '');
    if (!file.type.startsWith('video/') && !supportedExtension) {
      toast('请选择浏览器支持的视频文件。');
      return;
    }
    stopVisionInput({ announce: false });
    const importToken = state.visionSessionToken;
    setSourceStatus('正在读取视频…','loading');
    label = label || `本地视频 · ${file.name}`;
    state.mediaObjectUrl = URL.createObjectURL(file);
    visionVideo.controls = true;
    try {
      const loaded = new Promise((resolve, reject) => {
        visionVideo.addEventListener('loadeddata', resolve, { once: true });
        visionVideo.addEventListener('error', reject, { once: true });
      });
      visionVideo.src = state.mediaObjectUrl;
      visionVideo.load();
      await loaded;
      if (state.visionSessionToken !== importToken) return;
      setLiveStage(true);
      setSourceStatus(`${label} · 正在准备本地分析模型`, 'loading');
      updateVisionMetric('#visionSourceMetric', label);
      updateVisionMetric('#visionStatusPill', '正在准备分析模型');
      await Promise.allSettled([
        ensurePoseLandmarker(),
        ensurePostureClassifier(),
        ensureSpatialRuntime().then(() => ensureObjectDetector())
      ]);
      if (state.visionSessionToken !== importToken || !state.mediaObjectUrl) return;
      const digest=await sourceDigest(file);
      if(state.visionSessionToken!==importToken)return false;
      visionVideo.currentTime = 0;
      await visionVideo.play();
      if (state.visionSessionToken !== importToken) return false;
      beginVision('file', label,digest,file);
      return true;
    } catch (error) {
      if (state.visionSessionToken !== importToken) return;
      stopVisionInput({ announce: false });
      setSourceStatus('视频无法读取 · 请更换文件', 'warning');
      toast('该视频无法由浏览器播放，请尝试 MP4、WebM 或 MOV。', 3800);
    }
  }

  startCameraBtn?.addEventListener('click', startCamera);
  $('#realExampleBtn').addEventListener('click', async event=>{
    const button=event.currentTarget;
    button.disabled=true;
    const token=state.visionSessionToken;
    try{
      const res=await fetch(appContext+'/assets/arrival/study-notes.mp4');
      if(!res.ok)throw new Error('Video unavailable');
      const file=new File([await res.blob()],'侧面阅读.mp4',{type:'video/mp4'});
      if(token===state.visionSessionToken&&state.view==='sense')
        await importVideo(file,'实拍示例 · 侧面阅读');
    }catch{toast('暂时无法播放实拍示例，请稍后重试。');}
    finally{button.disabled=false;}
  });
  // Keep the guided tour out of the capture, archive and scoring pipelines.
  $('#sampleVideoBtn')?.addEventListener('click', () => {
    const dialog=$('#analysisTour'), movie=dialog.querySelector('video');
    const playFrom=time=>{
      movie.currentTime=time;
      movie.play().catch(error=>{
        if(dialog.open && error.name!=='AbortError')toast('请点击播放键继续观看示例。');
      });
    };
    dialog.querySelectorAll('[data-tour]').forEach(btn=>btn.onclick=()=>playFrom(Number(btn.dataset.tour)));
    dialog.querySelector('.tour-close').onclick=()=>dialog.close();
    dialog.onclose=()=>movie.pause();
    dialog.showModal();
    playFrom(0);
  });
  window.addEventListener('hv-view-change',()=>$('#analysisTour')?.close());
  $('#importVideoBtn')?.addEventListener('click', () => videoFileInput?.click());
  videoFileInput?.addEventListener('change', () => {
    const file=videoFileInput.files?.[0];
    videoFileInput.value='';
    importVideo(file);
  });
  const dropZone=$('#importVideoBtn');
  dropZone.addEventListener('dragover',event=>{
    if(!event.dataTransfer.types.includes('Files'))return;
    event.preventDefault();
    event.dataTransfer.dropEffect='copy';
    dropZone.classList.add('drop-ready');
  });
  dropZone.addEventListener('dragleave',event=>{
    if(!dropZone.contains(event.relatedTarget))dropZone.classList.remove('drop-ready');
  });
  dropZone.addEventListener('drop',event=>{
    event.preventDefault();
    dropZone.classList.remove('drop-ready');
    const files=event.dataTransfer.files;
    if(files.length!==1)return toast('请一次导入一个视频。');
    importVideo(files[0]);
  });
  async function readFrameTimeline(file, signal) {
    if (!['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return null;
    try {
      const options={signal:AbortSignal.any([signal,AbortSignal.timeout(60000)]),
        credentials:'omit',redirect:'error'};
      const response=await fetch('http://127.0.0.1:18769/timeline',{
        ...options,method:'POST',body:file,headers:{'Content-Type':'application/octet-stream'}
      });
      if(!response.ok)return null;
      const timeline=await response.json(), times=timeline.timestamps;
      if(!Array.isArray(times)||!times.length||times.length!==timeline.frames||timeline.missingPts||
        !times.every((t,i)=>Number.isFinite(t)&&t>=0&&(!i||t>times[i-1])))return null;
      return timeline;
    } catch(error) {
      if(signal.aborted)throw signal.reason;
      return null;
    }
  }
  async function archiveFile(file, batch, onProgress, denseJobId) {
    let archive;
    const signal = batch.signal;
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    const url = URL.createObjectURL(file);
    function waitFor(event, start) {
      return new Promise((resolve, reject) => {
        signal.throwIfAborted();
        const listeners = new AbortController();
        const opts = { once: true, signal: listeners.signal };
        const finish = (fn, value) => { listeners.abort(); fn(value); };
        video.addEventListener(event, () => finish(resolve), opts);
        video.addEventListener('error', () => finish(reject, Error('视频解码失败')), opts);
        signal.addEventListener('abort', () => finish(reject, signal.reason), opts);
        start();
      });
    }
    try {
      await waitFor('loadeddata', () => { video.src = url; video.load(); });
      if (!Number.isFinite(video.duration) || video.duration <= 0) throw Error('无法读取视频时长');
      const [pose, model, spatial, detector] = await Promise.all([
        ensurePoseLandmarker(), ensurePostureClassifier(), ensureSpatialRuntime(), ensureObjectDetector()
      ]);
      signal.throwIfAborted();
      let secondPose;
      try{
        const auxiliary=await import(new URL(appContext+'/assets/js/second-pose.mjs',location.href));
        secondPose=await auxiliary.createSecondPose();
      }catch(error){console.warn('第二姿态模型未能加载，本次使用主模型',error);}
      const tracker = new spatial.ObjectEvidenceTracker();
      archive=window.ReflectionStore.beginFile(file.name,denseJobId,await sourceDigest(file));
      let objects = [];
      let privacyBoxes=[], personBox;
      const timing=$('#reflectionFrameTiming');
      if(!denseJobId)timing.textContent='正在本机读取视频各帧的时间戳…';
      const timeline=await readFrameTimeline(file,signal);
      const times=timeline?.timestamps ?? Array.from({length:Math.ceil(video.duration*10)},(_,i)=>i/10);
      if(!denseJobId)timing.textContent=timeline ? `按原视频时间戳逐帧提取，共 ${times.length} 帧。` :
        '本机逐帧时间戳不可用，本次按每秒 10 次采样。';
      let nextObjectAt=0;
      for (const [i,t] of times.entries()) {
        // Seek inside each native frame's presentation interval. At an exact
        // boundary some decoders still show the preceding decoded image.
        const origin=timeline && times.at(-1)>video.duration+.05 ? times[0] : 0;
        const mediaTime=t-origin;
        const end=times[i+1]??Math.min(t+.04,origin+video.duration);
        const seek=timeline ? Math.min(video.duration-.0001,mediaTime+Math.max(0,(end-t)*.4)) : t;
        if (Math.abs(video.currentTime-seek)>.00001)
          await waitFor('seeked', () => { video.currentTime = seek; });
        signal.throwIfAborted();
        if (t+.0001 >= nextObjectAt) {
          nextObjectAt=(Math.floor((t+.0001)*2)+1)/2;
          const result = detector.detectForVideo(video, performance.now());
          personBox=state.selectPerson(result,video,personBox);
          privacyBoxes=rawPrivacyBoxes(result,video);
          objects = tracker.update(spatial.normalizeDetections(result, video.videoWidth, video.videoHeight), t * 1000);
        }
        const detected = pose.detect(video,personBox);
        const landmarks = detected.landmarks[0] || [];
        let secondary=null;
        if(secondPose && landmarks.length){
          try{secondary=await secondPose(video,personBox);}
          catch(error){secondPose=null;console.warn('第二姿态模型暂不可用，继续主模型记录',error);}
        }
        signal.throwIfAborted();
        const evidence={personBox,secondPose:secondary,worldLandmarks:detected.worldLandmarks[0]||[],faceObservation:detected.faceObservation,sourceTime:t,
          sourceFrameIndex:timeline ? i : undefined};
        const posture = landmarks.length ? state.postureRuntime.classifyPose(model, landmarks) : null;
        const ref=archive.capture(video,landmarks,posture,objects,privacyBoxes,evidence);
        if(!ref)throw Error('视频帧无法写入，请检查本机归档是否已删除或存储已满。');
        await window.ReflectionLocalDetector.observe(video,ref,signal,true,privacyBoxes);
        onProgress(Math.floor(100 * (i+1) / times.length));
      }
      await archive.finish(true,file);
      onProgress(100);
      return archive.id;
    } catch(error) {
      if(denseJobId && archive)await window.ReflectionStore.remove(archive.id);
      throw error;
    } finally {
      archive?.close();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }
  const sceneArchives=import(`${appContext}/assets/js/reflection-scene-archive.mjs`).then(({createSceneArchive})=>
    createSceneArchive(window.ReflectionStore,archiveFile,new URL(`${appContext}/assets/examples/workspace-scene.json?v=motionreview1`,location.href)));
  window.HealthVerseSceneArchive={
    forJob:(...args)=>sceneArchives.then(api=>api.forJob(...args)),
    removeJob:id=>sceneArchives.then(api=>api.removeJob(id))
  };
  $('#cancelReflectionImports').addEventListener('click', () => stopVisionInput());
  $('#reflectionImports').addEventListener('change', async (event) => {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (files.length) await archiveBatch(files);
  });
  $('#importReview').addEventListener('click', () => $('#reflectionImports').click());
  async function archiveBatch(files) {
    stopVisionInput({announce: false});
    const batch = new AbortController();
    importBatch = batch;
    const status = $('#reflectionImportStatus');
    $('#cancelReflectionImports').hidden = false;
    $('#importReview').disabled = true;
    let completed = 0, completedId=null;
    const errors = [];
    for (const [index, file] of files.entries()) {
      status.textContent = `正在分析 ${index + 1}/${files.length} · ${file.name}`;
      try {
        completedId=await archiveFile(file, batch, percent => {
          status.textContent = `正在分析 ${index + 1}/${files.length} · ${file.name} · ${percent}%`;
        });
        if (batch.signal.aborted) return;
        completed++;
        window.dispatchEvent(new CustomEvent('hv-archive-complete',{detail:{id:completedId,name:file.name}}));
      } catch (error) {
        if (batch.signal.aborted) return;
        errors.push(`${file.name}（${error.message}）`);
      }
    }
    importBatch = null;
    stopVisionInput({announce: false});
    $('#cancelReflectionImports').hidden = true;
    $('#importReview').disabled = false;
    status.textContent = `已分析 ${completed}/${files.length} 个视频。` + (errors.length ? '未完成：' + errors.join('、') : '可在历史记录中回看。');
    if (state.view === 'body') window.dispatchEvent(new CustomEvent('reflection-open',{detail:{completedId}}));
  }
  $('#archiveMotion').addEventListener('change', (event) => {
    if (event.target.checked && state.visionMode && !visionVideo.ended) beginReflection();
    else endReflection();
  });
  window.addEventListener('reflection-store-error', event => {
    if(event.detail?.denseJobId)return;
    if (importBatch) stopVisionInput({announce: false});
    $('#archiveMotion').checked = false;
    endReflection();
    toast('动作记录未能保存。请检查浏览器存储权限和剩余空间。');
  });
  visionVideo.addEventListener('seeking', () => {
    window.ReflectionStore.interruptObservation();
    window.dispatchEvent(new Event('hv-summary-interrupt'));
    state.latestLandmarks=null;
    state.personBox=null;
    state.objectDetections=[];
    state.objectTracker?.reset();
    state.lastObjectInferenceAt=state.lastVideoTime=-Infinity;
    state.latestPosture = null;
  });
  stopSourceBtn?.addEventListener('click', () => stopVisionInput());
  visionVideo?.addEventListener('ended', () => {
    if (state.visionMode !== 'file') return;
    if (state.visionRaf) cancelVision();
    endReflection();
    state.visionRaf = null;
    state.paused = true;
    setSourceStatus(`${state.visionLabel || '本地视频'} · 播放与分析完成`, 'complete');
    updateVisionMetric('#visionStatusPill', '视频分析完成');
    if (pauseBtn) {
      pauseBtn.textContent = '分析完成';
      pauseBtn.setAttribute('aria-pressed', 'true');
      pauseBtn.disabled = true;
    }
  });

  let renderedHash;
  function showView(view, announce = false) {
    if (!labels[view]) return;
    renderedHash = location.hash;
    // Reset the previous page before swapping panels, avoiding a forced layout of the new one.
    if (mainContent) mainContent.scrollTop = 0;
    window.scrollTo({top:0,behavior:'instant'});
    const previousView = state.view;
    state.view = view;
    $$('.view').forEach((screen) => {
      const isActive = screen.dataset.screen === view;
      screen.classList.toggle('active', isActive);
      screen.setAttribute('aria-hidden', String(!isActive));
      screen.inert = !isActive;
    });
    $$('.nav-item').forEach((item) => {
      const isActive = item.dataset.view === view;
      item.classList.toggle('active', isActive);
      item.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
    if (crumb) crumb.textContent = labels[view];
    document.title = `${labels[view]} · HealthVerse`;
    window.dispatchEvent(new CustomEvent('hv-view-change', {detail: view}));
    if (view === 'body') window.dispatchEvent(new Event('reflection-open'));
    else if (previousView === 'body') window.dispatchEvent(new Event('reflection-close'));
    if (announce) toast(`已进入「${labels[view]}」`);
  }

  function openModal(content, focusSelector) {
    if (!modalBackdrop || !modalBody) return;
    state.lastFocus = document.activeElement;
    modalBody.innerHTML = content;
    modalBackdrop.hidden = false;
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => {
      modalBackdrop.classList.add('open');
      const target = focusSelector ? $(focusSelector, modalBackdrop) : modalClose;
      target?.focus();
    });
  }

  function closeModal() {
    if (!modalBackdrop || modalBackdrop.hidden) return;
    modalBackdrop.classList.remove('open');
    document.body.classList.remove('modal-open');
    window.setTimeout(() => {
      modalBackdrop.hidden = true;
      modalBody.innerHTML = '';
      state.lastFocus?.focus?.();
    }, 160);
  }

  function openSection(view, route) {
    const hash=view==='body'?route:view==='mine'?'#settings':'#'+view;
    if (location.hash !== hash) location.hash = hash;
    // Render during the click. Preserve hash navigation for links, back and forward.
    showView(pageFromHash());
  }
  $$('.nav-item').forEach(button => button.addEventListener('click', () => openSection(button.dataset.view, '#reflection')));
  $$('[data-go]').forEach(button => button.addEventListener('click', () => openSection(button.dataset.go, '#reflection-mine')));

  $('#helpBtn')?.addEventListener('click',()=>openModal(`
    <h2 id="modalTitle">功能说明</h2>
    <div class="modal-list">
      <div><b>视频分析</b><span>摄像头或导入视频，查看当下的姿态与环境建议。</span></div>
      <div><b>动作反思纠正</b><span>回看自己的视频和调整建议，或观看六种日常场景的坐姿示范。</span></div>
    <div><b>数据分析</b><span>按日期查看有效观测时长、坐姿变化和最近记录。</span></div>
      <div><b>排行榜</b><span>参加每日任务，查看同学榜和当天获得的积分。</span></div>
      <div><b>设置</b><span>管理账号，设置个人目标，使用休息计时并查看每日进度。</span></div>
    </div><button type="button" class="secondary-btn" data-modal-action="open-privacy">隐私设置</button>`));

  async function refreshFederatedStatus() {
    const target = $('#federatedStatus');
    if (!target) return;
    try {
      const response = await fetch(`${appContext}/api/health`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!response.ok) throw new Error(`health HTTP ${response.status}`);
      const payload = await response.json();
      const federated = payload.federated || {};
      state.federatedBackend = federated;
      if (!federated.configured) {
        target.dataset.state = 'idle';
        target.innerHTML = '<b>协调器未配置</b><span>开关只保存加入意愿；当前不会上传更新。</span><small>部署时设置 HV_FED_STATUS_URL，并在各设备运行独立联邦客户端。</small>';
        return;
      }
      if (!federated.reachable) {
        target.dataset.state = 'warning';
        target.innerHTML = '<b>协调器暂不可达</b><span>没有训练更新从本浏览器发出。</span><small>请检查协调端、TLS 与网络配置。</small>';
        return;
      }
      const multiDevice = federated.runType === 'multi_device_federated_run';
      const privacy = federated.secureAggregation
        ? '协调器报告已启用安全聚合'
        : '协调器可见单个参数更新；不等于安全聚合或差分隐私';
      target.dataset.state = multiDevice ? 'verified' : 'online';
      target.innerHTML = `<b>${multiDevice ? '已验证真实多设备轮次' : '协调器在线 · 尚未验证多设备轮次'}</b>`
        + `<span>第 ${Number(federated.round || 0)} 轮 · 注册 ${Number(federated.registeredClients || 0)} 客户端 · ${Number(federated.distinctDevices || 0)} 个设备指纹</span>`
        + `<small>${escapeHtml(privacy)}；原始画面与关键点不由状态接口上传。</small>`;
    } catch (error) {
      state.federatedBackend = { configured: false, reachable: false, state: 'health_unavailable' };
      target.dataset.state = 'warning';
      target.innerHTML = '<b>无法读取联邦状态</b><span>当前不会上传更新。</span><small>网页后端健康接口不可用。</small>';
    }
  }

  function openPrivacySettings() {
    openModal(`
      <span class="modal-kicker">PRIVACY CONTROL</span>
      <h2 id="modalTitle">你的数据，你来决定</h2>
      <p>浏览器在本机分析视频。开启本机模型后，少量关键帧会交给这台电脑上的识别服务。反思记录保存关键点、简化轮廓、配色和物体位置，可以逐次删除。</p>
      <div class="privacy-options">
        <label><span><b>实时画面分析</b><small>仅在当前会话处理</small></span><input id="privacyVision" type="checkbox" checked disabled></label>
        <label><span><b>保存实验结果</b><small>保存前必须由你确认</small></span><input id="privacyExperiments" type="checkbox" ${state.localProfile?.privacy.saveExperiments ? 'checked' : ''}></label>
        <label><span><b>个性化记忆</b><small>可随时停用或删除</small></span><input id="privacyPersonalization" type="checkbox" ${state.localProfile?.privacy.personalization ? 'checked' : ''}></label>
        <label><span><b>联邦训练加入意愿</b><small>默认关闭；保存意愿不等于已上传更新</small></span><input id="privacyFederated" type="checkbox" ${state.localProfile?.privacy.federatedOptIn ? 'checked' : ''}></label>
      </div>
      <div class="federated-status" id="federatedStatus" data-state="loading"><b>正在查询协调器</b><span>等待后端真实状态…</span></div>
      <div class="modal-actions privacy-actions">
        <button class="secondary-btn" data-modal-action="stop-camera" type="button">停止摄像头</button>
        <button class="danger-btn" data-modal-action="delete-session" type="button">删除本次会话数据</button>
      </div>
      <button class="primary-btn wide" data-modal-action="save-privacy" type="button">保存隐私设置</button>
    `);
    refreshFederatedStatus();
  }

  const pauseBtn = $('#pauseBtn');
  // Keep native player actions and the assistant's play button synchronized.
  visionVideo.addEventListener('pause',()=>{
    if(state.visionMode==='file'&&!state.paused&&!visionVideo.ended&&!visionVideo.seeking)pauseBtn.click();
  });
  visionVideo.addEventListener('play',()=>{
    if(state.visionMode!=='file'||!state.paused)return;
    if(!state.visionRaf){
      pauseBtn.disabled=false;
      state.visionRaf=scheduleVision();
      window.dispatchEvent(new Event('hv-summary-start'));
    }
    pauseBtn.click();
  });
  pauseBtn?.addEventListener('click', () => {
    state.paused = !state.paused;
    if(state.visionMode==='file'){
      if(state.paused)visionVideo.pause();
      else if(visionVideo.paused)visionVideo.play().catch(()=>{
        if(state.visionMode==='file' && !state.paused && visionVideo.paused)pauseBtn.click();
      });
    }
    window.ReflectionStore.interruptObservation();
    window.dispatchEvent(new CustomEvent('hv-vision-state',{detail:{paused:state.paused}}));
    pauseBtn.textContent = state.paused ? '继续分析' : (state.visionMode ? '暂停分析' : '暂停感知');
    pauseBtn.setAttribute('aria-pressed', String(state.paused));
    $('#scene')?.classList.toggle('paused', state.paused);
    $('.status-pill.live')?.classList.toggle('paused', state.paused);
    updateVisionMetric('#visionStatusPill', state.paused ? '分析已暂停' : (state.visionMode === 'camera' ? '摄像头在线' : state.visionMode === 'file' ? '视频分析中' : '等待视觉输入'));
    if (state.visionMode) {
      const label = state.visionMode === 'camera' ? '摄像头实时画面' : '本地视频';
      setSourceStatus(state.paused ? `${label} · 分析已暂停` : `${label} · MediaPipe 本地分析中`, state.paused ? 'paused' : 'live');
    }

  });

  // Keep the player's own controls and the analysis buttons in sync.
  function syncFilePlayback(){
    if(state.visionMode==='file' && !visionVideo.ended && !pauseBtn.disabled &&
       state.paused!==visionVideo.paused)pauseBtn.click();
  }
  visionVideo.addEventListener('pause',syncFilePlayback);
  visionVideo.addEventListener('play',syncFilePlayback);

  $$('.toolbar-chip[data-overlay]').forEach((button) => button.addEventListener('click', () => {
    button.classList.toggle('active');
    const active = button.classList.contains('active');
    button.setAttribute('aria-pressed', String(active));
    $('#scene')?.classList.toggle(`hide-${button.dataset.overlay}`, !active);
    window.dispatchEvent(new Event('hv-overlay-change'));
    toast(`${button.textContent.trim()}已${active ? '显示' : '隐藏'}`);
  }));

  const objectCopy = {
    monitor: {
      title: '显示器占位图',
      reason: '这是等待真实输入时的画面示意，不是当前检测结果。启用摄像头或导入视频后，系统才会建立眼部与屏幕的二维关系。'
    },
    cup: {
      title: '水杯位于惯用手一侧',
      reason: '只能比较水杯与手腕在二维画面中的相对距离，单目摄像头不能给出真实厘米。若需要频繁使用，可在预览中将它移近。'
    },
    chair: {
      title: '座椅状态已识别，尚无结论',
      reason: '当前画面能确认座椅与桌面关系，但无法判断坐垫支撑。你可以补充侧面视角，或直接告诉我主观感受。'
    }
  };

  $$('.object-tag').forEach((button) => button.addEventListener('click', () => {
    $$('.object-tag').forEach((tag) => tag.classList.remove('selected'));
    button.classList.add('selected');
    const copy = objectCopy[button.dataset.object];
    if (!state.visionMode) {
      if ($('#agentFinding')) $('#agentFinding').textContent = '占位插图不构成视觉证据';
      if ($('#agentReason')) $('#agentReason').textContent = '当前尚无真实视觉输入，因此这些标签只说明系统支持的物体类型，不代表已经识别你的环境。';
      updateAgentStatus('等待证据', '占位插图未进入 Agent 推理');
      toast('这是占位示意；请先启用摄像头或导入视频。');
      return;
    }
    if ($('#agentFinding')) $('#agentFinding').textContent = copy.title;
    if ($('#agentReason')) $('#agentReason').textContent = copy.reason;
    toast(`已查看${$('span', button)?.textContent || '物体'}与人的空间关系`);
  }));

  const correctionCopy = {
    wrong: ['识别错误', '已标记为识别错误，本次判断不会用于后续方案。'],
    needed: ['任务需要', '已记录：当前姿态由任务需要造成，Agent 将暂缓提醒。'],
    error: ['识别错误', '已标记为识别错误，本次判断不会用于后续方案。'],
    task: ['任务需要', '已记录：当前姿态由任务需要造成，Agent 将暂缓提醒。'],
    mute: ['不再提醒', '本次分析将不再提醒这一动作。'],
    '识别错误': ['识别错误', '已标记为识别错误，本次判断不会用于后续方案。'],
    '任务需要': ['任务需要', '已记录：当前姿态由任务需要造成，Agent 将暂缓提醒。'],
    '不再提醒': ['不再提醒', '本次分析将不再提醒这一动作。']
  };

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-correction]');
    if (!button) return;
    const key = button.dataset.correction || button.textContent.trim();
    const copy = correctionCopy[key] || [button.textContent.trim(), '已收到你的纠正。'];
    $$('[data-correction]').forEach((item) => item.classList.toggle('active', item === button));
    button.setAttribute('aria-pressed', 'true');
    $('#agentFinding').textContent = `用户已纠正：${copy[0]}`;
    $('#agentReason').textContent = copy[1];
    state.sessionCorrections.push({
      kind: key,
      posture: state.latestPosture?.upper?.label || null,
      relations: state.spatialRelations.map((item) => item.type),
      createdAt: new Date().toISOString()
    });
    window.dispatchEvent(new CustomEvent('hv-coach-feedback',{detail:key}));
    toast(copy[1], 3200);
  });

  $('#evidenceBtn')?.addEventListener('click', () => {
    const hasLiveEvidence = Boolean(state.visionMode);
    const source = state.visionMode === 'camera' ? '实时摄像头' : state.visionMode === 'file' ? '本地视频' : '未连接';
    const objectEvidence = state.objectDetections.length
      ? state.objectDetections.slice(0, 6).map((item) => `${item.label} ${Math.round(item.score * 100)}%`).join('、')
      : '尚未检测到支持的工作区物体';
    const relationEvidence = state.spatialRelations.length
      ? state.spatialRelations.slice(0, 5).map((item) => `${item.label}：${item.evidence}`).join('；')
      : '尚未建立可报告的人–物关系';
    const temporalEvidence = $('#taskDuration')?.textContent || (state.temporalSnapshot?.current
      ? `${POSTURE_LABELS[state.temporalSnapshot.current.label] || state.temporalSnapshot.current.label}持续 ${formatDuration(state.temporalSnapshot.current.durationMs)}`
      : '尚未形成持续行为事件');
    const upperEvaluation = state.postureModel?.upper?.evaluation;
    const lowerEvaluation = state.postureModel?.lower?.evaluation;
    const limited=state.visionMode==='camera'&&(!state.latestPosture||['head','partial'].includes(state.latestPosture.coverage));
    const modelEvaluation = limited?(state.latestPosture?.coverage==='head'?'仅观察入镜的头肩，未使用躯干和下肢分类器。':'取景不完整，暂不分类。'):upperEvaluation && lowerEvaluation
      ? `上身 Accuracy ${(upperEvaluation.accuracy * 100).toFixed(2)}%、Macro-F1 ${(upperEvaluation.macro_f1 * 100).toFixed(2)}%；下身 Accuracy ${(lowerEvaluation.accuracy * 100).toFixed(2)}%、Macro-F1 ${(lowerEvaluation.macro_f1 * 100).toFixed(2)}%。测试受试者与开发受试者隔离。`
      : '训练分类器尚未加载，不能报告冻结评估。';
    openModal(`
      <span class="modal-kicker">REAL VISUAL EVIDENCE</span>
      <h2 id="modalTitle">当前判断使用了什么真实证据？</h2>
      <div class="evidence-modal">
        <div class="evidence-frame"><span>${hasLiveEvidence ? 'LIVE' : 'NO INPUT'}</span><i class="evidence-line"></i><b>${escapeHtml(source)}</b></div>
        <ol>
          <li><b>输入来源</b><span>${hasLiveEvidence ? `${escapeHtml(source)}，原始画面未上传` : '尚未启用摄像头或导入视频'}</span></li>
          <li><b>姿态检测</b><span>${escapeHtml($('#poseMetric')?.textContent || '无检测结果')}</span></li>
          <li><b>部署模型冻结评估</b><span>${escapeHtml(modelEvaluation)}</span></li>
          <li><b>头肩线索</b><span>${escapeHtml([$('#neckMetric')?.textContent, $('#shoulderReadout')?.textContent].filter(Boolean).join(' · ') || '无检测结果')}</span></li>
          <li><b>眼睛与目标</b><span>${escapeHtml($('#gapMetric')?.textContent || '等待观察')}</span></li>
          ${limited?'':`<li><b>肩髋关系</b><span>${escapeHtml($('#trunkReadout')?.textContent || '等待观察')}</span></li>
          <li><b>手臂位置</b><span>${escapeHtml($('#armReadout')?.textContent || '等待观察')}</span></li>
          <li><b>脚部位置</b><span>${escapeHtml($('#footReadout')?.textContent || '等待观察')}</span></li>
          <li><b>身体支撑</b><span>${escapeHtml($('#supportReadout')?.textContent || '等待观察')}</span></li>`}
          <li><b>姿势变化</b><span>${escapeHtml($('#timeReadout')?.textContent || '等待观察')}</span></li>
          ${limited?'':`<li><b>真实物体检测</b><span>${escapeHtml(objectEvidence)}</span></li>
          <li><b>人–物关系</b><span>${escapeHtml(relationEvidence)}</span></li>`}
          <li><b>时序证据</b><span>${escapeHtml(temporalEvidence)}</span></li>
          <li class="uncertain"><b>仍不确定</b><span>${hasLiveEvidence ? '二维单视角不能确认真实厘米距离、深度、力量或长期健康影响' : '没有真实视觉输入时，系统不会声称已经观察你的姿态'}</span></li>
        </ol>
      </div>
      <p class="modal-note">MediaPipe 本地姿态估计 · 可暂停、纠正或立即停止，不是医疗诊断。</p>
    `);
  });

  function stopTimer(){window.clearInterval(state.timerHandle);state.timerHandle=null;}

  document.addEventListener('click', (event) => {
    const toggleId = event.target.closest('[data-memory-toggle]')?.dataset.memoryToggle;
    const deleteId = event.target.closest('[data-memory-delete]')?.dataset.memoryDelete;
    if (toggleId) {
      const memory = state.localProfile?.memories.find((item) => item.id === toggleId);
      if (!memory) return;
      memory.enabled = !memory.enabled;
      persistLocalProfile();
      toast(`${memory.title}已${memory.enabled ? '启用' : '停用'}。`);
    }
    if (deleteId) {
      const memory = state.localProfile?.memories.find((item) => item.id === deleteId);
      if (!memory) return;
      state.localProfile.memories = state.localProfile.memories.filter((item) => item.id !== deleteId);
      persistLocalProfile();
      toast(`已删除“${memory.title}”。`);
    }
  });

  $('#clearMemory')?.addEventListener('click', () => openModal(`
    <span class="modal-kicker">MEMORY CONTROL</span>
    <h2 id="modalTitle">管理本机数据</h2>
    <p>清空会永久删除本机的个人记忆、实验结果、统计摘要、休息计时和全部反思记录及其本机原片。</p>
    <div class="modal-actions">
      <button class="secondary-btn" data-modal-action="disable-memory" type="button">全部停用</button>
      <button class="danger-btn" data-modal-action="delete-memory" type="button">清空全部本机记录</button>
    </div>
  `));

  $('#exportBtn')?.addEventListener('click', () => {
    const payload = {
      product: 'HealthVerse',
      schema: 'healthverse.user-export.v1',
      exportedAt: new Date().toISOString(),
      localProfile: state.localProfile,
      studyCoach: (()=>{try{return JSON.parse(localStorage.getItem('healthverse.study.coach.v1' + (document.body.dataset.member || ''))||'{}')}catch{return {}}})(),
      studioLessons: (()=>{try{return JSON.parse(localStorage.getItem('healthverse.studio.lessons.v1' + (document.body.dataset.member || ''))||'{}')}catch{return {}}})(),
      learningAttempts: (()=>{try{const list=JSON.parse(localStorage.getItem('healthverse.learning.attempts.v1' + (document.body.dataset.member || ''))||'[]');return Array.isArray(list)?list:[];}catch{return [];}})(),
      currentSession: {
        startedAt: state.sessionStartedAt ? new Date(state.sessionStartedAt).toISOString() : null,
        source: state.visionMode,
        posture: state.latestPosture,
        objects: state.objectDetections,
        spatialRelations: state.spatialRelations,
        temporalEvidence: state.temporalSnapshot,
        corrections: state.sessionCorrections
      },
      note: '原始视频和完整关键点序列不在此导出中。本系统不提供医疗诊断。'
    };
    const file = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'healthverse-user-data.json';
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast('当前会话数据已导出为 JSON 文件。');
  });

  modalClose?.addEventListener('click', closeModal);
  modalBackdrop?.addEventListener('click', (event) => {
    if (event.target === modalBackdrop) closeModal();
  });

  modalBody?.addEventListener('click', async (event) => {
    const action = event.target.closest('[data-modal-action]')?.dataset.modalAction;
    if (!action) return;
    if (action === 'open-privacy') {
      openPrivacySettings();
      state.lastFocus = $('#helpBtn');
      return;
    }
    if (action === 'save-privacy') {
      state.localProfile.privacy.saveExperiments = Boolean($('#privacyExperiments')?.checked);
      state.localProfile.privacy.personalization = Boolean($('#privacyPersonalization')?.checked);
      state.localProfile.privacy.federatedOptIn = Boolean($('#privacyFederated')?.checked);
      persistLocalProfile();
      toast(state.localProfile.privacy.federatedOptIn
        ? '已保存联邦训练加入意愿；网页没有自动上传任何更新。'
        : '隐私设置已保存，联邦训练保持关闭。');
    }
    if (action === 'stop-camera') {
      stopVisionInput();
    }
    if (action === 'delete-session') {
      stopVisionInput({ announce: false });
      try {
        await Promise.all(Array.from(sessionArchiveIds, id => window.ReflectionStore.remove(id)));
        sessionArchiveIds.clear();
        if (state.view === 'body') window.dispatchEvent(new Event('reflection-open'));
      } catch { toast('本次动作记录删除失败，请在动作反思纠正页重试。'); return; }
      window.dispatchEvent(new Event('hv-summary-delete'));
      state.appliedPlan = false;
      state.sessionCorrections = [];
      state.temporalSnapshot = null;
      state.objectDetections = [];
      state.spatialRelations = [];
      stopTimer();
      $$('.object-tag').forEach((tag) => tag.classList.remove('selected'));
      $('#agentFinding') && ($('#agentFinding').textContent = '本次会话数据已删除');
      $('#agentReason') && ($('#agentReason').textContent = '视觉观察、临时约束和未确认结果已清除。长期记忆未受影响。');
      toast('本次会话数据已删除。');
    }
    if (action === 'disable-memory') {
      state.localProfile.memories.forEach((memory) => { memory.enabled = false; });
      persistLocalProfile();
      toast('全部记忆已停用，记录仍可恢复。');
    }
    if (action === 'delete-memory') {
      if (importBatch) stopVisionInput({announce: false});
      archiveToggle.checked = false;
      try { await window.ReflectionStore.clear(); }
      catch { toast('本机动作记录清空失败，请重试。'); return; }
      sessionArchiveIds.clear();
      if (state.view === 'body') window.dispatchEvent(new Event('reflection-open'));
      try{localStorage.removeItem('healthverse.sessions.v2' + (document.body.dataset.member || ''));localStorage.removeItem('healthverse.study.coach.v1' + (document.body.dataset.member || ''));localStorage.removeItem('healthverse.studio.lessons.v1' + (document.body.dataset.member || ''));localStorage.removeItem('healthverse.learning.attempts.v1' + (document.body.dataset.member || ''));window.dispatchEvent(new Event('hv-attempts-cleared'));}
      catch{toast('空间实验记录尚未清空，请检查浏览器存储后重试。');return;}
      state.localProfile.memories = [];
      state.localProfile.experiments = [];
      state.localProfile.calibration = null;
      persistLocalProfile();
      toast('全部个人记忆已清空。');
    }
    closeModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeModal();
    if (event.key === 'Tab' && modalBackdrop && !modalBackdrop.hidden) {
      const focusable = $$('button, input, [tabindex]:not([tabindex="-1"])', modalBackdrop).filter((node) => !node.disabled);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
  });

  window.addEventListener('pagehide', () => {
    stopVisionInput({ announce: false });
    state.poseLandmarker?.close?.();
    state.objectDetector?.close?.();
    stopTimer();
    window.clearInterval(state.storyboardHandle);
  });

  function initializeDreamField() {
    const field = $('.dream-field');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!field || reducedMotion.matches || getComputedStyle(field).display === 'none') return;
    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    const render = () => {
      frame = 0;
      field.style.setProperty('--dream-x', targetX.toFixed(3));
      field.style.setProperty('--dream-y', targetY.toFixed(3));
    };
    window.addEventListener('pointermove', (event) => {
      targetX = (event.clientX / Math.max(window.innerWidth, 1) - .5) * 2;
      targetY = (event.clientY / Math.max(window.innerHeight, 1) - .5) * 2;
      if (!frame) frame = window.requestAnimationFrame(render);
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => {
      targetX = 0;
      targetY = 0;
      if (!frame) frame = window.requestAnimationFrame(render);
    });
  }

  initializeDreamField();
  state.localProfile = loadLocalProfile();
  renderMemories();
  const reflectionRoutes = new Set(['#reflection', '#reflection-mine', '#reflection-demo', '#reflection-example', '#records', '#memory', '#experiment']);
  function pageFromHash() {
    if(location.hash==='#mine')history.replaceState(history.state,'',location.pathname+location.search+'#settings');
    if(location.hash==='#settings')return 'mine';
    if (reflectionRoutes.has(location.hash)) return 'body';
    if (location.hash === '#analytics' || location.hash === '#ranking' || location.hash === '#mine') return location.hash.slice(1);
    if (location.hash && location.hash !== '#sense') {
      history.replaceState(history.state, '', location.pathname + location.search + '#sense');
    }
    return 'sense';
  }
  showView(pageFromHash());
  window.addEventListener('hashchange', () => {
    if (renderedHash !== location.hash) showView(pageFromHash());
  });
})();
