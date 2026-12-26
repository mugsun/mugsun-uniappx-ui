# ms-money

金额栅格：小数位 / 千分位 / 符号 / 大写 / 语义色。

- 精度：基于 `toPrecision(15)` 科学计数归一后截断不四舍五入；中文大写同步遵守 `digit`（上限 4 位角分毫厘）、支持至兆级且规避负极小数输出「负零元整」
- 排版：整数位与小数位在非 App 端全面启用 `tabular-nums` 防抖，左右货币符号带光学呼吸间距；`UniElement.animate` opacity 淡入
- 插槽：支持默认作用域插槽 `#default="{ sign, intPart, fracPart, cn, symbol }"`；禁样式色字号 props；翻滚归 `ms-rolling-number`

## 规格
