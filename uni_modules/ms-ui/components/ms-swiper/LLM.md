# ms-swiper

轮播组件：支持圆点 / 伸展条 / 分式页码 / 左右按钮导航、`#item` 自定义幻灯片插槽、`v-model:current` 与动态列表越界自动钳位。

- `navigation`：`dots` / `dots-bar` / `fraction` / `controls` / `none`；指示点支持点击直达对应页
- `#item` 作用域插槽透传 `{ item, index, active }`
- `defineExpose`：`getCurrent()` / `goTo(index)` / `prev()` / `next()`
- 切页指示器脉冲动效卸载安全清理
