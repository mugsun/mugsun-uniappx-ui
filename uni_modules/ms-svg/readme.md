# ms-svg

ms-ui 的可选插件，用官方的 `<image>` 组件显示 SVG。可以传文件路径，也可以直接传 SVG 源码并改颜色。

## 安装

把 `ms-svg` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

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

`source` 和 `src` 同时传入时，用的是 `source`。

`color` 只对 `source` 有效，它会替换源码里的 `currentColor`。所以要改色的图形，描边和填充要写成 `currentColor`。

## 限制

- 不支持 SVG 动画。
- `mode` 只接受 `scaleToFill`、`aspectFit` 和 `aspectFill`，其他值按 `aspectFit` 处理。
- 不能给图形的各个部分分别上色。

## 文档

全部属性和事件见 [components/ms-svg/LLM.md](./components/ms-svg/LLM.md)。

带演示的文档在 [docs.mugsun.com/uniappx/components/svg](https://docs.mugsun.com/uniappx/components/svg)。
