# ms-cell

列表里的一行。用 `title` / `description` / `note` / `icon` / `iconTheme` / `image` / `arrow` / `clickable` / `bordered` / `required` / `url` / `navigateMode` / `disabled` / `align`；支持 `title` / `description` / `icon` / `note` 四个命名插槽。

几行收成一组时放进 `ms-cell-group`：圆角卡片、组头组尾、去掉最后一行的分隔线都由分组来做。

## 尺寸

- 行高最小 52；带 `description` 时 62（标题 17 / 22，说明 13 / 18，上下各留 10）
- 说明折行、行首内容更高时，行跟着长高；标题最多两行
- 左右内边距 16；`icon` 画 24 的主色图标，`image` 画 48 的圆角图片，和标题之间隔 12
- 这些值在 `tokens.scss` 的 `$ms-cell-*` 里

## 分隔线

- `bordered` 默认开。线从标题的起始处画起，右边留 16
- 行首放了图标、图片或插槽内容时，线跟着标题右移，不用自己算偏移
- 线贴着行底，行被内容撑高时也在最底下
- 放在 `ms-cell-group` 里的行不用给最后一行写 `:bordered="false"`

## 右侧备注

- `note` 单行显示，字号和标题一样、颜色浅一档；按内容占宽，最宽 220，再长就省略
- 标题区至少留四个字宽（68）：行窄、备注又长时，收缩的是备注
- 要完整显示的长内容（地址、成段的说明）放 `description`，或者用 `note` 插槽自己排
- 上限是像素值：App 上 `max-width` 不支持百分比（<https://doc.dcloud.net.cn/uni-app-x/css/max-width.html>）

## 箭头、点击与禁用

- `arrow` 显示右侧箭头，行带按下反馈；给了 `url` 或 `clickable` 也有按下反馈，点击 `url` 后跳转（`navigateTo` 不成时试 `switchTab`）
- `iconTheme`（`primary` / `success` / `warning` / `danger`）：配合 `icon` 直接渲染 29×29 圆角彩色底图标块（设置页风格），无需手写 `#icon` 插槽与样式
- 没有 `arrow` 也没有 `url` 的行没有按下反馈，点击仍然发 `click`
- `align="top"` / `"bottom"`：行首内容、备注和箭头靠上或靠下，箭头对着第一行或最后一行文字
- `disabled`：不发 `click`、不跳转，行里的内容变淡；底色和分隔线不变，和相邻的行连成一片
- `haptic`：`boolean`，默认 `true`，可交互单元格（`clickable` / `arrow` / `url`）点击时触发轻触觉反馈

## slots

- `title`：自定义标题行（如标题旁加 `ms-tag`），不传时渲染 `title` 属性
- `description`：自定义标题下方说明区，不传时渲染 `description` 属性
- `note`：右侧备注区，不传时画 `note` 属性的文字；放开关、徽标、按钮用它；既无 `note` 又无插槽时不占右侧间距
- `icon`：行首区，放彩色图标块、头像等自己的内容，大小由内容决定；传了就不再画 `image`、`icon` 两个属性

```html
<ms-cell-group theme="card" title="网络">
	<ms-cell title="无线网络" note="已连接" arrow>
		<template #icon>
			<view class="my-tile">
				<ms-icon name="wifi" size="lg" tone="on-primary" :pressable="false" />
			</view>
		</template>
	</ms-cell>
	<ms-cell title="消息通知">
		<template #note>
			<ms-switch v-model="notifyOn" />
		</template>
	</ms-cell>
</ms-cell-group>
```

`my-tile` 是页面自己的样式：29 见方、圆角 7、底色用主题色，写法见示例页 `pages/demo/basic/cell.uvue` 的「行首插槽」。

## emits

click

## 规格
