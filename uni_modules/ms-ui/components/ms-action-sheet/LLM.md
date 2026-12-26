# ms-action-sheet

底部动作面板：`items` 传菜单项，选中抛下标并自动关闭。

- 底座是 `ms-popup placement="bottom"`（默认 `zIndex=960`，低于顶层 `dialogPage`），支持顶部拖拽条跟手下滑关闭
- `title` / `description` 支持最多 2 行自然折行不再硬裁单行（鸿蒙兼容居中防偏移）；`items` 是 `Record<string, any>[]`，键：`label`（必填）、`description`、`icon`（icons.ts 注册名）、`tone`（`default|primary|danger`）、`disabled`
- `theme="grid"` 换宫格：图标在上、文字在下；`align="left"` 列表项左对齐；超长列表（估算高度超 336px）自动切为定高 `<scroll-view>` 防溢出
- `closeOnSelect`（默认 `true`）、`beforeClose` 异步拦截器（全路径经 `popupRef.close()` 统一执行）、`haptic`（默认 `true`，`danger` 项触发中等触觉）
- 禁用项不抛 `select`；`showCancel=false` 可去掉取消；嵌套 `ms-icon` 须 `pressable=false`；项/取消 `hover-start-time=0`
