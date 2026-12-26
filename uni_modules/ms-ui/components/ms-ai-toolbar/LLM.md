# ms-ai-toolbar

AI 快捷指令条：横向胶囊操作条，零配置内置「重写 / 翻译 / 润色 / 总结」，支持 `string[]` 极简配置、单项加载态与选中态。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | `(string \| AiToolbarItem)[]` | 内置 4 项 | 指令列表 |
| `activeKey` | `string` | `''` | 当前高亮项 key |
| `loadingKey` | `string` | `''` | 当前运行中项 key（显示旋转图标） |
| `disabled` | `boolean` | `false` | 整条禁用 |
| `haptic` | `boolean` | `true` | 轻触觉反馈 |

## Events

- `select(item: AiToolbarItem)`
