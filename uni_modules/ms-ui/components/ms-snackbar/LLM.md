# ms-snackbar

顶部/底部消息条：浅色语义底 + 图标 + 文案，可带关闭或操作按钮，到时自动关。

- 自持 `position: fixed`（默认 `zIndex=975`），不走 `ms-popup`；`placement` 只支持 `top` / `bottom`（Web 端顶部自动以 `--window-top` 避让导航栏）
- `theme` 决定底色与默认图标（info → megaphone、success → check、warning → information、error → close-circle），支持 `haptic` 语义触觉反馈与 `swipeToClose`（默认 `true`，按 `|dy| > |dx|` 纵向轴锁滑出关闭）
- `animSeq` 竞态防抖保障连点与淡出收尾稳定；`showIcon=false` 隐藏图标；`actionText` 非空时右侧出操作文案，点了抛 `action` 并关闭
- `align`：`left`（默认）/ `center` 文案对齐；`block` 通栏去掉 max-width 贴边铺满
- `duration=0` 不自动关闭（带关闭 / 带操作用）
- 文案 `flex: 1` 占满图标和按键之间的宽度，长文案在里面折行；不另设上限，屏幕宽了按键也贴着横条右边

根层只占横条这一行：离屏幕边的 72px 写成 `top` / `bottom` 偏移，不写成根层的内边距。

根层的 `pointer-events: none` 只在 Web、小程序上写（横条两侧的留白放行点击），**App 上不能写**：

- 官方 css/pointer-events 的 App 平台说明：父元素是 `none` 时，子元素显式写 `auto` 也不响应事件。
- 原先根层写 `none`、横条写 `auto`，Android 真机上操作键和关闭键点不到，点按穿到底下的内容（实测）。
- 所以 App 上横条这一行（含两侧留白；宽屏上横条不到整宽时还含左右空出来的部分）显示期间不透点按。
