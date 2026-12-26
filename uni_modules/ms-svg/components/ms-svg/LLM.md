# ms-svg

矢量图显示：定尺寸容器 + 官方 `<image>` 渲染 SVG，支持内联源码与着色。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| src | `string` | `''` | 图片路径（`/static/...` 或 http/https） |
| source | `string` | `''` | 内联 SVG 源码，优先于 `src`，内部转 `data:image/svg+xml,` URI |
| size | `number` | `24` | 边长 px |
| width | `number` | `0` | >0 时覆盖宽 |
| height | `number` | `0` | >0 时覆盖高 |
| color | `string` | `''` | 把内联源码里的 `currentColor` 全部替换为该色 |
| mode | `string` | `aspectFit` | 只接受 `scaleToFill` / `aspectFit` / `aspectFill`（保矢量三档），其它值回落 `aspectFit` |
| pressable | `boolean` | `false` | 开启按压态反馈与 Web 手型光标 |
| haptic | `boolean` | `true` | 开启 `pressable` 时点击是否触发轻触觉 |

## emits

- `load(payload)`：`width` / `height`
- `error(payload)`：`errMsg`（加载失败自动切入 `—` 兜底占位）
- `click()`：点击矢量图容器时触发

## 平台结论（依据 uni-app x 官方文档）

- 官方 `<image>` 自 HBuilderX 4.81 起原生支持 SVG：Android √、iOS 13+ √、鸿蒙 √；本仓地板 HX ≥5.33 覆盖。
- **不支持 SVG 动画**；鸿蒙蒸汽启用 `flatten` 或使用保矢量三档之外的 `mode` 会转位图。
- 内联源码：iOS/Android/Web/小程序直接走 `data:image/svg+xml,` URI；`APP-HARMONY` 下原生 `<image>` 不解码 data URI，组件已内置模块级缓存 + 并发去重写入 `uni.env.CACHE_PATH` 本地 `.svg` 文件渲染（已在 HarmonyOS 6.0+ API 26 模拟器全量实测通过）。

## 不做

SVG 动画、SVG DOM 操作与逐段着色、原生插件与 `native-view`。
