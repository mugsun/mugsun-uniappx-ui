# ms-footer-bar

固定吸底操作栏：内置安全区、等高占位防遮挡、主次按钮快捷布局与自定义插槽。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `fixed` | `boolean` | `true` | 是否吸底固定 |
| `placeholder` | `boolean` | `true` | 固定时自动在文档流中占位 |
| `border` | `boolean` | `true` | 是否显示顶部分割线 |
| `safeAreaInsetBottom` | `boolean` | `true` | 是否预留底部安全区 |
| `primaryText` | `string` | `''` | 快捷主按钮文案 |
| `primaryTheme` | `'primary' \| 'danger' \| 'success' \| 'warning'` | `'primary'` | 主按钮主题 |
| `primaryLoading` | `boolean` | `false` | 主按钮加载态 |
| `primaryDisabled` | `boolean` | `false` | 主按钮禁用态 |
| `secondaryText` | `string` | `''` | 快捷次按钮文案 |
| `secondaryLoading` | `boolean` | `false` | 次按钮加载态 |
| `secondaryDisabled` | `boolean` | `false` | 次按钮禁用态 |
| `keyboardAvoid` | `boolean` | `false` | 软键盘弹起时自动抬起（`fixed=true` 时生效） |
| `zIndex` | `number` | `400` | 层级 |

## Events

- `primary-click`：点击主按钮
- `secondary-click`：点击次按钮

## Methods

- `getHeight(): number`：返回当前底栏总占高（含底部安全区，px）

## Slots

- `default`：自定义底栏内容（覆盖默认主次按钮）

## 实现约束

- `barStyle` 始终显式输出 `padding-bottom`（并在 `fixed=true` 时显式输出 `bottom`），确保软键盘收起或动态开关 `safeAreaInsetBottom` 时 Android 蒸汽端不残留旧内联样式。
