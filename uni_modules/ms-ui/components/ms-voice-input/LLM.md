# ms-voice-input

AI 语音输入条：按住说话波纹动画、等宽秒表计时、上滑取消手势与触觉反馈，零录音权限绑定（业务层通过事件按需接录音器）。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `holdText` | `string` | `'按住 说话'` | 常态文案 |
| `releaseText` | `string` | `'松开 发送，上滑取消'` | 按住录音中提示 |
| `cancelText` | `string` | `'松开 取消发送'` | 上滑取消区提示 |
| `cancelThreshold` | `number` | `56` | 上滑取消距离（px） |
| `maxDuration` | `number` | `60` | 最长录音秒数（0 不限） |
| `disabled` | `boolean` | `false` | 禁用态 |
| `haptic` | `boolean` | `true` | 轻/中触觉反馈 |

## Events

- `start()` / `tick(seconds: number)` / `finish({ duration: number })` / `cancel({ duration: number })`

## Expose

- `stop()` / `cancel()`
