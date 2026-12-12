# ShotLab · 篮球投篮动作分析

利用视频回放、人体骨架和关节角度曲线分析一次投篮。可在内置样例和本地视频之间切换，按阶段对齐参考动作并导出 HTML 报告或逐帧 CSV。模型、字体和样例随仓库提供。导入的视频只在浏览器本地处理，刷新后需重新导入。

## 快速运行

在项目根目录用 Python 3 启动静态服务器，无需安装前端依赖。

```bash
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

打开 [http://127.0.0.1:8000](http://127.0.0.1:8000)。Windows 也可将 `python` 换成 `py`。直接双击 HTML 文件时浏览器可能会拦截模块和模型文件。

## 小组协作

| 要改的部分 | 文件 |
| --- | --- |
| 页面结构和样式 | `dist/index.html`、`dist/main.css` |
| 播放、参考选择、报告导出 | `dist/app.mjs` |
| 骨架、曲线、评分可视化和图标 | `dist/render.mjs`、`dist/art.mjs` |
| 角度、动作阶段、对齐、评分和建议 | `dist/engine.mjs` |
| 本地视频解析与 MoveNet 推理 | `dist/local.mjs` |
| 样例与模型 | `dist/media/`、`dist/model/` |

`dist/` 里的页面和脚本就是可编辑源码。建议每项改动开一个分支，测试后提交 Pull Request。没有写入权限时，可以先 Fork 到个人账号。请勿把个人训练视频、导出的报告或访问凭据提交到公开仓库。

提交前运行 `node tools/verify.mjs`，再检查一次播放、点击曲线定位、切换参考动作以及本地视频分析。修改此仓库不会自动更新单独部署的私有演示站。

## 复现

- 从仓库根目录运行 `node tools/verify.mjs`，检查五段样例、25 组配对、阶段对齐、夹角和无效帧。
- 样例关键点使用 Python 3.12、MediaPipe 0.10.32 和 OpenCV 解码。下载 [Pose Landmarker Full float16 v1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task) 至根目录 full.task，再执行 `python tools/pose.py dist/media/*.mp4`。JSON 中每帧有 33 个 [x, y, visibility] 三元组，x、y 按宽、高归一化。运行时计算关节角和评分。
- 浏览器使用 TensorFlow.js 4.22.0、tfjs-backend-wasm 4.22.0、@tensorflow-models/pose-detection 2.1.3 与 [MoveNet SinglePose Lightning v4](https://tfhub.dev/google/tfjs-model/movenet/singlepose/lightning/4)。将 COCO 关键点映射到同一关节索引，未输出的脚尖等位置不绘制。优先使用 WebAssembly，无法初始化时切换到 CPU。没有对样例解析结果做指纹匹配。重新计算和预提取结果可能因模型、解码、抽帧与可见性阈值不同而有差异。
- `dist/engine.mjs` 处理三点夹角、7 点二次 Savitzky–Golay 平滑、姿态分段、阶段内时间对齐、相似度与建议。匹配阶段采用相对进度映射。未估计肌肉激活、命中率和篮球轨迹。不同视角、遮挡、非投篮动作或多名球员会影响结果。单人侧拍单次投篮最合适。

## 素材与许可

- 参考 [Ed-Zh/Basketball-Analytics](https://github.com/Ed-Zh/Basketball-Analytics/tree/e2b3658d3f45d20ab59121e2b44201e2f7d89a6e)，沿用 AnalyzerModule.angle_between 的计算方法。视频取自 Videos/Jeremy_full.mp4（从 2.35 秒截取约 2.7 秒）、Ray.MOV、Edward 1.mov、Edward 2.mov，转码为 30 fps，去除音轨。附 MIT 许可于 dist/media/LICENSE.txt，版权归 Edward Ziyang Zhang。
- 户外跳投取自 [Ketut Subiyanto / Pexels 4742296](https://www.pexels.com/video/man-shooting-the-ball-to-the-basketball-ring-4742296/)，截取前 3.56 秒用于分析，25 fps。[Pexels License](https://www.pexels.com/license/)。
- TensorFlow.js、MoveNet、MediaPipe 的 Apache 2.0 许可见 dist/model/LICENSE.txt。Barlow 与 Barlow Condensed 字体附 SIL OFL 许可。
