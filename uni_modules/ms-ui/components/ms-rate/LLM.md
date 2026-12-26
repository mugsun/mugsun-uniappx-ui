# ms-rate

评分。支持点选与横向触摸滑动连续选分、只读/禁用、半星（含左右半区直接命中）、清除、右侧描述与分值、点选/拖动短暂上下提示（`placement`）以及自定义分值默认作用域插槽。

## props

- `modelValue`（默认 `0`）、`count`（默认 `5`）、`size`（`sm | md | lg`，默认 `md`）
- `readonly` / `disabled` / `allowHalf` / `clearable` / `showText` / `showScore` / `texts` / `placement`（`'' | 'top' | 'bottom'`，绝对定位悬浮不引起布局跳动）
- `activeIcon` / `voidIcon` / `halfIcon`
- `touchable`（默认 `true`）：是否允许在星轨上横向触摸滑动连续选分；`disabled` 或 `readonly` 时自动失效
- `haptic`（默认 `true`）：点选或滑选分值变化时触发 `light` 轻触觉反馈
- 测量与气泡：非小程序优先走 `getBoundingClientRectAsync()`（小程序回落 `createSelectorQuery`）；滑动连续变分时气泡原地更新不重放淡入防频闪

## 交互与事件

- `update:modelValue(value: number)`：点选或横向拖动分值变化时实时触发
- `change(value: number)`：点选时触发；横向拖动过程中不重复触发，仅在松手（`touchend` / `touchcancel`）且与起手分值不同时触发一次
- 横向轴锁（6px 阈值）：竖向滑页不误触评分；横向锁定时阻止滚动并连续更新分值；松手后 350ms 内吞掉合成 `click` 防双发
- 半星直击：`allowHalf=true` 时点选单颗星左半区直接得 `i - 0.5`、右半区直接得 `i`；无坐标时回退交替切换

## slots

- `#default="{ value, text }"`：自定义右侧分值/文案区域；未传时回退内置 `showText` / `showScore` 文本渲染
