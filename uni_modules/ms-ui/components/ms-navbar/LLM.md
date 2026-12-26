# ms-navbar

自定义顶栏。左侧返回/首页 + 中间标题 + 右侧操作，三插槽 `left` / `title` / `right`。

## props

| 名 | 类型 | 默认 |
| --- | --- | --- |
| title | `string` | `''` |
| titleAlign | `'center' \| 'left'` | `'center'` |
| titleMaxLength | `number` | `0`（0 不截断） |
| leftArrow | `boolean` | `false` |
| autoBack | `boolean` | `false`（自动判断页面栈深度并内置返回/回首页） |
| homeUrl | `string` | `'/pages/index/index'` |
| leftText | `string` | `''` |
| homeIcon | `boolean` | `false` |
| theme | `'light' \| 'brand'` | `'light'` |
| border | `boolean` | `true`（浅色主题是否显示底部分割线） |
| transparent | `boolean` | `false`（隐藏底色和底边线，切换时淡入淡出） |
| fixed | `boolean` | `true` |
| placeholder | `boolean` | `false` |
| safeAreaInsetTop | `boolean` | `true` |
| zIndex | `number` | `500` |
| haptic | `boolean` | `true`（返回/首页点击轻触觉反馈） |

## emits

`go-back` · `go-home` · `ready(height: number)`

## methods

`getHeight(): number`（返回顶部安全区/胶囊留白 + 内容行 + 底边线总高度）

## 用法

```vue
<ms-navbar title="标题" left-arrow placeholder @go-back="uni.navigateBack()">
	<template #right>
		<ms-icon name="more-line" size="md" tone="secondary" />
	</template>
</ms-navbar>
```

### 透明顶栏，内容滚上来以后垫上底色

页面在 `pages.json` 里配 `"navigationStyle": "custom"` 和 `"disableScroll": true`：页面本身不滚，只有导航下面的 `scroll-view` 滚，回弹时导航不会被一起拉动。

```vue
<template>
	<view class="page">
		<ms-navbar title="设置" left-arrow :fixed="false" :transparent="!scrolled" @go-back="onBack" />
		<scroll-view class="page-scroll" direction="vertical" @scroll="onScroll">
			<!-- 页面内容 -->
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
	const scrolled = ref(false)

	function onScroll(event: UniScrollEvent): void {
		const next = event.detail.scrollTop > 6
		// 只在跨过阈值时改一次，滚动期间不反复触发更新
		if (next != scrolled.value) {
			scrolled.value = next
		}
	}
</script>

<style lang="scss">
	.page {
		flex: 1;
	}

	.page-scroll {
		flex: 1;
	}
</style>
```

## 实现约束

- 底色和底边线画在单独一层 `ms-navbar__fill`，内容行叠在上面；`transparent` 只改这一层的不透明度，过渡写在样式里，滚动期间组件不写样式
- 透明时文字颜色不变：`light` 是正文色，`brand` 是白色，导航下面的背景要衬得住
- 状态栏留白用样式变量 `--status-bar-height` 写在样式里，不在脚本里量；其余尺寸走 `$ms-navbar-*` token
- 微信小程序（`safeAreaInsetTop` 为真时）右上角有胶囊按钮，组件自己处理，宿主不用管：
  - 顶部留白改成让内容行和胶囊上下居中对齐的值，占位跟着用同一个值
  - 内容行右侧让出胶囊左边缘到屏幕右边缘的宽度，`right` 插槽的内容排在胶囊左边
  - 标题居中时左侧留同样宽，标题仍在屏幕正中；`right` 插槽有内容时标题会往左偏它宽度的一半
  - 胶囊位置在组件创建时量一次，并监听 `uni.onWindowResize` 动态更新（卸载解绑）；量不到或 `statusBarHeight` 为空时自动回退安全默认值，右侧不让
- 脚本里的 `BAR_HEIGHT`、`BAR_GUTTER` 和样式里的 `$ms-navbar-height`、`$ms-space-2` 是同一组数，改一处要同步另一处
- `fixed` 时务必配 `placeholder`，否则页面内容被压住
- 占位和导航条等高：顶部留白 + 导航高 + `light` 主题的 1px 底边线；占位用 `content-box`，因为 uvue 默认 `border-box` 会把内边距算进固定高度
- 超长标题在 script 里 `substring` + `…`，不依赖各端 ellipsis
- 左右两侧显式输出 `min-width` 保证居中标题不被单侧内容拽偏；返回/首页触达区 44px
