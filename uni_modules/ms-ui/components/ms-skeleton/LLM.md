# ms-skeleton

骨架屏：`theme` 预设（`avatar` / `image` / `text` / `paragraph` / `card` / `list`）+ `ease-in-out` 柔和呼吸动效 + `delay` 防快响闪烁 + `loading=false` 平滑淡入默认插槽。

- 首行标题条（`16px / 52%`）与正文行（`12px`）形成自然层次；末行零 `margin-bottom`，保证卡片内上下留白对称与头像旁行块光学居中
- 支持 `avatarShape`（`circle` / `round`）与 `row`（行数/列表条数）；初始 `loading=false` 直出无闪隐
- 全端统一走纯 CSS `@keyframes`（全小写 kebab-case `ms-skeleton-sheen-kf` / `ms-skeleton-flash-kf`，零 JS `UniAnimation` 句柄）；严禁 color & width 样式 props
