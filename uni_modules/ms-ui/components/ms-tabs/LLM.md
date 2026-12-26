# ms-tabs

选项卡：`line` / `tag` / `card`；`md` / `lg`；均分或横向滚动；图标（含 `activeIcon` 切换）/ 徽标 / `#tab` 自定义标签插槽 / 内容区；`lineFull` 等宽滑条。

- 滚动头：`scroll-into-view` + `scroll-with-animation`（cite scroll-view.md）
- 指示条：连续滑动 `.ms-tabs__slider`（`transform, width` 过渡，默认固定 16px 与 `$ms-tabs-line-width` 严格一致避免首帧跳宽），`card` 主题采用同心圆角（外 12 / 内距 4 / 内 8）与连续滑动选块；`swipeable` 支持手势横滑跟手联动与越界回弹；首帧未测前内联 `.ms-tabs__line` 兜底防闪，禁用项自动隐藏滑条，窗口缩放（`#ifdef WEB || MP-WEIXIN`）与属性变化自动重测；暴露 `resize()` 供弹层展开后重算
- 按压与触觉：`hover-start-time=0` + `--pressed` opacity；支持 `haptic`（默认 `true`）切换轻触觉反馈
- 选中：内层 `.ms-tabs__body` 执行 `UniElement.animate` opacity 脉冲（`fill: 'forwards'` + 显式 `'1'` + `activeFadeSeq` / 卸载守卫，与外层 `hover-class` 隔离不吞按压反馈；小程序降级 `mp-fade`）
- 文案 color transition；图标 `pressable=false`

## 规格
