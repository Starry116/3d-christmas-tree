# 桌面观察说明：这不是实机报告

测试环境是无头桌面 Edge，不是 iPhone。本文没有实测帧率。

观察对应的提交是 `main` 上的 `fe33eafa5844f06b5c495b5202647856305bc569`。

## 环境

- 浏览器：无头桌面 Edge
- 视口：390×844
- `hardwareConcurrency` = 4
- `deviceMemory` = 16
- 非 iOS
- `classifyDevice` 因 `low-core-count` 判为 `low`
- 树粒子预算：3000
- DPR cap：1

没有 FPS 实测数字。

## 浏览器里看到的

- 画布是 WebGL2。
- 入场看到彗星、树、星、螺旋光带、Merry Christmas，以及左右烟花。
- 36 次入场采样里，礼物按钮都是 hidden。
- 跳过并进入 `idle-interactive` 之后，礼物出现。
- 点一次礼物进入 `gift-opening`。
- 约 0.47s 后祝福卡打开。
- 卡上是预设的三句，没有输入框。
- 连点不会第二次开盒。
- 关闭之后，场景和礼物还在。
- 下载文件为 `starlight-christmas.png`，89715 字节，带 PNG 签名。
- `navigator.share` 存在，但没有系统分享面板；卡片上出现 blob 预览。
- 生产预览没有性能面板，入场可以跳过。
- 鼠标拖动时树旋转。CDP 双指之后，树体变大。

## 已接受，不作为缺陷

- `FIREWORK_CUES` 仍是 11.25s 和 12.5s，烟花模块不读这两条时间。
- 低档粒子较稀，光带是平面条。
- 祝福可见时 `request()` 返回 `not-implemented`，并且不调用 `perform`。
