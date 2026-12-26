# ms-svg

`ms-ui` 的可选矢量图组件，基于官方 `<image>` 渲染 SVG，支持传入静态文件路径或直接传入内联 SVG 源码并动态着色。

## 安装

将 `ms-svg` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-svg src="/static/logo.svg" :size="32" />
  <ms-svg :source="star" :size="32" color="#2563eb" />
</template>

<script setup lang="ts">
const star =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' +
  '<path d="M24 5l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 20l14-2z" fill="currentColor"/>' +
  '</svg>'
</script>
```

- 同时传入 `source` 和 `src` 时优先渲染 `source`；需要非正方形尺寸时可分别指定 `width` 与 `height`。
- `color` 仅对 `source` 生效，会替换源码中的 `currentColor`，需要变色的路径请将描边或填充写成 `currentColor`。

## 各平台与限制

- Web、微信小程序、Android、iOS 下内联 `source` 直接编码为 `data:image/svg+xml` URI；HarmonyOS 下组件自动通过模块级缓存写入本地 `.svg` 临时文件供 `<image>` 渲染，无需业务侧特殊处理。
- 不支持 SVG 动画，不支持对图形不同子路径分别着色。
- `mode` 仅接受保矢量三档 `scaleToFill`、`aspectFit` 与 `aspectFill`，其他取值会回落到 `aspectFit`。

## 文档

全部属性和事件见 [components/ms-svg/LLM.md](./components/ms-svg/LLM.md)。

带演示的文档见 [docs.mugsun.com/uniappx/components/svg](https://docs.mugsun.com/uniappx/components/svg)。
