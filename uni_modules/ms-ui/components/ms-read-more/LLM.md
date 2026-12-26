# ms-read-more

多行正文展开/收起组件：支持纯文本 `content` 与默认 `<slot />`，内置跨端真实溢出测量（不超行自动隐藏按钮并联动 `useWindowSize()` 重测）、CoreGraphics 安全的 3 阶纯色羽化遮罩与 `>=36px` 触控热区。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `content` | `string` | `''` | 展示正文（默认空串，无硬编码占位文案） |
| `lines` | `number` | `2` | 收起态最大行数（`<=0` 配合 `maxHeight` 用于插槽限高） |
| `maxHeight` | `number` | `0` | 插槽模式收起态最大高度（px） |
| `modelValue` / `expanded` | `boolean` | `false` | 展开状态（支持 `v-model`） |
| `expandText` | `string` | `'展开全文'` | 展开按钮文案 |
| `collapseText` | `string` | `'收起'` | 收起按钮文案 |
| `collapsible` | `boolean` | `true` | 展开后是否允许再次收起 |
| `fade` | `boolean` | `true` | 收起态底部是否显示柔和渐隐遮罩 |
| `size` / `tone` / `selectable` | `string / boolean` | `'md' / 'secondary' / false` | 透传正文样式与可选中能力 |
| `haptic` | `boolean` | `true` | 轻触觉反馈 |
| `customClass` | `string` | `''` | 外部自定义类名（支持 `externalClasses`） |

## Events

- `update:modelValue(val)` / `update:expanded(val)` / `toggle(val)`

## Expose

- `toggle()` / `setExpanded(val)` / `remeasure()`
