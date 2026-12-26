# ms-sticky

不是 CSS sticky。官方 position 文档（https://doc.dcloud.net.cn/uni-app-x/css/position.html）明确 `position: sticky` 仅 Web 支持、App 全端 x，本仓 `ms-uvue` 规则也直接禁用；官方 `sticky-header`/`sticky-section`（https://doc.dcloud.net.cn/uni-app-x/component/sticky-header.html） 在 **微信小程序为 x** 且不可设 class/style，也不能当底座。

实现是「占位块 + 内层相对偏移 / 整页 fixed」：外层 `.ms-sticky` 相对定位并撑出与内容等高的占位（避免吸顶瞬间内容上跳）；默认容器模式（`fixed=false`）吸顶时保持 `position: relative`、下移正值 `top: +(scrollTop - anchorTop + offsetTop)` 抵消滚动位移；整页滚动模式可传 `fixed=true` 切换 `position: fixed; top: offsetTop`。`contentStyle` 始终显式输出 `position`/`left`/`right`/`top` 避免 Android 蒸汽残留内联样式；挂载初测完成前（`measured=false`）或 `anchorTop == 0 && scrollTop <= 0` 不误触发吸顶脉冲。微信小程序使用 `createSelectorQuery` 结合 `selectViewport().scrollOffset()` 换算文档顶部位置。支持动态监听 `anchorTop`/`offsetTop`、可选 `haptic`（默认 `false`）与暴露 `refresh()` 重测。

判据是受控的：宿主把 `scroll-view` 的 `detail.scrollTop` 通过 `scrollTop` prop 传进来，与挂载时一次测得的 `anchorTop` 比较，滚动期纯算术，不反复取 rect（iOS 蒸汽同步取 rect 不稳）。`anchorTop` 也可显式传，跨端最稳——`el.offsetTop` 是相对**定位父元素**的，祖先一旦有定位就会偏。

多个吸顶叠放时给后一个 `offsetTop = 前一个的高`，否则会钻到上一个下面。`zIndex` 默认 10，远低于 `$ms-overlay-z-index`。`stuck` 翻转时用 `UniElement.animate` 做 opacity 轻反馈（`fill: 'forwards'` + 显式 `'1'` + `pulseSeq` 竞态守卫，禁 transform）。

演示页外层本身是 scroll-view，所以每个用例都放进自带固定高的内层滚动卡片，吸顶范围锁在卡内，不脱出破坏演示页同宽不变量。审计走 `stickyScrollTo/stickyReset` 探针，DOM 文案与 probe 返回值双证，并断言占位块高与条高一致。

深度演示：高层级 zIndex、固定高度、叠放偏移（双 sticky + offsetTop）、状态回写 `@change`。
