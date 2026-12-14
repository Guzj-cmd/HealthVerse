<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/scenario-entry.css?v=warm85">

  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="app-context" content="${pageContext.request.contextPath}">
  <meta name="theme-color" content="#f3f7fa">
  <link rel="icon" href="data:,">
  <title>第一人称体验 · HealthVerse</title>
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
  <script type="importmap">{"imports":{"three":"${pageContext.request.contextPath}/assets/vendor/three/build/three.module.js","three/addons/":"${pageContext.request.contextPath}/assets/vendor/three/jsm/","${pageContext.request.contextPath}/assets/clay-js/demonstration-scene.mjs?v=reference3":"${pageContext.request.contextPath}/assets/clay-js/demonstration-scene.mjs?v=rocketbox80","${pageContext.request.contextPath}/assets/clay-js/reference-character.mjs?v=reference3":"${pageContext.request.contextPath}/assets/clay-js/reference-character.mjs?v=rocketbox80"}}</script>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/immersive-view.css?v=warm85">
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/first-person.css?v=warm85"><link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-theme.css?v=warm85">
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/scene-journey.css?v=warm85">
<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/reference-system.css?v=scenes91">
<link rel="preload" as="font" type="font/woff" crossorigin href="${pageContext.request.contextPath}/assets/fonts/lxgw-wenkai/WenKai-Regular.woff">
  <script type="module" src="${pageContext.request.contextPath}/assets/clay-js/scenario-entry.mjs?v=single92"></script>
</head><body data-first-person="true">        <section class="view active" data-screen="studio" aria-labelledby="studioTitle">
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
<p id="firstPersonLoading" role="status">正在准备你的学习空间…</p><script type="module" src="${pageContext.request.contextPath}/assets/clay-js/posture-studio.mjs?v=single92"></script><script type="module" src="${pageContext.request.contextPath}/assets/clay-js/first-person-frame.mjs?v=reference3"></script></body></html>
