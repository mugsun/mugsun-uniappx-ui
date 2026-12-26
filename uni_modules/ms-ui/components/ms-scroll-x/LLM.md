# ms-scroll-x

横向滚动容器（`scroll-view direction="horizontal"`）+ 底部进度指示条。

## 用法

```vue
<ms-scroll-x>
	<ms-scroll-x-item v-for="i in 10" :key="i">
		<view class="item">…</view>
	</ms-scroll-x-item>
</ms-scroll-x>

<ms-scroll-x :indicator="false" gap="sm" inset />
```

子项间距由 `ms-scroll-x-item` 落到 `margin-right`（蒸汽无 flex gap），档位经 `provide/inject` 从 `ms-scroll-x` 的 `gap` 下发。

## Props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| indicator | boolean | true | 底部指示条 |
| gap | sm/md/lg | md | 子项间距档 |
| inset | boolean | false | 首尾留白 |
| showScrollbar | boolean | false | 原生滚动条 |
| scrollWithAnimation | boolean | false | 滚动动画 |

## Emits

scroll · scrolltoupper · scrolltolower

## Slots

default（组件内已 row + nowrap，外部不必再写 flex）

## Expose

| 名 | 说明 |
| --- | --- |
| scrollTo(left) | 程序化横向滚动 |
| scrollToStart() | 快捷回到起点 |
| getScrollLeft() | 当前偏移 |

## 注意

- 只用 `direction="horizontal"`；`scroll-x` 已废弃且 iOS 不支持
- 滑块用 `left` 定位，不用 transform（蒸汽约束）
- `inset` 模式按 `gap` 档补偿右内边距，确保首尾留白严格对称；`ms-scroll-x-item` 另支持 `last` 属性清零末项右边距
- `scrollTo` 驱动 `:scroll-left`，`@scroll` 回写目标避免手滑被拽回；容器宽接入 `uni.onWindowResize` 随屏宽自动重测
