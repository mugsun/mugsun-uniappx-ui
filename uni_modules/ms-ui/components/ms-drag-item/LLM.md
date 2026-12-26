# ms-drag-item

`ms-drag` 的可排序子项。

- `order`：与列表 index 对齐
- `disabled`：固定不可拖
- 默认插槽放内容；勿在根上写静态 `left`/`top`/`width`/`height`（激活态自动置 `transition-duration: 0ms` 实现零延迟跟手）
