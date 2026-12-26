# ms-action-bar 详情底栏

详情页底部操作条：左侧提供带徽标 / 红点 / 选中态的快捷图标入口，右侧提供主次操作按钮组。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| icons | `MsActionBarIcon[]` | `[]` | 左侧图标入口（`key`/`label`/`icon`/`activeIcon`/`badge`/`count`/`dot`/`active`/`disabled`） |
| buttons | `MsActionBarButton[]` | `[]` | 右侧操作按钮（`key`/`text`/`theme`/`variant`/`loading`/`disabled`/`openType`） |
| fixed | `boolean` | `false` | 是否固定于页面底部 |
| placeholder | `boolean` | `true` | `fixed=true` 时是否自动生成等高占位 |
| safeAreaInsetBottom | `boolean` | `true` | 是否预留底部安全区 |
| bordered | `boolean` | `true` | 是否显示顶部分割线 |
| blur | `boolean` | `false` | 是否启用毛玻璃半透明底色 |
| pill | `boolean` | `true` | 右侧按钮是否采用胶囊圆角 |
| zIndex | `number` | `500` | 固定定位层级 |
| haptic | `boolean` | `true` | 是否触发轻触觉 |
| customClass | `string` | `''` | 外部样式类 |

## Events & Slots

- `icon-click(item, index)` / `button-click(btn, index)`。
- 插槽：`#left`、`#right`。
