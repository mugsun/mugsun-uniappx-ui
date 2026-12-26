# ms-pay-sheet

底部安全收银台（位于 `ms-kits`）：集成等宽金额展示、微信/支付宝/银行卡多渠道切换以及可选 6 位密文支付密码安全键盘闭环。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `visible` / `modelValue` | `boolean` | `false` | 控制显隐 |
| `amount` | `number` | `128.0` | 付款金额（元） |
| `currency` | `string` | `'¥'` | 货币符号 |
| `subject` | `string` | `'专业版年费订阅'` | 商品/订单标题 |
| `channels` | `PayChannel[] \| null` | 默认 3 渠道 | 自定义支付渠道 |
| `requirePin` | `boolean` | `true` | 是否进入 6 位支付密码确认步 |

## Events

- `confirm({ channel, amount, pin })` / `close()`

## Expose

- `open()` / `close()`
