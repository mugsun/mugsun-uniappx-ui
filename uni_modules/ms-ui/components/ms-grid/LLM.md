# ms-grid

宫格容器 + `ms-grid-item` 子项；`column`（`2 | 3 | 4 | 5`）/ `border` / `theme`（`default | card`）；子项支持 `icon` / `text` / `description` / `count` / `badge` / `dot` / `disabled` 与默认插槽。

## ms-grid-item 默认插槽

- 未传默认插槽时，自动渲染内置 `ms-icon` + `text` + `description` 布局。
- 传入默认插槽时，宿主接管 `.ms-grid-item__body` 内容区（透传 `{ disabled: boolean }`），可用于嵌套 `ms-badge` 角标入口、KPI 数据指标或图文卡片；列宽、1px 不重叠边框、按压透明度与 `disabled`（拦截 `click`）继续由 `ms-grid-item` 统一管理。

## 约束

- provide/inject 传列数与边框状态（iOS 蒸汽 5.11+），免手动传序号，相邻格线恒为 1px。
- 禁样式 props（不提供背景色、字号、图标色等样式属性）与内置路由跳转。
