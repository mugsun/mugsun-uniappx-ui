# ms-timeline 时间轴

垂直展示物流轨迹、审批流与动态记录等按时间排列的事件节点。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| items | `MsTimelineItem[]` | `[]` | 节点列表（`title`/`desc`/`time`/`tone`/`icon`/`active`/`lineStyle`） |
| mode | `'left' \| 'right'` | `'left'` | 轴线位置 |
| reverse | `boolean` | `false` | 是否倒序渲染 |
| pending | `boolean` | `false` | 是否在末尾展示进行中节点 |
| pendingText | `string` | `'进行中…'` | 进行中文案（支持 i18n） |
| size | `'sm' \| 'md' \| 'lg'` | `'md'` | 节点间距档位 |
| emptyText | `string` | `'暂无数据'` | 空数据占位文案 |
| clickable | `boolean` | `false` | 节点是否可点击并触发 `item-click` |
| haptic | `boolean` | `true` | 点击是否触发轻触觉 |
| customClass | `string` | `''` | 外部样式类 |

## Events & Slots

- `item-click(item, index)`：点击节点时触发（需 `clickable`）。
- 插槽：`#item="{ item, index }"`、`#dot="{ item, index }"`、`#pending`、`#empty`。
