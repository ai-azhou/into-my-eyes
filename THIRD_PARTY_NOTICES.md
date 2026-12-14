# 第三方代码和模型

下面几样放在 `engine/vendor/`，许可证全文也在那里：

| 名字 | 用来做什么 | 许可 |
|---|---|---|
| mp4-muxer | 把画面和声音装进 MP4 | MIT，`engine/vendor/mp4-muxer.LICENSE.txt` |
| MediaPipe Tasks Vision 1.4.0 | 认人脸、找眼睛，全程在本机跑 | Apache-2.0，`engine/vendor/mediapipe/LICENSE` 和 `NOTICE` |
| MediaPipe Face Landmarker 模型 | 同上 | Apache-2.0 |

MediaPipe 的 wasm 用 gzip 压过，去掉了一行 sourceMappingURL，别的没动。
