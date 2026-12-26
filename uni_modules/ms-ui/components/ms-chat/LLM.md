# ms-chat

对话消息列表（加深版）：角色气泡、Markdown 正文、思考折叠、助手操作栏、流式态、可选定高滚底。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| messages | `Record<string, any>[]` | `[]` | 见消息字段 |
| layout | `string` | `both` | `both` / `left` |
| variant | `string` | `base` | `base` / `outline` / `text` |
| reverse | `boolean` | `false` | 倒序渲染 |
| loadingText | `string` | `正在思考…` | pending 文案 |
| errorText | `string` | `生成失败，点击重试` | error 文案 |
| showActions | `boolean` | `true` | 助手操作栏 |
| actions | `string` | `copy,retry,good,bad` | 逗号分隔 |
| height | `number` | `0` | `>0` 启用内滚动 |
| autoScroll | `boolean` | `true` | 消息变化智能滚底（底部哨兵 + `@scrollend` 校准 + 180ms 稳定复滚；用户向上回看时自动暂停吸底并浮出「回到底部」胶囊） |
| refresherColor | `string` | `''` | Android 蒸汽下拉刷新指示器颜色（留空自动跟随当前品牌主色） |
| haptic | `boolean` | `true` | 思考折叠、复制、赞踩、重试、回到底部与消息点击轻触觉反馈 |

### 消息字段

`role` / `text` / `format`（`text`|`markdown`）/ `name` / `avatar` / `datetime` / `status`（``|`pending`|`error`|`streaming`）/ `thinking` / `id`

`status='streaming'` 且 `format='markdown'` 时自动向 `ms-markdown` 透传流式光标，且流式输出期间自动隐藏底部操作栏；代码块与复制按钮内置 `showToast: false` 剪贴板写入与 1.8s 内联「已复制」状态反馈；思考折叠、复制与赞踩状态均按稳定消息键（`id` 优先）隔离。

## emits

- `message-click` · `retry` · `action`（`index`/`name`/`text`/`id`）· `thinking-toggle`（`index`/`collapsed`）

## expose

- `scrollToBottom()`（仅 `height>0`）

## 配套 AI 组件

发送底栏见 `ms-chat-composer`，深度思考折叠块见 `ms-thinking`，快捷提示词/追问胶囊见 `ms-prompts`。Markdown 仅助手气泡；用户气泡强制纯文本。
