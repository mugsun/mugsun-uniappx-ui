# ms-between-time

起止时间段选择器，支持六级精度、快捷范围预设、双端 Tab 联动滚轮、自动起止顺序校正（`start <= end`）及弹窗/内联双形态。零第三方日期库依赖，纯 CSS 变量驱动明暗主题。

## props

| 名称 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `modelValue` | `string[]` | `[]` | 受控起止二元组 `[startStr, endStr]`，空数组表示未选 |
| `visible` | `boolean` | `false` | 弹窗显隐受控（`v-model:visible`），仅 `usePopup=true` 生效 |
| `mode` | `'year' \| 'month' \| 'date' \| 'hour' \| 'minute' \| 'second'` | `'date'` | 选择精度，决定滚轮列数与默认输出格式 |
| `start` | `string` | `''` | 可选下界日期时间串（兼容 `YYYY`/`YYYY-MM`/`YYYY-MM-DD` 及完整时分秒），空串默认近 1 年前同日 `00:00:00` |
| `end` | `string` | `''` | 可选上界日期时间串，空串默认今日 `23:59:59` |
| `format` | `string` | `''` | 自定义展示/回传格式模板（支持 `YYYY`/`MM`/`DD`/`HH`/`mm`/`ss`），空串按 `mode` 走标准 ISO 前缀 |
| `shortcuts` | `MsBetweenTimeShortcut[]` | `['today', 'week', 'month', 'year']` | 快捷范围列表，支持 `'today' \| 'week' \| 'month' \| 'quarter' \| 'year'` 或 `{ label: string; days?: number; range?: string[] }` |
| `showShortcuts` | `boolean` | `true` | 是否显示顶部快捷范围胶囊栏 |
| `clearable` | `boolean` | `true` | 是否显示清空操作 |
| `disabled` | `boolean` | `false` | 禁用触发与全部交互 |
| `title` | `string` | `'选择时间区间'` | 面板标题 |
| `cancelText` | `string` | `'取消'` | 取消按钮文案 |
| `confirmText` | `string` | `'确定'` | 确定按钮文案 |
| `usePopup` | `boolean` | `true` | `true` 经 `ms-popup` 底部弹出，`false` 直接内联渲染面板 |
| `showTrigger` | `boolean` | `true` | 仅控制弹窗模式下的触发区。设为 `false` 时仍可通过 `v-model:visible` 或 `open()` 打开弹窗 |
| `columnUnits` | `string[]` | `[]` | 自定义列单位后缀，空数组默认 `['年', '月', '日', '时', '分', '秒']` |
| `fieldLabel` | `string` | `''` | 非空且未传默认插槽时以一行 `<ms-cell>` 形态渲染触发行 |
| `placeholder` | `string` | `'请选择时间区间'` | 未选占位文案 |
| `zIndex` | `number` | `960` | 弹层层级（低于顶层 `dialogPage`） |
| `haptic` | `boolean` | `true` | 滚轮、切换 Tab、快捷范围、清空与确认时触发轻触觉反馈 |

## emits

- `update:modelValue(range: string[])`：确认或清空时更新受控区间
- `update:visible(visible: boolean)`：弹窗显隐状态同步
- `change(range: string[])`：草稿滚动或点选快捷范围时派发（已确保 `start <= end`）
- `confirm(range: string[], detail: { start: string; end: string; corrected: boolean })`：确认时派发；若触发了自动起止交换，`corrected` 为 `true`
- `cancel()`：点击取消或遮罩关闭时派发，丢弃未确认草稿
- `clear()`：点击清空时派发并将值置为 `[]`

## expose

- `open()`：打开弹层（`disabled` 或内联模式下不执行）
- `close()`：关闭弹层
- `clear()`：清空当前区间
- `getRange()`：返回当前已确认的 `[start, end]`

## slot

- `default`：`{ visible: boolean; start: string; end: string; text: string; disabled: boolean }`。仅在 `usePopup` 和 `showTrigger` 均为 `true` 时渲染。不传插槽时默认展示完整语义触发条（图标 + 文本/占位 + 清空 + 右箭头）。

## 精度与自动校正规则

- 六级 `mode` 默认格式：`year` → `YYYY`、`month` → `YYYY-MM`、`date` → `YYYY-MM-DD`、`hour` → `YYYY-MM-DD HH`、`minute` → `YYYY-MM-DD HH:mm`、`second` → `YYYY-MM-DD HH:mm:ss`。
- 若用户在草稿中选出「开始时间晚于结束时间」，界面显示提示并在确认时自动交换起止顺序且返回 `corrected: true`，保证任何出口不产生倒挂区间。
- 弹窗模式下延迟挂载 `<picker-view>`，并于 `ms-popup` 关闭动画完成（`@closed`）后卸载，避免关窗坍塌并保证二次打开滚轮首帧对齐。
- 底部摘要栏按当前 `mode` 精准展示区间跨度（如 `共 15 天`、`跨度 14 天 9 小时 30 分`）与右对齐 `清空` 操作；越界及小月无效日期自动置灰并驱动滚轮回弹。

## 用法

```vue
<template>
	<ms-between-time v-model="range" mode="date" @confirm="onConfirm" />
</template>

<script setup lang="ts">
	const range = ref<string[]>([])
	function onConfirm(val: string[], detail: Record<string, any>): void {
		console.log(val, detail)
	}
</script>
```
