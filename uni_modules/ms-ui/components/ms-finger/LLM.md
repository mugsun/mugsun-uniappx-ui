# ms-finger

手势识别容器：单击 / 双击 / 长按 / 滑动 / 捏合 / 旋转。

- 阈值可配：`swipeThreshold` / `doubleTapInterval` / `longPressDelay` / `haptic`（默认 `true`，长按 `medium`、双击与滑动 `light`）
- 事件载荷为 `Record<string, any>`；`swipe.direction` 为 `up|down|left|right`；`touchcancel` 独立收尾不误发 `tap`/`swipe`，双指捏合旋转后不误发单指手势，旋转角度增量自动 ±180° 归一
- 默认插槽放内容；组件本身不做位移/transform
- Web 端支持鼠标点按/长按/拖拽识别并内置触摸冷却窗口，避免移动端混合触发双次 `doubletap`
