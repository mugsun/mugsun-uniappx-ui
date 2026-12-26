# ms-collapse

折叠面板：`items` 驱动；支持 `accordion` / `theme`（`default` / `card`） / `expandIcon` / `defaultExpandAll`；受控 `value` 支持稳定业务键（`name`）与下标。

- 稳定键与插槽：`items[i].name` 防止头部动态增删导致展开项漂移；`#title` / `#content` 作用域插槽透传 `{ item, index, panelKey, expanded, disabled }`（`<slot>` 避免占用保留字 `:name`）
- 动效与排版：右侧箭头 `0°↔180°` 平滑旋转并随展开切主色；无左图标时标题与内容左缘严格 0px 对齐；展开与收起先实测正文目标高度再通过 `height, opacity` 平滑过渡（零首帧闪烁，鸿蒙端采用常驻节点 `height: 0px` 兼容 ArkUI 布局，展开态稳定后恢复自增高）；支持 `haptic` 轻触觉反馈；受控 `value` 变更精确同步（含空数组收起全部）
- `defineExpose`：`getExpanded()` / `toggle(key)` / `expandAll()` / `collapseAll()`
