# ms-floating-panel

底部常驻多档停靠浮动面板，适用于地图详情、列表抽屉、播放队列等无遮罩可拖拽交互场景。采用 GPU `translateY` 零 Diff 跟手拖拽与吸档，内置 6px 方向锁、中间停靠档位滚动交接、底部安全区占位与页面返回栈回落。

## props

| 名称 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `anchors` | `number[]` | `[]` | 停靠高度锚点数组（px，内部自动升序去重并钳于视口内）；为空时自动按视口高度生成 `[100, 48%H, 80%H]` 三档 |
| `height` | `number` | `0` | 受控当前面板高度（px，支持 `v-model:height`）；`<= 0` 时落首档 |
| `anchorIndex` | `number` | `0` | 受控当前停靠档位下标（支持 `v-model:anchorIndex`） |
| `duration` | `number` | `260` | 松手吸档过渡时长（ms）；拖拽跟手阶段自动置 `0ms` |
| `contentDraggable` | `boolean` | `true` | 内容区是否可拖拽拉动面板；`false` 时仅顶部 `#header` 拖动手柄区可拖 |
| `disabled` | `boolean` | `false` | 禁止手动拖拽（仍可通过 `snapTo` / `setHeight` / `expand` / `collapse` 程序切换） |
| `safeAreaInsetBottom` | `boolean` | `true` | 是否自动计入底部安全区留白 |
| `haptic` | `boolean` | `true` | 拖拽跨越停靠档位或程序切换档位时触发 `msHaptic('light')` 轻触觉反馈 |
| `zIndex` | `number` | `100` | 固定定位层级（默认低于弹窗遮罩层，避免压住弹窗/Toast） |

## emits

- `update:height(height: number)`：吸档或程序切换后同步面板高度
- `update:anchorIndex(index: number)`：吸档或程序切换后同步锚点下标
- `height-change(payload: { height: number; anchorIndex: number; progress: number })`：高度或档位变化时派发，`progress ∈ [0, 1]`
- `drag-start(payload: { height: number })`：超过 6px 门槛确认为有效面板拖拽时派发
- `drag-end(payload: { height: number; anchorIndex: number })`：松手并确定吸附目标锚点时派发

## expose

- `snapTo(index: number)`：带过渡动画吸附到指定档位下标（越界自动钳位）
- `setHeight(px: number, animated?: boolean)`：程序化设置面板高度（钳于最低与最高锚点之间）
- `expand()`：吸附到最高锚点
- `collapse()`：吸附到最低锚点

## slots

- `#header`：`{ height: number; anchorIndex: number; expanded: boolean }`，默认展示居中拖动手柄条；始终可作为拖拽热区。
- `default`：`{ height: number; anchorIndex: number; scrollable: boolean }`，面板主体内容，由内置 `<scroll-view>` 承载。

## 嵌套滚动交接机制

- `contentDraggable=true` 时，处于最低收起档时上拉立即展开面板；停靠中间半屏档或最高档时，列表区可直接流畅滚动，滚回顶部后下拉平滑收拢面板；内嵌安全区垫高保证末项不被底部手势条裁切。
- 处于非最低档时按系统返回键自动经 `useMsBackStack` 回落至最低档。
- `contentDraggable=false` 时，内容区始终自由滚动，仅 `#header` 区域响应面板拖拽。

## 用法

```vue
<template>
	<ms-floating-panel
		ref="panelRef"
		v-model:anchor-index="anchorIndex"
		:anchors="[110, 320, 560]"
		@height-change="onHeightChange"
	>
		<view v-for="n in 20" :key="n">
			<text>列表项 {{ n }}</text>
		</view>
	</ms-floating-panel>
</template>
```
