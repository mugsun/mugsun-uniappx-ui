# ms-card

结构化内容卡：头图 + 标题/副标题 + 正文 + 可选 `statusIcon`/`#status` + `#footer` 插槽。

- 与 `ms-sheet` 分工：`ms-sheet` 为通用容器，`ms-card` 为结构化内容卡
- `clickable`（默认 `false`）：开启时呈现整卡按压缩放与 Web 可点光标（`@click` 始终触发）；无标题/副标题时自动省略空行与顶距
- `headerBorder`（默认 `false`）：在标题区下方显示 `0.5px` 光学发丝线；`shadow` 亮色态不额外叠加外框线，暗色自动补微高光边
- `statusIcon` 或 `#status` 置于标题行右侧；内置 `statusIcon` 点击 `@click.stop` 抛 `status` 不冒泡
- 底部操作用 `#footer` 插槽；嵌套 icon `pressable=false`
