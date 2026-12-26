# ms-weekbar

周选择条：一行七天，左右按钮整周切换。

- `mode`：`rect` 圆角块 / `circular` 圆形 / `none` 仅变色；`firstDay` 0~6 决定一周从周几起并同步重排周名（可传 `weekNames` 7 项自定义）
- `showMonth`：顶部显示当前周所属年月标头（跨月自动展示 `YYYY年M月 – M月`）
- `startDate` / `endDate` 之外的日期降透明并不可点；越界时对应切周按钮置灰；`toToday()` 同样受起止范围与 `disabledDates` 约束
- `markedDates` 在日期下方打小圆点；`swipeable`（默认 `true`）支持横向轻扫手势切周（阈值 `|dx|>=44 && |dx|>|dy|*1.3`，含 `touchcancel` 复位）；`haptic`（默认 `true`）轻触觉反馈；`change` 抛选中日期，`weekchange` 抛当周 7 天；expose `getWeek()` / `prevWeek()` / `nextWeek()` / `toToday()`
- 禁选日与范围外日期严守不可点且不渲染激活底色；30px 紧凑圆块 + 22px 箭头保证 320px 窄屏不变形
- 月视图、区间选择不在本组件范围（见 `ms-calendar`）
