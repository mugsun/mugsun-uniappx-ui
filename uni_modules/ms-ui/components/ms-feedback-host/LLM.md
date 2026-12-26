# ms-feedback-host

独立命令式全局反馈宿主，用于承接 `showMsToast`、`showMsModal`、`showMsActionSheet` 与 `showMsLoading`。

- 推荐挂载在 `<ms-page>` 的 `#overlay` 插槽内，或页面根部
- App / Web 已在 `pages.json` 注册 `ms-feedback-dialog` 时优先使用顶层弹窗页，小程序或未注册场景自动回落到本宿主
- 空闲态懒挂载 0 个弹层节点；多 TabBar 页在 `onPageShow` 调用 `activateFeedbackHost()` 保持激活态

```html
<ms-page title="示例" auto-theme>
  <template #overlay>
    <ms-feedback-host ref="hostRef" />
  </template>
</ms-page>
```
