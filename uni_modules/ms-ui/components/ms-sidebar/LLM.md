# ms-sidebar

侧栏分类轨：`items`（支持 `label` / `icon` / `activeIcon` / `count` / `badge` / `dot` / `disabled`）+ 右侧内容插槽；`v-model:value`。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `number` | `0` | 选中项下标（`v-model:value`） |
| `items` | `Record<string, any>[]` | `[]` | 侧栏项配置 |
| `height` | `number` | `320` | 容器固定高度（px） |
| `position` | `'left' \| 'right'` | `'left'` | 侧栏轨位置 |
| `scrollableContent` | `boolean` | `true` | 右侧内容区是否内置纵向滚动 |
| `haptic` | `boolean` | `true` | 切换分类时轻触觉反馈 |

## Events

- `update:value(index: number)` / `change(index: number)` / `click(index: number)`

## Slots

- `default`：右侧内容区
- `item`：自定义侧栏单项（`{ item, index, active }`）

## 实现约束

- 同步初始化 `idPrefix` 避免同页多实例首帧 ID 冲突；左侧激活指示条淡入脉冲仅由 `watch(props.value)` 统一触发（`fill: 'forwards'` + 显式 `'1'` + `selectFadeSeq` / 卸载守卫）。
