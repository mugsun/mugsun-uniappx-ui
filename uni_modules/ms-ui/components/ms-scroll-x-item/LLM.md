# ms-scroll-x-item

配合 `<ms-scroll-x>` 使用的横向滚动子项，自动向父级注册并识别末项清零右边距。

- 常用属性：`clickable`（开启按压态与键盘/无障碍按钮语义）、`haptic`、`ariaLabel`、`last`（父级已自动识别，保留兼容）
- 已启用 `virtualHost: true`，确保微信小程序横向排列零压缩

```html
<ms-scroll-x gap="md">
  <ms-scroll-x-item v-for="item in items" :key="item.id" clickable @click="onPick(item)">
    <text>{{ item.label }}</text>
  </ms-scroll-x-item>
</ms-scroll-x>
```
