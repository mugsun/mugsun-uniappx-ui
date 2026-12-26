# ms-swipe-cell

动作面板绝对定位在左右两侧，内容层用 `left` 偏移露出 —— 不用 transform。右滑开左侧（`#left` + `openedLeft`），左滑开右侧（`#actions` + `opened`）。

**不要给本组件加 `flatten`**：拍平下 transition / pointer-events 失效。

竖向滚动器里做横向拖拽靠 **10px 方向锁**。位移钳制在 `[-rightWidth, leftWidth]`。

`opened` / `openedLeft` 真受控；`open()` / `openLeft()` / `close()` 与手势走同一条落位（未量出面板宽度时自动先测量再落位，无对应插槽不误发事件，`actionSeq` 防异步竞态覆盖，`disabled` 态不响应展开）。支持 `haptic`（默认 `true`，展开/收起 `light`、长按 `medium`），小程序侧自动走 `createSelectorQuery` 测量面板宽度。支持 `autoMutex`（默认 `true`）与 `group` 在列表内自动互斥展开，传 `:auto-mutex="false"` 可关闭。

长按用组件的 `hold` 事件（参数 `'content'`），**不要在插槽内容上写 `@longpress`**：

- 系统的长按不管手指在节点里动没动。Android 真机上按住慢慢横滑，到点照样触发，菜单会在滑到一半时弹出来（实测）。
- 组件在内容层上接系统长按再筛一遍：已经定了方向（横滑或竖滚）的、已经展开的，都不抛。
- 抛出 `hold` 之后，这次按下不再当拖动，松手也不抛 `click`。Web 上还会取消松手的默认行为：不取消的话，浏览器会在手指底下补发一次点按，刚弹出的菜单会被点中某一项或者被关掉。
- 桌面浏览器用鼠标没有长按。

Web 的 `longpress` 是框架在 `window` 上计时的（350ms），靠冒泡上去的 `touchmove` 判断手指动没动（超过 10px 取消）。所以定下横向的那一下 `touchmove` 放它冒泡，之后的才拦；全拦住的话，慢慢横滑满 350ms 会在内容上触发 `longpress`。
