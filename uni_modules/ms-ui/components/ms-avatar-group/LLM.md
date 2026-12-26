# ms-avatar-group

头像组：支持横排重叠或平铺换行展示一组 `ms-avatar`，超限时末位自绘等尺寸溢出计数槽（`+N` / `99+`），并支持 `#overflow` 插槽。

- `list: Record<string, any>[]`：每项支持 `src` / `text` / `icon` / `tone`，子头像复用 `ms-avatar` 三级回退与语义色调
- `maxCount`：最大展示槽位数（含溢出槽，默认 `-1` 不限）；`flat`（默认 `false` 重叠，`true` 为间距平铺换行并自动抵消末项外边距）
- `size`（`xs` / `sm` / `md` / `lg` / `xl`）、`shape`（`circle` / `round`）、`mode` 组级透传；溢出槽在 Web/小程序显式 `box-sizing: border-box` 与子头像严格等大
- 事件：`click` 发 `{ index, item, overflow }`；`error` 转发 `{ index }`
