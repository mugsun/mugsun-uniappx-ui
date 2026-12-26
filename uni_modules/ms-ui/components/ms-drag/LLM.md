# ms-drag

拖拽排序容器：列表或宫格拖拽换序。

## Props

- `list?: Record<string, any>[]` — 数据列表，默认 `[]`
- `col?: number` — 占用列数（`1` 为列表，`> 1` 为宫格），默认 `1`
- `itemHeight?: number` — 单项行高（px，几何网格计算参数），默认 `50`；`< 20` 或非法值自动回退 `50`，支持运行期动态变更并即时重排
- `scrollDiff?: number` — 拖近边缘时每次建议滚动步长（px），默认 `25`
- `disabled?: boolean` — 是否整组禁用拖拽，默认 `false`
- `haptic?: boolean` — 起拖触发 `medium`、换位触发 `light` 轻触觉，默认 `true`

## Events

- `change(list)` — 拖拽结束返回最新排序后的列表副本
- `start` — 起拖触发
- `end` — 结束拖拽触发
- `move(diff)` — 拖近视口上下边缘时触发滚动建议步长

## 交互与约束

- 配合 `ms-drag-item` 使用，通过 `provide`/`inject` 同步布局，零父子命令式耦合
- Web 端带 4px 起拖位移门槛：轻点子项按钮或微小手抖不触发 `start`/`end`/`change`
- 非 Web 端采用 400ms 长按起拖（长按等待期位移超 8px 自动取消防滚动误触）
- 子项位移使用 `left`/`top` 数值定位，不用 CSS `transform`；禁装饰样式 props
- FAB 自由漂浮拖不在本组件范围
