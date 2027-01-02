# ms-table

支持横纵滚动、冻结列、排序、勾选、汇总、触底分页及可变行高。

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
| loading / loadingText | `boolean` / `string` | `false` / `'加载中…'` | 整表加载遮罩及文案，独立于分页状态 |
| rowHeight | `number \| ((row: Record<string, any>, index: number) => number)` | `44` | 表体基础行高 px，最小 32，非有限值或回调异常回退 44。函数按排序后的行及索引给出确定高度，优先于自动测量 |
| autoRowHeight | `boolean` | `false` | 默认允许换行，冻结列按同一行各区内容最大高度同步增减 |
| lowerThreshold | `number` | `50` | 纵向触底阈值 px，负值按 0 |
| loadMoreStatus | `'none' \| 'more' \| 'loading' \| 'finished' \| 'error'` | `'none'` | 受控分页状态。空数据隐藏，none 且未传插槽时不占位 |
| loadMoreText | `string` | `''` | more，默认「点击加载更多」 |
| loadMoreLoadingText | `string` | `''` | loading，默认「加载中…」 |
| loadMoreFinishedText | `string` | `''` | finished，默认「没有更多了」 |
| loadMoreErrorText | `string` | `''` | error，默认「加载失败，点击重试」 |
| haptic / customClass | `boolean` / `string` | `true` / `''` | 点击轻震 / 根节点附加类，另支持外部类 `custom-class` |

列可选 `formatter(value, row, index)` 和 `sortMethod(a, b)`。正文列的 `wrap` 默认跟随 `autoRowHeight`，显式 `false` 保持单行省略。换行时 `maxLines` 为正整数可限行，默认 0 展示全文。冻结列在开启 `autoRowHeight` 或任一列设置 `wrap: true` 时同步测量行高，请提供唯一、稳定的行键。函数行高需预留换行和上下内边距。纵滚超过 60 行时按前缀和定位窗口，未测行先估算再校准。

## emits

- `cell-click(rowKey, columnKey, row, rowIndex)` / `row-click(row, rowIndex, rowKey)`
- `sort-change(key, order)`
- `selection-change(keys)`
- `update:selectedKeys` / `update:sortKey` / `update:sortOrder`
- `scrolltolower()` 任意纵滚区触底共享 180ms 去重，所有分页状态均通知。
- `load-more()` 在 none 或 more 触底、点击 more 或点击 error 时请求下一页。请求期间请将状态设为 loading。
- `load-more-retry()` 仅在点击 error 时先发出，随后发出一次 `load-more`。建议只在后者发请求。

## slots

- `cell({ row, column, value, rowIndex, colIndex })` — 自定义单元格内容
- `empty` — 自定义空态
- `load-more({ status })` 自定义横滚区外的居中底栏。默认文案随语言切换，more 和 error 可点击。

## expose

- `measureRowHeights()` 在自动测量模式主动校准当前可见行。异步插槽内容（如图片）完成布局后可通过组件 ref 调用。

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
