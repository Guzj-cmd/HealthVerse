# 四栏页面验收

先部署当前 WAR 到本地 Tomcat，设置 HV_PLAYWRIGHT_MODULE 为已安装的 Playwright 包路径。默认浏览器为 Chrome、默认 URL 为 http://localhost:8080/HealthVerse_Submission/public/index.jsp。

依次运行：
1. node scripts/page-flow/verify-clean.cjs
2. 设置 HV_VIDEO_FIXTURE 为独立的至少5秒可见人体视频，再运行 verify-clean-real.cjs。
3. 真实视频分析完成生成 clean-real-qa.json 后，运行 verify-clean-export.cjs。

测试只在新建隔离浏览器上下文中创建数据；导出/删除检查不操作用户浏览器记录。图片和 QA 文件生成在脚本目录。视频推理耗时取决于本机性能。测试结果不代表健康改善或新增模型训练。

背景验收：python scripts/check-background.py。

