# ms-guide

分步引导：高亮目标 + 提示卡（上一步 / 下一步 / 跳过 / 完成 / 计数）。

- `steps`：每项 `targetId`（页面上可见的唯一 id）、`title`、`content`
- `current`：`-1` 不展示；建议用 `v-model:current`
- `mode`：`popover`（贴目标）| `dialog`（居中卡）
- `showOverlay` / `highlightPadding` / `hideSkip` / `hideCounter` / `hideBack` / `closeOnMaskClick` / `haptic`
- 默认 `zIndex=950`（低于顶层 `dialogPage`），Web 端自动以 `--window-top` 避让导航栏；`popover`（300px）与 `dialog`（280px）卡宽均按当前视口 `px` 钳制（兼容全端）
- 遮罩用四向挖空块 + 2px 齐平高亮框（零圆角漏角）；测量用 `createSelectorQuery` 并内置首帧未就绪重试
- 目标 id 必须在页面上直接可见，不能包在隐藏容器或子组件内
