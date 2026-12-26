# ms-verify-code

验证码倒计时触发器：集发送按钮、加载态、等宽数字倒计时与防重入锁定于一体。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `seconds` | `number` | `60` | 倒计时总秒数 |
| `startText` | `string` | `'获取验证码'` | 初始按钮文案 |
| `countdownText` | `string` | `'{s}s 后重发'` | 倒计时文案模板 |
| `retryText` | `string` | `'重新获取'` | 重试文案 |
| `loading` | `boolean` | `false` | 异步请求加载态 |
| `autoStart` | `boolean` | `true` | 点击后是否自动开始计时（接口成功后再开始则传 `false` 并调 `ref.start()`） |
| `variant` | `'text' \| 'outline' \| 'filled'` | `'outline'` | 外观形态 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | 尺寸阶梯 |
| `disabled` | `boolean` | `false` | 是否禁用 |
| `haptic` | `boolean` | `true` | 轻触觉反馈 |

## Events

- `send()` / `change(remaining: number)` / `finish()`

## Expose

- `start(customSeconds?: number)` / `reset()`
