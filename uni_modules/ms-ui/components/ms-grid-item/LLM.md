# ms-grid-item

配合 `<ms-grid>` 使用的宫格子项，支持离线图标、自定义图片、主副文案、角标红点、路由跳转与微信小程序原生 `open-type`。

- 常用属性：`icon`、`iconSize`、`iconTone`、`image`、`text`、`description`/`desc`、`count`、`badge`、`dot`、`url`、`navigateMode`、`openType`、`disabled`
- 传 `icon=""` 可隐藏图标占位，作为纯文字宫格使用；已启用 `virtualHost: true` 保证微信小程序多列等宽

```html
<ms-grid :columns="4" bordered>
  <ms-grid-item icon="apps-line" text="应用" :count="3" url="/pages/apps/index" />
</ms-grid>
```
