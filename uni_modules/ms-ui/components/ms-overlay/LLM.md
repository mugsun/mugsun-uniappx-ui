# ms-overlay

全屏半透明遮罩，弹层地基。

## Props

- `visible` + `update:visible`
- `closable` 点遮罩关闭，默认 true
- `zIndex` 默认按 `useMsZIndex()` 自动分配（`>= 1001`，也可传显式值覆盖）
- `fullScreen`：Web 端是否从 `top: 0` 覆盖原生导航栏，默认 `true`（传 `false` 可保留顶部导航栏避让）
- `dim`：`light` / `normal` / `heavy`（语义浓度，非任意色值）
- `blur`：背景毛玻璃虚化（Web / 微信小程序生效，App 自动降级），默认 false
- `showClose`：在内容下方展示圆形关闭按钮，默认 false
- `haptic`：关闭触发轻触觉反馈，默认 true；内置 `animSeq` 竞态保护防止快速连点闪烁

## Emits

- `click` / `close` / `closed`（淡出卸载完成后）/ `open`（淡入完成后）/ `update:visible`

## Expose

- `open()` / `close()` 程序化开关（emit `update:visible`）

## Slots

- `default` 居中内容（可选）

## 注意

- 演示页须与 `scroll-view` 同级挂载，避免 App fixed 失效
- 微信另包 `<root-portal>`（cite `root-portal.md`）
- `@touchmove.stop.prevent` 防滚动穿透
- 禁 transform / @keyframes；淡入用 opacity transition
- 背景用 tokens 字面量 `$ms-overlay-bg` / `-light` / `-heavy`
