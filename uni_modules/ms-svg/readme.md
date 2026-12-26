# Mugsun UI 扩展：SVG 矢量图着色（ms-svg）

五端一致的 SVG 矢量图组件：同时支持静态 SVG 文件与内联源码动态换色，内置鸿蒙端无缝兼容，一套写法稳定跑通 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?style=flat&logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/svg) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **内联源码动态换色**：通过 color 属性实时替换 SVG 中的 currentColor，轻松适配亮暗主题与品牌主色。
- **五端开箱无差异**：内置 HarmonyOS 端渲染兼容处理，业务代码零平台条件判断。
- **无损保矢量缩放**：支持按边长或自定义宽高缩放，提供三档保矢量填充模式与可选按压点击反馈。

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 ms-ui），页面直接使用：

```vue
<template>
  <!-- 静态 SVG 文件 -->
  <ms-svg src="/static/logo.svg" :size="32" />

  <!-- 内联源码 + 动态着色 -->
  <ms-svg
    :source="icon"
    :size="32"
    color="#006ee6"
  />
</template>

<script setup lang="ts">
const icon = [
  '<svg xmlns="http://www.w3.org/2000/svg"',
  ' viewBox="0 0 24 24">',
  '<circle cx="12" cy="12" r="10"',
  ' fill="currentColor"/>',
  '</svg>',
].join('')
</script>
```

## 常用属性

| 属性 | 说明 |
| --- | --- |
| **src / source** | 静态 SVG 路径或内联源码（同时传入时 source 优先） |
| **size / width / height** | 宽高尺寸（默认 24px，非正方形可分别指定宽高） |
| **color** | 动态替换内联源码中的 currentColor 颜色值 |
| **mode** | 保矢量填充模式：aspectFit（默认）、scaleToFill、aspectFill |
| **pressable** | 开启按压态视觉反馈与点击事件 |

暂不支持 SVG 动画及对图形内部多个子路径分别着色。

## 相关扩展

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件，全量 MIT 开源）

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
