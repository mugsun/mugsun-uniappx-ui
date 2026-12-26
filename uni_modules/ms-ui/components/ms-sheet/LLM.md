# ms-sheet

卡片/容器面。`variant`（`default` / `subtle` / `muted` / `primary`）/ `radius`（`none` / `sm` / `md` / `lg` / `xl`）/ `padding`（`none` / `sm` / `md` / `lg`）/ `margin`（`none` / `page`）/ `bordered` / `shadow` / `loading` / `loadingText` / `url` / `pressable` / `haptic`（默认 true）。

## emits

click（非加载态下始终触发；若有 `url` 则随后自动跳转）

## 注意

- 有 `url` 或 `pressable` 才启用 hover-class（即时按压微缩放）与 Web pointer 光标
- `padding="none"` 自动启用 `overflow: hidden` 裁切贴边子组件圆角（外投影完整保留）；`padding="sm|md|lg"` 默认 `overflow: visible` 不裁内部气泡；loading 时拦截点击并启用 `overflow: hidden`，遮罩用原生 `<loading>` + 可定制 `loadingText`（传空串仅显示加载环）
- 禁样式 props / 渐变 / 任意圆角数组

## 规格
