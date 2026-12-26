# ms-dropdown

下拉筛选菜单。`menus`（菜单栏）+ 扁平 `options`（用 `menu` 下标关联）驱动，单组件无子组件注册。

单选即点即关并把栏上标题换成选中项；多选走草稿态，底部「重置 / 确定」提交，有已选项时顶栏自动呈现「标题 (N)」并高亮主色。支持异步更新 `menus`/`options`、`columns` 1–3 分栏、`haptic`（默认 `true`）轻触觉反馈、暴露 `open(index)` / `close()` / `reset(index?)` / `getValues(index)`。面板与遮罩用 `position: absolute` 落在 `height` 占位区内（蒸汽禁 transform 与百分比高度），遮罩消费 `var(--ms-overlay-bg, #{$ms-overlay-bg})` 令牌，开合动画由 `animSeq` 守卫杜绝同帧竞态与关闭中重开吞点击。

## 规格
