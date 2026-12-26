# ms-code-input

验证码格：透明 `input` 盖住整排格子拉键盘（可设 `useSystemKeyboard=false` 配合自定义键盘）；支持 `skin` / `type` / `placeShape` / `block` / `password` / `error` / `autoFocus`。

- `skin`：`fill`（默认）浅灰底；`outline` 1px 细描边；`underline` 经典下划线
- `type`：`number`（默认，仅数字）| `text`（字母/数字混合验证码）
- `error`：校验失败红框提示（从 `false` 切 `true` 触发 `medium` 触觉）；失焦自动触发 `blur` 并通知外层 `ms-form-item`
- `haptic`（默认 `true`）：录入轻触觉；系统键盘模式下录满触发 `complete` 时在非 Web 端自动 `uni.hideKeyboard()`；支持动态变更 `length` 自动重规整
- 只有正在输入的那一格亮 2px 主色框，里面有一根纯 CSS `@keyframes` 驱动的闪烁光标（零 JS 定时器/动画句柄）；填过的格子不变色；`useSystemKeyboard=false` 时调用 `focus()`/`blur()` 同步派发 `focus`/`blur` 事件
- `placeShape`：空格里的占位，`none`（默认）/ `line` / `dot`
- 宽度：每格 44×44、间距 8；一排放不下时各格一起变窄（6 位在 360 宽的卡片里也放得下）；`block` 让各格平分整行
- 填满时发 `complete` 并失焦（可嵌入 `ms-keyboard` 的 `#top` 插槽构成支付密码一体化弹层）

expose：`focus` / `blur` / `clear`。

## 规格
