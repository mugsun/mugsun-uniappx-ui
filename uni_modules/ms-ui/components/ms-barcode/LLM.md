# ms-barcode

文本 → 一维条码（纯 TS 7 制式标准码表 + 蒸汽拍平 `view` 竖条，零原生插件依赖，暗色模式保持高对比度浅底深条）。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| value | `string` | `''` | 条码内容 |
| encode | `'ean13' \| 'ean8' \| 'upca' \| 'code128' \| 'code39' \| 'itf25' \| 'codabar'` | `'ean13'` | 编码制式 |
| size | `'sm' \| 'md' \| 'lg'` | `'md'` | 条码高度档位（48 / 64 / 80px） |
| showText | `boolean` | `true` | 是否在下方显示等宽字符读数 |
| copyable | `boolean` | `false` | 点击条码时是否自动复制码值到剪贴板 |
| haptic | `boolean` | `true` | 点击、复制与保存时是否触发轻触觉 |

## emits

- `click()`：点击条码时触发
- `copy(value)`：剪贴板复制成功时触发
- `save(path)`：导出并保存到相册成功时触发

## expose

- `exportFile(): Promise<string>`：导出 PNG（App 走 `takeSnapshot`，Web 走整型像素精准 Canvas 2D 渲染）
- `saveToAlbum(): Promise<boolean>`：导出并调用 `uni.saveImageToPhotosAlbum`（Web 触发浏览器下载）
- `copyValue(): Promise<boolean>`：调用 `uni.setClipboardData` 复制当前已编码码值

## 用法

```vue
<ms-barcode ref="barRef" value="6970980210024" encode="ean13" size="md" copyable />
```

- 零原生插件依赖；竖条节点启用 `flatten` 拍平渲染
- 内容就绪：`UniElement.animate`（`fill: 'forwards'`）淡入
