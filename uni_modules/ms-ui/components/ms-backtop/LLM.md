# ms-backtop

回顶按钮：`scrollTop >= visibilityHeight` 时淡入显示，支持圆形与贴边半圆胶囊、亮/品牌深色主题、自定义偏移与局部容器回顶。

- `theme`：`round` / `half-round` / `round-dark` / `half-round-dark`；`half-round*` 悬浮时自动贴右边缘（`right: 0`、去右边框）
- 可选 `text`（圆形模式自动切纵排紧凑字号并光学居中）、`icon`（默认 `skip-up-fill`）、`glass`/`glassStyle`/`tintColor`（iOS 26 原生液态玻璃，其余端磨砂降级）、`targetId`（局部 `<scroll-view id>` 平滑归零，小程序走 `ScrollViewContext`）、`right`/`bottom`/`zIndex`/`duration`/`safeAreaInsetBottom`/`haptic`
- 暴露 `scrollToTop()` 方法；`local` 时仅 emit `to-top`/`click`，由宿主驱动 `<scroll-view>` 回顶
- 外层节点承接淡入 `UniElement.animate`（`fill: 'forwards'` + 显式 `'1'` + `fadeSeq` 守卫），内层 `.ms-backtop__press` 承接 `hover-class="ms-backtop--pressed"` 避免内联 `opacity` 吞掉按压反馈；悬浮态始终显式输出 `right`/`bottom`；嵌套 icon `pressable=false`
