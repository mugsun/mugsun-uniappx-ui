# ms-notice-bar

顶部通知栏：主题、单行省略、竖向 swiper 轮播、可关闭。不含 CSS 跑马灯动画（蒸汽禁 `@keyframes`）。

## 事件边界

三类点击热区严格隔离，单次点击仅派发对应语义事件，不双发：
- 通知栏主体区域 / `suffixIcon` 尾部图标 → 仅派发 `click`
- `operation` 右侧操作文字区（`@click.stop`）→ 仅派发 `operation`
- `closable` 右侧关闭按钮（`@click.stop`）→ 仅派发 `close`，随后执行 180ms opacity 淡出卸载
