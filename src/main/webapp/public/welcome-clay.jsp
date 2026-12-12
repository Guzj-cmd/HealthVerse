<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#dff5ef"><link rel="icon" href="data:,">
  <title>HealthVerse · 实时坐姿检测与分析</title>
  <meta name="description" content="从自然落座开始，观察坐姿、了解距离，为身体留一点休息时间。">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/posture-workspace.css?v=mintblue1">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/welcome-intro.css?v=line-a3">
  <script type="module" src="${pageContext.request.contextPath}/assets/js/welcome-intro.mjs?v=line-a3"></script>
</head><body class="intro-page">
  <main class="intro-screen" id="introScreen" data-stage="ready" aria-labelledby="introTitle">
    <header class="intro-top"><div class="intro-controls"><button type="button" id="introSkip" class="intro-quiet" hidden>跳过动画 <span aria-hidden="true">↗</span></button><button type="button" id="introReplay" class="intro-quiet" hidden>重播动画 <span aria-hidden="true">↺</span></button></div></header>
    <%@ include file="welcome-scene.svg" %>
    <section class="intro-copy" id="introCopy">
      <h1 id="introTitle">HealthVerse</h1>
      <p class="intro-subtitle"><span aria-hidden="true">——</span> 实时坐姿检测与分析</p>
      <a id="introStart" class="intro-start" href="${pageContext.request.contextPath}/public/index-clay.jsp#sense"><span>开始使用</span><span class="intro-start-arrow" aria-hidden="true">→</span></a>
    </section>
    <p id="introStatus" class="intro-status" role="status" aria-live="polite">准备好了，开始你的健康学习时光。</p>
    <noscript><p class="intro-noscript">动画需要 JavaScript；可以点击“开始使用”进入页面。</p></noscript>
  </main>
</body></html>
