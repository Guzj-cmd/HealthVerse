# 2026-12-12 A 版细线条开场

## 设计与交互

本次发布采用四张预览中的第一版「细线条」。人物以空心圆和圆端线条表示，桌椅用薄荷绿，笔记本用浅蓝色。开场和工作台的背景、按钮、导航与图表采用同一套绿蓝配色。问卷、坐姿检测、测距、久坐提醒及本地记录沿用已有功能。

1. 访问 `public/index.jsp` 后，19 个部件从上方先后落下，约 3.2 秒拼成坐在笔记本电脑前的人。
2. 短暂停留后，电脑和桌子向左移，人物和椅子向右移。标题与“开始使用”按钮从中间显现，约 4.75 秒后可以进入工作台。
3. 点击“开始使用”进入 `public/index-clay.jsp#sense`。如果开场链接带有有效的模块片段，例如 `#sense/distance`，按钮会保留目标模块。开场页不加载检测脚本，也不申请摄像头权限。

点击“跳过动画”或按 Escape 可以直接显示最终画面，用户仍需点击“开始使用”才会进入工作台。动画结束后可以重播。系统启用减少动态效果时直接显示最终画面。手机上插图向下移动，为上方的标题和按钮留出空间。

## 发布范围

本地曾提供两版对比。发布入口直接引入 A 版的 `welcome-scene.svg`，原来的 `?style=a` 地址也可使用。生成脚本和页面都只依赖 A 版资源。

修改 `scripts/clay-functional-overrides/public/welcome-clay.jsp` 或 `scripts/welcome-scene.mjs` 后，运行 `node scripts/apply-posture-scope.mjs` 同步到 `src/main/webapp/public/`。开场布局和关键帧由 `welcome-intro.css` 控制，`intro-flow.mjs` 负责各阶段的计时与清理，`welcome-intro.mjs` 处理跳过、重播、焦点和页面跳转。

设计参考来自内置 image_gen 生成的 [A 版效果图](design-references/intro-minimal-line-a.png)。[生成提示词](design-references/intro-minimal-line-a.prompt.txt) 随图保存。网页中的插图由 SVG 实现，标题和按钮是可交互的页面元素。

## 验证

- 开场测试覆盖拼装和展开的顺序、跳过、重播、重复点击、减少动态效果、历史恢复和模块跳转。
- 已查看拼装完成和左右展开两个阶段的静态 SVG。浏览器动态画面尚未实测。
