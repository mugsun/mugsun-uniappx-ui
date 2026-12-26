# ms-copy

一键复制组件：内置 `uni.setClipboardData` 剪贴板写入、瞬间对勾成功反馈、轻触觉与定时自动复原。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `text` | `string` | `'MS-2026-8848'` | 待复制的文本内容 |
| `label` | `string` | `''` | 自定义按钮/芯片文案（`inline` 模式默认展示 `text`） |
| `copiedLabel` | `string` | `'已复制'` | 复制成功态文案 |
| `variant` | `'inline' \| 'chip' \| 'button' \| 'icon'` | `'chip'` | 外观形态 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | 尺寸阶梯 |
| `resetDelay` | `number` | `1800` | 成功态保持时长（ms） |
| `toast` | `boolean` | `false` | 是否额外弹系统轻提示 |
| `disabled` | `boolean` | `false` | 是否禁用 |
| `haptic` | `boolean` | `true` | 成功时轻触觉反馈 |

## Events

- `copy(text: string)` / `error(err: any)`

## Expose

- `copy()`
