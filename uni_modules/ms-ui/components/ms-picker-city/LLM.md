# ms-picker-city

滚轮式**联动**行政区选择（省 → 市 → 区）。数据入口与 `ms-cascader` 同形的扁平 `options`（`value`/`label`/`parent`），不内置全国区划表——真源是后端 `sys_region`，保证三端数据契约一致且零主包体积膨胀。

点选式逐级面板请用 `ms-cascader`；本组件是 `picker-view` 滚轮 + 弹层确认流。

## props

| 名 | 类型 | 默认 |
| --- | --- | --- |
| options | `Record<string, any>[]` | `[]`（`value`/`label`/`parent`） |
| value | `string[]` | `[]`（各级选中 value，空则取首项） |
| level | `number` | `3`（只收 2/3） |
| visible | `boolean` | `false` |
| title | `string` | `'选择地区'` |
| cancelText / confirmText | `string` | `'取消'` / `'确定'` |
| separator | `string` | `' / '` |
| itemHeight | `number` | `44` |
| visibleItemCount | `number` | `5` |
| usePopup | `boolean` | `true`（`false` 内嵌） |
| disabled | `boolean` | `false`（全链路禁用：拦截点击、`open()`、`visible` 与内嵌滚轮改值） |
| fieldLabel | `string` | `''`（非空且无自定义槽时自动渲染 `<ms-cell>` 触发行） |
| placeholder | `string` | `'请选择'`（一行触发未选占位文案） |
| header | `boolean` | `true`（内嵌可设为 `false` 隐藏头部） |
| zIndex | `number` | `960`（低于顶层 `dialogPage`） |
| haptic | `boolean` | `true`（滚轮联动与确认轻触觉） |

## slots

- 默认触发槽（`usePopup=true`）：`#default="{ label, value, disabled }"`，单源由 `value` 与 `separator` 派生省市区回显串，向下兼容无参槽

## emits

- `update:visible` / `close` / `cancel`
- `change(values, label)`：滚动中的草稿态
- `confirm(values, label)` / `update:value(values)`：确定才落值

## expose

- `getLabel(): string`、`getValues(): string[]`、`confirm()`、`cancel()`、`open()`、`close()`

## 用法

```vue
<ms-picker-city v-model:value="ids" :options="regions" separator=" · ">
  <template #default="{ label, disabled }">
    <ms-cell title="所在地区" :note="label" :disabled="disabled" arrow />
  </template>
</ms-picker-city>
<ms-picker-city :options="regions" :level="2" :use-popup="false" />
```

## 行为

- 上一列滚动后，下级列重算候选并夹回首项
- 草稿与 `value` 分离：取消回滚，确定才 `update:value`
- 弹层态与内嵌态共用内部私有面板 `picker-city-panel.uvue`，逻辑与视觉单源维护
- 数据为空时显示空态块而不是空滚轮
