# ms-image

封装原生 `<image>`，带加载/失败占位。

## Props

- `src` 图片地址
- `mode` 原生裁剪模式，默认 `aspectFill`
- `shape` `square` | `round` | `circle`
- `width` / `height` 容器尺寸，默认 `72px`
- `block` 通栏宽度（`100%`），常配 `ratio` 使用
- `ratio` 宽高比（如 `16:9` / `4:3` / `1:1`），自动换算高度（非小程序通栏走 `getBoundingClientRectAsync()` 实测宽度并带首帧重试与窗口变更监听，小程序回退 `createSelectorQuery`）
- `preview` 点击自动调用 `uni.previewImage` 预览大图
- `previewSrc` 单图预览时的高清原图地址（空串则复用 `src`，适合缩略图与原图分离）
- `previewUrls` 多图预览列表；空数组时预览 `previewSrc` 或当前 `src`
- `lazy` 微信 lazy-load
- `showMenuByLongpress` 长按识别小程序码菜单（仅微信有效）
- `shimmer` 加载态是否显示柔和呼吸占位（默认 `true`），加载完成平滑淡入无白闪
- `retryable` 加载失败时点击是否自动重试并抛出 `retry` 事件（默认 `false`；仅 `http(s)://` 附加防缓存参数），支持 `defineExpose({ retry })`
- `haptic` 点击预览或重试时触发轻触觉（默认 `true`）

## Slots

- `loading` 默认 `ms-loading` 纯图标
- `error` 默认 `ms-icon image-line`

## 注意

- 空 `src` 直接失败态
- 禁 transform 加载动画；遮罩用绝对定位
- `lazy-load` / `show-menu-by-longpress` 兼容以 `image.md` 为准（Web/Android 多为 x）
