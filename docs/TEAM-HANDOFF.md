# 2026-12-01 最新交接入口

请先阅读 [NEXT-AGENT-20261201.md](NEXT-AGENT-20261201.md)。当前为六个栏目和 clay 默认入口，下面的四栏描述属于此前版本。本轮视觉改动仍未获用户验收，尤其是人物与场景的 3D 质感；用户已要求保留现版并交接，勿将待完成项标为已完成。

# 此前页面结构

四栏功能及交互以 [PAGE-FLOW.md](PAGE-FLOW.md) 为准。旧六功能文档记录实现过程，不再代表现有导航。

# HealthVerse 协作开发与联调对接

这份文档面向共同维护青少年学习空间工作台的成员。当前页面为视频分析、动作反思、坐姿练习、判断挑战。Health Agent 在视频分析页右侧。反思课堂暂停与练习点选约定见 [TEACHING-INTERACTION.md](TEACHING-INTERACTION.md)。

## 从克隆到第一次请求

需要 JDK 8 或兼容版本、Tomcat 9 和现代浏览器。以下 PowerShell 命令在仓库根目录执行，假定 `CATALINA_HOME` 已指向本机 Tomcat 9，开发依赖缓存放在 D 盘。

```powershell
git clone https://github.com/Guzj-cmd/HealthVerse.git
cd HealthVerse
.\mvnw.cmd "-Dmaven.repo.local=D:\CodexData\HealthVerse\m2" package
if ($LASTEXITCODE -ne 0) { throw "构建失败，请先检查 Maven 输出" }
Copy-Item target\HealthVerse_Submission.war (Join-Path $env:CATALINA_HOME 'webapps') -Force
# Tomcat 尚未运行时执行
& (Join-Path $env:CATALINA_HOME 'bin\startup.bat')
```

