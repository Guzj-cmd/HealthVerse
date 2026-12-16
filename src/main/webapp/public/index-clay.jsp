<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%
  response.setHeader("Cache-Control", "no-store");
  if (session.getAttribute("hvToken") == null)
    session.setAttribute("hvToken", java.util.UUID.randomUUID().toString());
%>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="hv-token" content="${sessionScope.hvToken}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="app-context" content="${pageContext.request.contextPath}">
  <meta name="theme-color" content="#f3f7fa">
  <link rel="icon" href="data:,">
  <title>HealthVerse · 个人健康 AI 工作台</title>
  <meta name="description" content="分析视频中的坐姿和环境，回看动作记录与提示。">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/healthverse-figure2.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/healthverse-soft-blue.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/healthverse-spatial.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/reflection.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/dense-view.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/learning-experience.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/navigation-cleanup.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/teaching-interaction.css?v=warm85">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/fairy-speech.css?v=guide88">
  <script type="importmap">{"imports":{"three":"${pageContext.request.contextPath}/assets/vendor/three/build/three.module.js","three/addons/":"${pageContext.request.contextPath}/assets/vendor/three/jsm/","${pageContext.request.contextPath}/assets/clay-js/reference-character.mjs?v=reference3":"${pageContext.request.contextPath}/assets/clay-js/reference-character.mjs?v=rocketbox80"}}</script>
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-theme.css?v=warm85">
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/reference-system.css?v=framecue93">
<link rel="preload" as="font" type="font/woff" crossorigin href="${pageContext.request.contextPath}/assets/fonts/lxgw-wenkai/WenKai-Regular.woff">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/insights.css?v=layout27">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/garden.css?v=depth12">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/cloud-workspace.css?v=sky5">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/cloud-type.css?v=3">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/review.css?v=2">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/input-launch.css?v=story7">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/pose-studio.css?v=story7">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/live-coach.css?v=journey5">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/personal-coach.css?v=layout27">
</head>
<body data-member="${sessionScope.hvId}">
  <%@ include file="/WEB-INF/member.jspf" %>
  <dialog id="hvSetup" aria-labelledby="hvTitle"></dialog>
  <dialog id="hvMeasure" aria-label="校准视距"></dialog>
  <dialog id="hvPopup" aria-label="坐姿助手"></dialog>
  <aside id="hvNudgeBox" role="status" hidden></aside>
  <div id="hvPreview" hidden><video id="hvFeed" playsinline muted autoplay></video><canvas id="hvMesh"></canvas><span id="hvCount"></span><span id="hvTrack"></span></div>
  <div role="status" id="hvNotice" hidden></div>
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
        <a class="home-title" href="${pageContext.request.contextPath}/public/index.jsp" title="重播入场动画">Health<span>Verse</span></a><b>/</b><span id="crumb">视频分析</span>
      </div>
      <div class="chrome-actions">
        <button type="button" class="icon-btn hvTool" id="hvFeedback" title="反馈与支持" aria-label="反馈与支持"><svg viewBox="0 0 24 24"><path d="M5 16a9 8 0 1 1 5 3l-6 2zM8 11h.2m4 0h.2m4 0h.2"/></svg></button>
        <button type="button" class="icon-btn hvTool" id="hvShare" title="分享进度" aria-label="分享进度"><svg viewBox="0 0 24 24"><path d="M2 11 21 3l-4 18-6-6-4 4v-5zM7 14 21 3"/></svg></button>
        <button type="button" id="memberBtn" title="我的账号" aria-haspopup="dialog">${empty sessionScope.hvId ? "登录 / 注册" : "我的账号"}</button>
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
          <button class="nav-item active" data-view="sense" type="button"><i class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/></svg></i><span>视频分析</span><em>01</em></button>
          <button class="nav-item" data-view="body" type="button"><i class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v5l3 2"/></svg></i><span>动作反思纠正</span><em>02</em></button>
          <button class="nav-item" data-view="analytics" type="button"><i class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 4v16h17M9 15v-4m5 4V5m5 10V8"/></svg></i><span>数据分析</span><em>03</em></button>
          <button class="nav-item" data-view="ranking" type="button"><i class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4h10v5c0 7-10 7-10 0zM7 6H3q0 6 5 6m9-6h4q0 6-5 6M12 14v5m-4 1h8"/></svg></i><span>排行榜</span><em>04</em></button>
          <button class="nav-item" data-view="mine" type="button"><i class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg></i><span>设置</span><em>05</em></button>
        </nav>

      </aside>

      <main class="content" id="mainContent">
        <section class="view active" data-screen="sense" aria-labelledby="senseTitle">
          <div class="screen-head">
            <div><span class="eyebrow">YOUR SPACE TO LEARN & GROW</span><h1 id="senseTitle">视频分析</h1><p>选择一种方式开始。保存后，可在「动作反思纠正」中回看关键时刻。</p></div>
            <div class="launch-summary">
              <i data-picture="target"></i><strong>今日观测</strong><span id="todayBrief"></span>
              <progress id="briefMeter" aria-label="今日目标进度" max="1" value="0"></progress>
              <button type="button" id="limitShortcut">监测时长</button>
            </div>
            <div class="status-cluster"><span class="status-pill live"><i></i><span id="visionStatusPill">等待视觉输入</span></span><button id="hvRange" type="button" hidden>校准视距</button><select id="hvNap" aria-label="定时暂停" hidden><option value="">定时暂停</option><option value="5">5 分钟</option><option value="15">15 分钟</option><option value="30">30 分钟</option><option value="60">1 小时</option></select><button class="secondary-btn" id="pauseBtn" type="button" disabled>暂停分析</button></div>
          </div>

          <div id="scenePlaceholder" class="input-launch">
            <div class="input-choices">
              <button type="button" id="startCameraBtn" class="input-choice">
                <svg aria-hidden="true" viewBox="0 0 260 170" class="input-art">
                  <defs>
                    <linearGradient id="camCase" x2=".4" y2="1"><stop stop-color="#9ceaff"/><stop offset=".34" stop-color="#51b2ff"/><stop offset="1" stop-color="#2974e7"/></linearGradient>
                    <linearGradient id="camRim" x2=".4" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#89c3ff"/></linearGradient>
                    <radialGradient id="camGlass" cx=".64" cy=".86" r=".8"><stop stop-color="#4197ff"/><stop offset=".5" stop-color="#183d8d"/><stop offset="1" stop-color="#152c5c"/></radialGradient>
                  </defs>
                  <ellipse cx="130" cy="151" rx="72" ry="9" fill="#4885cd" opacity=".18"/>
                  <g class="camera-art">
                    <path d="M117 97h25v42h-25z" fill="#2552a2"/>
                    <rect x="86" y="132" width="87" height="18" rx="9" fill="#2664c8"/>
                    <rect x="86" y="129" width="87" height="15" rx="7.5" fill="url(#camCase)"/>
                    <g transform="rotate(-7 130 73)">
                      <rect x="47" y="30" width="169" height="92" rx="37" fill="#164daa"/>
                      <rect x="43" y="24" width="169" height="90" rx="36" fill="url(#camCase)" stroke="#b5edff" stroke-width="2"/>
                      <path d="M58 46Q68 32 82 32h36" fill="none" stroke="#ddfaff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
                      <circle cx="129" cy="76" r="46" fill="#2357ad"/>
                      <circle cx="125" cy="69" r="46" fill="url(#camRim)"/>
                      <circle cx="125" cy="69" r="37" fill="#375eaa"/>
                      <circle cx="125" cy="70" r="32" fill="url(#camGlass)"/>
                      <circle cx="125" cy="70" r="19" fill="#102958"/>
                      <g class="lens-glint" fill="white"><circle cx="115" cy="59" r="8" opacity=".9"/><circle cx="136" cy="81" r="4" opacity=".7"/></g>
                      <circle cx="187" cy="63" r="7" fill="#ffdfb2"/><circle cx="187" cy="63" r="5" fill="#ff754b"/>
                      <path d="M61 64v10m6-10v10" stroke="#2665c4" stroke-width="3" stroke-linecap="round"/>
                    </g>
                  </g>
                  <path class="art-twinkle" d="M220 9q1 15 13 16-12 1-13 16-1-15-13-16 12-1 13-16" fill="#ffba43"/>
                </svg>
                <strong>实时监测</strong>
                <span>使用摄像头，实时查看坐姿变化</span>
                <span class="choice-go">开启摄像头 <b aria-hidden="true">→</b></span>
              </button>
              <button type="button" id="importVideoBtn" class="input-choice">
                <svg aria-hidden="true" viewBox="0 0 260 170" class="input-art">
                  <defs>
                    <linearGradient id="folderFace" x2=".25" y2="1"><stop stop-color="#ffe696"/><stop offset=".45" stop-color="#ffc359"/><stop offset="1" stop-color="#ff9e38"/></linearGradient>
                    <linearGradient id="filmFace" x2=".5" y2="1"><stop stop-color="#82ceff"/><stop offset="1" stop-color="#1c65d9"/></linearGradient>
                  </defs>
                  <ellipse cx="132" cy="151" rx="81" ry="9" fill="#b97337" opacity=".17"/>
                  <g transform="rotate(5 130 90)">
                    <path d="M49 126V48Q49 34 63 34h40l16 14h79q14 0 14 14v64q0 15-15 15H64q-15 0-15-15" fill="#e88129" stroke="#ffc54c" stroke-width="4"/>
                    <g class="video-slip">
                      <g transform="rotate(-13 136 77)">
                        <rect x="81" y="20" width="118" height="94" rx="14" fill="#b2c5dc"/>
                        <rect x="78" y="16" width="118" height="94" rx="14" fill="white"/>
                        <rect x="86" y="24" width="102" height="77" rx="10" fill="url(#filmFace)"/>
                        <path d="M128 39q0-4 4-2l22 13q4 2 0 5l-22 13q-4 2-4-2z" fill="#fff"/>
                      </g>
                    </g>
                    <g class="folder-lid">
                      <path d="M50 131 39 88Q36 73 53 73h158q14 0 10 15l-11 43q-3 14-17 14H67q-14 0-17-14" fill="#de7724"/>
                      <path d="M50 125 39 82Q36 67 53 67h158q14 0 10 15l-11 43q-3 14-17 14H67q-14 0-17-14" fill="url(#folderFace)" stroke="#ffe5a5" stroke-width="2"/>
                      <path d="M52 75h76" stroke="#fff5d5" stroke-width="4" stroke-linecap="round"/>
                      <path d="M130 119V89m-13 13 13-13 13 13" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
                    </g>
                  </g>
                  <path class="art-twinkle" d="M40 10q1 15 13 16-12 1-13 16-1-15-13-16 12-1 13-16" fill="#47a4ff"/>
                </svg>
                <strong>导入视频</strong>
                <span>选择本地视频，或拖到这里</span>
                <span class="choice-go">选择文件 <b aria-hidden="true">→</b></span>
              </button>
            </div>
            <input id="videoFileInput" type="file" accept="video/*" hidden>
            <section class="shoot-guide">
              <div class="entry-strip shoot-tips"><h2>拍摄准备</h2>
                <ol><li id="shootFrame">按实际入镜范围检测</li><li id="shootDevice">近拍看头肩，全景看整体坐姿</li></ol>
              </div>
              <div class="entry-strip launch-footer"><h2>先看示例</h2>
              <button id="realExampleBtn" type="button">▶ 实拍检测 · 22 秒</button>
              <button id="sampleVideoBtn" type="button">教学动画 <small>35 秒</small></button>
              <span id="launchStatus" role="status"></span>
            </div>
            </section>
          </div>
          <div class="sense-grid">
            <article class="camera-card panel">
              <div class="camera-toolbar">
                <span><b class="demo-badge" id="sourceStatus" data-state="idle">等待真实输入 · 本地处理</b></span>
                <div><button class="toolbar-chip active" data-overlay="skeleton" aria-pressed="true" type="button">姿态骨架</button><button class="toolbar-chip" data-overlay="objects" aria-pressed="false" type="button">场景标签</button></div>
                <button class="toolbar-chip" id="stopSourceBtn" type="button" disabled>结束分析</button>
              </div>
              <div class="scene hide-objects" id="scene">
                <div class="live-vision-stage" id="liveVisionStage" hidden>
                  <video id="visionVideo" playsinline muted aria-label="真实摄像头或导入视频画面"></video>
                  <canvas id="visionCanvas" aria-label="MediaPipe 实时姿态关键点覆盖层"></canvas>

                </div>
                <div class="scene-caption"><span id="visionSourceMetric">尚未启用视觉输入</span><span id="visionPoseMetric">姿态关键点 —</span><span id="visionFpsMetric">分析帧率 —</span><span id="temporalMetric">时序事件等待中</span></div>
              </div>
            </article>

            <aside class="agent panel" aria-labelledby="coachTitle">
              <div class="agent-title">
                <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 21h8l3-6 5 12 4-16 3 10h7" stroke="white" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.7"/></svg>
                <h2 id="coachTitle">坐姿助手</h2>
              </div>
              <section id="activeCoach" hidden>
                <div class="coach-time"><span>有效观测</span><strong id="trackedTime">00:00</strong></div>
                <div class="coach-window">
                <div class="reasoning-card">
                  <div class="card-kicker" id="coachPhase">当前观察</div>
                  <h3 id="agentFinding">寻找画面中的人</h3>
                  <p id="agentReason">请根据拍摄准备提示调整摄像头。</p>
                </div>
                <details class="coach-detail">
                  <summary><span>查看判断依据</span><span>返回当前观察</span></summary>
                  <div class="coach-readout" tabindex="0" aria-label="判断依据">
                  <div class="coach-metrics">
                    <span id="poseMetric">等待人体</span>
                    <span id="neckMetric">头颈偏移 —</span>
                    <span hidden id="shoulderMetric">肩线角度 —</span>
                    <span id="gapMetric"></span>
                    <span id="headOffset"></span><span id="trunkReadout"></span>
                    <span id="hvBack"></span><span id="shoulderReadout"></span><span id="armReadout"></span>
                    <span id="footReadout"></span><span id="supportReadout"></span>
                    <span id="timeReadout"></span>
                    <span id="objectMetric">工作区物体 —</span>
                    <span id="relationMetric">等待人–物关系</span>
                  </div>
                  <div id="taskDuration"></div>
                  <div id="modelEvidence"></div>
                  <div class="evidence-row"><span>躯干分类置信度</span><div class="confidence"><i id="confidenceBar" style="width:0%"></i></div><b id="confidenceText">—</b></div>
                  <div id="interruptReason"></div>
                  <button class="secondary-btn" id="evidenceBtn" type="button">查看识别详情</button>
                  </div>
                </details>
                </div>
                <div id="coachMeter">
                  <label for="coachProgress"><span id="meterName">持续观察</span><strong id="meterTime">0 / 5 秒</strong></label>
                  <progress id="coachProgress" max="5" value="0"></progress>
                </div>
                <div class="correction-row" aria-label="纠正判断">
                  <span>反馈这次判断</span>
                  <button data-correction="wrong" type="button">识别错误</button>
                  <button data-correction="needed" type="button">任务需要</button>
                  <button data-correction="mute" type="button">不再提醒</button>
                </div>
                <button id="coachPause" class="join-action" type="button">暂停查看</button>
              </section>
            </aside>
          </div>

              <details class="clean-details source-options"><summary>视频保存与识别</summary><div class="source-controls">
                <label class="toolbar-chip"><input id="archiveMotion" type="checkbox"> 在本机保存原片和动作，供反思回看</label>
                <label class="toolbar-chip"><input type="checkbox" data-scene-detector> 本机模型识别归档关键帧</label>
                <span class="source-privacy" data-scene-status></span>
              </div></details>
          <details class="clean-details analysis-details"><summary>查看分析数据</summary><div class="metric-grid">
            <article class="metric-card"><span>真实视觉输入</span><strong id="visionSummary">等待连接</strong><p id="visionSummaryDetail">启用摄像头或导入视频后开始本地分析</p></article>
            <article class="metric-card"><span>人–物空间关系</span><strong id="spatialSummary">尚未建立关系</strong><p id="spatialSummaryDetail">需要同时看到人体和工作区物体</p></article>
            <article class="metric-card"><span>时序行为</span><strong id="sessionBehavior">等待会话</strong><p>持续姿态使用真实帧时间累计</p></article>
            <article class="metric-card"><span>动作反思纠正</span><strong>我的动作记录</strong><p>查看已保存的学习场景，慢放并比较姿势变化。</p><button data-go="body" type="button">打开历史记录</button></article>
            <article class="metric-card"><span>Agent 工作状态</span><strong class="mint" id="agentStatusSummary">等待证据</strong><p id="agentStatusDetail">尚未形成建议</p></article>
          </div>
          </details>
        </section>

        <section class="view" data-screen="body" aria-labelledby="bodyTitle">
          <%@ include file="/WEB-INF/review-launch.jspf" %>
          <div id="reflectionVideoPanel" hidden>
            <input id="reflectionImports" type="file" accept="video/*" multiple hidden>
            <div class="review-progress">
              <span id="reflectionImportStatus" role="status"></span>
              <button id="cancelReflectionImports" type="button" hidden>停止分析</button>
              <small id="reflectionFrameTiming" hidden></small>
            </div>
            <div id="reflectionRoot"></div>
          </div>
          <details class="clean-details review-manage" id="reflectionRecordsPanel" hidden>
            <summary>记录管理</summary>
            <p>导入的视频和动作记录保存在当前浏览器。分析时会将视频交给本机服务读取时间戳。</p>
            <button id="exportBtn" class="secondary-btn" type="button">导出数据摘要</button>
            <button id="clearMemory" class="secondary-btn" type="button">管理本机数据</button>
            <div id="reflectionAttempts"></div>
            <div id="savedPreferences" hidden><p id="memoryCount"></p><div id="memoryItems"></div><div id="legacyExperiments"></div></div>
          </details>
        </section>

        <%@ include file="/WEB-INF/observations.jspf" %>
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

  <script src="${pageContext.request.contextPath}/assets/observation-core.js?v=framing1"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-detail.js?v=reference3"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-shape.js?v=reference3"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-limb-observation.js?v=reference3"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-store.js?v=members2"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/reflection-local-detector.js?v=reference3"></script>
  <script src="${pageContext.request.contextPath}/assets/clay-js/healthverse.js?v=scene1"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/reflection-view.mjs?v=layout27"></script>

  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/healthverse-spatial.js?v=local27"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/learning-experience.mjs?v=stable1"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/learning-journey.mjs?v=review4"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/navigation-cleanup.mjs?v=route28"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/insights.mjs?v=scene1"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/accounts.mjs?v=layout27"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/personal-coach.mjs?v=scene1"></script>
  <script type="module" src="${pageContext.request.contextPath}/assets/coach.mjs?v=scene1"></script>
  <dialog id="analysisTour" aria-label="视频分析教学示例">
    <video src="${pageContext.request.contextPath}/assets/arrival/analysis-tour.mp4" preload="none" controls playsinline muted aria-label="短暂前倾、持续前倾、左倾与调整"></video>
    <footer>
      <button type="button" data-tour="0">开始观察</button>
      <button type="button" data-tour="7.5">持续前倾</button>
      <button type="button" data-tour="20">躯干左倾</button>
      <button type="button" data-tour="31">调整后</button>
      <button type="button" class="tour-close">关闭示例</button>
    </footer>
  </dialog>
</body>
</html>
