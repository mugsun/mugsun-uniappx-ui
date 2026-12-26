# ms-col

24 栏栅格列：`span`（1–24 整数夹取）与 `offset`（0–23 真实 `margin-left` 偏移，不重叠后续列）→ BEM 宽度与偏移；`gutter` 与 `gutterY` 来自父级 `ms-row` 的 `inject`。

- 禁 `transform` 偏移与样式 props
- Web 与微信小程序显式 `box-sizing: border-box`，确保带 `gutter` 内边距时三列/四列不换行溢出
- 支持 `@click` 点击事件
