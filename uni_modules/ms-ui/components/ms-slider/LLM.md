# ms-slider

单游标 / 双游标滑块：`default` 细轨 / `capsule` 胶囊轨。

- 单游标：`v-model`；双游标：`range` + `v-model:rangeValue`（`[low, high]`），填充轨在两拇指之间
- 点击轨道跳值（填充与滑块同步平滑滑行），移动端 `touchstart/move/end` 拖动、Web 端同时支持鼠标按需拖拽（拖拽期挂载全局监听、松手与卸载即清理）
- `show-tooltip`：拖动时在当前活跃滑块正上方悬浮显示实时数值浮标（`min-width: 28px` 居中不折行，零布局跳动）
- 方向锁：手指移动满 6px 才判方向。竖向为主则退出拖动，不触发 `dragstart`/`dragend` 也不闪 tooltip，手势留给外层滚动；横向为主才进入拖动并阻止默认行为，手指上下略偏时外层不跟着滚
- `haptic`（默认 `true`）：步进时节流触发 `light` 触觉，触达 `min`/`max` 或双游标碰头触发 `medium` 触觉
- 跨端测量：非小程序走 `getBoundingClientRectAsync()`，小程序自动走 `createSelectorQuery` 兜底；动态变更 `min`/`max`/`step` 自动重规整；填充条 `left` 由行内 `:style` 独占控制避免 Android 蒸汽切类冲掉区间左偏
- `label` 在轨道右边显示当前值；`unit` 给数值加单位（`unit="K"` 时区间显示成 `10K–25K`，两端最值贴齐内容左/右缘）
- 值按 `step` 归一并去浮点毛刺；`change`/`dragstart`/`dragend` 抛出（区间抛 `number[]`）
- 垂直滑块不在本组件范围
