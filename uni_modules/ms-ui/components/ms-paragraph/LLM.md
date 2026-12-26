# ms-paragraph

段落正文：支持语义色、字号行高阶梯、对齐、长按可选中与跨端多行省略截断。默认无隐式外边距，不破坏外部卡片留白对称。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| content | `string` | `''` | 正文文案（也支持默认插槽） |
| tone | `'default' \| 'primary' \| 'secondary' \| 'tertiary' \| 'success' \| 'warning' \| 'danger'` | `'default'` | 语义色 |
| size | `'sm' \| 'md' \| 'lg'` | `'md'` | 字号与像素行高档位（19/22/26px） |
| lines | `number` | `0` | 最大行数，`> 0` 时启用多行省略 |
| align | `'left' \| 'center' \| 'right'` | `'left'` | 文本对齐方式 |
| clickable | `boolean` | `false` | 开启按压淡出反馈与 Web 指针态 |
| selectable | `boolean` | `false` | 允许长按选中复制 |
| spacing | `boolean` | `false` | 附带上下 `8px` 段落间距 |
| breakAll | `boolean` | `false` | 开启长英文/URL/哈希按字符断行（`word-break: break-all`） |

## emits

- `click`

## 用法

```vue
<ms-paragraph content="一段说明文字。" tone="secondary" :lines="2" />
```
