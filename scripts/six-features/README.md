# 六项交互验收

需要本地已运行的 Tomcat 和可用的 Chrome / Playwright。测试使用独立临时浏览器上下文，不控制用户桌面，不启用用户摄像头。

- `node scripts/six-features/layout-check.mjs`：任务多解、鼠标与键盘边界、书写区占位。
- `verify-six-ui.cjs`：三处空间导航、任务失败和多解、撤销、展开收回同一播放器、引导阶段限制。
- `verify-six-drag-play.cjs`：在真实 Canvas 上完成20次指针移动后撤销，并正常速度播放完整30.139秒原片。为了获取场景投影点，测试仅在其自身上下文路由注入探针，不改部署代码。
- `verify-six-real.cjs`：真实导入、逐帧模型推理、确认、保存、刷新持久化、原片定位与删除。用 `HV_VIDEO_FIXTURE` 指定至少5秒的独立视频，不能用原片充当验证。测试提交的“调整”文案明确标为软件验收，不作为真实改善案例。分析可耗时数分钟。
- `verify-six-export.cjs`：使用上一测试留下的真实分析统计作为 UI 测试记录，检查导出与清空全部记忆。

环境变量 `HV_PLAYWRIGHT_MODULE` 可指定现有 Playwright 模块绝对路径；`HV_BASE_URL` 可覆盖部署网址。截图和运行 JSON 写到脚本所在目录。部署本轮的验收结果与截图已存入 `docs/six-features-evidence/`，原视频和逐帧大数据未复制进该目录。

