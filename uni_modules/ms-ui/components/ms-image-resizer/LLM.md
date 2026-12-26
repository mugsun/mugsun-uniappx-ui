# ms-image-resizer

图片裁剪：支持四角拖拽调整裁剪框、单指平移、双指捏合与滑块缩放、90° 步进旋转、左右/上下镜像翻转及官方 Canvas 2D 导出，零第三方原生插件。

## Props

- `src?: string` — 图片地址，默认 `''`
- `cropWidth?: number` — 初始裁剪框宽（px），默认 `240`
- `cropHeight?: number` — 初始裁剪框高（px），默认 `240`
- `height?: number` — 舞台高度（px），默认 `320`
- `quality?: number` — 导出图片质量（`0–1`），默认 `1`
- `hideFlip?: boolean` — 是否隐藏左右/上下翻转按钮，默认 `false`
- `hideRotate?: boolean` — 是否隐藏 90° 旋转按钮，默认 `false`
- `resizable?: boolean` — 是否允许拖拽四角调整裁剪框尺寸，默认 `true`（`false` 时退化为固定居中窗）
- `minCropSize?: number` — 裁剪框最小宽/高下限（px），默认 `64`
- `aspectRatio?: number` — 锁定裁剪框宽高比（`width / height`），默认 `0`（自由比例）
- `maxScale?: number` — 最大缩放倍率（同步约束滑块与双指捏合上限），默认 `3`
- `haptic?: boolean` — 旋转、翻转、复位与裁剪导出触发语义轻触觉，默认 `true`

## Events

- `confirm(payload)` — `{ src: string, width: number, height: number }`
- `cancel` — 点击取消触发
- `error(msg: string)` — 5 类错误回调（图片加载失败 / 图片未就绪 / 图片解码失败 / 画布初始化失败 / 导出失败）
- `change(payload)` — `{ scale: number, flipX: boolean, flipY: boolean, rotation: number, cropWidth: number, cropHeight: number }`

## Expose

- `reset()` — 重置缩放、位移、翻转、旋转与初始裁剪框
- `confirm()` — 编程触发 Canvas 2D 裁剪导出
- `rotate(deg?: number)` — 步进旋转（默认顺时针 `+90°`，规范化至 `0/90/180/270` 并自动重算铺满倍率防露边）

## 实现说明

- 几何计算抽离在同目录 `resizer-math.ts`（旋转外接覆盖尺寸、平移钳位、双指捏合缩放、四角边界与比例钳位）
- Web 端额外支持鼠标拖拽平移、鼠标拖拽四角调框与双击快速复位，且随视口变化自动重测舞台宽度
- 裁剪框、四侧遮罩、九宫格与四角贴合 L 形手柄纯以 `left`/`top`/`width`/`height` 定位（`pxStr` 四舍五入杜绝浮点科学计数法告警），缩放条内置 `<ms-slider>` 全量消费 CSS 变量主题
- 导出走离屏 `<canvas type="2d">` 并实时同步裁剪框逻辑宽高（规避 Android 蒸汽 1px 画布导出单像素问题）；Web 远程图自动设置 `crossOrigin = 'anonymous'`；非 MP 走 `UniCanvasElement.toDataURL` 并带 `CanvasContext.toDataURL` 兜底
