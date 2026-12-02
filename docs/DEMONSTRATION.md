# 标准动作示范

入口：`public/index.jsp#demonstration`。背景与原有练习、反思页面保持独立。

## 交互

用户选择使用电脑、读书、写字、整理桌面、坐上椅子或起身休息。每条示范是连续编排的教学动画，支持暂停、慢放、拖动时间轴、重播和三个观察方向。动作来自教学编排，不宣称由模型从视频恢复，也不会写入练习通关记录。

关键节点自动暂停。立体蓝色小精灵进入场景；HTML气泡的尖角通过三维嘴部投影连接，随相机变化更新。文字持续到用户点击继续，没有自动消失计时。页面离开时停止播放与讲解。

电脑任务在17秒展示屏幕与头颈的关系，24秒讲键盘与肩臂；读书任务在入座后抬起书架，17秒展示视线、书页与头颈的关系，24秒提醒避免持续前伸；写字任务先演示扶纸和握笔，随后观察身体是否越写越靠近。不是把同一套提示换成不同道具。

## 空间接触修正

- 桌面、键盘、书本、显示器使用统一桌面坐标，显示器和键盘与人物中线对齐。键盘前方留9厘米模型边距，书本平放时约5.7厘米；这些是场景尺寸，不是适用于所有青少年的医学阈值。
- 入座前工作区留出净空，坐稳后靠近，起身前先移开。脚底使用已有网格接触校准。
- 手从身体附近先抬起、越过桌沿，再降至操作区域；退回时反向经过同一路径。手掌、手指和前臂的实际蒙皮顶点参与桌面、键盘和书本支撑面检查。腕部逆运动学修正保持掌面方向，笔尖继续指向纸面。
- 阅读书架承托倾斜书本，双手放在两侧桌面，不以悬空双手托住整本书。

## 童声

先使用官方Qwen VoiceDesign公开演示生成虚构的小精灵童声参考，之后用本地Qwen3-TTS 0.6B Base合成各段固定文案。没有使用真实儿童录音或上传用户视频。全部本地模型与缓存位于D盘。音频在`assets/audio/fairy/`，`manifest.json`以完整文案映射音频。

浏览器播放预生成WAV，`playbackRate=1`，不再调用成人系统音色或升高音调。缺失文件显示未就绪，不回退成成人声。音色自然度仍需实际试听确认。

生成脚本：`scripts/studio-lessons/generate-fairy-voice.py --local --batch`。本地运行环境位于`D:/CodexData/HealthVerse/fairy-tts-env`，模型位于`D:/CodexData/HealthVerse/runtime-models/qwen3-tts-0.6b`。

## 验证与范围

`verify-demonstration.cjs`连续播放全部六条时间线，记录时刻与节点，检查暂停保持、脚底接触、腿部网格与桌板相交、手部支撑面穿插、键盘与书本边距、屏幕中线、慢放与导航离开。检查的是当前教学轨迹，不是任意姿态的通用碰撞证明。

背景校验：`scripts/check-background.py`。实际截图和回归记录存放在`docs/demonstration-evidence/`。

参考：
- [OSHA工作站指引](https://www.osha.gov/etools/computer-workstations/)：屏幕位置、身体对齐、手臂与足部支撑。
- [香港卫生署学生健康服务](https://www.studenthealth.gov.hk/english/health/health_bsh/health_bsh_gphs.html)：青少年坐姿及桌椅适配。
- [Qwen3-TTS官方代码](https://github.com/QwenLM/Qwen3-TTS)：Voice Design then Clone流程。

书架倾角为教学情境设计，不是论文训练结果或唯一正确角度。
