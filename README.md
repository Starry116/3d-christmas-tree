# 3d-christmas-tree

Starlight Christmas（包名 `starlight-christmas`）是一段在浏览器里播放的移动端圣诞入场。树、星、螺旋光带、烟花和问候字都由 Three.js 在运行时程序化生成。本仓库不嵌入参考视频。

## 安装

需要本机已有 Node.js 和 npm。依赖版本锁在 `package-lock.json`。

```bash
npm ci
```

## 开发

```bash
npm run dev
```

Vite 会在终端打印本地地址。开发构建可以挂载性能面板。

## 构建

```bash
npm run build
```

这条命令先执行 `tsc --noEmit`，再执行 `vite build`。静态文件写到 `dist/`。

## 预览

先完成上面的构建，再预览生产包：

```bash
npm run preview
```

生产环境不显示性能面板。

同一套脚本里还有：

- `npm run typecheck`：只执行 `tsc --noEmit`
- `npm test`：执行 `vitest run`

已经发生的检查结果记在 [docs/qa-automation.md](docs/qa-automation.md)。

## 性能目标

下面两档是设计目标。本仓库没有实机成绩。

- iPhone X：30 FPS
- iPhone 18 Pro Max：60 FPS

设备分档只根据屏幕、系统、核心数和内存做启发式判断，不记录手测帧率。[docs/device-report.md](docs/device-report.md) 不是实机报告，里面也没有实测帧率。

## 交互

- 单指拖动旋转。限位是水平 ±25°、垂直 ±10°。
- 双指缩放。范围是初始大小的 0.8 到 1.2 倍。
- 入场可以跳过。
- 礼物不进场。入场期间礼物按钮保持隐藏；进入待机之后才出现，这时可以点礼物。
- 点开后是预设祝福卡，没有自行输入的框。
- 可以把祝福保存为 PNG（`starlight-christmas.png`），也可以交给系统分享。文件留在本机。
