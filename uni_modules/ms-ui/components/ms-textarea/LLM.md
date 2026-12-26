# ms-textarea

多行输入：`v-model` + `label` / `placeholder` / `variant`（`outline/filled`）/ `clearable` / `status` / `tips` / `disabled` / `readonly` / `maxlength`（默认 `-1` 不限长）/ `indicator` / `autoHeight` / `maxHeight` / `height`（`sm/md/lg`）/ `align` / `bordered` / `confirmType`（`return/send/search/next/go/done`）/ `focus` / `adjustPosition` / `cursorSpacing` / `cursorColor` / `confirmHold` / `holdKeyboard` / `selectionStart` / `selectionEnd` / `adjustKeyboardTo`（`cursor/bottom`）/ `trim` / `haptic`（默认 `true`，清空轻触觉）。

- 对外方法（`defineExpose`）：`focus()`、`blur()`（非 Web 同步调用 `uni.hideKeyboard()`）、`clear()`（同步复位 `autoHeight` 上限锁），禁用或只读时 `focus()` / `clear()` 静默拒绝
- 事件：`update:modelValue`、`input`、`focus`、`blur`、`confirm`、`linechange`、`keyboardheightchange`、`clear`
- 表单协同：失焦时自动注入并触发 `msFormItemBlur`（`trim` 变更时经 `nextTick` 延后触发），并自动注入 `msFormItemStatus` 在带框表单项校验失败时高亮红框
- `maxlength`：默认 `-1` 直接透传原生 `<textarea>` 表示不限制长度；`>= 0` 时与 `indicator` 配合展示字数统计；`clearable` 提供底栏一键清空
- `trim`：默认 `false`；开启后**仅在失焦（`blur`）时**裁剪首尾空白并同步派发 `update:modelValue` 与 `input`，输入过程不干涉
- 占位符样式通过 `placeholder-class` + `placeholder-style`（透传 `text-align`）随明暗主题自动切换且对齐 Android 蒸汽居中/右对齐
- 端差异：`adjustPosition`、`cursorSpacing`、`adjustKeyboardTo`、`holdKeyboard` 在 Web 端为原生无效项，仅在小程序/App 生效
- 聚焦：纯 CSS `border-color / background-color` 过渡（零文字闪烁），边框态用单 class（`--focused-border` / `--status-*-border`）
- 放在 `ms-form-item` 里：标签在左右两侧，或者表单项在 `ms-cell-group` 里时，自动去掉自己的外框和底色（那一行已经有分隔线），不用写 `:bordered="false"`；要留着外框，在 `ms-form` 或 `ms-form-item` 上写 `field-box="show"`
