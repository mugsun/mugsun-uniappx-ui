# ms-picker-selected

弹层式搜索选择。本地过滤或宿主异步搜；支持多选/单选。

## props

| 名 | 类型 | 默认 |
| --- | --- | --- |
| options | `Record<string, any>[]` | `[]` |
| value | `string[]` | `[]` |
| visible | `boolean` | `false` |
| title | `string` | `'请选择'` |
| cancelText / confirmText | `string` | `'取消'` / `'确定'` |
| placeholder / emptyText | `string` | `'搜索'` / `'暂无数据'` |
| valueKey / labelKey | `string` | `'id'` / `'name'` |
| filterKey | `string` | `''`（空则用 labelKey） |
| localSearch | `boolean` | `true` |
| multiple | `boolean` | `true` |
| max | `number` | `-1`（多选上限，`<=0` 不限） |
| showFooter | `boolean` | `true`（多选底栏显示已选计数及清空/全选） |
| required | `boolean` | `false`（单选禁止清空） |
| disabled | `boolean` | `false` |
| fieldLabel | `string` | `''`（非空且无自定义槽时渲染 `<ms-cell>` 触发行） |
| fieldPlaceholder | `string` | `'请选择'`（一行触发未选占位文案） |
| separator | `string` | `'、'`（回显拼接分隔符） |
| loading | `boolean` | `false`（远程搜索加载态，展示旋转加载指示） |
| zIndex | `number` | `960`（低于顶层 `dialogPage`） |
| haptic | `boolean` | `true`（勾选/全选/清空/确认轻触觉，超限中等触觉） |

## slots

- `#default="{ labels, label, value, disabled }"`：触发区域
- `#item="{ item, label, selected }"`：自定义列表行内容

## emits

`update:visible` · `update:value` · `search(keyword)` · `change(ids, labels)` · `confirm` · `cancel` · `open` · `close` · `overlimit(max)` · `loadmore`

## expose

`getLabels()` · `open()` · `close()` · `clearAll()` · `selectAll()` · `clearSearch()`

## 用法

```vue
<ms-picker-selected
  v-model:visible="show"
  v-model:value="ids"
  :options="list"
  @confirm="onConfirm"
/>
<ms-picker-selected
  v-model:visible="show"
  v-model:value="ids"
  :local-search="false"
  :options="remoteList"
  @search="onSearch"
/>
```

## 行为

- 草稿与 `value` 分离：取消回滚，确定才落值
- `localSearch=false` 时不过滤列表，只抛 `search` 交宿主改 `options`，内置 `labelCache` 确保跨关键词多选不丢失已选项真实名称
- 支持单条选项 `disabled: true`（置灰禁点且 `selectAll()` 自动跳过）、搜索键盘 `@confirm` 与关窗自动收起软键盘（`uni.hideKeyboard()`）、列表触底派发 `loadmore`
