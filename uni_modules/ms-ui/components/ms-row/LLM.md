# ms-row

24 栏栅格行容器：flex 横排，支持 `justify`（含 `space-evenly`）/ `align` / `wrap`；`gutter`（支持 0/8/12/16/24 预设类名与任意正数）与 `gutterY`（换行垂直间距，负底边距自动抵消末行余白）经 `provide` 注入给 `ms-col`，行侧负 margin 与父容器齐边。

- 禁样式 props 与 CSS `gap`
- `provide/inject` 兼容 Web、小程序、iOS/Android 蒸汽（HX 5.39+）
- 演示覆盖：等分、多档 `gutter`、`gutterY` 多行换行、两端/居中/均分对齐、底对齐、不换行
