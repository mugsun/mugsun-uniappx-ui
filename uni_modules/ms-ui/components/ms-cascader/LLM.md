# ms-cascader

级联选择：扁平 `options`（`value`/`label`/`parent`/`disabled`），支持弹层与内联双形态、单选与多选双模式及大列表内置窗口化渲染。

- `theme`：`step` | `tab`；`checkStrictly` 任意级可选；`closeBtn` / `optionsHeight` / `emptyText` / `max`（多选上限，超限发 `overlimit`）/ `zIndex`（默认 `960`）/ `haptic`（默认 `true`，下钻/勾选/清空/确认轻触觉，超限中触觉）
- `multiple`（默认 `false`）+ `v-model:values`（`string[]`）：
  - `checkStrictly=false` 时点击父级进入下一级，点击叶子切换勾选，父级右侧显示后代已选计数（`已选 N`）且祖先链高亮
  - `checkStrictly=true` 时行首提供独立勾选热区（勾选本级），点行主体继续下钻
  - 弹层模式下点击头部「确定」触发 `update:values` 与 `change(values, labels)`，有已选项时头部提供「清空」；内联模式下勾选即时触发并仅保留「清空」（不显示无意义的「确定」）
- `usePopup`（默认 `true`）：设为 `false` 直接内联渲染面板，无需 `visible` 控制且不显示关闭按钮；弹层与内联均统一 16px 水平留白；异步 `options` 到达（含弹层已开且未选时）自动同步预选路径
- 内置长列表窗口化：当前级选项数超过 `windowThreshold`（默认 `40`）时自动按 44px 固定行高切片渲染，上下纯高度占位（零 `transform`），带 `overflow: hidden` 裁剪防溢出
- `defineExpose`：`getLabel(): string`、`getValues(): string[]`、`confirm()`、`clear()`
- 级间只换数据，禁 transform 横滑；选项/步骤/关闭 `hover-start=0`；icon `pressable=false`；根节点包 `<view class="ms-cascader-root">` 保 Android 蒸汽弹层定位稳定
