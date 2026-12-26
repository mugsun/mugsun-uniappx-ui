# ms-tag

类目/状态标签。`theme` / `variant` / `size` / `shape` / `closable` / `disabled` / `icon` / `checkable` / `maxWidth` / `url`。按压反馈含轻缩放与透明度变化，Web 端支持 pointer/not-allowed 光标。嵌套 ms-icon 须 `pressable=false`。根节点只占位，标签本体在 `.ms-tag__body` 中，竖排时不被拉成整行宽。`checkable` 支持非受控直接点击切换，也支持 `v-model:checked` 受控；深色实心标签关闭图标自动反白；`dashed` 变体适用于「+ 添加标签」等轻量触发态。

## props

theme, variant (solid|light|soft|outline|light-outline|dashed，soft 为 light 别名，未知变体回退 light), size (sm|md|lg), shape (square|round|mark), closable, disabled, icon, checkable, checked, maxWidth（px，0 不限制）, url（非空时点击自动 navigateTo）, haptic（默认 true，可选/跳转/关闭触发轻触觉）

## emits

click, close, update:checked, change

## 规格
