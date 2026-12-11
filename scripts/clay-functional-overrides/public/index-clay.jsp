<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html><html lang="zh-CN"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="app-context" content="${pageContext.request.contextPath}"><meta name="theme-color" content="#ede5e8">
  <link rel="icon" href="data:,"><title>坐姿检测 · HealthVerse</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/posture-workspace.css?v=questions3">
  <script type="module" src="${pageContext.request.contextPath}/assets/js/posture-workspace.mjs?v=questions3"></script>
</head><body>
  <header class="chrome"><a class="brand" href="#sense"><span class="brand-mark">H</span>HealthVerse</a><span class="crumb" id="crumb">坐姿检测</span><span class="header-note">关注每一次舒适落座</span></header>
  <div class="workspace"><aside class="sidebar">
      <div class="sidebar-heading">我的健康空间<span>MY WELLBEING SPACE</span></div>
      <nav aria-label="主功能">
        <button data-view="questions" type="button"><i>?</i><span>询问问题</span><small>01</small></button>
        <button data-view="sense" class="active" aria-current="page" type="button"><i>⌁</i><span>坐姿检测</span><small>02</small></button>
        <button data-view="analytics" type="button"><i>▥</i><span>数据分析</span><small>03</small></button>
        <button data-view="ranking" type="button"><i>♜</i><span>排行榜</span><small>04</small></button>
      </nav><p class="sidebar-note">了解自己 · 观察变化<br>给身体留一点休息时间</p>
    </aside><main id="mainContent">
      <section data-screen="questions" aria-labelledby="questionsTitle" hidden inert>
        <div class="screen-head"><div><span class="eyebrow">A LITTLE ABOUT YOUR SETUP</span><h1 id="questionsTitle" tabindex="-1">询问问题</h1><p>按需回答五组问题，也可以不回答、直接开始。</p></div><span class="status" id="profileStatus">尚未设置</span></div>
        <form id="profileForm" class="panel question-panel" novalidate>
          <div class="question-intro"><p>每题均可跳过，尺寸留空也可继续。跳过的尺寸不会被猜测；提醒偏好使用明确标出的默认值。</p><button id="skipRemaining" type="button" class="skip-button">跳过剩余，直接使用</button></div>
          <ol class="step-list" id="questionStepLabels" aria-label="设置进度"></ol>
          <p id="questionProgress" class="field-note" role="status"></p>
          <div id="questionSteps"></div>
          <p class="field-note">回答只保存在此浏览器，不上传。已填过的项目也可以改为跳过；点击保存后会清除该项旧答案。</p>
          <p id="profileMessage" role="status"></p>
          <div class="form-actions"><button id="questionPrev" type="button">上一步</button><button id="skipQuestionStep" type="button" class="skip-button">本步不回答</button><button id="questionNext" type="button" class="primary">下一步</button><button id="saveProfile" type="submit" class="primary" hidden>保存并选择模块</button></div>
        </form>
      </section>
      <section data-screen="sense" aria-labelledby="senseTitle">
        <div id="modulePicker"><div class="screen-head"><div><span class="eyebrow">ONE STEP AT A TIME</span><h1 id="senseTitle" tabindex="-1">坐姿检测</h1><p>选择一个模块，开始今天的观察。</p></div></div>
          <div class="setup-banner"><div><strong id="setupSummary">先了解你的设备与习惯</strong><p id="setupDetail">回答几个问题，让测距和提醒使用你的设置。</p><p id="setupAvailability" class="field-note"></p></div><button type="button" data-route="questions">完善设置</button></div>
          <div class="module-grid">
            <button type="button" class="module-card panel" data-module="posture"><span class="module-number">01 / POSTURE</span><i>⌁</i><h2>坐姿检测</h2><p>观察上身与下身姿态，<br>持续偏离时给你提示。</p><span class="module-link">进入检测 →</span></button>
            <button type="button" class="module-card panel" data-module="distance"><span class="module-number">02 / DISTANCE</span><i>↔</i><h2>距离检测</h2><p>校准一次，了解眼睛与<br>屏幕、书本等的远近。</p><span class="module-link">选择测距方式 →</span></button>
            <button type="button" class="module-card panel" data-module="sitting"><span class="module-number">03 / TAKE A BREAK</span><i>◷</i><h2>久坐提醒</h2><p>专注一会儿，休息一会儿。<br>按你的节奏安排提醒。</p><span class="module-link">设置本轮计时 →</span></button>
          </div>
        </div>
        <div id="visionWorkspace" hidden>
          <button type="button" data-route="sense" class="back-button">← 返回模块选择</button>
          <div class="screen-head"><div><span class="eyebrow" id="visionEyebrow">POSTURE CHECK</span><h1 id="visionTitle" tabindex="-1">坐姿检测</h1><p id="visionDescription">让头部、双肩和髋部进入画面。</p></div><span class="status" id="visionStatus" role="status">等待输入</span></div>
          <div id="distanceSetup" class="panel distance-setup" hidden>
            <div class="form-grid"><label>检测目标<select id="distanceTarget"><option value="screen">屏幕</option><option value="book">书本</option><option value="other">其他物体</option></select></label><label>测距方式<select id="distanceMethod"><option value="face">正面校准 · 靠近屏幕的摄像头</option><option value="plane">侧面标定 · 画面平面估算</option></select></label></div>
            <div id="faceSetup"><label class="calibration-choice">正面校准依据<select id="faceCalibrationSource"><option value="measured">实测距离校准（优先使用）</option><option value="dimensions">头宽 + 相机参数粗估</option></select></label><p id="measuredCalibrationHelp">摄像头需固定在屏幕上沿附近。保持正对镜头，先用尺子量出眼睛到摄像头的距离，再采集 2 秒校准。结果作为屏幕距离参考；移动镜头后需重校。</p><div class="inline-fields"><label id="baselineField">实测眼睛到摄像头（厘米）<input id="baselineCm" type="number" min="15" max="200" step="1" placeholder="请先实际测量"></label><button type="button" id="calibrateFace" disabled>采集 2 秒，完成校准</button><button type="button" data-route="questions">补充校准信息</button></div><p id="headCalibrationHelp" hidden></p><p id="baselineProfileHint" class="field-note"></p></div>
            <div id="planeSetup" hidden><p>把摄像头固定在身体侧面。让眼睛、参照线和目标点尽量处在同一侧视平面，参照线应正对相机。依次点击参照线两端、阅读位置。结果是平面估算；移动相机或目标物后必须重新标定。</p><div class="inline-fields"><label>选择参照长度<select id="referenceType"><option value="referenceLength">尺子 / 其他参照物</option><option value="screenHeight">屏幕有效高度</option><option value="screenWidth">屏幕有效宽度</option><option value="bookLength">书本长边</option><option value="bookWidth">书本短边</option></select></label><strong id="referenceValue">—</strong><button type="button" id="markPlane" disabled>标出参照与目标（3 点）</button><button type="button" data-route="questions">修改尺寸</button></div></div>
            <p id="calibrationStatus" role="status">开启摄像头后进行校准。</p>
          </div>
          <div class="sense-grid"><article class="panel camera-card">
              <div class="camera-toolbar"><h2 id="cameraTitle">观察你的坐姿</h2><label><input type="checkbox" id="showSkeleton" checked> 显示辅助线</label></div>
              <div class="source-controls" role="group" aria-label="选择视觉输入"><button type="button" class="primary" id="startCameraBtn">启用摄像头</button><button type="button" id="importVideoBtn">导入视频</button><input id="videoFileInput" type="file" accept="video/*" hidden></div>
              <div class="scene"><div id="scenePlaceholder" class="scene-placeholder"><div class="posture-symbol" aria-hidden="true">⌁</div><h3>准备好，轻松坐下</h3><p id="inputHelp">让头部、双肩和髋部尽量进入画面。<br>选择上方一种方式开始检测。</p><span>视频在本机处理</span></div><div class="live-stage" id="liveStage" hidden><video id="visionVideo" playsinline muted aria-label="检测视频"></video><canvas id="visionCanvas" tabindex="0" aria-label="检测辅助线；标定时点击或触摸设置三个位置，方向键可调整位置，回车确认"></canvas><span class="mark-hint" id="markHint" hidden role="status"></span></div></div>
              <div class="camera-footer"><span id="sourceStatus" role="status">尚未启用视觉输入</span><div><button id="pauseBtn" type="button" disabled>暂停检测</button><button id="stopSourceBtn" type="button" disabled>停止并保存</button></div></div>
            </article><aside class="panel result-card" aria-label="检测结果"><span class="eyebrow">LIVE OBSERVATION</span><h2 id="resultTitle">当前坐姿</h2>
              <div class="finding"><h3 id="postureFinding" role="status">等待画面</h3><p id="postureAdvice">开始检测后，这里会显示判断。</p></div>
              <dl class="readings" id="postureReadings"><div><dt>上身姿态</dt><dd id="upperResult">—</dd></div><div><dt>下身姿态</dt><dd id="lowerResult">—</dd></div><div><dt>模型置信度</dt><dd id="confidenceResult">—</dd></div><div><dt>当前姿态持续</dt><dd id="durationResult">—</dd></div><div><dt>可见关键点</dt><dd id="landmarkResult">—</dd></div></dl>
              <dl class="readings" id="distanceReadings" hidden><div><dt>估算距离</dt><dd id="distanceResult">—</dd></div><div><dt>你的参考范围</dt><dd id="distanceRange">—</dd></div><div><dt>测量方式</dt><dd id="distanceBasis">等待校准</dd></div></dl>
              <p class="result-note" id="resultNote">检测结果供日常参考。有效观测时长会存入本机数据分析。</p><p id="sessionNote" class="field-note"></p>
            </aside></div>
        </div>
        <div id="sittingWorkspace" hidden><button type="button" data-route="sense" class="back-button">← 返回模块选择</button>
          <div class="screen-head"><div><span class="eyebrow">MAKE ROOM FOR A BREAK</span><h1 id="sittingTitle" tabindex="-1">久坐提醒</h1><p>确认坐下后开始计时，到时间提醒你休息。</p></div></div>
          <div class="timer-layout"><article class="panel timer-card"><span class="status" id="timerPhase">尚未开始</span><div class="timer-clock" id="timerClock" aria-label="剩余时间">40:00</div><p id="timerHint" role="status">准备好后，点击开始。</p><div class="timer-actions"><button id="startTimer" class="primary" type="button">我已坐下，开始计时</button><button id="pauseTimer" type="button" hidden>暂停</button><button id="startRest" class="primary" type="button" hidden>我去活动，开始休息</button><button id="endTimer" type="button" hidden>结束本轮</button></div></article>
          <aside class="panel timer-settings"><h2>本轮节奏</h2><label>连续坐（分钟）<input id="workMinutes" type="number" min="1" max="120" step="1"></label><label>休息（分钟）<input id="restMinutes" type="number" min="1" max="30" step="1"></label><p id="timerError" class="field-error" role="status"></p><p>这里使用手动计时，不通过摄像头判断你是否坐着。保持页面打开，后台提醒可能延迟；返回页面会校正剩余时间。</p><p>计时期间可以切换到其他模块，页面底部会保留提醒。</p><button type="button" data-route="questions">修改默认习惯</button></aside></div>
        </div>
      </section>
      <section data-screen="analytics" aria-labelledby="analyticsTitle" hidden inert>
        <div class="screen-head"><div><span class="eyebrow">YOUR OBSERVATIONS</span><h1 id="analyticsTitle" tabindex="-1">数据分析</h1><p>只汇总这台设备、此浏览器保存的真实记录。</p></div><label>时间范围<select id="analyticsRange"><option value="today">今天</option><option value="week">近 7 天</option><option value="all">全部记录</option></select></label></div>
        <div id="analyticsCards" class="stats-grid"></div><div class="panel data-panel"><h2>每天的观察</h2><div id="dailyChart" class="daily-chart"></div><p class="field-note">柱条为有效姿态 / 距离观测时长；视频导入记录单独标注，不计入每日榜。</p></div>
        <div class="panel data-panel"><div class="panel-heading"><h2>最近记录</h2><button type="button" id="exportRecords">导出记录</button></div><div id="sessionRecords"></div><p id="recordsStatus" role="status"></p></div>
      </section>
      <section data-screen="ranking" aria-labelledby="rankingTitle" hidden inert>
        <div class="screen-head"><div><span class="eyebrow">SMALL STEPS, EVERY DAY</span><h1 id="rankingTitle" tabindex="-1">排行榜</h1><p>我的每日榜 · 与过去的自己比较，按本机每日记录排序。</p></div><span class="status">本机记录</span></div>
        <div class="setup-banner"><div><strong>完成观察，记得休息</strong><p id="rankingRules">每日观察目标与休息记录共同计分。</p></div><button type="button" data-route="questions">调整目标</button></div>
        <div class="panel data-panel" id="rankingList"></div><p class="field-note">基础版尚未接入多人排名。仅摄像头有效观测与完成的休息计时参与评分，得分不是健康评价。</p>
      </section>
      <p id="storageStatus" class="storage-status" role="status" hidden></p>
    </main></div>
  <div class="timer-banner" id="timerBanner" hidden><span id="timerBannerText" role="status"></span><button type="button" data-route="sense/sitting">查看计时</button></div>
  <div class="toast" id="toast" role="status" hidden></div>
</body></html>
