<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#86cfff">
  <title>HealthVerse · 实时坐姿检测与分析</title>
  <link rel="icon" href="data:,">
  <script>
    // Existing bookmarks for specific tools should never be gated by the opening.
    function openWorkspaceLink(){
      if (/^#(sense|settings|mine|analytics|ranking|reflection|reflection-mine|reflection-demo|reflection-example|records|memory|experiment)$/.test(location.hash))
        location.replace('${pageContext.request.contextPath}/public/index-clay.jsp'+location.search+location.hash);
    }
    openWorkspaceLink();
    addEventListener('hashchange',openWorkspaceLink);
  </script>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/arrival/flight.css?v=drop2">
  <script type="importmap">{"imports":{"three":"${pageContext.request.contextPath}/assets/vendor/three/build/three.module.js","three/addons/":"${pageContext.request.contextPath}/assets/vendor/three/jsm/"}}</script>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/cloud-type.css?v=3">
</head>
<body>
  <main id="arrival" data-stage="ready">
    <canvas id="sky" aria-hidden="true"></canvas>
    <div class="light" aria-hidden="true"></div>
    <section class="welcome" aria-labelledby="title">
      <svg class="pulse" viewBox="0 0 136 42" aria-hidden="true">
        <path d="M3 25H44Q48 25 50 21L55 13L63 35L73 5L81 25H126" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" pathLength="1"/>
        <circle cx="127" cy="25" r="5" fill="#ff7759"/>
      </svg>
      <h1 id="title">Health<span>Verse</span></h1>
      <p>实时坐姿检测与分析</p>
      <a id="enter" href="${pageContext.request.contextPath}/public/index-clay.jsp#sense">开始使用
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>
      </a>
    </section>
    <button id="motion" type="button" hidden>跳过动画</button>
    <div class="fade" aria-hidden="true"></div>
  </main>
  <script type="module" src="${pageContext.request.contextPath}/assets/arrival/flight.mjs?v=smooth19"></script>
</body>
</html>
