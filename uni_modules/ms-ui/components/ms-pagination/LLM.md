# ms-pagination

分页器：支持完整页码窗口、省略号跨页快跳、简易上一页/下一页、`showPrevNext`、`showJumper` 与受控/非受控双模式（`v-model:value` 或仅传 `total`）。

## props

- `value`（默认 `1`）、`total`（默认 `0`）、`pageSize`（默认 `10`）、`maxButtons`（默认 `3`）、`minButtons`（默认 `5`）
- `simple`（默认 `false`）、`showTotal`（默认 `true`）、`disabled`（默认 `false`）、`showPrevNext`（默认 `false`）、`showJumper`（默认 `false`）
- `hideOnSinglePage`（默认 `false`）：仅 1 页或无数据时自动隐藏
- `prevText`（默认 `'上一页'`）、`nextText`（默认 `'下一页'`）
- `adjustPosition`（默认 `true`）：仅 `showJumper=true` 时透传跳页 `<input>` 的 `adjust-position`（Web 端无效，仅 App/小程序生效）
- `cursorSpacing`（默认 `0`）：仅 `showJumper=true` 时透传跳页 `<input>` 的 `cursor-spacing`（px，负数钳位至 `0`）

## emits

- `update:value(page: number)` / `change(page: number)`
- `keyboardheightchange(event)`：全量转发跳页 `<input>` 的原生键盘高度变化事件
