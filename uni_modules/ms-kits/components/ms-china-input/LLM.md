# ms-china-input

中国大陆手机号 / 身份证号 / 车牌号一体化输入组件（位于 `ms-kits`）：内置手机号 3-4-4 分段、GB 11643-1999 身份证校验与脱敏、燃油 7 位及新能源 8 位绿牌槽位与 `ms-keyboard` 专用键盘联动。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `modelValue` | `string` | `''` | 原始无空格值（支持 `v-model`） |
| `mode` | `'phone' \| 'idcard' \| 'plate'` | `'phone'` | 输入模式 |
| `label` | `string` | 自动按模式生成 | 顶部标题 |
| `placeholder` | `string` | 自动按模式生成 | 占位文案 |
| `maskable` | `boolean` | `true` | 是否允许一键脱敏预览 |
| `disabled` | `boolean` | `false` | 禁用态 |

## Events

- `update:modelValue(val: string)` / `change(val: string)` / `valid(ok: boolean)`

## Expose

- `isValid(): boolean` / `openKeyboard()`
