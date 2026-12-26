# ms-audio 音频播放条

支持语音消息气泡与卡片音频播放器双形态，与 `ms-voice-input` 构成完整语音交互闭环。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| src | `string` | `''` | 音频地址（空串进入模拟演示播放） |
| duration | `number` | `12` | 总时长（秒） |
| variant | `'bubble' \| 'card'` | `'bubble'` | 语音气泡 / 播放卡片 |
| direction | `'left' \| 'right'` | `'left'` | 气泡方向（接收方浅底 / 发送方品牌底） |
| title | `string` | `'音频播放'` | 卡片标题（支持 i18n） |
| subtitle | `string` | `''` | 卡片副标题 |
| unread | `boolean` | `false` | 是否显示未读红点 |
| loop | `boolean` | `false` | 是否循环播放 |
| showRate | `boolean` | `false` | 卡片模式是否显示倍速切换（1x / 1.5x / 2x；鸿蒙端因系统不支持 `playbackRate` 自动隐藏） |
| disabled | `boolean` | `false` | 是否禁用 |
| haptic | `boolean` | `true` | 是否触发轻触觉 |
| customClass | `string` | `''` | 外部样式类 |

## Events & Expose

- 事件：`play`、`pause`、`ended`、`timeupdate(current, duration)`、`seek(position)`、`error`、`read`。
- 方法：`play()`、`pause()`、`toggle()`、`stop()`、`seek(position)`。
- 原生资源：有 `src` 时调用 `uni.createInnerAudioContext()` 并在卸载时自动 `destroy()`。
