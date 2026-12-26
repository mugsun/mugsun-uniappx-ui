# ms-progress

进度条：支持线形（`line`）、百分比内显（`plump`）与连续真弧度环形（`circle`）；`percentage`（0–100）+ `status` + 可选 `label` / 中心插槽。

- 环形采用纯双半圆裁切 + `rotate` 连续弧段（精确到 1° 对应 0–100%，零 `<canvas>`、零原生插件、零 `conic-gradient`）
- 环形尺寸支持 `xs` (48px) / `sm` (72px) / `md` (112px) / `lg` (140px)；中心默认插槽与线形 `#label` 插槽透传 `{ percentage, status }`
- 禁止 color/trackColor 等样式 props；全部颜色消费 `--ms-color-*` 令牌；数字启用等宽 `tabular-nums` 防跳动
- 状态图标用 `ms-icon`（`pressable=false`）
