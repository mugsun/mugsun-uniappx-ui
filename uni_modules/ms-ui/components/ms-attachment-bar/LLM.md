# ms-attachment-bar

多模态附件预览条：用于 AI 对话输入栏与表单上方，横向展示图片缩略图（内置 `uni.previewImage` 预览）与文件卡片，支持上传进度条、失败重试与一键删除。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | `AttachmentItem[]` | 示例 2 项 | 附件列表（含 `type: 'image' \| 'file'`、`status`、`progress`） |
| `removable` | `boolean` | `true` | 是否显示移除角标 |
| `showAdd` | `boolean` | `true` | 是否显示末尾添加按钮 |
| `maxCount` | `number` | `9` | 达到上限时自动隐藏添加按钮 |
| `haptic` | `boolean` | `true` | 轻触觉反馈 |

## Events

- `remove(item, index)` / `add()` / `preview(item, index)` / `retry(item, index)`
