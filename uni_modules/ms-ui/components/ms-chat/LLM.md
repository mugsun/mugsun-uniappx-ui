# ms-chat

对话消息列表（加深版）：角色气泡、Markdown 正文、思考折叠、助手操作栏、流式态、可选定高滚底。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| messages | `MsChatMessageInput[]` | `[]` | 兼容已有 `Record<string, any>[]`，见消息字段 |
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

```ts
import type { MsChatMessageInput } from '@/uni_modules/ms-ui'

const messages: MsChatMessageInput[] = [
	{ id: 'a1', role: 'assistant', text: '你好', datetime: '10:30', format: 'text', status: '' },
]
```

- 旧 `MsChatMessage` 仍要求字符串 `id`、`content` 和 `user`、`assistant`、`system` 三种角色之一，可直接传入。
- `role` 可选值为 `user`、`assistant`、`system`、`tool`。后两种按提示文本展示。建议传稳定的 `id`（字符串或数字）。
- `text` 为正文，`datetime` 为时间。可另传 `name`、`avatar`、`thinking`、`image` 和 `images`。图片或等待中的消息可以省略正文。
- `format` 默认为 `text`。使用 `markdown` 时请安装可选包 `ms-markdown`。状态 `status` 可为 `pending`、`error`、`streaming`，正常显示时可省略、传空串或 `done`。
- 仅当对应新字段为 `null` 或 `undefined` 时，才回退读取 `content`、`time`、`markdown: true`、`streaming: true`。显式空串可清空正文、时间或流式状态。`thinkingDone` 仅保留类型兼容。

`status='streaming'` 且 `format='markdown'` 时自动向 `ms-markdown` 透传流式光标，且流式输出期间自动隐藏底部操作栏；代码块与复制按钮内置 `showToast: false` 剪贴板写入与 1.8s 内联「已复制」状态反馈；思考折叠、复制与赞踩状态均按稳定消息键（`id` 优先）隔离。

## emits

- `message-click`、`message-longpress` 和 `action` 返回原始数字或字符串 `id`，缺省返回空串。数字 `1` 与字符串 `"1"` 分别保存状态。同类型 ID 需唯一，未传 ID 或传空串时按对象身份区分，前插历史消息时请保留原对象。
- `message-click` · `retry` · `action`（`index`/`name`/`text`/`id`）· `thinking-toggle`（`index`/`collapsed`）

## expose

- `scrollToBottom()`（仅 `height>0`）

## 配套 AI 组件

发送底栏见 `ms-chat-composer`，深度思考折叠块见 `ms-thinking`，快捷提示词/追问胶囊见 `ms-prompts`。用户和助手气泡都按 `format` 显示，错误状态优先显示重试提示。
