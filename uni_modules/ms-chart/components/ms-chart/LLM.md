# ms-chart

原生 canvas 图表子集：折线 / 面积 / 柱状 / 饼图 / 环形 / **雷达 / 散点 / 漏斗**；支持堆叠与多系列图例点隐。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `'line'` | `line` / `area` / `bar` / `pie` / `ring` / `radar` / `scatter` / `funnel` |
| list | `Record<string, any>[]` | `[]` | 每项 `label` + `value`；散点可用 `x`/`y` |
| compareList | `Record<string, any>[]` | `[]` | 第二系列（折线/面积/柱）；饼/雷达/散点/漏斗忽略 |
| height | `number` | `220` | 画布高度 px |
| bordered | `boolean` | `true` | 图表外框。嵌入已有边框的卡片时传 `:bordered="false"` |
| showGrid | `boolean` | `true` | 直角系横向网格与刻度 |
| showLabel | `boolean` | `true` | 数值 / 占比标签 |
| showLegend | `boolean` | `false` | 饼图下方图例；多系列时为可点隐系列图例 |
| smooth | `boolean` | `false` | 折线 / 面积平滑 |
| showTip | `boolean` | `false` | 点选后图下提示条 |
| stack | `boolean` | `false` | 柱/面积 + compareList 时堆叠（F2 stack） |
| seriesName | `string` | `'系列一'` | 主系列图例名 |
| compareName | `string` | `'系列二'` | 对比系列图例名 |
| haptic | `boolean` | `true` | 点选数据点与切换图例是否触发轻触觉反馈 |

## emits

| 名 | 载荷 |
| --- | --- |
| item-click | `index` / `label` / `value`（可含 `compareValue`） |
| ready | `points` |
| export | `path`（跨端导出的临时文件路径或 DataURL） |

## expose

- `redraw()` / `select(index)` / `clearSelection()` / `exportFile(): Promise<string>`（App 走 `takeSnapshot`，Web 走 `toDataURL`，微信 2D Canvas 走 `canvasToTempFilePath({ canvas })`）

## 实现要点

- Y 轴刻度用「取整步长（1/2/5×10ⁿ）× 4 段」自算。
- 直角系命中用列槽矩形，饼图族用圆心距 + 角度区间；雷达/散点用点邻域；漏斗用层矩形。
- 命中测试取画布位置：Web 端量画布元素自己的矩形（节点查询的 `top` 不含导航栏，和指针坐标差一个导航栏的高度），其它端用节点查询。触屏浏览器在触摸后补发的鼠标事件不处理，一次点按只算一次。
- 点按的判定：画布听按下和抬起，按下时记位置，抬起时手指（或鼠标）挪动不超过 10px 才做命中测试。手指在图表上滑动、带着页面滚动后松手，不发 `item-click`。比的是视口坐标，页面滚没滚不影响；触摸被系统打断、鼠标按着移出画布，这一轮作废。不设按住时长的上限，慢慢点一下也算。
- iOS 端屏幕最底下约 45 点（主屏指示条的手势区）里，点一下只有 `click` 送到元素、触摸事件不送，所以 iOS 上画布同时听 `click`。同一下点按里先到的那种事件算数，400 毫秒内到的另一种不处理，一次点按只算一次。只在模拟器上验证过。
- 雷达：极坐标网格 + 多边形（维度 ≥3）。
- 散点：双线性比例尺；漏斗：层梯形宽 ∝ value。
- `stack`：柱为上下叠柱；面积为累计带；Y 域取各点系列和的最大值。
- 多系列 `showLegend`：DOM 图例点切换显隐，再重绘。
- 画布上下文只在首次绘制时取一次，之后重画不再重取，画布尺寸没变也不重设；挨在一起的多次重画请求合并成一次，点一次图例只重画一遍。
- 数据变化：`list` / `compareList` 的条数、标签、数值，或 `type` / `height` / `showGrid` / `showLabel` / `showLegend` / `smooth` / `stack` 变了，自动重画一次；换一个内容相同的新数组不重画。已显示的提示条跟着新数据更新，对应的数据点没有了就收起。
- 学 F2 常用图种语义，**不** npm 嵌入 F2；蒸汽原生 canvas。
