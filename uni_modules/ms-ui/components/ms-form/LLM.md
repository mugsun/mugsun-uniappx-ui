# ms-form

表单容器：下发 `labelAlign`（`left/right/top`）、`labelWidth`、`colon`、`showErrorMessage`、`errorIcon`、`errorAlign`、`disabled`、`fieldBox` 给 `ms-form-item`。

- Props（新增）：
  - `rules?: Record<string, MsFormRule[]>`：表单级集中校验规则表，按字段 `name`（无 `name` 时回退 `label`）自动下发给子 `ms-form-item` 并与项级 `rules` 合并
  - `scrollToFirstError?: boolean`（默认 `false`）：非静默校验失败时自动调用 `uni.pageScrollTo` 滚动到首个报错项（仅页面级滚动自动生效；表单位于 `<scroll-view>` 内部时静默兜底）
  - `scrollOffset?: number`（默认 `16`）：自动滚动到首错项时向上预留的偏移留白（px）
  - `errorIcon?: boolean`（默认 `false`）：校验失败时是否在错误文案前显示警示图标（默认克制纯文案，按需传 `true` 开启 `xs` 警示图标）
  - `errorAlign?: 'auto' | 'left' | 'right'`（默认 `'auto'`）：校验错误文案对齐方式；`'auto'` 跟随子项 `contentAlign`
  - `haptic?: boolean`（默认 `true`）：非静默校验失败时触发中等触觉反馈（`msHaptic('medium')`）
- 命令式方法（`defineExpose`，推荐）：持 `ref<MsFormComponentPublicInstance | null>` 调用：
  - `validate(names?: string | string[], options?: { silent?: boolean }): boolean`：同步全量/局部校验；`silent: true` 时仅计算结果不改子项错误 UI、不滚动、不发事件
  - `validateAsync(names?: string | string[], options?: { silent?: boolean }): Promise<{ valid: boolean, errors: { name: string, message: string }[] }>`：兼容异步 `rules` 的全量/局部/静默校验，返回结构化结果
  - `getErrors(): { name: string, message: string }[]`：返回最近一次校验或 `setFieldError` 同步后的结构化错误列表副本（按挂载视觉顺序）
  - `clearValidate(names?: string | string[])`、`setFieldError(name, message): boolean`（同步更新 `lastErrors`）
- 兼容方式：仍保留 `validateTick` / `resetTick` 属性自增触发，两条路径共用同一校验逻辑
- 注册键为子项 `name`（未传 `name` 时回退 `label`），按挂载顺序保序
- 边界：`clearValidate()` 只清除组件内部错误；宿主绑定在子项 `:error-message` 上的外部错误需宿主自行清空
- 事件：
  - `validate(valid: boolean, errors: { name: string, message: string }[])`
  - `error(firstText: string, errors: { name: string, message: string }[])`（第一参数保持 `'字段名：文案'` 兼容，第二参数为结构化数组）
  - `submit(valid: boolean)`、`reset(true)`
- `fieldBox`：`auto`（默认）标签在上方且不在分组卡片里才留边框；`show` 一直留；`hide` 一直去掉
- 分组排版：里面直接放 `ms-cell-group`，再放 `ms-form-item`，一组就是一张圆角卡片
