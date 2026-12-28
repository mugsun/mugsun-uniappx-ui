# ms-title

分级标题（根为纯 `<text>` 节点，零默认外边距不破坏容器留白对称）。等级 `h1`–`h6` 带统一行高阶梯，支持对齐、语义色阶、点击态与跨端单/多行省略。

## props

| 名 | 类型 | 默认 |
| --- | --- | --- |
| content | `string` | `''` |
| level | `'h1' \| 'h2' \| 'h3' \| 'h4' \| 'h5' \| 'h6'` | `'h1'` |
| lines | `number` | `0`（`>0` 启用单/多行省略） |
| align | `'left' \| 'center' \| 'right'` | `'left'` |
| tone | `'default' \| 'secondary' \| 'tertiary' \| 'primary'` | `'default'` |
| clickable | `boolean` | `false` |

## emits

`click`
