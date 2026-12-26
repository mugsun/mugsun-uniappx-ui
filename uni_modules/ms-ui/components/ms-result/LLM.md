# ms-result

结果页反馈：图标/插图 + 标题 + 描述 + 操作区（传入默认插槽或设 `showActions` 自动展示）。

- `theme`：`default` / `success` / `warning` / `error`；`icon="none"` 隐藏图标且自动取消标题顶距保持上下对称
- 插槽：`default`（操作区，无需强传 `showActions`）、`#title`、`#description`
- 挂载与状态切换自带 180ms 淡入动效，卸载自动清理定时器
