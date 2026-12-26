# ms-space 间距布局

统一管理水平或垂直排列子项之间的间距，无需在业务页逐项手写 `margin-right` / `margin-bottom`。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| direction | `'horizontal' \| 'vertical'` | `'horizontal'` | 排列方向 |
| size | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl' \| number` | `'md'` | 间距档位（4/8/12/16/24px）或自定义像素 |
| align | `'start' \| 'center' \| 'end' \| 'stretch'` | `'center'` | 交叉轴对齐 |
| justify | `'start' \| 'center' \| 'end' \| 'between' \| 'around'` | `'start'` | 主轴对齐 |
| wrap | `boolean` | `false` | 水平排列是否自动换行 |
| fill | `boolean` | `false` | 是否占满父容器宽度 |
| customClass | `string` | `''` | 外部样式类 |

## 平台与蒸汽说明

- Web / 微信小程序走原生 CSS `row-gap` / `column-gap`，尾项零多余留白。
- App 蒸汽端通过 `UniElement.children` 直接同步子项 `margin-right` / `margin-bottom`（尾项自动归零，换行态自动负边距抵消），零关系选择器、零样式告警。
