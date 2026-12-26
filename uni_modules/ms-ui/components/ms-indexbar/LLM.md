# ms-indexbar

索引列表：侧栏字符索引 + 分组头吸顶 + 作用域插槽；受控 `v-model:current`，支持 `scrollToIndex(index)` / `getCurrent()`。

## 新增 Props 与插槽

- `sticky`（`boolean`，默认 `true`）：是否启用分组头吸顶（仅 `showAnchor=true` 时生效）；`false` 时退化为普通随滚分组头。
- `itemHeight`（`number`，默认 `44`）：单行逻辑估算高度（px），自定义默认行插槽高度时用于滚动反推校准。
- `anchorHeight`（`number`，默认 `28`）：分组头逻辑估算高度（px），自定义 `#header` 插槽高度时用于滚动反推校准。
- `haptic`（`boolean`，默认 `true`）：滑动/点击切换字母索引或点击列表行时触发轻触觉反馈。
- `#top`（`{ current: string }`）：列表顶部随滚扩展区（如热门城市、快捷入口），置于首个分组之前。
- `#header`（`{ index: string, title: string, active: boolean }`）：自定义分组头内容；未传时回退内置分组字母文案。
- `#default`（`{ item: Record<string, any>, index: string, rowIndex: number, current: string }`）：自定义单行内容；未传时回退内置 `label` 文本行（保持禁用态与点击事件）。

## 实现要点

- 原生吸顶约束：App / Web 在 `sticky && showAnchor` 下采用 `<list-view>` + `<sticky-section>` + `<sticky-header>`，严禁直接给 `<sticky-section>` 或 `<sticky-header>` 绑定 `class` 或 `style`，样式全部承载于其内部 `<view>` 上；微信小程序使用 `<scroll-view>` 配合顶部浮层分组头实现吸顶兼容，并通过 `createSelectorQuery` 兜底测量字母条与 `#top` 高度。
- 浮标层级与居中：`.ms-indexbar__tip` 设 `z-index: 10`（字母条 `z-index: 5`）确保浮标永不被 `<sticky-header>` 遮挡；气泡尺寸 `TIP_SIZE = 48` 与 `$ms-indexbar-tip-size` 严格一致；淡入淡出带 `fill: 'forwards'` + `tipAnimSeq` + 卸载守卫。
- 字母条上按下、拖动都按手指位置选中字母（带 `touches.length` 空数组守卫）；按下和移动时阻止默认行为，外层的滚动容器不跟着滚。
- 每次按下重新量字母条的位置；存在 `#top` 插槽时，在挂载后测量顶部区域高度计入滚动反推基线偏移。
- 点一下字母只抛一组 `select` / `change`：触摸选中之后 400 毫秒内到的点击不再处理；选中字母后列表滚到对应分组期间短暂抑制 `@scroll` 回改高亮。

## 规格
