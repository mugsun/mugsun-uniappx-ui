# ms-waterfall

瀑布流：声明高度分桶（均衡计算计入卡间距、每列末卡零底距泄漏）；自带亮暗清晰卡片表层、封面图、自定义卡片插槽与空态。

## props

`items` / `column`（2–4） / `balance` / `gutter`（默认 `8`） / `itemHeight` / `titleKey` / `descKey` / `heightKey` / `imageKey` / `coverHeightKey` / `coverHeight` / `keyField` / `emptyText` / `lazyLoad`（默认 `true`） / `refresherEnabled` / `refresherTriggered` / `refresherColor`（Android 蒸汽品牌刷新色） / `haptic`（默认 `true`）

## emits

- `item-click(key, index)`
- `image-error(key, index)` — 单卡封面加载失败时触发，自动展示居中破图占位并在 URL 变更后自动恢复
- `scroll(event)` / `scrollend(event)` / `scrolltolower()` / `refresherrefresh()`（仅 `height > 0` 时）

## slots

- `item({ item, index, columnIndex, height })` — 自定义每张卡片内容（未传时默认渲染封面 + 标题 + 描述）
- `empty` — 自定义空态

## expose

- `getColumnHeights(): number[]` — 返回各列含间距的实际累计高度
