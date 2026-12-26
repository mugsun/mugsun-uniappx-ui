# ms-radio

单选项：`circle` / `line` / `dot` / `none` 四种选框形态，选框可放左或右。

- 单独使用走 `v-model`（boolean），默认再点不取消，需要时开 `allow-uncheck`
- 放进 `ms-radio-group` 时用 `value`（`string | number`）标识，数字 `0` 为有效值，与字符串类型严格区分不串选
- `icon="none"` 隐藏内置勾选框节点且无空占位边距，配合默认作用域槽 `#default="{ checked, value, disabled }"` 实现卡片/标签单选（卡片场景建议保持 `content-disabled="false"`）
- `content` 副文案；`content-disabled` 时点文案/内容区均不切换，仅点图标切换；`disabled` 严格拦截点击不发事件；`haptic` 默认 `true`（选中/取消轻触觉）
- 圆点用 `__dot` view 表达，形态/激活态计算 class 直接落到 `__box`，纯 CSS 过渡零闪烁，Web 端支持手型与禁用光标
