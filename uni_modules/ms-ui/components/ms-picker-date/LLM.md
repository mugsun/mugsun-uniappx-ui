# ms-picker-date

日期时间选择器。`mode` 决定列深度：`year` → `month` → `date` → `hour` → `minute` → `second` 递进，另支持纯时间模式 `time`（`HH:mm`）与 `time-second`（`HH:mm:ss`）。

`value` 是 `YYYY-MM-DD HH:mm:ss` 的前缀（按 `mode` 截断；纯时间模式下为 `HH:mm` 或 `HH:mm:ss`），空值默认定位今日（钳位在起止年内）；确定才抛 `confirm(value)`，取消与点蒙层自动回滚。支持 `minDate` / `maxDate` 精确范围钳位（超出边界与小月无效日期自动置灰并强制滚轮回弹）、`minuteStep` 分钟步长对齐（滚轮高亮与输出严格一致）、`zIndex`（默认 `960`）、`haptic`（默认 `true`）与 `disabled` 全链路禁用；5–6 列自动切换紧凑字号防窄屏溢出。`usePopup=false` 可内嵌。

传 `fieldLabel`（及可选 `placeholder` / `disabled`）时，在不提供默认插槽的情况下自带一体化表单选择触发行（标签 + 当前值/占位 + 箭头），默认作用域槽暴露 `{ value, disabled }`。

## 规格
