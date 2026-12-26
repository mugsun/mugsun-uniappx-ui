# ms-swiper-fx

动效轮播（数据驱动）。`list` 项支持 `image` / `color` / `label`。

## Props

- `list?: Record<string, any>[]` — 轮播数据列表，默认 `[]`
- `effect?: 'fade' | 'slide' | 'zoom' | 'scale-slide'` — 切换特效，默认 `'fade'`
- `current?: number` — 当前索引，支持 `v-model:current`，默认 `0`
- `height?: number` — 容器高度（px），默认 `160`
- `autoplay?: boolean` — 是否自动轮播，默认 `false`（与 `ms-swiper` 统一，避免静态页面无意开启定时器）
- `interval?: number` — 自动轮播间隔（ms），默认 `3500`
- `duration?: number` — 切换过渡时长（ms），默认 `600`
- `loop?: boolean` — 是否循环衔接，默认 `true`
- `showDots?: boolean` — 是否展示底部指示点，默认 `true`

## Events、Slots & Expose

- Events：`change(index)` / `click(index)` / `update:current(index)`
- Slots：`#item="{ item, index, active }"`（自定义每页内容，未传时默认渲染图与标题）
- Expose（与 `ms-swiper` 对齐）：
  - `next()` — 切换下一张（受 `loop` 约束）
  - `prev()` — 切换上一张（受 `loop` 约束）
  - `goTo(index)` — 跳转指定索引
  - `getCurrent(): number` — 返回当前激活索引

## 实现要点

- 绝对定位叠层零 CSS `transform`、零 `@keyframes`、零关系选择器：4 种动效均以纯盒模型几何定位（`left`/`top`/`right`/`bottom`）+ `opacity` 过渡实现，非小程序端切页辅以 `UniElement.animate` 淡入微脉冲，小程序端走纯 CSS `transition` 兜底
- 非激活叠层设置 `pointer-events: none`，点击事件始终命中当前可见页
- 指示点可点击切页并随当前页是否有图/底色自动切换对比度（纯主题底色页自动切主色/边框色，深色底与图面页用浅色点）