等待部署完成，访问 [工作台](http://localhost:8080/HealthVerse_Submission/public/index.jsp)。应用默认上下文为 `/HealthVerse_Submission`，若修改 WAR 名称或端口，同时修改联调地址。首次启用摄像头或导入视频时，浏览器需要能访问视觉运行库和模型下载地址。摄像头需要授权，远程访问请使用 HTTPS。

## 改一个功能，需要和谁对接

以下按工作内容分工，具体负责人由团队认领。提交改动时把受影响的接口、资源和验收结果交给表中相邻模块的同伴。

| 工作内容 | 代码入口 | 联调约定 |
| --- | --- | --- |
| 页面、导航、交互 | [index.jsp](../src/main/webapp/public/index.jsp)、[healthverse.js](../src/main/webapp/assets/js/healthverse.js) | JSP 的元素 ID、导航键和按钮事件相互对应。修改页面入口时同步检查演示路径。 |
| 3D 学习空间 | [空间渲染](../src/main/webapp/assets/js/healthverse-spatial.js)、[空间样式](../src/main/webapp/assets/css/healthverse-spatial.css)、[资源出处](SPATIAL-EXPERIENCE.md) | 学生角色和桌面用于方案预览。选中方案、调整高度和切换原布局后，核对屏幕和物体位置。角色加载与摄像头授权分别验收。 |
| 浏览器视觉与训练 | [训练说明](../machine-learning/README.md)、[姿态推理](../src/main/webapp/assets/js/posture-inference.mjs)、[空间关系](../src/main/webapp/assets/js/spatial-inference.mjs) | 更换分类器时同步交付特征顺序、类别映射、测试集指标和浏览器可读的权重。当前页面加载 `assets/models/posture-classifiers-v1.json`。用同一段授权视频在浏览器回归。 |
| Java Agent | [Servlet 映射](../src/main/webapp/WEB-INF/web.xml)、[请求与响应对象](../src/main/java/com/example/healthverse/pojo/)、[服务层](../src/main/java/com/example/healthverse/service/) | 前端发送任务、约束和视觉摘要。改字段时同步修改请求组装、Java 类型、示例请求和接口测试。 |
| 联邦状态 | [协调器与客户端](../machine-learning/federated/)、[状态读取](../src/main/java/com/example/healthverse/service/FederatedStatusService.java) | 配置 `HV_FED_STATUS_URL` 后，在隐私控制中核对协调器状态。本机保存的参与意愿和真实客户端训练轮次分别记录。 |

## 浏览器与后端接口

下列路径均相对于应用上下文，返回 JSON。

| 方法与路径 | 请求 | 成功响应 |
| --- | --- | --- |
| `GET /api/health` | 无请求体 | `ok`、`agentConfigured`、`provider`、`safetyMode`、`federated`。其中 `agentConfigured` 表示已配置服务；模型请求是否成功以实际回复为准。 |
| `POST /api/agent` | UTF-8 JSON。必填字符串 `message`，最多 2000 个 Java 字符单位。可选对象 `context`。 | `title`、`reply`、`source` 为字符串，`degraded` 为布尔值。远程回复使用 `remote-agent`；本地回退也可以返回 HTTP 200，联调时检查 `degraded`。 |

发送 Agent 请求时，前端可附 `task`、`visualSource`、`observations`、`objects`、`spatialRelations`、`temporalEvidence`、`evidenceBoundary`、`userControl`。物体项含 `type/label/confidence/box`，关系项含 `type/label/severity/confidence/evidence`。原始视频在浏览器处理。远程 Agent 可接收消息和这些派生证据，联调使用获准的素材或样例请求。

后端校验失败会返回 `{"error":"错误码"}`。空消息对应 400 `message_required`，超长消息对应 400 `message_too_long`，JSON 解析失败对应 400 `invalid_json`，请求体超过 32 KiB 的声明长度或超过读取字符上限对应 413 `request_too_large`。

```powershell
$base = 'http://localhost:8080/HealthVerse_Submission'
Invoke-RestMethod "$base/api/health"
# 使用仓库内的课程示例消息执行一次完整联调
.\scripts\agent-smoke.ps1 -BaseUrl $base
# 空请求体对象应返回 HTTP 400 和 message_required
curl.exe -i -H 'Content-Type: application/json' --data '{}' "$base/api/agent"
```

若要联调远程模型，在启动 Tomcat 的进程环境中设置 `AI_PROVIDER`、`AI_API_URL`、`AI_MODEL`、`AI_API_KEY`，配置更改后重启实例。密钥通过团队私有渠道交接。Satori 侧车地址为可选配置 `SATORI_BRIDGE_URL`。完整配置见[项目说明](../README.md)。

## 提交前一起验收

1. **构建与首屏**。运行上面的 `package`，确认测试通过。打开工作台，检查导航入口及学生模型加载，再进入“人物细节”和“俯视”。
2. **真实输入**。导入一段包含人物和桌面物体的授权视频，检查播放、关键点、物体与关系提示。暂停后检查分析停止，结束输入后检查界面回到等待状态。另用已授权摄像头检查开始和停止。
3. **Agent**。发送示例请求，记录 HTTP 状态、`source` 和 `degraded`。在页面内给出“桌面右侧要留给写字”的限制，核对显示结果和当前输入证据。
4. **方案与记录**。切换方案 A/B、拖动屏幕高度、对比原始布局。进入自我实验后分别记录基线和方案阶段，确认保存后在个人健康记忆中核对记录，再测试删除。个人记录存于当前浏览器的 localStorage。
5. **交接**。在分支上提交并发起 PR，注明复现步骤、测试环境、实际结果和未测项。UI 变更附前后截图，模型变更附冻结评估结果。提交前检查暂存区，保留本机密钥、私人视频和受限训练集在本地。

当前可直接联调的交互包括旋转、预设视角、物体点选、方案对比和高度滑块。自由拖放书桌物体、点选人体部位读取证据仍属于设计建议。模型测试集的指标与青少年实景效果需要分别评估。

## 历史视频反思与坐姿判断

本次环境迭代通过两段实际视频记录回归。书桌样例长 30 秒，共 121 个采样点；厨房样例长 9 秒，共 36 个采样点。将两组记录拼成测试时间轴后，已验证场景切换、证据图联动和逐段回看。三维展示中，检测框与原始轮廓可以单独核对。显示器支架、光照、窗景、书架等教学呈现不参与姿势判断。「教学布景」可隐藏窗景、书架与地毯。

画面对照见[本次布景调整前](screenshots/reflection-before-interior.png)、[学习室近景](screenshots/reflection-study-interior.png)、[学习室全景](screenshots/reflection-study-wide.png)、[厨房近景](screenshots/reflection-kitchen-interior.png)和[判断挑战](screenshots/judgment-challenge.png)。

进入 `public/index.jsp#reflection`，从「从旧视频生成反思记录」补录素材。归档保存在当前浏览器的 IndexedDB。每帧姿势预测与动作回放补间分别处理。老师讲解和判断题均使用原始姿态预测。场景从每段镜头的物体框、背景采样色和区域轮廓生成。点击「看整个环境」检查布置，展开「查看原画面中的空间位置」核对检测依据。源视频没有提供的深度、材质和承托面属于教学展示。

进入 `public/index.jsp#judgment`，或在动作反思页点击「用我的记录练判断」。程序读取最近五次个人记录，按重复次数和持续时间选择学习情境。题库要求肩、髋可见，连续观察至少五秒，分类置信度达到训练模型阈值且至少为 0.8。无足够个人证据时会显示「通用练习」。第一题作答后可切换三种姿势来比较，之后依次练习环境调整、提醒时机和效果验证，最后可重做错题。

### 用真实视频生成回访场景

在 Tomcat 的 `public/index.jsp#reflection-example` 打开书桌实测场景。该只读入口使用内置 `workspace.mp4` 的归档。用每条记录的 `sourceFrameIndex` 和 `t` 与原视频对齐；物体检测的关键帧数单独统计。发布资源保存坐标、边界、颜色、姿势和模型结果。使用新视频时，从反思页导入视频并启用本机环境检测。已有记录可以重新导入原视频以获取这些数据。

检测服务启动及接口见 [本机环境物体检测](../scripts/scene-detector/README.md)。`reflection-environment.mjs` 在同一镜头内按位置匹配物体实例。`reflection-shape.js` 提取可见边界，`reflection-observed-geometry.mjs` 生成相应网格。`reflection-room.mjs` 负责摆放和类别模型。点击场景物件可查看建模依据。单目深度、背面和工位朝向均为估计值。

### 原始视频帧与动作回放

动作反思导入时把所选视频发给本机的 `POST http://127.0.0.1:18769/timeline`，按解码时间戳逐帧读取，每帧保存 `sourceFrameIndex` 和源时间 `t`。若本机服务离线、时间戳缺失或顺序异常，导入栏会说明本次采用 10 Hz 采样。摄像头以最多约 10 Hz 保存动作，姿势分类每约 250 毫秒更新，`posture.sampledAt` 指向产生该结果的采样时刻。

人体检测使用 EfficientDet 得到人物区域，再以 MediaPipe Pose Landmarker Full 提取全图坐标与估计的米制骨架。肩、肘、腕有足够证据时可以在椅背遮住骨盆的情况下单独驱动上身。归档同时保留观测和可见度；慢动作根据关节相对方向补间。完整模型来自 [Google MediaPipe 模型分发](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task)，发布文件 SHA-256 为 `5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1`。

全屏任务通过 `HealthVerseSceneArchive.forJob(jobId,fileOrNull,{example,signal,onProgress})` 读取或生成专属归档。首次分析个人视频需要原文件；再次打开会按 IndexedDB 会话中的 `denseJobId` 读取已完成的记录。只读教学样例由 `example:true` 明确指定。删除任务时调用 `removeJob(jobId)`，会取消尚未结束的写入并清理该任务生成的本机数据。

### 各功能页共用的立体场景

从任意功能页展开立体场景，或直接打开 `public/index.jsp#dense-scene`。默认视图装配独立的学生、家具和设备网格。用物件列表选中某个实例，拖动旋转视角，或拖时间轴查看不同姿势。切到「空间证据」可检查源像素对应的相对深度和帧间运动。用户转动观看镜头时，学生仍以录像的相机方向为准。

同一镜头中的同类物件按位置逐个关联。对支持的物件，建模结合类别结构、可见轮廓、摆放位置和颜色。可移动小物体的位置随可靠的检测更新。背面的形状和物件厚度来自模型估计。逐像素运动与逐帧深度的覆盖率不能用作物体类别或姿势判断的准确率。

手部接触使用桌板、键区和鼠标的独立承托面。建模尺寸采用场景坐标；回放中的毫米间距只用于检查模型表面是否穿插或悬浮。头部朝向与眼神来自两条独立的观测，归档中的 `faceObservation.head` 使用原相机坐标，`gaze` 保存可见虹膜相对眼裂的偏移。人脸朝向使用三个轴描述，眼部证据缺失时界面显示「眼神未观测」。眼神不用于推断学生注意力或识别屏幕上的注视目标。


回放下肢使用髋、膝、踝及脚尖的画面位置、可见度和米制方向生成固定腿长的关节动作。高抬膝、脚踝离地和踏步可随观测变化。短遮挡用同一镜头邻帧补间，持续缺少下身时界面标明参考动作。落脚用 FBX 鞋底四个蒙皮分区校准。回放返回的 `legs[i].soleHeel`、`soleBall` 位于学生局部坐标，`planted` 表示该鞋在本帧接近地面。内置录像在 3.993 秒坐稳与 27.994 秒站稳时，四个测点距场景地面最大约 0.23 毫米。源视频之外的背面、离地高度和未观察到的肢体位置都是估计值。

正脸动态回归用 20.56 秒的现有眨眼录像验证脸部和虹膜输出可分别缺失。514 帧均有脸部朝向，其中 230 帧满足双眼虹膜条件。动作反思以 5 秒的独立厨房片段验证普通历史导入，150 个归档索引与原始解码时间戳逐帧匹配。上述数量均为检出覆盖率。

### 新视频与遮挡回放的核对方法

从「全景逐帧重建」导入自己的文件，用「本视频的观测覆盖」核对双肩、左右腕、头向、眼神和扩展物件的实际观测数。「录像方向」以源相机方向构图，「正面」和「侧面」以当前人物为参照。展开「补全依据」可查看每段上臂、前臂、大腿和小腿的来源。短时遮挡用前后帧连接，较长遮挡优先结合本次录像中同侧相邻肢段的方向和单目姿态模型，再以姿势及接触条件补足。一直在镜头外的肢体可以有多种合理姿势，回放选择一组连贯的结果。

这一轮用独立的肩推视频检查高举动作。在原图腕、肘、肩可见且图像与三维骨架均给出腕高于肩的 53 个单侧观测中，旧版回放为 0/53，修正后为 53/53。此检查只衡量手腕是否超过肩部。厨房视频 JNLCW 的九秒片段有 270 帧，使用普通文件导入，获得 254 帧三维人体骨架、270 帧脸部朝向和 10 帧双眼虹膜观测。另将其中连续 7 帧可见的左腕和手指观测隐藏，补间结果与遮挡前回放的前臂方向相差 0.55°–3.84°；对照来自同一模型的完整输入。上述数值各自对应特定视频与检查项。

在「动作反思」选择「双脚近景」可以复查接地。示例约第 4 秒，修复前左右前脚掌分别高出场景地面 52.7 和 52.4 毫米。改为分别约束支撑脚后跟和前掌的内外侧鞋底后，该帧和约第 28 秒的测点距地面均在 0.23 毫米以内。约第 26.46 秒的收膝保留离地。数值取自回放鞋底网格，源画面遮挡处的支撑状态为推断。[修改前后实拍对照](screenshots/reflection-sole-before-after.png)

每次连续镜头准备完成后调用 `prepareMotionContinuity`。回放读取派生的 `playbackLandmarks` 和 `playbackWorldLandmarks`，源 `landmarks` 和 `worldLandmarks` 保留。根部位置、躯干朝向、腿部证据的连续化均按原视频秒数计算。计量脚本同时检查原坐标、FBX 实际关节和鞋底。书桌录像 0–24 秒的相邻帧根部位移第 95 百分位由 13.3 厘米降至 1.5 厘米。单目估计的相邻帧平滑程度与临床姿势准确率分别评估。

### 坐垫承托与连续回放复核

先看书桌示例第 3.58 秒与第 25.00 秒的斜侧视角，再切到第 12.94 秒的侧视。原片看得到学生仍在椅上，桌板和椅侧挡住部分膝腿与臀部。回放同时检查骨盆是否投影在椅面内、左右臀部蒙皮到坐垫顶的距离和鞋底位置。起身时解除坐垫约束。原片中的真实接触高度未知。[原片与两版网页的观察记录](screenshots/replay-seat-visual-review.png)

反思页按实际经过的时间和所选倍速从源时间轴取姿态。单次绘制最多推进约 67 毫秒（原速），长时间阻塞后从邻近姿态继续；切到后台时暂停。浏览器内的反思页和全景抽象场景均显示源帧间插值；查看空间证据时显示所选源帧的实际深度。运行 `node scripts/check-replay-continuity.mjs` 可以从真实归档复核三秒遮挡、实际离场与无人的空镜。屏蔽第 2–5 秒的人体观测，原版有 58 帧空椅，修复后 72 个受测帧持续显示补全的人物。其他画面证据原样保留。[同一原片的遮挡测试](screenshots/replay-occlusion-before-after.png) · [连续轨迹对照](screenshots/motion-timeline-before-after.png)

反思回放以浏览器读取的原片时长为结束点。书桌示例的末条姿态记录是 29.949 秒，原片为 30.139 秒。完整文件记录使用 sourceDuration，旧记录缺少原片时长时显示「记录至」。全景页在到达尚在生成的最后一帧时等待下一帧。

反思页用珊瑚色标出已观测到的躯干或膝部，颜色随人物蒙皮移动，家具会自然遮住身体。提示卡显示观测时间，同一镜头内两次提示的起始时间至少相隔六秒，点「保留提示」可在播放或拖动时继续阅读。人物离开或依据不足时撤下身体高亮。[身体表面高亮实测](screenshots/replay-body-highlight.png)

### 离场时的步态与家具避让

当人物确实朝画面边缘移动，最后几帧的检测框可能因截断而停住。回放读取末段骨盆位置及速度，短暂延续离场趋势。看得清的关节跟随原片，脚部受遮挡时按位移补全左右迈步和摆臂。动作片段取自 Cesium 的 Cesium Man（CC BY 4.0），经提取和归一化后用于低置信度补全。足部接触的处理参考 WHAM，项目没有运行 WHAM 的网络。[Cesium Man 资产与授权](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan) · [WHAM 论文](https://openaccess.thecvf.com/content/CVPR2024/html/Shin_WHAM_Reconstructing_World-grounded_Humans_with_Accurate_3D_Motion_CVPR_2024_paper.html)

以书桌示例 721 个记录帧检查人物与家具碰撞体。27.8 秒后仍可见人物的 49 帧中，受检躯干与四肢均无检测到的交叠。全段最大残余交叠约 4.9 毫米。该值衡量虚拟场景几何，对遮挡处的真实脚步和物体深度无法给出同等精度。运行 `node scripts/check-replay-continuity.mjs` 可检查静坐遮挡、离场方向、空镜和提示切换。[原片与网页同时间点对照](screenshots/replay-walk-exit.jpg)


### 历史记录在片尾停留于最后坐姿

缺帧和遮挡分别处理。即使原片仍在采样，关节也可能暂时不可见，此时保留已有的遮挡补间。若采样本身提前结束，反思页检查同一源文件的逐帧动作记录。书桌示例可按文件 SHA-256 识别；旧记录使用应用生成的示例标识，或在原片时长一致的前提下核验多个时间点的画面特征。匹配后只在缺段插入原片观测。无法确认来源时，页面标记缺少采样的时间，保留环境，并提供选择原视频重新分析的入口。回放修复不会覆盖浏览器中的旧记录。


### 动作跳帧与离场面部复核

以截至 26.5 秒的书桌历史记录从头播放，全程未拖动。旧版相邻两次画面更新之间最多跳过 2.533 秒源时间。手脚和家具的碰撞检查消耗了主要计算时间。现先在每件家具自身的坐标系中排除不可能接触的肢段，再在剩余位置使用原来的采样间距计算碰撞。在同一后台 Chrome 测试中，更新间的源时间跨度最大为 0.067 秒，95% 不超过 0.017 秒，30.139 秒的记录实际用时 33.45 秒。

旧版将脸皮、眼球、牙齿单独作为透明物体绘制，且不写入深度。现先绘制正常材质下的完整人物，再将结果与同视角的空房间按可见度混合。在同一行走姿态、正脸视角和 55% 可见度下，眼睑与嘴唇遮挡内部结构。[新版与旧版正脸对照](screenshots/replay-face-fade.jpg)


### 书桌回放的连续动作与键盘接触

同一书桌原片的低采样历史记录曾在片尾拼接另一套关节估计，人物起身后会重新坐下。现通过文件摘要或跨多个时间点的画面匹配核验同源，稀疏记录采用原片的一整条原生时间轴，同时在对应位置保留本地环境观测。高采样记录仍可按需补缺段。所有回放在同一镜头的连续可见区间内平滑根节点位置与方向，走路时结合行进方向、双膝伸展和骨盆高度。自适应截止频率使用 MediaPipe 的 1 Euro 思路，并为离线回放增加双向滤波。[MediaPipe 参考实现](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/util/filtering/one_euro_filter.cc)

本次用旧书桌记录重放 30.139 秒，按原片 721 个画面时间点检查，斜侧与侧面分别完成全程渲染。在 10.4 秒，两手都选择了键盘支撑面，指垫到该面垂直距离的绝对值约为 4.0 毫米和 0.03 毫米。在 28 秒至片尾可见人物的相邻帧上，躯干水平朝向的最大变化由 8.82° 降至 3.38°。这些数值衡量三维场景几何与运动连续性。原片遮挡的指尖按键及脚底接触没有独立真值。



## 2026-11-28 六项交互增量
本轮准确范围、入口、事件、数据含义和测试见 [SIX-FEATURES.md](SIX-FEATURES.md)。背景冻结基线仍有效，首页不改为空间场景。新模块可独立审阅，未替换原视频播放器或训练模型。

## 2026-11-28 情境纠错与学习提醒

以 [PAGE-FLOW.md](PAGE-FLOW.md) 为当前四栏入口依据。[STUDIO-LESSONS.md](STUDIO-LESSONS.md) 说明限步任务和原片练习；[STUDY-COACH.md](STUDY-COACH.md) 记录 Postura 的公开交互观察、实际 MIT 代码适配、事件和存储结构。提醒默认关闭、声音默认关闭、休息间隔默认关闭。新的校准是可撤销的个人参考，不是模型训练或临床标准。背景继续冻结。
