# ms-input

单行输入。`v-model` + `label` / `placeholder` / `prefixIcon` / `suffixIcon` / `clearable` / `clearTrigger`（`'focus' | 'always'`，默认 `'focus'` 仅聚焦展示清空钮）/ `type`（`text/number/digit/password/tel/idcard`）/ `variant`（`outline/filled`）/ `inputmode` / `status` / `tips` / `align` / `maxlength`（默认 `-1` 不限）/ `showCount` / `disabled` / `readonly` / `focus` / `confirmType` / `confirmHold` / `holdKeyboard` / `cursor` / `selectionStart` / `selectionEnd` / `cursorColor` / `cursorSpacing` / `adjustPosition` / `trim` / `haptic`（默认 `true`，清空/切换密码可见性轻触觉）。

- 对外方法（`defineExpose`）：`focus()`、`blur()`（非 Web 同步调用 `uni.hideKeyboard()`）、`clear()`，禁用或只读时 `focus()` / `clear()` 静默拒绝；动态切换 `disabled`/`readonly` 自动收焦
- 事件：`update:modelValue`、`input`、`focus`、`blur`、`clear`、`confirm`、`click`、`click-prefix`、`click-suffix`、`keyboardheightchange`
- 表单协同：接入 `useMsFormField()` 自动继承 `<ms-form :disabled / :readonly>`；失焦与点击清空同步派发 `input` 并触发 `msFormItemBlur` 校验，占位符颜色与字号动态跟随暗色模式与 `.ms-scale-lg` 适老化大字
- 边框态采用单 class（`--focused-border` / `--status-*-border`），零复合选择器；`variant="filled"` 提供柔灰填充风格，聚焦自动高亮描边
- `confirmType` 严格支持官方 `<input>` 5 值（`send` / `search` / `next` / `go` / `done`），仅在 `type="text"` 时生效
- `trim`：默认 `false`；开启后**仅在失焦（`blur`）时**自动裁切首尾空白并同步派发 `update:modelValue` 与 `input`，输入过程中不干涉
- 原生键盘与光标透传：`confirmHold`、`holdKeyboard`、`cursor`（默认 `-1` 不指定）、`selectionStart` / `selectionEnd`（默认 `-1`）、`cursorColor`（空串不覆盖默认光标色）、`cursorSpacing`（负数钳位至 `0`）、`adjustPosition`（Web 端无效）
- 蒸汽约束：`ms-input__control` 与 `placeholder-style` 用 SCSS 字面量色并透传 `text-align`（确保 Android 蒸汽右/居中占位不贴左），外框 view 消费 CSS 变量
- 放在 `ms-form-item` 里：标签在左右两侧，或者表单项在 `ms-cell-group` 里时，自动去掉自己的外框和底色（那一行已经有分隔线），不用写 `:bordered="false"`；要留着外框，在 `ms-form` 或 `ms-form-item` 上写 `field-box="show"`
