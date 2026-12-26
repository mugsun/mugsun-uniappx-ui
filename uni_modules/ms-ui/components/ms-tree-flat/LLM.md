# ms-tree-flat

平面树 / 思维导图：官方 Canvas 2D 绘制节点与连线，支持横纵布局、点击折叠、单指平移、双指捏合与 Web 滚轮锚点缩放、空白区双击复位及命令视图控制。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| list | `Record<string, any>[]` | `[]` | 树数据，每项 `title` +（可选）`children`、`opened` |
| height | `number` | `320` | 组件高度 px |
| direction | `string` | `'horizontal'` | `horizontal` / `vertical` |
| lineType | `string` | `'straight'` | `straight` 折线 / `curve` 曲线 |
| fontSize | `number` | `13` | 节点文字字号 px |
| collapsible | `boolean` | `true` | 点父节点是否可展开收起 |
| pannable | `boolean` | `true` | 是否允许单指 / 鼠标左键拖拽平移（位移超过 `6px` 进入平移态并抑制点击折叠） |
| zoomable | `boolean` | `true` | 是否允许双指捏合缩放、Web 滚轮锚点缩放及双击画布空白处复位 |
| minScale | `number` | `0.2` | 缩放下限（非法值钳至 `>= 0.1`） |
| maxScale | `number` | `3` | 缩放上限（非法值钳至 `>= minScale`） |
| autoFit | `boolean` | `true` | 初次绘制或树结构变化时是否自动缩放到适配视口并居中 |

## emits

| 名 | 载荷 |
| --- | --- |
| node-click | `{ title, depth, hasChildren, opened }` |
| change | `{ visible, total }` |
| scale-change | `{ scale, panX, panY }` |

## expose

- `redraw()` 重绘
- `toggleFirst()` 切换第一个有子级的节点
- `fitView(shrinkOnly?: boolean)` 居中适配视口；`shrinkOnly=true` 时仅超视口缩小（默认 `true`）
- `resetView()` 重置为 `1×` 居中态并立即重绘
- `setScale(scale: number)` 以画布中心为锚点设置缩放倍率并派发 `scale-change`

## 实现要点

- `measureText` 定节点宽；两趟布局：可见叶子沿 across 轴排队，父节点回填为首末子节点中点。
- 所有平移与缩放均在 Canvas 2D 绘图矩阵内完成（`ctx.translate` / `ctx.scale`），DOM 容器零 CSS `transform`。
- 点击命中反算与绘制共享 `{ viewScale, viewPanX, viewPanY }`；命中节点立即触发折叠/点击（零双击延迟），仅空白区双击触发 `fitView(true)` 复位。
- 保留三端点击去重（Web 触后鼠标屏蔽、iOS 400ms 双通道去重与手势后 `suppressNextClick` 吞噬），避免手势结束后误折叠节点。
- 数据变化：`list` 层级或 `opened` 变化时重建节点并按 `autoFit` 适配；仅改 `title` 或画法属性时原地重画保留用户开合状态。
