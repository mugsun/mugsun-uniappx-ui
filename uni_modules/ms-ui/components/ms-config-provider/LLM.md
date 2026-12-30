# ms-config-provider

局部主题容器：给一段内容单独换主题变量（`themeVars`），或者整段换成暗色（`theme="dark"`）。

它向子组件提供局部配置和主题变量。顶层 `inherit` 容器优先采用全局固定亮暗，自动模式下在授权后监听系统主题，撤回期间忽略系统通知，再授权时重新读取。Web 端仍可响应本地祖先样式变化。除了暗色时铺的底色，不改变里面内容的样子：投影、角标、负外边距伸到容器外面的部分照常显示，不裁切。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| themeVars | `Record<string, any> \| null` | `null` | 这一段里要换的变量。键以 `--` 开头的按原样用，其余的补上 `--ms-` 前缀；值为 `null` 的不生效 |
| primary | `string` | `''` | 一行快捷换品牌主色（如 `'#0d9488'`），内部自动派生全套主色阶与对比文字色；显式 `themeVars` 优先 |
| theme | `string` | `'inherit'` | `inherit` 继承父容器或宿主，`dark` 和 `light` 显式指定亮暗 |
| block | `boolean` | `true` | 宽度撑满父容器。放进横排的一行里时设为 `false`，宽度跟着内容走 |

## emits

| 名 | 载荷 |
| --- | --- |
| change | `{ count, theme }`：生效的变量个数和当前的 `theme`。挂载时发一次；之后 `theme` 变了、变量增减了或者值变了，再发 |

## 换品牌色

`common/brand.ts` 的 `msBrandVars()` 由一个颜色算出它的浅底、禁用色和压在上面的文字色，返回的变量表直接交给 `themeVars`：

```vue
<template>
	<ms-config-provider :theme-vars="brandVars">
		<ms-button block>主要按钮</ms-button>
		<ms-tag theme="primary">浅色标签</ms-tag>
	</ms-config-provider>
</template>

<script setup lang="ts">
	import { msBrandVars } from '@/uni_modules/ms-ui/common/brand'

	const brandVars: Record<string, any> = msBrandVars({ primary: '#5856d6' })
</script>
```

- 四个语义色都能换：`primary`、`danger`、`success`、`warning`，只写要换的。颜色写 `#rgb` 或 `#rrggbb`，认不出的那一项不输出、沿用原来的颜色
- 压在颜色上的字自动选：白字的对比度不到 3（亮黄、浅绿这一类）时用黑字。要固定用白字，在返回的表里再覆盖 `--ms-color-on-primary`
- 显示暗色时第二个参数传 `true`（浅底要盖在暗色卡片上）：页面跟随主题时写 `msBrandVars(colors, msThemeDark.value)`，放在 `theme="dark"` 的容器里时固定传 `true`。亮色和暗色可以各给一个颜色
- 只改 `color-primary` 一个变量时，浅色标签的底、禁用的按钮、按钮上的字还是默认色板的；要整组一起换就用 `msBrandVars()`
- 颜色还会直接当文字色用（描边按钮、浅色标签、链接）：亮色页面上要选在白底上看得清的颜色。亮黄这类颜色在亮色下只适合实心的样式
- 整个应用换品牌色、颜色在打包前就定了的，不用容器：在全局样式里用 `ms-brand-light` / `ms-brand-dark` 两个 mixin，见库的 README「换品牌色」

## 只改个别变量

```vue
<template>
	<view class="hero">
		<ms-config-provider :theme-vars="heroVars">
			<ms-text bold size="lg">MS-UI</ms-text>
			<ms-text variant="secondary" size="sm">压在色块上的文字</ms-text>
		</ms-config-provider>
	</view>
</template>

<script setup lang="ts">
	/* 色块的底是主色，里面的正文色和说明色换成白色 */
	const heroVars: Record<string, any> = { 'color-text': '#ffffff', 'color-text-secondary': '#ffffff' }
</script>
```

## 约束

- 变量的值不能写 `var(--x)`（App 不支持变量引用变量）。
- App 上文字颜色不会从 `view` 传给里面的 `text`：容器里自己写的 `<text>` 不会自动变色，用 `ms-text`，或者在样式里取 `var(--ms-color-text)`。
- 容器自己不带圆角、不裁切：暗色块要圆角时，在外面包一层带 `border-radius` 和 `overflow: hidden` 的 `view`。
- 嵌套容器从父级继承配置，只有顶层继承模式需要观察宿主主题。
