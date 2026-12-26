# ms-checkbox

多选框：单独 `v-model` 或放进 `ms-checkbox-group`。

- `icon`：`square` | `circle` | `line` | `none`（`'none'` 隐藏内置勾选框节点且无空占位边距，用于自绘勾选卡片）
- `placement`：`left` | `right`；`indeterminate` 半选横杠；`contentDisabled` 点文案/内容区不切换，仅点图标切换
- 默认作用域槽：`#default="{ checked, value, disabled }"`，同时兼容无参子节点，实时响应独立态与组内状态（含 `max` 超限自动置灰）
- 组态：provide/inject；`max` 达上限未选项置灰但点击仍透传给组以触发 `overlimit` 与触觉；整组或单项 `disabled` 严格拦截点击；动态变更 `value` 自动在组内重新注册；`haptic` 默认 `true`
- 按压 opacity（禁 transform / `:active`）；勾 icon `pressable=false`；hover-start=0；Web 端支持手型与禁用光标
