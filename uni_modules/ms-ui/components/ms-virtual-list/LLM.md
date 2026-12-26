# ms-virtual-list

高性能定高虚拟列表：行边界量化节流 + 行对象缓存复用 + 方向感知动态缓冲；支持父容器自适应高度、`#top`/`#sticky` 同滚头区与吸顶槽、受控触底加载底栏、滚动条开关与空态/窗口作用域插槽。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| items | `Record<string, any>[]` | `[]` | 列表数据源 |
| itemHeight | `number` | `56` | 单项固定高度 px |
| visibleCount | `number` | `5` | 可视区条数（`fitContainer=false` 时容器高 = `itemHeight × visibleCount`，`fitContainer=true` 时作首帧兜底） |
| buffer | `number` | `3` | 基础前后缓冲条数（快滑时按方向自动前瞻扩展） |
| virtual | `boolean` | `true` | 是否开启虚拟窗口切片 |
| titleKey / descKey / keyField | `string` | `'title'` / `'desc'` / `'id'` | 字段映射 |
| emptyText | `string` | `'暂无数据'` | 空态文案 |
| loading / finished | `boolean` | `false` / `false` | 受控触底加载与无更多状态 |
| loadingText / finishedText | `string` | `'加载中…'` / `'没有更多了'` | 底栏文案 |
| lowerThreshold | `number` | `50` | 距底触发 `scrolltolower` 阈值 px |
| showLoadMore | `boolean` | `false` | 是否渲染触底状态底栏 |
| fitContainer | `boolean` | `false` | 是否按父容器实测高度自适应（需父容器有确定高度） |
| showScrollbar | `boolean` | `false` | 透传原生 `scroll-view` 的 `show-scrollbar` |
| haptic | `boolean` | `true` | 点击列表行时是否触发轻触觉 |

## emits

- `item-click(key: string, index: number)`
- `range-change(start: number, end: number)`
- `scrolltolower()` — 触底事件（配合 `loading`/`finished` 防连发）
- `scroll({ scrollTop: number, direction: 'up' | 'down' })` — 经帧合并与量化保护的滚动通知

## slots

- default(`{ data, startIndex, endIndex }`) — 自定义窗口行
- `top` — 与列表共滚动的顶部头区（自动测量并扣减行索引偏移）
- `sticky({ pinned })` — 位于 `#top` 下方的吸顶区，滚过 `#top` 后固定于视口顶部并回传 `pinned=true`
- `empty` / `bottom`

## expose

- `scrollToIndex(index: number)` — 滚动到指定行（自动计入 `#top` 偏移）
- `resetScroll()` — 复位到顶部
- `getRange()` — 返回 `{ start, end }`
- `refreshSize()` — 重新测量容器高、`#top` 与 `#sticky` 高度

## 实现要点

- 仅当滚动跨越行边界或方向/缓冲区间变更时才更新驱动窗口的响应式状态，避免像素级重建。
- 重叠窗口行复用 `rowCache` 对象引用，减少高频滚动时的 Diff 与 GC 开销。
- 窗口偏移使用纯 `top` 数值定位；`#sticky` 吸顶态通过挂载在根容器上的独立覆层（`.ms-virtual-list__sticky-overlay`）固定于视口顶缘，跨 Web / 小程序 / App 蒸汽零裁切、零帧追赶抖动；列表从空态异步载入数据时自动重新测量 `#top` 与 `#sticky` 高度。
