# ms-markdown

Markdown 子集原生渲染（零第三方依赖，不用 webview）。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| value | `string` | `''` | Markdown 源文本 |
| fontSize | `number` | `14` | 正文字号 px |
| showCodeLang | `boolean` | `true` | 代码块是否显示语言标签 |
| copyCode | `boolean` | `true` | 代码块右上角暗色胶囊「复制」按钮（调用 `uni.setClipboardData({ showToast: false })` 并内联反馈「已复制」，`value` 变更自动重置） |
| streaming | `boolean` | `false` | 流式输出态，末尾显示品牌色呼吸光标 |
| selectable | `boolean` | `false` | 正文是否可选中 |
| previewImage | `boolean` | `false` | 点击文档图片时是否自动调起原生 `uni.previewImage` 大图预览 |
| haptic | `boolean` | `true` | 复制代码、点击链接或图片时的轻触觉反馈 |

## emits

| 名 | 载荷 |
| --- | --- |
| link | `text` / `href`（正文、标题、引用与列表行内链接均支持） |
| image | `alt` / `src` |
| copy-code | `code` / `lang` |
| parsed | `blocks` |

## 支持语法

- 块级：`#`~`###` 标题、段落、`-`/`*`/`+` 与 `1.`/`- [ ]` 列表、`>` 引用、` ``` ` 围栏代码、`---` 分割线、管道表格、`![alt](src)` 图片
- 行内：`**粗体**`、`*斜体*`、`~~删除线~~`、`` `代码` ``、`[文本](链接)`

## 不支持（一期）

语法高亮着色、KaTeX 公式、内嵌 HTML、嵌套列表。
