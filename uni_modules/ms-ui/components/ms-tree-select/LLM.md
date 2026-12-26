# ms-tree-select

多列分级分类选择器：自带圆角外框与列分割线（`bordered` 默认开启），支持单选、末级多选、最多 3 级联动、禁用项与自定义字段名。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| options | `Record<string, any>[]` | `[]` | 分级树数据 |
| value | `string[]` | `[]` | 当前选中路径（`v-model:value`） |
| leafValues | `string[]` | `[]` | 多选模式下已选叶子值列表（`v-model:leafValues`） |
| multiple | `boolean` | `false` | 是否开启末级多选 |
| bordered | `boolean` | `true` | 是否自带圆角外框 |
| labelKey | `string` | `'label'` | 自定义标签字段名 |
| valueKey | `string` | `'value'` | 自定义值字段名 |
| childrenKey | `string` | `'children'` | 自定义子节点字段名 |

## emits

- `update:value(path: string[])`
- `update:leafValues(leaves: string[])`
- `change(path: string[])`

## 用法

```vue
<ms-tree-select v-model:value="selected" :options="options" />
```
