# ms-chat-composer

AI 智能对话输入底栏：多行自增高、键盘高度自动避让、安全区适配，以及发送/停止生成一键切换。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `modelValue` | `string` | `''` | 输入内容（`v-model`） |
| `placeholder` | `string` | `'问点什么…'` | 占位提示 |
| `streaming` | `boolean` | `false` | 是否处于流式生成中（切换为停止按钮） |
| `disabled` | `boolean` | `false` | 禁用输入 |
| `maxlength` | `number` | `2000` | 最大字数 |
| `safeAreaInsetBottom` | `boolean` | `true` | 底部安全区适配（含 Web/小程序窗口变化响应） |
| `keyboardAvoid` | `boolean` | `true` | 软键盘弹起自动避让（仅当前聚焦实例生效，防同页多实例误推） |
| `bordered` | `boolean` | `true` | 是否显示顶部边框线（内嵌卡片场景可设为 `false`） |
| `haptic` | `boolean` | `true` | 发送、停止与聚焦/发送态切换轻触觉反馈 |

## Events

- `update:modelValue(val)` / `send(text)` / `stop()` / `focus` / `blur`

## Expose

- `clear()` / `blur()`

## Slots

- `top`（提示词或附件芯片区）/ `prefix`（左侧语音/附件按钮）
