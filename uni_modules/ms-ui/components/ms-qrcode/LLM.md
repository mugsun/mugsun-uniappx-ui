# ms-qrcode

文本 → 二维码点阵渲染（纯 TS 矩阵编码 + 蒸汽拍平 `view` 色段，零原生插件依赖，暗色模式自动保留高对比度浅底深码）。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| value | `string` | `''` | 二维码编码内容 |
| size | `'sm' \| 'md' \| 'lg'` | `'md'` | 尺寸档位（120 / 160 / 200px） |
| level | `'L' \| 'M' \| 'Q' \| 'H'` | `'M'` | 纠错等级（带中心 Logo 推荐 `'H'`） |
| logo | `string` | `''` | 中心 Logo 图片地址（自带白色静区保护框） |
| status | `'active' \| 'expired' \| 'loading' \| 'scanned'` | `'active'` | 业务状态；`expired` 可点击刷新，`loading` 展示加载态，`scanned` 展示已扫码勾选 |
| statusText | `string` | `''` | 自定义非 active 状态覆盖文案 |
| margin | `boolean` | `true` | 是否保留四周静区 |
| copyable | `boolean` | `false` | 点击二维码时是否自动复制内容到剪贴板 |
| haptic | `boolean` | `true` | 交互、复制、保存与刷新时是否触发轻触觉 |

## emits

- `refresh()`：处于 `expired` 状态点击遮罩时触发
- `click()`：点击二维码区域时触发
- `copy(value)`：剪贴板复制成功时触发
- `save(path)`：导出并保存到相册成功时触发

## expose

- `exportFile(): Promise<string>`：导出 PNG（App 走 `takeSnapshot`，Web 走整型像素精准 Canvas 2D 并合成中心 Logo）
- `saveToAlbum(): Promise<boolean>`：导出并调用 `uni.saveImageToPhotosAlbum`（Web 触发浏览器下载）
- `copyValue(): Promise<boolean>`：调用 `uni.setClipboardData` 复制码值

## 用法

```vue
<ms-qrcode ref="qrRef" :value="qrValue" :status="status" copyable logo="/static/logo.png" level="H" @refresh="reloadQr" />
```
