# ms-modal

对话框：标题 + 正文居中，底部一或两个按钮，可竖排；`theme="danger"` 给危险操作。

- 底座是 `ms-popup placement="center"`（默认 `zIndex=960`），不自己实现遮罩与定位；`closeBtn` 绝对定位右上角不顶下标题
- `buttonLayout` 默认 `'flush'`（通栏 `0.5px` 发丝线操作条）；可选 `'inset'`（内缩圆角按钮）、`'horizontal'`（兼容别名，同 `flush`）与 `'vertical'`（竖向堆叠按钮）
- `showCancel` 默认 false（反馈类），确认类显式打开；`closeOnOverlayClick` 默认 false；`confirmDisabled` 支持输入校验禁用态
- 内置 Prompt 输入模式：`editable=true` 自动渲染 `<ms-input>`，支持 `v-model:inputValue`、`inputPlaceholder`、`inputMaxlength`、`inputType`，`beforeConfirm(val)` 与 `@confirm(val)` 携带当前输入值
- `beforeConfirm` 支持异步校验与自动加载态（加载中自动锁定取消/关闭键/遮罩/返回键，审批通过后才抛出 `confirm` 并关闭，带 `confirmSeq` 防陈旧 Promise 误关）
- `scrollable` 或正文超 160 字自动切换左对齐内部 `scroll-view`（`maxContentHeight` 默认 240px），小屏不裁切底部操作按钮
- 全局顶层命令式确认框可用 `common/feedback.ts` 的 `msModal` / `showMsModal`（Web/App 优先走 `uni.openDialogPage` 覆盖原生导航栏与 `tabBar`）
