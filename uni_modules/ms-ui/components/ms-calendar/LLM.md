# ms-calendar

月网格日历。`type`：`single` / `multiple` / `range`。`value` 为 `YYYY-MM-DD` 逗号串。未传 `minDate` 时默认允许选择历史日期（覆盖生日、账单等回溯场景）。`marks` 扁平上下标（选中态自动切反白高对比）。`range` 模式自动补齐 `开始` / `结束` / `起/止` 下标，仅选起点时为全四角圆角并自动禁用底部确认按钮防半选提交。`switchMode=month` 翻月；`none` 平铺（弹层 `@open` 延迟触发 `scroll-into-view` 保证 Web/App 均精准滚至已选月）。支持 `maxDays` 天数上限（超限发 `overlimit`）、`showClear` 头部清空按钮、`zIndex`（960）、`haptic` 触觉及 `defineExpose` 的 `clear()` / `goToday()`。弹层 `ms-popup`（带顶部拖拽把手与 320px/268px 紧凑正文高防底栏裁切）；`usePopup=false` 内嵌。

蒸汽：格子单 class 态；禁 transform；icon `pressable=false`；日格/导航 hover→opacity。
