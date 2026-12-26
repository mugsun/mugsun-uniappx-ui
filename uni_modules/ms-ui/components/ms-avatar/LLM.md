# ms-avatar

单头像：支持图片 / 首字（自动 trim 并大写） / 图标三级回退。

- `src` 优先；加载失败自动回退 `text` 或 `icon`（默认 `user-3-fill`）
- `shape`：`circle` / `round` / `square`；`size`：`xs` (24px) / `sm` (32px) / `md` (48px) / `lg` (64px) / `xl` (80px)
- `tone`：`default` / `primary` / `success` / `warning` / `danger` 语义柔和着色；支持 `bordered` 细描边、`clickable` 按压反馈、`preview` 原生大图预览（`uni.previewImage`）与 `haptic` 轻触觉
- 嵌套 `ms-icon` 须 `pressable=false`
