# Mugsun UI 扩展：SVG 矢量图着色（ms-svg）

五端一致的 SVG 矢量图组件：同时支持静态 SVG 文件与内联源码动态换色，内置鸿蒙端无缝兼容，一套写法稳定跑通 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/svg) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **内联源码动态换色**：通过 color 属性实时替换 SVG 中的 currentColor，轻松适配亮暗主题与品牌主色。
- **五端开箱无差异**：内置 HarmonyOS 端渲染兼容处理，业务代码零平台条件判断。
- **无损保矢量缩放**：支持按边长或自定义宽高缩放，提供三档保矢量填充模式与可选按压点击反馈。

## 快速上手

点击右上角 **「下载插件并导入HBuilder」**（自动安装依赖的 ms-ui），页面直接使用：

> **首次安装前置配置**：请在 `manifest.json` 的 `uni-app-x` 中开启 `"vapor": true`、`"styleIsolationVersion": "2"`、`"vapor-default-script-lang": "ts"`，并在 `App.uvue` 的 `<style lang="scss">` 顶部引入 `@import "./uni_modules/ms-ui/styles/index.scss";`（否则小程序端图标字体与暗黑主题不生效）。完整可运行 154 页演示可在 [ms-ui 插件页](https://ext.dcloud.net.cn/plugin?name=ms-ui) 点击 **「使用 HBuilder 导入示例项目」** 一键体验。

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

## Mugsun UI 生态套件

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件 + 一键导入 154 页示例项目）
- 业务与交互：[业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) · [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) · [原生相机扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) · [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview)
- 可视化与内容：[跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) · [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) · [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) · [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) · [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
