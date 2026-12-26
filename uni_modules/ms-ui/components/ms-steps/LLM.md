# ms-steps

步骤条。`items` 驱动（`title` / `content` / `icon` / `status`），单组件无子组件注册。

## 状态、倒序与布局

- 状态按 `current` 推导（原始下标 `< current` 为 `finish`、`== current` 取 `currentStatus`、其余为 `default`），项上显式 `status` 优先。
- `reverse`（`boolean`，默认 `false`）：倒序渲染步骤（末项排在最前/最顶，适用于物流与审批最新进展置顶）。倒序列表通过 `computed` 纯派生、不修改原 `items`；状态计算、圆圈序号（`index + 1`）及点击事件（`click` / `update:current` / `change`）均保持原始 `index` 口径；相邻展示项之间的连线按逻辑顺序较小下标步骤是否完成连续着色。
- `layout` 切水平（`horizontal`）/ 垂直（`vertical`），`theme="dot"` 换简略圆点，锚点在完成/错误时画 `check-line` / `close-line`。连接线是实体 view（固定宽高 token），不用伪元素或 transform。

## 作用域插槽

- `#content="{ item, index, status }"` 或默认作用域插槽 `#default="{ item, index, status }"`：覆盖默认 `title` + `content` 文本内容区，保留锚点与连线骨架；同时传入时优先 `#content`，均未传时自动回退内置文本渲染。

## 交互与动效

- 点击非当前步会 `update:current` + `change`，可用 `v-model:current`；`readonly` 时不抛事件。点按 `hover-start-time=0` + opacity；`current` 切换锚点 `UniElement.animate` opacity。
- 微信小程序上组件里的元素调 `animate` 不会放，锚点的透明度改用行内 `transition`（`../ms-animation/mp-fade`），放完把行内值去掉。

## 规格
