# ms-view-tofull

点击区域展开至全屏，关闭回落原位。

- `duration` / `showClose` / `v-model:opened` / `safeTop`（默认 `false`，自定义导航栏页开启后自动叠加状态栏高度）/ `haptic`
- 事件：`open` / `opened` / `close` / `closed`
- `defineExpose`：`open()` / `close()` / `toggle()`
- 用 `left/top/width/height` 过渡（退出全屏显式回写 `auto`/`100%` 防蒸汽残留内联尺寸）
- 全屏态 `overflow: hidden`（蒸汽禁 `overflow: auto`）
- 关闭胶囊高度 32px、`hover-start-time=0`，`getBoundingClientRectAsync()` 带 `try/catch` 兜底
- 父级用 `opened` 控制加量内容显隐（一期不做 scoped slot）
