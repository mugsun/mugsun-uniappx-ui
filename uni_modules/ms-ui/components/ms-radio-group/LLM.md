# ms-radio-group

单选分组：`v-model` 支持 `string | number`（类型严格匹配，数字 `0` 为有效值，数字 `1` 与字符串 `'1'` 不串选），互斥选中，支持整组禁用、方向排列（`direction="horizontal" | "vertical"` 或兼容 `horizontal`）与横排换行。

- 通过 provide/inject 向子项下发 checked/disabled/pick，子项不持有全局状态
- `update:modelValue` / `change` 透传选中项原始类型的 `value`；开启 `allow-uncheck` 取消选中时发 `''`
- 整组 `disabled` 或子项空 `value` 时严格拦截点击与 `pick`，不触发事件；`haptic` 默认 `true`（切换/取消轻触觉）
- 横排用 `flex-wrap`，子项之间自带 20px 间距，不用再包一层（蒸汽不支持 gap：子项各留一份右外边距，分组用负的右外边距收回最后一份）
- 要排成整齐的几列：每个子项外面包一层定宽的 view（比如 `width: 33.33%`）
