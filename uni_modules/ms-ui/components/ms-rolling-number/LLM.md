# ms-rolling-number

数值翻滚展示。`value` 变化时从当前值插值到目标值。

- `decimals=-1` 从 value 推断小数位；`grouping` / `prefix` / `suffix`
- `animated=false` 时直接跳变（中途切换为 `false` 即时落定）；`size` 为 `sm|md|lg|xl`，`tone` 为 `default|primary|success|warning|danger`
- 事件：`start` / `complete` / `change` / `pause` / `resume` / `stop`；默认作用域槽 `#default="{ value, formattedValue }"`；`defineExpose({ play, pause, resume, stop, reset, getValue, getFormattedValue, isAnimating })`
- 蒸汽：`setTimeout` 帧插值 + 固定 easeOutQuad；末帧精确落点并规避 `-0.00`；非 App 端启用 `tabular-nums` 防数字抖动；**禁 `@keyframes`**；字号/语义色走 token 与 CSS 变量
