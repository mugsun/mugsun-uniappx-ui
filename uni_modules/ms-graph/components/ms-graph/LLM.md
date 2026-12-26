# ms-graph

原生 canvas 关系图子集：树 / 力导 / 层次 DAG。学 F6 常用布局语义，**不** npm 嵌入 `@antv/f6`。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| layout | `string` | `'tree'` | `tree` / `force` / `dagre` |
| nodes | `Record<string, any>[]` | `[]` | `id` + `label` |
| edges | `Record<string, any>[]` | `[]` | `source` + `target` |
| height | `number` | `320` | 画布高 px |
| fitView | `boolean` | `true` | 布局后适配视口 |
| haptic | `boolean` | `true` | 点选节点与重置视口是否触发轻触觉反馈 |

## emits

| 名 | 载荷 |
| --- | --- |
| node-click | `id` / `label` / `index` |
| ready | `nodes` / `edges` |
| export | `path`（跨端导出的临时文件路径或 DataURL） |

## expose

- `redraw()` / `fit()` / `selectNode(id)` / `clearSelection()` / `exportFile(): Promise<string>`（树/DAG 双轮无碰撞下置标签、节点选中白环+品牌蓝框+关联边高亮，支持 App `takeSnapshot` / Web `toDataURL` / 微信 2D Canvas `canvasToTempFilePath({ canvas })`）

## 实现要点

- 树：自上而下 compactBox 语义（子树宽度推进 + 父节点居中）。
- 力导：斥力 + 边弹簧 + 向心力，同步迭代约 80 帧。
- DAG：拓扑分层 + 层内均分，边折线。
- 拖动画布平移；点选节点。蒸汽 canvas，可选插件外提。
- 画布上按下、移动时阻止默认行为：拖动只平移图，外层的滚动容器不跟着滚。`touchcancel` 只结束拖动，不算一次点按。
- 画布上下文只在首次绘制时取一次，之后重画不再重取，画布尺寸没变也不重设；拖动时一帧内最多重画一次；淡入只在首次绘制时做，拖动和重画不闪。
- 数据变化：节点 `id`、连线、`layout`、`fitView`、`height` 变了，重新布局并回到初始视图；只改节点 `label`，原地重画，拖动后的视图保留；换一个内容相同的新数组不重画。
- 命中测试取画布位置：Web 端量画布元素自己的矩形（节点查询的 `top` 不含导航栏，和指针坐标差一个导航栏的高度），其它端用节点查询。触屏浏览器在触摸后补发的鼠标按下、抬起不处理，一次点按只算一次。
- iOS 端屏幕最底下约 45 点（主屏指示条的手势区）里，点一下只有 `click` 送到元素、触摸事件不送，所以 iOS 上画布同时听 `click`。同一下点按里先到的那种事件算数，400 毫秒内到的另一种不处理；拖动结束后紧跟着的 `click` 也不算点击。只在模拟器上验证过。在这一条里按住节点拖动仍然收不到触摸事件，节点拖不动，这一点没有改。
