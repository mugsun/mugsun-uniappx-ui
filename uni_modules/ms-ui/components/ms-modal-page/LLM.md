# ms-modal-page

整页模态层：`position: fixed` 全屏覆盖（纯标准 TS，不依赖外部原生插件）。

- `visible` / `v-model:visible`
- `title` · `showClose` · `closeOnOverlayClick`（默认 false）· `zIndex` · `safeTop`（默认 `null`，自动按视口避让状态栏）· `safeBottom`（默认 true）· `haptic`（默认 true）
- 事件：`open` / `close`
- 插槽：默认内容 · `footer`
- 叠层不用 transform（蒸汽红线）
