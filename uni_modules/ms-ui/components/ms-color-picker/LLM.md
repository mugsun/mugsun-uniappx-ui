# ms-color-picker

颜色选择：预设色板 + 离散色相条 + 饱和度/明度/透明度滑块。

- `type=base` 只出预览 + 色板；`multiple` 追加色相（6×2 均分）与饱和度/明度/透明度滑块（带实时等宽读数）
- 内部单一真源是 RGB + alpha，入参支持 `#rgb` / `#rrggbb` / `#rrggbbaa` / `rgb(a)` / `hsl(a)`；`format`（`hex` / `rgb` / `hsl`）只在输出时换算；开启 `enableAlpha` 时预览块左右分半对比原色与透明度，hex 自动降级成 `rgba` 保信息
- `swatchColors` 为空用内置 12 色；`columns`（4~10，默认 `6`）控每行格数，与下方 6×2 色相条列对齐且 320px 窄屏无裁切
- `copyable`（默认 `true`）：点击顶部色值文本直接调用 `uni.setClipboardData` 复制，复制成功后抛 `copy(value)` 事件；`haptic`（默认 `true`）控制选色/复制轻触觉
- 连续色谱 / canvas 吸管 / 渐变色模式不在本组件范围（蒸汽渐变风险，见规格卡 out_of_scope）
