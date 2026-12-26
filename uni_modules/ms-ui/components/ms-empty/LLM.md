# ms-empty

空状态占位。支持 `status`（`empty` / `loading` / `error` / `more`）、高频场景一键 `preset`（`search` / `network` / `message` / `permission`）、`size`（`sm` / `md`）、`icon` / `image` / `title` / `description` / `actionText` 以及 `image` / `description` / `action` 插槽。

- `emptyText`（默认 `'暂无数据'`）：空态且无 `preset` / `title` / `description` 时显示的一句话；传空串不显示文字

## props

status (empty|loading|error|more), preset (''|search|network|message|permission), size (sm|md), title, description, icon, image, actionText, emptyText, errorText, moreText, loadingText

## emits

action

## 规格
