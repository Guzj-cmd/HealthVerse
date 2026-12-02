# 本机环境物体检测

这个服务用 Grounding DINO Tiny 对一张视频帧进行开放词汇物体检测。浏览器按需提交 JPEG，Python 在内存中解码和推理，返回中文类别、模型得分和检测框。叠加在录像上的位置、大小和同类实例数量均来自当前帧。

## 启动

已验证的 Windows CPU 环境使用 PyTorch 2.10.0、torchvision 0.25.0、transformers 5.1.0 和 Pillow 13.0.0。权重目录应包含 `model.safetensors`、配置文件及 tokenizer 词表。以下命令从项目根目录执行。

```powershell
$env:HF_HOME = 'D:/CodexData/HealthVerse/runtime-models/hf-cache'
# 首次准备本机权重时执行
hf download IDEA-Research/grounding-dino-tiny --local-dir D:/CodexData/HealthVerse/runtime-models/grounding-dino-tiny --include '*.json' 'vocab.txt' 'model.safetensors'
$env:MKL_THREADING_LAYER = 'SEQUENTIAL'
python scripts/scene-detector/server.py --model-dir D:/CodexData/HealthVerse/runtime-models/grounding-dino-tiny
```

已有权重时直接运行最后两行。模型成功载入后服务监听 `127.0.0.1:18768`。进程共享一个模型，一次识别一张图片。历史归档请求使用 `Content-Type: image/jpeg; purpose=archive`，最多四个等待请求按到达顺序处理。队列已满、排队超时或实时请求遇到模型忙时，接口返回 HTTP 429。离线导入在本机等待重试，实时画面继续播放。

## 网页调用

- `GET /health` 返回 `ready`、`model`、`device` 和支持的类别。
- `POST /detect` 以 `image/jpeg` 提交 JPEG 原始字节，返回 `model`、`image: {width, height}` 和 `detections`。每项含 `type`、`label`、`score` 及 `box: {x, y, width, height}`。坐标基于未裁剪的输入画面，归一化至 0–1，原点位于左上。
- 允许的网页来源为 `http://localhost:8080` 和 `http://127.0.0.1:8080`。其他设备上的浏览器需要各自在本机运行服务。
- 检测保留类别词对应的模型分数大于等于 0.25 的候选，每类单独以 IoU 0.58 去除重复框。返回值用于候选观察，姿态判断应结合时序、人体和用户确认。CPU 推理适合抽取关键帧，前端可在推理期间继续播放。
- 当首选类别得分低于 0.45，或次选类别达到 0.18 且与首选相差不超过 0.10 时，`needsReview` 为真。后一种情况下 `alternatives` 还包含次选类别和得分。这些阈值供界面提示核对使用。

## 本机逐帧深度与画面运动

`start-depth.ps1` 启动 18769 端口的本机服务。依赖 PyTorch、transformers、Pillow、PyAV 和 OpenCV。内置书桌录像随可选 `-ExampleVideo` 参数载入。服务使用[官方 Depth Anything V2 Small 权重](https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf)。准备额外依赖和权重时可指定 D 盘路径。

~~~powershell
$env:PIP_CACHE_DIR = 'D:/CodexData/HealthVerse/runtime-models/pip-cache'
$env:HF_HOME = 'D:/CodexData/HealthVerse/runtime-models/hf-cache'
python -m pip install --only-binary=:all: --no-deps --target D:/CodexData/HealthVerse/runtime-models/depth-python av opencv-python-headless
hf download depth-anything/Depth-Anything-V2-Small-hf config.json preprocessor_config.json model.safetensors --local-dir D:/CodexData/HealthVerse/runtime-models/depth-anything-v2-small
./scripts/scene-detector/start-depth.ps1
~~~

| 接口 | 用途 |
| --- | --- |
| `GET /health` | 权重、设备与服务状态 |
| `POST /depth?width=320` | 单张 JPEG 的估计深度，宽度可设为 1–518，默认 160 |
| `POST /jobs` | 原始视频二进制，返回 HTTP 202 和新任务 ID，每帧参与推理 |
| `GET /jobs/{id}` | 处理状态、已完成帧数、源尺寸、相对时间戳、原始 PTS 和时基 |
| `GET /jobs/{id}/frames/{n}` | 从零编号的已完成深度帧，支持按源宽输出，也可用 `?width=320` 缩小 |
| `GET /jobs/{id}/flow/{n}?x=120&y=50` | 上一帧源像素坐标在第 n 帧中的预计位移、前后向一致性及核对结果 |
| `GET /jobs/{id}/track/{n}?x=103&y=127` | 从源帧的指定像素沿连续帧追踪，返回坐标、相对深度和可见性。 |
| `POST /jobs/{id}/delete` | 删除用户任务；正在计算时先取消，再清理派生文件 |
| `GET /example` | 本机书桌示例任务（只读） |

深度返回值 `depth` 是逐行存储的无符号小端 16 位整数，以 Base64 包装。左上角为原点，越大越近。各帧共用单调映射 `u = round(65535 × d / (d + 6))`。单目模型会随视角和遮挡产生尺度漂移。响应分别提供 `sourceWidth/Height`、`modelWidth/Height`、`depthWidth/Height` 和返回的 `width/height`，以便界面区分源像素位置、模型预测网格与显示采样。原视频上传期间暂存于本机 D 盘，处理完成、任务取消或失败后清理。长期保存的是深度网格、运动场、时间戳和元数据。
