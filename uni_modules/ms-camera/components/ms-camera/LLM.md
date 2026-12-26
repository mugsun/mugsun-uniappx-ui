# ms-camera

官方 `<camera>` 的受控封装：定高取景框 + 拍照/翻转工具条，不支持的平台落占位块。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| devicePosition | `string` | `back` | `back` / `front`，越界回落 `back` |
| mode | `string` | `normal` | `normal`（拍照取景）/ `scanCode`（扫码识别） |
| flash | `string` | `auto` | `auto` / `on` / `off` / `torch` |
| resolution | `string` | `medium` | `low` / `medium` / `high` |
| height | `number` | `220` | 取景框高度 px |
| showToolbar | `boolean` | `true` | 显示拍照 / 翻转 / 闪光灯工具条 |
| tip | `string` | `''` | 取景框下方提示文案 |
| haptic | `boolean` | `true` | 拍照、扫码与切换按钮是否触发轻触觉 |

## emits

- `photo(payload)`：`tempFilePath`
- `scancode(payload)`：`result` / `type` / `rawData`（`mode="scanCode"` 识别成功时触发）
- `error(payload)`：`errMsg`（含权限未授权、相机不可用等）
- `stop(payload)`：摄像头非正常终止（如进入后台）
- `position-change(payload)`：`devicePosition`，工具条只请求翻转，**由宿主回写 prop**（受控）
- `flash-change(payload)`：`flash`，工具条循环切换闪光灯状态，由宿主回写

## expose

`takePhoto()` · `startRecord()` · `stopRecord()` · `setZoom(zoom)`

## 平台差异（cite: https://doc.dcloud.net.cn/uni-app-x/component/camera.html · https://doc.dcloud.net.cn/uni-app-x/api/create-camera-context.html）

- 微信小程序、Android、iOS 支持取景（条件编译 `APP-ANDROID || APP-IOS || MP-WEIXIN`）；**Web 与鸿蒙官方为 `x`**，本组件在这两端渲染「当前平台不支持相机取景」占位。
- Android 单页同时仅应挂载一个 `<camera>` 实例，避免硬件相机通道冲突导致额外取景框黑屏。
- 拍照走 `uni.createCameraContext().takePhoto`，结果字段对外统一成 `tempFilePath`；`startRecord`/`stopRecord`/`setZoom` 同步透传到底层 `CameraContext`。

## 不做

`onCameraFrame` 原始帧回调、权限引导弹窗。
