# ms-share-sheet

分享渠道与真 Canvas 海报面板（位于 `ms-kits`）：微信小程序微信好友渠道原生渲染 `<button open-type="share">`，海报预览支持 2D `<canvas>` 绘制、导出 PNG 与 `uni.saveImageToPhotosAlbum` 存相册闭环，零第三方 SDK 强耦合。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `visible` / `modelValue` | `boolean` | `false` | 控制显隐（支持 `v-model` / `v-model:visible`） |
| `title` | `string` | `'分享给好友'` | 面板标题 |
| `shareUrl` | `string` | `''` | 待分享与生成二维码的链接 |
| `posterTitle` | `string` | `''` | 海报标题 |
| `posterSubtitle` | `string` | `''` | 海报副标题 |
| `cancelText` | `string` | `'取消'` | 底部取消按钮文案 |
| `options` | `ShareOption[] \| null` | 内置 4 项 | 自定义渠道（自动对齐网格，2/3/5 项不拉散） |
| `haptic` | `boolean` | `true` | 轻触觉反馈 |
| `customClass` | `string` | `''` | 外部自定义类名（支持 `externalClasses`） |

## Events

- `update:visible(val)` / `update:modelValue(val)` / `select(option: ShareOption)` / `save-poster({ path })` / `copy-fail(err)` / `close()`

## Expose

- `open()` / `close()` / `openPoster()` / `savePoster()`
