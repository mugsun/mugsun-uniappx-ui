# ms-editor

Markdown 源码编辑器：工具条插入标记 + `textarea` 源码 + `ms-markdown` 实时预览。

## 为什么不是所见即所得

`uni.createEditorContextAsync` 在 Android(Vapor) / iOS(Vapor) 官方标 `x`（见 uni-app x 官方文档），CHANGELOG 也无蒸汽放开记录，
故蒸汽模式下无法用原生 `<editor>` 的 `format()` 改样式。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| modelValue | `string` | `''` | Markdown 源码（`v-model`） |
| height | `number` | `220` | 源码区高度 px |
| placeholder | `string` | `'输入 Markdown…'` | 空态提示 |
| readOnly | `boolean` | `false` | 只读（隐藏工具条） |
| showPreview | `boolean` | `true` | 是否显示预览 |
| toolbar | `string[]` | 8 项 | `bold` / `italic` / `strike` / `code` / `h2` / `quote` / `list` / `link` |
| maxlength | `number` | `20000` | 源码最大长度；`-1` 不限 |
| showCount | `boolean` | `false` | 是否显示字数统计 |
| adjustPosition | `boolean` | `true` | 键盘弹起时是否自动上推页面（Web 端无效，仅 App/小程序生效） |
| cursorSpacing | `number` | `0` | 指定光标与键盘的距离（px，负数钳位至 `0`） |
| copyable | `boolean` | `true` | 预览区标题栏是否显示一键「复制源码」胶囊（工具条也支持 `'copy'` 命令） |
| haptic | `boolean` | `true` | 工具条命令、清空与复制源码的轻触觉反馈 |

## emits

| 名 | 载荷 |
| --- | --- |
| update:modelValue | `string` |
| command | `name` |
| change | `length` |
| clear | — |
| copy | `value` / `length` |
| keyboardheightchange | 原生键盘高度变化事件对象全量转发 |

## expose

- `insertText(text)` 在光标处插入文本
- `getValue(): string` 获取当前源码文本
- `clear()` 清空内容并触发 `clear` 事件
- `copy()` 一键复制当前 Markdown 源码（内置 `showToast: false` 与 1.8s 内联「已复制」状态）
- `blur()` 主动收起软键盘 / 取消输入焦点

## 实现要点

- 光标位置来自 `@input` / `@blur` 的 `detail.cursor`；未聚焦过时插到末尾。
- 块级标记（标题/引用/列表/代码）会先补换行，避免拼进上一行。
