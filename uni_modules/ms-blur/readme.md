# Mugsun UI 扩展：磨砂与液态玻璃（ms-blur）

一行属性开启 **iOS 26 原生液态玻璃** 实时折射与触摸光泽，其余平台自动平滑降级为真实毛玻璃或高可读磨砂底，轻松打造图片说明条、悬浮胶囊与质感操作栏。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/blur) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **抢先支持 iOS 26 液态玻璃**：开启 glass 属性直接渲染系统原生材质，支持 regular / clear 通透档位、可选着色与触摸交互光泽（推荐 HBuilderX ≥ 5.39）。
- **五端无感降级稳帧**：自动按系统能力逐档匹配效果，中低端机避免过度模糊掉帧，视觉与流畅度兼得。
- **自适应明暗主题**：tint 默认 auto 跟随全局明暗切换，无需手写两套透明度与边框色。

## 快速上手

点击右上角 **「下载插件并导入HBuilder」**（自动安装依赖的 ms-ui），页面直接使用：

> **首次安装前置配置**：请在 `manifest.json` 的 `uni-app-x` 中开启 `"vapor": true`、`"styleIsolationVersion": "2"`、`"vapor-default-script-lang": "ts"`，并在 `App.uvue` 的 `<style lang="scss">` 顶部引入 `@import "./uni_modules/ms-ui/styles/index.scss";`（否则小程序端图标字体与暗黑主题不生效）。完整可运行 154 页演示可在 [ms-ui 插件页](https://ext.dcloud.net.cn/plugin?name=ms-ui) 点击 **「使用 HBuilder 导入示例项目」** 一键体验。

```vue
<template>
  <!-- 跨端自适应磨砂 -->
  <ms-blur :blur="12" tint="auto" :radius="12">
    <text>覆盖在图片上的说明文字</text>
  </ms-blur>

  <!-- iOS 26 原生液态玻璃 -->
  <ms-blur
    glass
    glass-style="regular"
    interactive
    :radius="16"
  >
    <text>液态玻璃悬浮胶囊</text>
  </ms-blur>
</template>
```

## 平台表现

| 平台 | 渲染表现 |
| --- | --- |
| **iOS 26+** | 开启 glass 渲染原生液态玻璃，支持实时折射与触摸光泽 |
| **iOS 15–25** | 开启 glass 自动降级为系统毛玻璃材质 |
| **Web / 微信小程序** | 使用背景模糊滤镜呈现真实毛玻璃效果 |
| **Android / HarmonyOS** | 自动降级为高可读半透明磨砂底与微描边，保流畅帧率 |

## 常用属性

| 属性 | 说明 |
| --- | --- |
| **blur / radius** | 模糊半径（默认 12px，Web/小程序）与容器圆角（px） |
| **tint / opacity** | 底色倾向 auto、light、dark 与自定义不透明度 |
| **glass / glass-style** | 开启 iOS 液态玻璃与通透档位 regular、clear |
| **interactive / tint-color** | 开启 iOS 26 触摸交互光泽与液态玻璃着色 |

## Mugsun UI 生态套件

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件 + 一键导入 154 页示例项目）
- 业务与交互：[业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) · [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) · [原生相机扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) · [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview)
- 可视化与内容：[跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) · [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) · [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) · [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) · [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
