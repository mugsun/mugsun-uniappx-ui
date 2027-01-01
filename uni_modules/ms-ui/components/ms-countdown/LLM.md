# ms-countdown

倒计时：`time`（ms）+ `format` + `theme`（`default | round | square`）/ `size`（`sm | md | lg`）；expose `start` / `pause` / `reset` / `getStatus`。

`separatorTone` 可选 `default`（默认）或 `on-overlay`。深色遮罩上可传 `separator-tone="on-overlay"`，分隔符与单位使用 `--ms-color-on-overlay`，数字仍沿用原来的 `tone`。默认主题下指定此值会切换到分段渲染。

## 默认作用域插槽

- 未传默认插槽时，自动渲染既有纯文本或分段盒形态，并附秒级跳变淡入动效。
- 传入默认插槽 `#default="{ status, remain, formatted, days, hours, minutes, seconds, milliseconds }"` 时，宿主完全接管展示结构，组件跳过内置分段盒 DOM 动画查询：
  - `status`: `'initial' | 'running' | 'paused' | 'finished'`
  - `remain`: 剩余毫秒数（`number`）
  - `formatted`: 按 `format` 格式化后的完整串（高位省略时自动向下累计：无 `DD` 时 `HH` 累计总小时，无 `DD/HH` 时 `mm` 累计总分钟，仅 `ss` 时累计总秒数）
  - `days` / `hours` / `minutes` / `seconds`: 两位补零串（固定按自然 24h 天拆解）
  - `milliseconds`: 三位补零串

## 计时与约束

- 墙钟锚定计时 `endAt = Date.now() + remain` + `setTimeout`（cite timers.md），防切后台漂移。
- 按段 diff 仅对发生变化的数字位播放克制 `UniElement.animate` opacity（`0.65 → 1`，120ms），纯文本与盒状全面启用 `tabular-nums` 防抖。
- 禁止 color/fontSize 样式 props 与全局单键持久化续计。

## 规格
