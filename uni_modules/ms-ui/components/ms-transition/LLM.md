# ms-transition

进出场过渡容器，由 `visible` 驱动。

- `name`：`fade` | `zoom` | `pop`（微缩放+上浮轻弹）| `slide-left` | `slide-right` | `slide-up` | `slide-down`
- `duration` 覆盖 token 时长；`delay` 延迟启动（ms，适合列表/卡片错峰进场）；`timing` 缓动曲线（`ease-out` | `spring` | `ease-in-out` | `linear`）
- `appear` 首挂即播；`destroyOnHide` 隐藏后卸载内容
- 事件：`before-enter` / `after-enter` / `before-leave` / `after-leave`
- 蒸汽下用 `transition-property: opacity, transform`；**禁 `@keyframes`**，根节点不要加 `flatten`
- 位移量走 `$ms-transition-slide-offset`（transition 结束值不支持百分比）
