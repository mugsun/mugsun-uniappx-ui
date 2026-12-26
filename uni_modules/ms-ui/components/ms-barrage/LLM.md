# ms-barrage

弹幕层，叠在默认 slot 内容上。

- `list` 字符串数组；`height` / `speed` / `rows` / `paused`
- `defineExpose`：`replay()` / `pause()` / `resume()`（支持命令式随时定格、续跑或暂停后直接重播）
- 位移用 `left` px（transition 结束值不支持百分比）；高度自动与默认插槽内容钳齐防越界
- 事件：`complete`
- 蒸汽：禁 `@keyframes`；行内样式统一短横线 `transition-duration`/`min-height`，初始 `left` 按实测宽度，恢复续跑采用两帧分离武装避免安卓蒸汽瞬移
