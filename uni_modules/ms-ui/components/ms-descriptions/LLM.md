# ms-descriptions 描述列表

成对展示订单详情、账单明细、个人资料等结构化键值信息，支持一键复制与窄屏自适应。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| title | `string` | `''` | 区块标题 |
| extra | `string` | `''` | 右侧辅助文案 |
| items | `MsDescriptionItem[]` | `[]` | 键值项（`label`/`value`/`span`/`copyable`/`mono`/`tone`） |
| column | `number` | `1` | 列数（1 或 2；`<340px` 窄屏自动回落 1 列） |
| layout | `'horizontal' \| 'vertical'` | `'horizontal'` | 键值排布方向 |
| bordered | `boolean` | `false` | 是否显示表格边框 |
| colon | `boolean` | `false` | 水平排布下标签后是否显示冒号 |
| size | `'sm' \| 'md' \| 'lg'` | `'md'` | 紧凑度 |
| labelWidth | `string` | `''` | 水平标签固定宽度 |
| haptic | `boolean` | `true` | 复制时是否触发轻触觉 |
| customClass | `string` | `''` | 外部样式类 |

## Events & Slots

- `copy(item, index)`：点击可复制项并写入剪贴板后触发。
- `item-click(item, index)`：点击单元格时触发。
- 插槽：`#title`、`#extra`、`#label="{ item, index }"`、`#value="{ item, index }"`。
