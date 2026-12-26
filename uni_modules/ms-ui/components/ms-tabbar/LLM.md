# ms-tabbar

底部导航：纯文字 / 图标（支持 `activeIcon` 线框切实心）/ 徽标 / `#item` 作用域插槽；`v-model:value`；`click`（含重复点击回顶）与 `change`；`fixed` + `placeholder` 动态安全区同步。

## 动态安全区与高度同步

- `safeAreaInsetBottom`（默认 `true`）：在 `setup` 阶段同步读取 `uni.getWindowInfo().safeAreaInsets.bottom`（不可用时依次回退 `screenHeight - safeArea.bottom` 与 `0`），首帧即定高、无跳动，非全面屏与 Web 端零冗余垫高。
- `placeholder`（默认 `false`）：`fixed=true && placeholder=true` 时，占位容器高度与底栏总占高 1:1 实时同步（`normal` 形态为 `60 + safeBottom`，`round` 悬浮胶囊形态为 `60 + 24 + safeBottom`）。
- 事件 `height-change(height: number)`：挂载与总高变化时通知宿主，方便对齐底部悬浮内容。
- 实例方法 `getHeight(): number`：同步查询当前底栏总占高（px）。

## 交互与约束

- `haptic`（默认 `true`）：切换或双击标签时触发轻触觉反馈
- `double-click(index: number)`：320ms 内双击同一标签时触发（适用于首页双击回顶或跳转未读）
- 徽标通过 `badgeOffset()` 自动锚定在图标右上外侧，避免 `"New"` / 计数角标压住图标主体
- 按压：`hover-start-time=0` + `__item--pressed` opacity（cite view.md#hover-class）
- 选中：内层 `.ms-tabbar__anim` 执行 `UniElement.animate` opacity 脉冲（`fill: 'forwards'` + 显式 `'1'` + `activeFadeSeq` / 卸载守卫，与外层 `hover-class` 隔离）；`rootStyle` 显式输出全部动态定位/内边距键值防 Android 蒸汽残留
- 文案：`color` transition；图标 `pressable=false`
- 拒 canvas 凸起 / 渐变 / 样式 props / 全局单例状态

## 规格
