# ms-auth-bar

App 登录合规组合栏（位于 `ms-kits`）：集成主/次登录按钮、透传微信小程序原生 `openType`（`getPhoneNumber` / `getRealtimePhoneNumber`）、可独立点击的 `agreements` 协议列表与未勾选抖动+弹窗确认续跑闭环。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `primaryText` | `string` | `'本机号码一键登录'` | 主按钮文案 |
| `primaryOpenType` | `string` | `''` | 透传主按钮与二次确认弹窗按钮的原生 `open-type` |
| `secondaryText` | `string` | `'微信授权登录'` | 次按钮文案（空串隐藏） |
| `secondaryOpenType` | `string` | `''` | 透传次按钮原生 `open-type` |
| `agreed` | `boolean` | `false` | 协议勾选状态（支持 `v-model:agreed`） |
| `agreements` | `AuthAgreementItem[]` | 默认服务与隐私项 | 可独立点击的协议链接数组 |
| `agreementText` | `string` | `''` | 旧版单段协议文案兼容 |
| `loading` / `disabled` | `boolean` | `false` | 加载态与禁用态防连点 |
| `customClass` | `string` | `''` | 外部自定义类名（支持 `externalClasses`） |

## Slots

- `#extra`：预留 Apple / 三方登录扩展区域

## Events

- `update:agreed(val)` / `primary()` / `secondary()` / `agreement(item?)` / `getphonenumber(e)` / `getrealtimephonenumber(e)`
