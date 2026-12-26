# ms-alert

页内警告条：主题 + 浅色/填充 + 可关闭。

- `theme` 五档；`variant` 两档：light（浅色底）/ solid（实色底）
- 默认语义 icon（success=`check-double-line`）；可 `icon` / `showIcon=false`
- `closable` + 受控 `visible`/`update:visible` 可重开
- `action`：行尾的文字按钮（「清空」「去看看」这一类），排在关闭键前面，颜色跟着 `theme`；点它抛 `action`，不会同时抛 `click`
- 嵌套 `ms-icon` 须 `pressable=false`；关闭键 `hover-start-time=0`
