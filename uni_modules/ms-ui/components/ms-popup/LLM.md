# ms-popup

弹出层容器：`placement` 支持 `bottom/top/left/right/center`，`showHandle` 在 `bottom` 位置默认开启顶部拖拽条（显式传 `false` 可关闭），`round` 按位置自动圆角，`safeAreaInsetBottom` 默认开启，`safeAreaInsetTop` 默认按页面是否占满状态栏自动避让（原生导航栏页不叠加双重空白），`maxHeight` 可开启定高内部 `<scroll-view>` 并固定 `#footer` 与底部安全区。

- 跟手下滑关闭与拦截：`swipeToClose`（默认随 `showHandle`）与 `bodySwipeToClose`（默认 `true`，内嵌滚轮/自定义滚区可传 `false`）支持把手、标题栏及滚区顶部跟手下拉关闭；`beforeClose` 异步期间展示加载态并带 `closeSeq` 防重入竞态；`closeOnEsc`（默认 `null` 时跟随 `closeOnOverlayClick || closeBtn`，可显式传 `true`/`false` 覆盖）控制 Web 端 `Escape` 键关闭；`destroyOnClose=false` 保留重型表单/选择器状态
- 层级与导航栏协调：默认 `zIndex=960`（严格低于 `uni.openDialogPage` 顶层对话框 `999`），Web 端自动以 `var(--window-top, 0px)` 避让原生导航栏
- 空间连续动效：底/顶面板滑入滑出（`translateY`）、居中面板微缩进出（`scale(0.94) → 1`）、左右侧栏 `left`/`right` 滑入，配合遮罩 `UniElement.animate` 淡入淡出与 `animSeq` 防连点竞态；关闭动画完全卸载后派发 `closed` 事件
- 微信小程序：组件里的元素调 `animate` 不会放，开合的透明度改用行内 `transition`（`../ms-animation/mp-fade`），整段比别的端晚约 48ms 结束
- 微信小程序：根节点是打开时才渲染的，要在实例的 `$nextTick` 里取（模板引用等这一轮更新发到视图层才赋值）；宿主在标签上写了 `id` 时按组件自己的 id 取不到根节点
- 关闭钮：`hover-start-time=0` + opacity 按压，icon `pressable=false`
- 遮罩是内容的兄弟节点；`closeOnOverlayClick=false` 时点遮罩只抛 `overlay-click`
- expose `open` / `close` 程序化开关
- Tier C 的 modal / action-sheet / drawer 在它之上搭
