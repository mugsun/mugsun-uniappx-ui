# ms-checkbox-group

多选分组：`v-model` 为 `string[]`，支持整组禁用、`max` 上限、方向排列（`direction="horizontal" | "vertical"` 或兼容 `horizontal`）与命令式批量控制（`toggleAll(checked?)` / `clear()`）。

- 通过 provide/inject 向子项下发 checked/disabled/toggle，子项不持有全局状态
- 达到 `max` 后未选项视觉置灰，再次点击未选项触发 `overlimit(max)` 事件与 `medium` 触觉（已选项仍可取消）；`haptic` 默认 `true`
- 横排用 `flex-wrap`，子项之间自带 20px 间距，不用再包一层（蒸汽不支持 gap：子项各留一份右外边距，分组用负的右外边距收回最后一份）
- 要排成整齐的几列：每个子项外面包一层定宽的 view（比如 `width: 33.33%`）
