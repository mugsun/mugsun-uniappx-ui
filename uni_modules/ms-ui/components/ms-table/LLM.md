# ms-table

移动端轻量表格：支持横纵滚动、固定表头、左右冻结列、斑马纹、边框、列排序、行勾选（含行级禁用与半选）、自定义单元格插槽、底部汇总行与空态。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| columns | `Record<string, any>[]` | `[]` | 列配置：`key` / `title` / `width` / `sortable` / `fixed`（`'left' \| 'right' \| ''`）/ `align`（`'left' \| 'center' \| 'right'`） |
| data | `Record<string, any>[]` | `[]` | 数据源；行对象设 `checkable: false` 可禁用该行勾选且不参与全选 |
| rowKey | `string` | `'id'` | 行主键字段名 |
| stripe / bordered / plain / showHeader | `boolean` | `false` / `false` / `false` / `true` | 斑马纹 / 列间单像素竖线 / 去外框纯平模式 / 表头显隐 |
| emptyText | `string` | `'暂无数据'` | 空态默认文案 |
| selectable | `boolean` | `false` | 开启行勾选列（存在左冻列时自动随左区冻结） |
| selectedKeys | `string[]` | `[]` | 受控选中行 key 列表 |
| sortKey | `string` | `''` | 受控排序列 key |
| sortOrder | `string` | `'none'` | `none` / `asc` / `desc` |
| maxHeight | `number` | `0` | 表格体最大高度 px；`> 0` 时开启纵向滚动并固定表头与汇总行 |
| showScrollbar | `boolean` | `false` | 透传内部 `scroll-view` 的 `show-scrollbar` |
| showSummary | `boolean` | `false` | 是否在底部显示固定汇总行 |
| summaryText | `string` | `'合计'` | 未传 `summaryRow` 时首列汇总文案 |
| summaryRow | `Record<string, any> \| null` | `null` | 自定义汇总行对象（按 `column.key` 取值）；未传时自动对数值列求和 |

## emits

- `cell-click(rowKey, columnKey)`
- `sort-change(key, order)`
- `selection-change(keys)`
- `update:selectedKeys` / `update:sortKey` / `update:sortOrder`

## slots

- `cell({ row, column, value, rowIndex, colIndex })` — 自定义单元格内容（开启冻结列时内容高度请不超过单行固定高 `44px`）
- `empty` — 自定义空态

## 用法

```vue
<ms-table
  :columns="cols"
  :data="rows"
  :max-height="220"
  selectable
  show-summary
  :selected-keys="keys"
  @selection-change="onSelect"
  @sort-change="onSort"
>
  <template #cell="{ column, value }">
    <ms-tag v-if="column.key == 'status'" size="sm" theme="success">{{ value }}</ms-tag>
    <text v-else>{{ value }}</text>
  </template>
</ms-table>
```

列 `sortable: true` 时点表头在 `none → asc → desc` 循环并高亮主色排序图标；默认自带圆角外框与单像素无双线网格；布局拆分与汇总辅助函数位于同目录 `table-util.ts`。
