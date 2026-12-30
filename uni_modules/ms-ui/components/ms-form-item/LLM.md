# ms-form-item

表单项：标签 + 内容 + 辅助说明 / 错误文案。内容可以放输入类组件，也可以让这一行自己画「值 / 占位文字 + 箭头」当点选行。

- 把当前值通过 `value` 传进来即可参与校验：快捷属性 `required`、`rule`(`phone/email/number`)、`min`/`max` 字符长度、`message` 自定义文案，以及扩展规则数组 `rules`
- `labelAlign` / `labelWidth` 非空时优先于 `ms-form` 的表单级设置
- 单项结果经 `validate`(错误文案，空串为通过) 外抛
- 正报着错时 `value` 一变就重新校验：改对了错误文案自己收起，不用等下一次提交
- 必填星号：标签靠右对齐时排在标签前面，靠左、在上方时排在标签后面（各行标签的第一个字对成一条线）
- 标签在左右两侧时对着内容的第一行：旁边是多行输入、上传、竖排选项时不会落在半中间

## 扩展规则数组 `rules`

支持项级 `:rules` 以及父级 `<ms-form :rules="formRules">` 集中下发（两者自动合并，且规则含 `required: true` 时自动展示必填星号）。每项字段：

- `required?: boolean`：非空校验
- `pattern?: RegExp | string`：正则校验（小程序端也支持字符串正则）
- `min?: number` / `max?: number`：字符长度上下限
- `message?: string`：失败提示文案
- `trigger?: 'change' | 'blur' | 'submit'`：触发时机，默认 `'submit'`；`'change'` 在 `value` 变化时即检，`'blur'` 经 `triggerBlur()` 或子控件注入 `'msFormItemBlur'` 触发
- `validator?(value: unknown): boolean | string | Promise<boolean | string>`。返回 `true` 或 `''` 通过，返回 `false` 取 `rule.message` 或兜底文案，返回非空字符串直接作错误文案。异步规则使用 `await validateAsync()`，同步 `validate()` 不等待 Promise。

从 `@/uni_modules/ms-ui` 导入 `MsFormRule` 和 `MsFormRuleTrigger`，表单及表单项共用同一规则类型。公共入口默认字段值为 `unknown`，指定 `MsFormRule<string>` 后可直接写 `validator: value => value.trim().length > 0`。旧内部路径默认保留 `any` 推断。

校验顺序与边界：
1. `errorMessage`（外部错误最高优）→ 快捷属性（`required` → `rule` → `min`/`max`）→ `rules` 按声明顺序串行短路
2. 非必填且当前值去空格为空时跳过 `pattern`/`min`/`max`，但若规则显式提供 `validator` 则交由 `validator` 自行判定
3. 异步校验内建自增请求序号防竞态，旧异步结果晚到自动丢弃

## 命令式暴露（`defineExpose`）

- `validate(options?: { silent?: boolean }): string`：同步校验，返回错误文案（空串为通过）
- `validateAsync(options?: { silent?: boolean }): Promise<string>`：完整执行含异步 `validator` 的规则链
- `triggerBlur(): Promise<string>`：触发 `trigger == 'blur'` 的规则（同时向下 `provide('msFormItemBlur', triggerBlur)` 及 `provide('msFormItemStatus', ...)` 供带框子输入组件联动红框提示）
- 动态变更 `name`/`label` 时自动反注册旧键并重新注册新键；行内分组采用 `14px/24px` 精致字号与 `10px` 对称上下留白（常规行高 `44px`、`0.5px` 细分隔线、纯 `12px` 校验文案直落输入列下方 `4px`、报错行高 `66px`），报错时同位替换 `help`；带框态由子输入组件联动红框与危险色光标提示
- `errorIcon?: boolean | null`（默认 `null`，跟随 `ms-form` 的 `errorIcon`，缺省 `false`）：控制错误提示前的 `xs` 警示图标显隐
- `errorAlign?: 'auto' | 'left' | 'right' | ''`（默认 `''`，跟随 `ms-form` 的 `errorAlign`）：控制错误提示对齐；`'auto'` 跟随 `contentAlign`

## 具名插槽

- `#label="{ required, label }"`：自定义标签区域（如带图标、徽标），缺省回退内置星号 + 标签 + 冒号
- `#error="{ message }"`：自定义错误展示区域（如错误文案附快捷操作），仍保留外层错误容器的 opacity 与微位移淡入淡出动画

## 点选行

选日期、选地区这类「点一下去别处选」的行，不用往插槽里放文字和箭头：

- `placeholder`：没选时显示的占位文字；传了它（或 `text`）这一行就自己画值，放不下时单行省略
- `text`：显示的文字；不传就画 `value`。`value` 是内部编码、显示要换成名称时用
- `arrow`：行尾箭头；带箭头的行按下去有底色
- `click`：点这一行时抛出（整表禁用时不抛）

```html
<ms-form-item label="生日" name="birthday" :value="birthday" required message="请选择生日"
	placeholder="请选择" arrow @click="onOpenBirth" />
```

## 行尾按钮

- `action`：行尾的文字按钮，比如「获取验证码」「重写」；标签在上方时排在标签那一行的右边
- `actionDisabled`：按钮置灰、点了不抛事件（倒计时期间用）
- `action` 事件：点按钮时抛出，不会同时抛 `click`

```html
<ms-form-item label="手机号" name="phone" :value="phone" required rule="phone"
	:action="codeText" :action-disabled="codeWait > 0" @action="onSendCode">
	<ms-input v-model="phone" type="number" placeholder="用来接收验证码" :maxlength="11" />
</ms-form-item>
```

## 内容靠右

`contentAlign="right"`：开关、步进器、评分这类不占满一行的内容贴着行尾放。默认 `left`，和输入框的文字同一条左缘。

## 外部给的错误

`errorMessage`：自定义规则、接口返回的错误（比如「邀请码已经被用过了」）。非空时这一项按校验失败显示，整表校验也不通过；置回空串就收起。

## 放进 ms-cell-group

`ms-form` 里直接放 `ms-cell-group`，再放表单项，就是一组一张卡片的表单，不用自己包卡片：

- 表单项在组里自动留左右 16 的边距，和 `ms-cell` 的文字对齐；最后一项的底线由分组去掉
- 组头、组尾说明用分组的 `title`、`footer`

## 里面输入框的外框

表单项里的 `ms-input`、`ms-textarea`、`ms-input-tag`、`ms-mention` 会按 `fieldBox` 决定要不要自己的外框和底色，不用逐个写 `:bordered="false"`：

- `auto`（默认）：标签在左右两侧，或者表单项在 `ms-cell-group` 里时去掉外框；标签在上方且不在分组里时留着
- `show`：一直留着外框；`hide`：一直去掉
- 表单项上留空就跟随 `ms-form` 的 `fieldBox`

## 实现要点

- 分隔线画在里面一层（`__box`）的底边：根节点带左右留白时线跟着缩进，不会顶到卡片边
- 在不在分组里、输入框要不要外框、失焦回调均靠 `provide` / `inject` 传，四端一致
