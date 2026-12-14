<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="app-context" content="${pageContext.request.contextPath}">
  <meta name="theme-color" content="#f3f7fa">
  <link rel="icon" href="data:,">
  <title>HealthVerse · 个人健康 AI 工作台</title>
  <meta name="description" content="一个以视觉感知、空间协同设计和自我实验为核心的个人健康 AI 工作台概念原型。">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/healthverse-figure2.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/healthverse-soft-blue.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/healthverse-spatial.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/posture-studio.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/reflection.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/reflection-quiz.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/dense-view.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/learning-experience.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/navigation-cleanup.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/studio-lessons.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/studio-feedback.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/teaching-interaction.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/studio-workspace.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/studio-editor.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/posture-demonstration.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/fairy-speech.css?v=guide88">
  <script type="importmap">{"imports":{"three":"${pageContext.request.contextPath}/assets/vendor/three/build/three.module.js","three/addons/":"${pageContext.request.contextPath}/assets/vendor/three/jsm/","${pageContext.request.contextPath}/assets/clay-js/demonstration-scene.mjs?v=desk86":"${pageContext.request.contextPath}/assets/clay-js/demonstration-scene.mjs?v=room83","${pageContext.request.contextPath}/assets/clay-js/reference-character.mjs?v=reference3":"${pageContext.request.contextPath}/assets/clay-js/reference-character.mjs?v=rocketbox80"}}</script>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/immersive-view.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/first-person.css?v=warm85">
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/scenario-entry.css?v=warm85">
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-theme.css?v=warm85">
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/scene-journey.css?v=warm85">
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/reference-system.css?v=framecue93">
<link rel="preload" as="font" type="font/woff" crossorigin href="${pageContext.request.contextPath}/assets/fonts/lxgw-wenkai/WenKai-Regular.woff">
</head>
<body>
  <div id="spatialWorld" aria-hidden="true"></div>
  <div class="dream-field" aria-hidden="true">
    <div class="dream-grid"></div>
    <i class="dream-aura aura-one"></i>
    <i class="dream-aura aura-two"></i>
    <i class="dream-aura aura-three"></i>
    <div class="dream-orbit orbit-one"><span></span><span></span><span></span></div>
    <div class="dream-orbit orbit-two"><span></span><span></span></div>
    <div class="dream-ribbon ribbon-one"></div>
    <div class="dream-ribbon ribbon-two"></div>
    <span class="dream-node node-person"><i></i></span>
    <span class="dream-node node-object"><i></i></span>
    <span class="dream-node node-task"><i></i></span>
    <span class="dream-node node-time"><i></i></span>
  </div>
  <div class="app-shell">
    <header class="chrome" aria-label="应用标题栏">
      <div class="window-dots" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="brandline">
        <span class="brand-mark" aria-hidden="true"><span></span></span>
        <span>HealthVerse</span><b>/</b><span id="crumb">视频分析</span>
      </div>
      <div class="chrome-actions">
        <button class="icon-btn" id="helpBtn" type="button" aria-label="查看设计说明">?</button>
      </div>
    </header>

    <div class="workspace">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <div class="home-glyph" aria-hidden="true"></div>
          <div><strong>HealthVerse</strong><span>STUDENT WELLBEING</span></div>
        </div>

        <nav class="main-nav" aria-label="主功能">
          <button class="nav-item active" data-view="sense" type="button"><i class="nav-icon">⌁</i><span>视频分析</span><em>01</em></button>
          <button class="nav-item" data-view="body" type="button"><i class="nav-icon">◌</i><span>动作反思</span><em>02</em></button>
          <button class="nav-item" data-view="studio" type="button"><i class="nav-icon">◎</i><span>坐姿练习</span><em>03</em></button>
          <button class="nav-item" data-view="judgment" type="button"><i class="nav-icon">▧</i><span>判断挑战</span><em>04</em></button>
          <button class="nav-item" data-view="demonstration" type="button"><i class="nav-icon">▷</i><span>标准动作示范</span><em>05</em></button>
          <button class="nav-item" data-view="firstperson" type="button"><i class="nav-icon">◉</i><span>第一人称体验</span><em>06</em></button>
        </nav>

      </aside>

      <main class="content" id="mainContent">
        <section class="view active" data-screen="sense" aria-labelledby="senseTitle">
          <div class="screen-head">
            <div><span class="eyebrow">YOUR SPACE TO LEARN & GROW</span><h1 id="senseTitle">视频分析</h1><p>开启摄像头或导入视频，查看姿态与环境建议。保存的片段统一在动作反思中回看。</p></div>
            <div class="status-cluster"><span class="status-pill live"><i></i><span id="visionStatusPill">等待视觉输入</span></span><button class="secondary-btn" id="pauseBtn" type="button" disabled>暂停分析</button></div>
          </div>

          <div class="sense-grid">
            <article class="camera-card panel">
              <div class="camera-toolbar">
                <span>视觉输入 <b class="demo-badge" id="sourceStatus" data-state="idle">等待真实输入 · 本地处理</b></span>
                <div><button class="toolbar-chip active" data-overlay="skeleton" aria-pressed="true" type="button">姿态骨架</button><button class="toolbar-chip active" data-overlay="objects" aria-pressed="true" type="button">场景标签</button></div>
              </div>
              <div class="source-controls" role="group" aria-label="选择真实视觉输入">
                <button class="toolbar-chip source-button" id="startCameraBtn" type="button">启用摄像头</button>
                <button class="toolbar-chip source-button" id="importVideoBtn" type="button">导入视频</button>
                <input id="videoFileInput" type="file" accept="video/*" hidden>
                <button class="toolbar-chip source-button" id="sampleVideoBtn" type="button" title="书桌前使用笔记本电脑 · 约 30 秒">播放示例视频</button>
                <button class="toolbar-chip source-button" id="stopSourceBtn" type="button" disabled>停止输入</button>
              </div>
              <details class="clean-details source-options"><summary>视频保存与识别</summary><div class="source-controls">
                <label class="toolbar-chip"><input id="archiveMotion" type="checkbox"> 在本机保存原片和动作，供反思回看</label>
                <label class="toolbar-chip"><input type="checkbox" data-scene-detector> 本机模型识别归档关键帧</label>
                <span class="source-privacy" data-scene-status></span>
              </div></details>
              <div class="scene" id="scene">
                <div class="live-vision-stage" id="liveVisionStage" hidden>
                  <video id="visionVideo" playsinline muted aria-label="真实摄像头或导入视频画面"></video>
                  <canvas id="visionCanvas" aria-label="MediaPipe 实时姿态关键点覆盖层"></canvas>
                  <div class="vision-hud" aria-live="polite">
                    <span id="poseMetric">等待人体</span>
                    <span id="neckMetric">头颈偏移 —</span>
                    <span id="shoulderMetric">肩线角度 —</span>
                    <span id="objectMetric">工作区物体 —</span>
                    <span id="relationMetric">等待人–物关系</span>
                  </div>
                </div>
                <div class="scene-placeholder" id="scenePlaceholder">
                <div class="scanline"></div>
                <svg viewBox="0 0 900 540" aria-hidden="true">
                  <defs>
                    <linearGradient id="wallGlow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2e4654"/><stop offset="1" stop-color="#15252f"/></linearGradient>
                    <radialGradient id="fieldGlow"><stop offset="0" stop-color="#67e5cb" stop-opacity=".28"/><stop offset="1" stop-color="#67e5cb" stop-opacity="0"/></radialGradient>
                  </defs>
                  <rect width="900" height="540" fill="url(#wallGlow)"/>
                  <circle cx="374" cy="286" r="190" fill="url(#fieldGlow)"/>
                  <rect x="36" y="55" width="220" height="290" rx="8" fill="#8aa5b6"/>
                  <path d="M146 55v290M36 196h220" stroke="#506b7b" stroke-width="12"/>
                  <path d="M28 355h250" stroke="#21343e" stroke-width="20"/>
                  <path d="M415 337h420" stroke="#bea98e" stroke-width="26" stroke-linecap="round"/>
                  <path d="M451 350v185M790 350v185" stroke="#8a715c" stroke-width="20"/>
                  <rect x="582" y="170" width="210" height="134" rx="12" fill="#8ba7b8"/>
                  <rect x="598" y="186" width="178" height="96" rx="7" fill="#1d3341"/>
                  <path d="M687 304v34M652 338h72" stroke="#8ba7b8" stroke-width="14"/>
                  <rect x="808" y="274" width="42" height="66" rx="14" fill="#8fd8cc"/>
                  <path d="M312 454v81M226 454v81M220 450h150" stroke="#8299a4" stroke-width="18"/>
                  <path d="M265 327v132h140" stroke="#8299a4" stroke-width="22" fill="none"/>
                  <circle cx="350" cy="167" r="45" fill="#d4ccbe"/>
                  <path class="skeleton" d="M349 213l-29 90 47 105 130 17v93M329 252l-12 66M325 251l101 81 111-13" fill="none" stroke="#9fb5be" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/>
                  <path class="skeleton accent" d="M349 213l-29 90 47 105 130 17v93M329 252l-12 66M325 251l101 81 111-13" fill="none" stroke="#67e5cb" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
                  <g class="joints" fill="#7ef1d8"><circle cx="349" cy="213" r="9"/><circle cx="320" cy="303" r="9"/><circle cx="367" cy="408" r="9"/><circle cx="497" cy="425" r="9"/><circle cx="497" cy="518" r="9"/><circle cx="426" cy="332" r="9"/><circle cx="537" cy="319" r="9"/></g>
                  <path d="M350 205h260" stroke="#7ef1d8" stroke-width="3" stroke-dasharray="10 10"/>
                  <path d="M610 205v-42h186v161" stroke="#f0b35f" stroke-width="3" stroke-dasharray="10 8" fill="none"/>
                </svg>
                <button class="object-tag warning" data-object="monitor" style="left:62%;top:18%" type="button"><span>显示器</span><b>画面示意</b></button>
                <button class="object-tag" data-object="cup" style="left:82%;top:53%" type="button"><span>水杯</span><b>画面示意</b></button>
                <button class="object-tag" data-object="chair" style="left:22%;top:74%" type="button"><span>座椅</span><b>画面示意</b></button>
                </div>
                <div class="scene-caption"><span id="visionSourceMetric">尚未启用视觉输入</span><span id="visionPoseMetric">姿态关键点 —</span><span id="visionFpsMetric">分析帧率 —</span><span id="temporalMetric">时序事件等待中</span></div>
              </div>
            </article>

            <aside class="agent panel" aria-label="Health Agent 分析面板">
              <div class="agent-title"><span class="agent-orb"></span><div><h2>Health Agent</h2><p id="taskDuration">当前会话：等待真实输入</p></div></div>
              <div class="reasoning-card" aria-live="polite">
                <div class="card-kicker">观察 → 推断 → 求证</div>
                <div class="model-evidence" id="modelEvidence">真实姿态模型 · 等待视觉输入</div>
                <h3 id="agentFinding">等待真实视觉与任务输入</h3>
                <p id="agentReason">启用摄像头或导入视频后，Agent 才会依据实际姿态、物体关系和持续时间给出可撤销建议。</p>
                <div class="evidence-row"><span>模型置信度</span><div class="confidence"><i id="confidenceBar" style="width:0%"></i></div><b id="confidenceText">—</b></div>
                <div class="interrupt-note"><b>为什么现在提醒？</b><span id="interruptReason">等待真实姿态、物体和持续时间证据。</span></div>
              </div>
              <div class="correction-row" aria-label="纠正 AI 的判断">
                <span>这个判断不准确？</span>
                <button data-correction="wrong" type="button">识别错误</button>
                <button data-correction="needed" type="button">任务需要</button>
                <button data-correction="mute" type="button">不再提醒</button>
              </div>
              <div class="agent-actions">
                <button class="primary-btn" id="previewBtn" type="button">进入坐姿练习</button>
                <button class="secondary-btn wide" id="evidenceBtn" type="button">查看识别结果</button>
              </div>
              <div class="consent-note"><span>自主权优先</span><p>这是一次可撤销的建议，不会自动改变你的环境。</p></div>
              <label class="prompt-box"><span>⌁</span><input id="agentInput" type="text" placeholder="告诉 AI 你的目标或限制…"><button id="sendPrompt" type="button" aria-label="发送">发送</button></label>
            </aside>
          </div>

          <details class="clean-details"><summary>查看分析数据</summary><div class="metric-grid">
            <article class="metric-card"><span>真实视觉输入</span><strong id="visionSummary">等待连接</strong><p id="visionSummaryDetail">启用摄像头或导入视频后开始本地分析</p></article>
            <article class="metric-card"><span>人–物空间关系</span><strong id="spatialSummary">尚未建立关系</strong><p id="spatialSummaryDetail">需要同时看到人体和工作区物体</p></article>
            <article class="metric-card"><span>时序行为</span><strong id="sessionBehavior">等待会话</strong><p>持续姿态使用真实帧时间累计</p></article>
            <article class="metric-card"><span>动作反思</span><strong>我的动作记录</strong><p>查看已保存的学习场景，慢放并比较姿势变化。</p><button data-go="body" type="button">打开历史记录</button></article>
            <article class="metric-card"><span>Agent 工作状态</span><strong class="mint" id="agentStatusSummary">等待证据</strong><p id="agentStatusDetail">尚未形成建议</p></article>
          </div>
          </details>
        </section>

        <section class="view" data-screen="studio" aria-labelledby="studioTitle">
          <div class="screen-head"><div><h1 id="studioTitle">坐姿练习</h1><p>观察、调整，找到更舒服的学习姿势。</p></div><button type="button" class="secondary-btn" data-go="sense">返回真实画面</button></div>
          <div class="studio-layout">
            <article class="studio-card"><header><h2>空间预览</h2><div id="studioViews" aria-label="观察视角"><button type="button" data-angle="front">正面</button><button type="button" data-angle="side">侧面</button><button type="button" data-angle="oblique">斜侧面</button><label class="studio-cutaway"><input type="checkbox" id="studioCutaway"> 隐藏家具</label></div></header>
              <div id="studioScene" aria-label="可旋转的三维坐姿场景"><span id="studioHandleLabel" hidden></span></div><p id="studioHint" role="status">正在准备三维角色…</p><button type="button" id="studioFocus" disabled>近看选中部位</button></article>
            <article class="studio-card lesson-controls"><h2>调整工作台</h2>
              <details class="clean-details"><summary>精细关节与拖动设置</summary>
              <label>操作对象<select id="studioInteraction"><option value="joints">骨骼关节</option><option value="environment">环境家具 · 椅子与人体联动</option></select></label>
              <div id="studioSurfaceTools" hidden>
                <label for="studioSurfaceRadius">影响半径 <output id="studioSurfaceSize" for="studioSurfaceRadius">6 cm</output></label>
                <input type="range" id="studioSurfaceRadius" min="1" max="18" step="1" value="6">
                <label><input type="checkbox" id="studioSurfaceDepth"> 沿视线调整纵深</label>
                <p id="studioSurfaceStatus" role="status">点选皮肤或衣物，再拖动附近表面。</p>
                <div class="studio-actions"><button type="button" id="studioSurfaceFocus" disabled>近看选点</button><button type="button" id="studioSurfaceUndo" disabled>撤销上次移动</button><button type="button" id="studioSurfaceReset">恢复全部表面</button></div>
                <p class="studio-surface-note">表面调整只改变练习角色的外形。下方姿势反馈依据骨骼位置计算。</p>
              </div><div id="studioSkeletonTools">
              <div class="studio-pair"><label>部位<select id="studioJoint" aria-label="选择人体关节"></select></label>
              <label>操作<select id="studioManipMode"><option value="move">移动</option><option value="rotate">旋转</option></select></label></div>
              <label>拖动方向<select id="studioDragPlane"><option value="plane">随当前画面移动</option><option value="depth">沿视线调整纵深</option></select></label>
              <div class="studio-axes" aria-label="世界坐标微调">
                <label>水平 X<input type="range" id="studioJoint-x" value="0"><output id="studioJointValue-x" for="studioJoint-x"></output></label>
                <label>高度 Y<input type="range" id="studioJoint-y" value="0"><output id="studioJointValue-y" for="studioJoint-y"></output></label>
                <label>前后 Z<input type="range" id="studioJoint-z" value="0"><output id="studioJointValue-z" for="studioJoint-z"></output></label>
              </div>
              <p id="studioJointPosition"></p><div class="studio-actions"><button type="button" id="studioJointFocus">近看这个关节</button><button type="button" id="studioJointReset">复位这个部位</button>
                <label><input type="checkbox" id="studioShowHandles" checked> 显示关节点</label></div>
              </div></details><hr><h2>调整角度与家具</h2><label for="studioPart">选择部位或家具</label><select id="studioPart" disabled></select><label for="studioRange" id="studioAxis">调整幅度</label><div class="studio-range"><input id="studioRange" type="range" disabled><output id="studioValue" for="studioRange"></output></div>
              <button id="studioReset" type="button" disabled>恢复参考坐姿与布局</button>
              <div id="studioLegacyFeedback" hidden><hr><h2>练习反馈</h2><p id="studioModel">等待角色关键点</p><details class="clean-details"><summary>脚部支撑测量</summary><p id="studioSoleContact" aria-label="鞋底与地面的距离"></p><button type="button" id="studioSeeSoles" aria-pressed="false">查看触地点</button></details><strong id="studioVerdict" aria-live="polite"></strong><ul id="studioAdvice"></ul>
              <small>角度和距离来自虚拟角色。练习参照<a href="https://www.osha.gov/etools/computer-workstations/positions" target="_blank" rel="noopener">工作站中立坐姿指引</a>，容差用于演示。青少年的舒适度和支撑情况还需本人确认。</small></div>
            </article>
          </div>
        </section>
        <section class="view" data-screen="firstperson" aria-labelledby="firstPersonTitle">
          <div class="screen-head"><div><h1 id="firstPersonTitle">第一人称体验</h1><p>从自己的视角，完成一次学习任务。</p></div><button type="button" id="firstPersonStart">进入全屏体验</button></div>
          <div id="firstPersonStage"><p id="firstPersonStatus" role="status">选择左侧栏目或点击进入，开始体验。</p></div>
        </section>
        <section class="view" data-screen="body" aria-labelledby="bodyTitle">
          <div class="screen-head"><div><h1 id="bodyTitle">动作反思</h1><p>回看历史原片与问题提示，进入坐姿练习；调整后的验证和记录也在这里。</p></div><button type="button" class="secondary-btn" data-go="studio">打开 3D 坐姿练习</button></div>
          <div class="clean-tabs" role="tablist" aria-label="反思内容">
            <button id="reflectionVideoTab" type="button" role="tab" aria-selected="true" aria-controls="reflectionVideoPanel" data-reflection-tab="video">视频回看</button>
            <button id="reflectionRecordsTab" type="button" role="tab" aria-selected="false" aria-controls="reflectionRecordsPanel" data-reflection-tab="records">调整记录</button>
          </div>
          <div id="reflectionVideoPanel" role="tabpanel" aria-labelledby="reflectionVideoTab">
          <div id="reflectionRoot"></div>
          <div class="source-controls" role="group" aria-label="历史视频补录">
            <label for="reflectionImports" class="toolbar-chip source-button">添加历史视频</label>
            <input id="reflectionImports" type="file" accept="video/*" multiple hidden>
            <details class="clean-details"><summary>补录设置与示例重分析</summary><button id="reflectionDemo" type="button" class="secondary-btn">重新分析书桌示例</button>
            <label class="toolbar-chip"><input type="checkbox" data-scene-detector> 本机模型识别归档关键帧</label>
            <small data-scene-status></small>

            <small id="reflectionFrameTiming" role="status">逐帧补录会将所选视频交给本机时间戳服务，服务离线时按每秒 10 次采样。</small></details>
            <span id="reflectionImportStatus" role="status">可多选。原片和动作记录保存在当前浏览器，可从历史中一起删除。</span>
            <button id="cancelReflectionImports" class="secondary-btn" type="button" hidden>停止补录</button>
          </div>
          </div>
          <div id="reflectionRecordsPanel" role="tabpanel" aria-labelledby="reflectionRecordsTab" hidden>
            <div id="reflectionAttempts"></div>
            <details class="clean-details"><summary>已保存的偏好与旧记录</summary>
              <p id="memoryCount"></p><div id="memoryItems"></div><div id="legacyExperiments"></div>
            </details>
          </div>
          <details class="clean-details"><summary>数据管理</summary>
            <button id="exportBtn" class="secondary-btn" type="button">导出我的数据</button>
            <button id="clearMemory" class="secondary-btn" type="button">管理本机数据</button>
          </details>
        </section>

        <section class="view" data-screen="judgment" aria-labelledby="judgmentTitle">
          <div class="screen-head"><div><h1 id="judgmentTitle">判断挑战</h1><p>选择一种练习：辨认坐姿，或动手整理桌面。挑战独立进行，不影响视频分析和验证。</p></div></div>
          <div id="judgmentRoot"></div>
        </section>

        <section class="view" data-screen="demonstration" aria-labelledby="demoTitle">
          <div class="screen-head"><div><span class="eyebrow">WATCH · UNDERSTAND · TRY</span><h1 id="demoTitle">标准动作示范</h1><p>先看清身体怎样获得支撑，再找到适合自己的学习姿势。</p></div><button type="button" class="secondary-btn" data-go="studio">去坐姿练习</button></div>
          <div id="postureDemo"></div>
          <details class="clean-details"><summary>示范依据与适用范围</summary><p>八种活动各有合适的观察重点。写作业时可以稍向前倾，休息时可以靠向椅背。留意支撑是否舒适，也给自己留出变换姿势的机会。</p><p>参考 <a href="https://www.osha.gov/etools/computer-workstations/positions" target="_blank" rel="noopener">OSHA · 工作姿势与身体支撑</a>及<a href="https://www.chinacdc.cn/jkkp/mxfcrb/zlaz_14302/202509/t20250928_312742.html" target="_blank" rel="noopener">中国疾控中心 · 青少年读写姿势</a>。青少年读写时，“一尺、一拳、一寸”分别指眼睛与书本、胸口与桌沿、握笔手指与笔尖的参考距离。</p></details>
        </section>
      </main>
    </div>
  </div>

  <!-- Compatibility anchor for the unchanged background renderer; no obsolete page or controls. -->
  <div id="compareScene" hidden inert aria-hidden="true"></div>

  <div class="modal-backdrop" id="modalBackdrop" hidden>
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <button class="modal-close" id="modalClose" type="button" aria-label="关闭">×</button>
      <div id="modalBody"></div>
    </section>
  </div>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-detail.js?v=reference3"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-shape.js?v=reference3"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-limb-observation.js?v=reference3"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-store.js?v=restoreReview92"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-local-detector.js?v=reference3"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/healthverse.js?v=restoreReview92"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/reflection-quiz.mjs?v=single92"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/reflection-view.mjs?v=framecue94"></script>

  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/healthverse-spatial.js?v=controls82"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/posture-studio.mjs?v=single92"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/learning-experience.mjs?v=reference3"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/learning-journey.mjs?v=reference3"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/navigation-cleanup.mjs?v=scenes91"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/posture-demonstration.mjs?v=single92"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/first-person-page.mjs?v=reference3"></script>
<script type="module" src="${pageContext.request.contextPath}/assets/clay-js/scenario-entry.mjs?v=single92"></script>
</body>
</html>
