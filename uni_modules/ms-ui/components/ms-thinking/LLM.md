# ms-thinking

AI 深度思考过程折叠块：支持思考中呼吸点、耗时文案、可展开推理正文与失败状态。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `status` | `'thinking' \| 'done' \| 'error'` | `'done'` | 思考状态 |
| `title` | `string` | `''` | 自定义标题（为空自动拼接状态与耗时） |
| `duration` | `number` | `0` | 耗时（秒） |
| `content` | `string` | `''` | 思考过程正文（无正文且无默认插槽时自动隐藏展开箭头并禁止空展开） |
| `expanded` | `boolean` | `false` | 是否展开（支持 `v-model:expanded`） |
| `haptic` | `boolean` | `true` | 展开/收起轻触觉反馈 |

## Events

- `update:expanded(val: boolean)` / `toggle(val: boolean)`

## Expose

- `toggle()` / `setExpanded(val: boolean)`
