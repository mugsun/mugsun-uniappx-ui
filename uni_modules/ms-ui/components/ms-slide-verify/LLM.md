# ms-slide-verify

滑动验证：拖拇指到终点或目标虚框完成验证，内置四态状态机（`idle` / `dragging` / `success` / `fail`）、失败态错误反馈与自动复位、以及三个作用域插槽。

## Props

- `tips?: string` — 默认提示文案，默认 `'拖动滑块完成验证'`（目标模式且未自定义时自动换短文案防压目标框）
- `successTips?: string` — 验证成功文案，默认 `'验证成功'`
- `failTips?: string` — 验证失败提示文案，默认 `'验证失败，请重试'`（空串回退默认值）
- `resetAuto?: boolean` — 失败后是否经 `resetDelay` 自动复位并触发 `reset`，默认 `true`（`false` 时停留在失败态，等待用户重拖或宿主调 `reset()`）
- `resetDelay?: number` — `resetAuto=true` 时失败态停留毫秒数，默认 `1200`（`<= 0` 时立即复位）
- `showTarget?: boolean` — 是否启用目标虚框模式，默认 `false`
- `targetPercent?: number` — 目标位置 `0~100`，默认 `100`
- `tolerance?: number` — 像素容差（px，不随轨宽漂移），默认 `8`
- `disabled?: boolean` — 禁用拖动，默认 `false`
- `haptic?: boolean` — 吸附目标区/成功触发 `light`、失败触发 `medium` 轻触觉，默认 `true`

## Slots

- `#label="{ status, text }"` — 自定义轨道提示文案区域（`status`: `'idle' | 'dragging' | 'success' | 'fail'`）
- `#btn="{ status, dragging }"` — 自定义滑块按钮内容（未传时内置箭头 / 成功勾 / 失败叉图标）
- `#target="{ percent, matched }"` — `showTarget=true` 时自定义目标虚框内部视觉

## Events & Expose

- Events：`start` / `success` / `fail` / `complete(passed: boolean)` / `reset`
- Expose：`reset()` / `isVerified(): boolean`

## 实现要点

- 拖动中用 `--ms-color-primary`、通过切 `--ms-color-success`、失败切 `--ms-color-danger` / `--ms-color-danger-bg`；目标模式进入容差区时目标框自动绿框高亮提示吸附；自动复位定时器带递增序号守卫，失败停留期内提前重新拖动或手动 `reset()` 立即取消旧定时器防竞态
- 拇指采用纯 `left` 定位与 `transition-property: left`，零 CSS `transform`、零 `@keyframes`
- 禁用或已通过时不拦截触摸；`touchcancel` 按松手结算
