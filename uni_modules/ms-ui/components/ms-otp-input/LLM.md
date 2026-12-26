# ms-otp-input

验证码 / PIN 分格输入组件：隐藏原生 `<input>` 承接短信自动填充与粘贴拆分，视觉上支持方框、填充、下划线三种形态与密文圆点模式。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `modelValue` / `value` | `string` | `''` | 绑定输入值（支持 `v-model`） |
| `length` | `number` | `6` | 格数（常用 `4` / `6`） |
| `variant` | `'box' \| 'underline' \| 'filled'` | `'box'` | 外观风格 |
| `numeric` | `boolean` | `true` | 是否仅允许数字 |
| `mask` | `boolean` | `false` | 是否密文圆点显示 |
| `error` | `boolean` | `false` | 错误态红框 |
| `autoFocus` | `boolean` | `false` | 自动聚焦 |
| `disabled` | `boolean` | `false` | 禁用态 |
| `haptic` | `boolean` | `true` | 输入与填满轻触觉 |

## Events

- `update:modelValue(val: string)` / `change(val: string)` / `complete(val: string)` / `focus` / `blur`

## Expose

- `focus()` / `clear()`
