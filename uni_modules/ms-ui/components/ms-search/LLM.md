# ms-search

搜索栏：一个输入框，可以带右侧的操作文字与持久化历史搜索芯片。用 `v-model` / `placeholder` / `shape` / `action` / `actionVisibility` / `center` / `clearable` / `disabled` / `readonly` / `maxlength` / `leftIcon` / `confirmType` / `autoFocus` / `adjustPosition` / `cursorSpacing` / `historyKey` / `historyMax` / `historyTitle` / `haptic`。

外形按 iOS 的搜索框：半透明底色的胶囊，放大镜和输入的文字是正文色。

## 尺寸和外形

- 整条高 48，里面的输入区高 44，字号 17；宽度撑满父容器
- `shape="round"`（默认）是胶囊；`shape="square"` 是圆角 12 的矩形
- 底色读 `--ms-color-fill`（亮色 `rgba(118,118,128,0.12)`，暗色 `rgba(118,118,128,0.24)`）
  - 半透明：放在白卡片上和灰页面上都看得见
- 聚焦时出一道主色的 1px 边框
- 这些值在 `tokens.scss` 的 `$ms-search-*` 里

## 左右两侧

- 左边默认是放大镜；`leftIcon` 换图标，传空字符串不显示；`left` 插槽放自己的内容
- 有内容时右边出现清除按钮（实心圆叉，可点区域 24），点了清空并发 `clear`；`:clearable="false"` 不显示
- `action`：右侧的操作文字，如「搜索」「取消」，按两个字的宽度留位置
  - `actionVisibility="focus"`（默认）：聚焦或有内容时才滑出来，点了发 `action`
  - `actionVisibility="always"`：常驻显示操作按钮（无需先聚焦）
  - 要放别的内容用 `action` 插槽，插槽内容一直显示
- `center`：占位文字和输入的文字居中

## 状态

- `placeholder`：占位文字，默认 `'搜索'`；不传即显示「搜索」
- `disabled`：不能输入，整体变淡，点右侧操作文字不发事件
- `readonly`：不能输入，样子不变，不显示清除按钮；点击搜索框本身会抛出 `click` 事件，可直接作为首页搜索入口
- `maxlength`：最多输入的字数；默认 `-1` 表示不限制字数
- `confirmType`：键盘右下角按钮的类型，默认 `search`
- `autoFocus`：挂载时自动获取焦点，默认 `false`；`disabled` 或 `readonly` 时自动拦截不弹键盘
- `adjustPosition`：键盘弹起时是否自动上推页面，默认 `true`（Web 端无效，仅在小程序/App 生效）
- `cursorSpacing`：光标与键盘间距（px，负数自动钳位至 `0`），默认 `0`
- `historyKey`：持久化搜索历史存储键（空串关闭，默认 `''`）；传入后自动通过 `uni.getStorageSync`/`setStorageSync`/`removeStorageSync` 读写最近搜索记录并展示芯片，忽略大小写去重
- `historyMax`：最大历史记录条数，默认 `8`
- `historyTitle`：历史区标题，默认 `'最近搜索'`
- `haptic`：清空、操作按钮、点选/清空历史是否触发轻触觉，默认 `true`

## emits

- `update:modelValue(value: string)`
- `input(value: string)`
- `focus(event)` / `blur(event)`
- `clear()`
- `confirm(value: string)`：点了键盘的确认键
- `action(value: string)`：点了右侧的操作文字
- `click()`：点击搜索框主体时触发（`disabled` 时拦截），适合配合 `readonly` 跳转独立搜索页
- `keyboardheightchange(event)`：原生键盘高度变化事件全量转发
- `history-select(word: string)`：点击某条历史记录芯片时触发（同步填值并触发 `confirm`）
- `history-clear()`：清空历史记录后触发

## 方法

通过 ref 调用：`focus()`、`blur()`（同步重置聚焦框/收起操作按钮，非 Web 调 `uni.hideKeyboard()`）、`clear()`、`addHistory(word)`、`clearHistory()`。`disabled`、`readonly` 时 `focus()` 和 `clear()` 不起作用，动态切换为禁用/只读时自动 `blur()`。

## 示例

```html
<ms-search
	v-model="keyword"
	placeholder="搜索订单"
	action="搜索"
	@confirm="doSearch"
	@action="doSearch"
/>
```

```ts
const keyword = ref('')

function doSearch(value: string): void {
	// 用 value 发起搜索
}
```

用方法控制焦点：

```html
<ms-search ref="searchRef" v-model="keyword" />
```

```ts
const searchRef = ref(null)

function openSearch(): void {
	const el = searchRef.value as MsSearchComponentPublicInstance | null
	el?.focus()
}
```
