# Mugsun UI 扩展：SVG 矢量图着色（ms-svg）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方矢量图组件。基于原生 `<image>` 渲染 SVG，支持静态文件路径与内联 SVG 源码 `currentColor` 动态着色，并内置 HarmonyOS 本地缓存解码，确保五端矢量渲染一致。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **组件文档**：https://docs.mugsun.com/uniappx/components/svg
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 `ms-ui`），在页面中直接使用：

```vue
<template>
  <!-- 静态 SVG 文件 -->
  <ms-svg src="/static/logo.svg" :size="32" />

  <!-- 内联 SVG 源码 + 动态着色 -->
  <ms-svg :source="star" :size="32" color="#006ee6" />
</template>

<script setup lang="ts">
const star =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' +
  '<path d="M24 5l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 20l14-2z" fill="currentColor"/>' +
  '</svg>'
</script>
```

---

## 常用属性与注意事项

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `src` | `string` | `''` | 本地静态路径或网络 SVG 地址 |
| `source` | `string` | `''` | 内联 SVG 源码，优先级高于 `src` |
| `size` | `number` | `24` | 宽高边长（px）；非正方形可单独传 `width` / `height` |
| `color` | `string` | `''` | 替换内联 `source` 中的 `currentColor` |
| `mode` | `string` | `'aspectFit'` | 仅接受保矢量三档：`scaleToFill` / `aspectFit` / `aspectFill` |
| `pressable` | `boolean` | `false` | 开启按压态反馈与点击事件 |

- **HarmonyOS 自动兼容**：Web、微信小程序、Android、iOS 下内联源码直接编码为 `data:image/svg+xml` URI；HarmonyOS 端自动通过模块级缓存写入本地临时 `.svg` 文件渲染，业务侧无需区分平台。
- 不支持 SVG 动画及对图形内部不同子路径单独着色。

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
