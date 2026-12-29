# ms-button

语义化按钮。`theme` + `variant`（`solid` / `soft` / `outline` / `dashed` / `text`）+ `size` + `block` + `disabled` + `loading` + `loadingText` + `countdown` + `countdownText` + `throttle` + `url` / `navigateMode` + `formType` + `openType` + `ghost` + `icon` / `iconPosition`（`left` / `right`） / `iconOnly` + `shape` + `haptic`。

外形 `shape`：默认 `rectangle`（圆角 8 的现代圆角矩形）；`round` 是胶囊，`square` 是圆角 6 的小圆角，`circle` 是圆形（配 `iconOnly`）。四种外形的高度、字号、颜色相同。

根节点视觉层用 `view`。`formType=submit|reset` 或微信小程序 `openType` 时叠加透明原生 `<button class="ms-btn__form-cover">` 触发原生能力（**禁止**把文案放进原生 button 子树——App 会吞字）。

交互能力（蒸汽可实现）：
- 按压：`hover-class` + `hover-start-time=0` + `hover-stay-time=120`，`opacity` + `scale(0.97)` 120ms ease-out
- 倒计时：`countdown`（秒数，如 `60`）点击后自动倒计时并禁用防连点，`countdownText` 默认 `'{s}s 后重发'`，结束抛 `countdown-end`；expose `startCountdown(sec?)` / `resetCountdown()`
- 触觉：默认 `haptic=false`（按需显式开启） → App/小程序 `uni.vibrateShort({ type: 'light' })`（Web 跳过）
- 图标：内部用 **`ms-icon`**，`icon` 传图标名（实心如 `add-circle`，线性如 `add-circle-outline`）；文案旁图标比按钮字号小一档；纯图标按触控盒用更大档；槽位 view 与 icon 同像素盒中线对齐；`pressable=false` 避免双层 hover
- 加载：无图标用原生 `<loading>`；有图标用 `ms-icon` + `UniElement.animate` 旋转（禁 CSS `@keyframes`）；未传 `loadingText` 时保持原按钮文案居中叠显加载圈，避免 2 字按钮暴涨抖动
- 禁用：实心按钮换成不透明的禁用色 `--ms-color-<theme>-disabled`（亮色调浅一档，暗色压暗一档，都没有可点时显眼）；描边/文字/虚框/浅色/幽灵 `opacity: 0.5`；幽灵保持透明底
- 表单与微信开放能力：
  - `formType`：原生 `<form>` 表单语义，取 `''` / `'submit'` / `'reset'`（触发原生提交或重置，不代表其他语义）
  - `openType`：`share` / `contact` / `getPhoneNumber` / `getRealtimePhoneNumber` / `chooseAvatar` / `openSetting` / `feedback` / `launchApp` / `agreePrivacyAuthorization`（仅微信小程序生效）
  - 开放能力配套 props（透传至 `#ifdef MP-WEIXIN` 透明覆盖层 `<button>`）：`lang`（`'en' | 'zh_CN' | 'zh_TW'`，默认 `'en'`）、`sessionFrom`、`sendMessageTitle`、`sendMessagePath`、`sendMessageImg`、`showMessageCard`、`appParameter`、`phoneNumberNoQuotaToast`（默认 `true`）
  - 开放能力事件（`disabled` 或 `loading` 时全部拦截不派发）：`getphonenumber` / `getrealtimephonenumber` / `chooseavatar` / `contact` / `opensetting` / `launchapp` / `agreeprivacyauthorization` / `error`，文案始终可见

## 规格
