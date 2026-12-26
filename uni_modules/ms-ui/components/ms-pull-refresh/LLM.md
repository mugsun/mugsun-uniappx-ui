# ms-pull-refresh

包装 `scroll-view` 内置 `refresher-*`，不手写 touch 位移（避免 `translate3d` 触碰蒸汽红线），保留显式五态状态机（`idle` / `pulling` / `loosing` / `refreshing` / `done`）。

官方约束（uni-app x `scroll-view` 文档）：自定义指示器必须 `refresher-default-style="none"` + `slot="refresher"` + **显式宽高**，否则不显示；且不能放在 `scroll-view` 的第一个子元素位置，所以本组件把 refresher 槽写在默认插槽之后。

平台差异：`refresher-enabled/-threshold/-default-style/-background/-triggered` 与 `@refresherpulling/@refresherrefresh/@refresherrestore` 三端齐全（Web 4.11 / 微信 4.41 / iOS 4.11），Android 实测可用；`refresher-max-drag-distance`、`bounces`、`@scrollend`、嵌套滚动协商在 **Web 为 x**。`@refresherabort`（没到阈值就松手）文档标 Web 为 x，实测 Web、iOS、Android 都会发；组件把它和 restore 归到同一个 `restore` 出口，状态回到 `idle`。

时序各端不同，别写死断言：`@refresherrestore` 在 Web / Android / 微信是 `refresher-triggered` 置假后几毫秒就到，iOS 要等收起动画放完（约 300ms）；Android 松手后刷新区弹回的途中还会接着发 `@refresherpulling`（位移递减到 0），组件在 `idle` 下只认位移变大的；Web 的 `detail.dy` 采样比原生稀，`loosing` 中间态可能一闪而过。

程序把 `refresher-triggered` 置真后，四端的 `scroll-view` 都会补发一次 `@refresherrefresh`（实测 Web 立刻、iOS 约 10ms、微信约 0.4s、Android 约 0.6s）。一轮已经开始时组件忽略它：`start()` 自己发一次 `refresh`，和手势路径一样每轮只有一次；只把 `v-model` 置真则只进入刷新态、不发 `refresh`，加载由置真的一方自己调。不在刷新中时 `stop()` 不做事。

「刷新完成」：`refresher-triggered` 保持为真停满 `successDuration`，到点才置假收起，再留 400ms 给收起动画，之后回 `idle`。iOS 在收起途中把 `refresher-triggered` 置真不生效，所以这 400ms 里又开始的一轮，状态和 `refresh` 立刻给出，刷新区等收起放完再撑开。

容器高度两种给法：

- `height`（默认）：固定 px。组件放在另一个 `scroll-view` 里时只能这样用：官方嵌套协商 Web/微信不支持，靠固定高 + 默认 `showScrollbar=false` 避免双滚动条与手势打架。
- `fill`：`flex: 1` 铺满父容器剩下的高度，不再写行内高度（官方 scroll-view 文档：可以用 `flex: 1` 占满剩余空间）。父容器要是定高的竖向弹性容器。整页列表这样用：页面 `disableScroll`，根节点占满窗口，导航栏之下全交给本组件，见场景页「消息列表」。

滚动控制与滚动条：

- `showScrollbar`：`boolean`，默认 `false`，透传给内部 `<scroll-view :show-scrollbar="showScrollbar">`
- `scrollTo(top: number, animated?: boolean)`：程序滚动至指定纵坐标（负数自动钳位至 `0`，`animated` 默认 `true`）；同值连续调用采用微扰值 + `nextTick` 回写并配递增序号守卫，防止平台忽略同值或并发乱序覆盖
- `scrollToTop(animated?: boolean)`：`scrollTo(0, animated)` 的语义快捷方法
- `scroll` 事件：内容滚动时抛 `scrollTop`（数字），可以拿来驱动导航栏的底色和标题
- `haptic`：`boolean`，默认 `true`，越过松手阈值（`loosing`）、进入 `refreshing` 与 `done` 态时触发轻触觉反馈；`pulseTip()` 淡入使用 `fill: 'forwards'` 与 `tipAnimSeq` 竞态守卫

刷新区不画底色，透出页面自己的背景：原先固定一块底色，放在白底整页里会多出一条灰带。

深度演示：自定义文案、程序化 `start()`/`stop()`、`scrollTo()`/`scrollToTop()`、`showScrollbar` 切换、触底 `@scrolltolower`。
