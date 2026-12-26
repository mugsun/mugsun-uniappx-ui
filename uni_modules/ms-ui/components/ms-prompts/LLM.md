# ms-prompts

AI 推荐提问与快捷追问组件：支持列表建议卡、流式追问胶囊与双列网格。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` | `string` | `''` | 分组标题 |
| `items` | `any[]` | `[]` | 字符串或 `{ label, description?, icon?, disabled? }` |
| `layout` | `'list' \| 'wrap' \| 'grid'` | `'list'` | 排版形态 |
| `haptic` | `boolean` | `true` | 选中提示词时的轻触觉反馈 |

## Events

- `select({ index, label, description })`：选中某条提示词（`disabled: true` 项自动拦截点击与按压态）
