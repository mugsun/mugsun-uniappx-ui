# ms-text-cloud

词云：按权重映射字号，大词优先从中心椭圆螺旋向外紧凑排布，支持语义多色调色板、短词横竖混排与高密两段降字重试，官方 Canvas 2D 零插件绘制。

## Props

- `list?: Record<string, any>[]` — 词条数组，每项含 `text` / `weight`（可选 `color`，非空时覆盖调色板）
- `height?: number` — 画布高度（px），默认 `180`
- `minFontSize?: number` — 最小字号（px），默认 `12`
- `maxFontSize?: number` — 最大字号（px），默认 `30`
- `gap?: number` — 词条最小间距（px），默认 `2`
- `palette?: 'multi' | 'brand' | 'cool' | 'warm'` — 语义调色板，默认 `'multi'`（多色协调数据色组按权重分层明暗；`'brand'` 品牌单色分层；`'cool'` 冷色系；`'warm'` 暖色系）
- `rotate?: 'none' | 'cross'` — 词条朝向模式，默认 `'none'`（全横排）；`'cross'` 时核心首词横排，其余短词（长度 `<= 4`）在横/竖 90° 两向择优落位

## Events & Expose

- `complete({ placed: number, total: number })` — 每次绘制完成后返回实际成功排布数与总词数
- `word-click({ text: string, fontSize: number, color: string, vertical: boolean })` — 点击词云内词条时派发命中词条信息
- `redraw()` — 手动重绘

## 实现要点

- 布局引擎抽离在 `cloud-layout.ts`，零随机数完全确定性：同一输入多次 `redraw()` 输出完全一致的坐标与配色
- 螺旋与扫行均放不下时执行两段降字重试（第一段 `max(minFontSize, floor(fs * 0.75))`，第二段 `max(8, floor(minFontSize * 0.75))`），提升密集词表放置率
- 竖排文字通过 Canvas 2D `ctx.save()` → `ctx.translate` → `ctx.rotate(-Math.PI / 2)` → `ctx.fillText` → `ctx.restore()` 绘制，零 CSS `transform`、零 `@keyframes`
- 画布容器消费 `--ms-color-canvas-paper` 浅纸面令牌，保证亮/暗主题下多色词条清晰可读
