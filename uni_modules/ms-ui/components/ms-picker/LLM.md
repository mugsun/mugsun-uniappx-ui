# ms-picker

选择器。扁平 `options`（`column` 分列 + `label` / `value`），内层是原生 `picker-view` / `picker-view-column`。

- `usePopup` 默认 `true`（包 `ms-popup` 底部弹层），`false` 内嵌
- `disabled`（默认 `false`）：全链路禁用，拦截触发区点击、`open()`、`visible` 外部拉起与内嵌滚轮改值；选项对象也支持 `disabled: true`，滚轮滑入禁用项时按拖拽方向自动跳过并强制回弹，无有效变化不误发 `change`/`pick`
- `zIndex`（默认 `960`）、`haptic`（默认 `true`，滚轮换项与确认触发 `msHaptic('light')`）
- `columnUnits`（`string[]`，默认 `[]`）：按列下标对应的滚轮展示单位后缀（如 `['cm', 'kg']`），仅作滚轮显示后缀，不污染 `labels` 事件载荷与 `getLabel()`
- `separator`（`string`，默认 `' '`）：`getLabel()` 与默认触发槽 `{ label }` 多列文本拼接分隔符
- 默认触发槽（`usePopup=true`）：`#default="{ label, value, disabled }"`，空 `value=[]` 时 `label` 为空串以正确展示 `placeholder`，传入 `fieldLabel`（及可选 `placeholder`）且未提供默认插槽时自带表单选择触发行
- 头部三段式「取消 / 标题 / 确定」；草稿与 `value` 分离，取消/点蒙层自动回滚、确定抛 `confirm(indexes, label)`
- `defineExpose`：`getLabel()`、`getValues()`、`confirm()`、`cancel()`、`open()`、`close()`
- 指示条支持 5.38+ App 蒸汽与全端 `indicator-class` 圆角主题样式（同时保留 `indicator-style` 行高与 8 位十六进制兜底），高度由 `itemHeight × visibleItemCount` 算 px
