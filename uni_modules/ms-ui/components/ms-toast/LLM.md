# ms-toast

轻提示：文本 / 图标 / 加载；顶中底；遮罩可选。

- 开合：`UniElement.animate` opacity + `animSeq` 竞态防抖与 App 挂载首帧重试（叠层禁 transform；cite unielement.md#animate）
- 默认 `zIndex=970`（低于顶层 `dialogPage`），Web 端自动以 `--window-top` 避让导航栏，支持 `haptic` 语义触觉反馈
- 对齐 `ms-snackbar` 开合范式；图标 `pressable=false`
- 支持 `message` 文案或默认插槽 `<slot />` 自定义内容；需一行命令式调用时配合 `<ms-page>` + `msToast()`（见 `common/feedback.ts`）

## 规格
