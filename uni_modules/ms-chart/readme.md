# Mugsun UI 扩展：跨端图表组件（ms-chart）

一套简洁数据配置画齐 **8 种常用图表**：五端默认采用内置 2D Canvas 引擎零依赖开箱即用，Web 端也可按需接入 Apache ECharts 6 支持完整原生配置，五端自动跟随亮暗与品牌色换肤。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/chart) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **8 种高频图表开箱即用**：折线、面积、柱状、饼图、环形、雷达、散点、漏斗，传数组即出图。
- **五端零依赖开箱 + Web 可选 ECharts 6**：App（含 HarmonyOS 6.0+）、微信小程序与 Web 默认均由原生 2D Canvas 直出，导入即跑无需 npm 安装；Web 进阶场景可一行开启 ECharts 6 全量 option 透传。
- **对比交互与自动换肤**：支持双系列对比、堆叠、图例显隐切换、点击提示与导出图片，切换暗色或品牌主色无需重配调色板。

## 快速上手

点击右上角 **「下载插件并导入HBuilder」**（自动安装依赖的 ms-ui），五端直接写标签即可渲染，无需安装额外依赖：

> **首次安装前置配置**：请在 `manifest.json` 的 `uni-app-x` 中开启 `"vapor": true`、`"styleIsolationVersion": "2"`、`"vapor-default-script-lang": "ts"`，并在 `App.uvue` 的 `<style lang="scss">` 顶部引入 `@import "./uni_modules/ms-ui/styles/index.scss";`（否则小程序端图标字体与暗黑主题不生效）。完整可运行 154 页演示可在 [ms-ui 插件页](https://ext.dcloud.net.cn/plugin?name=ms-ui) 点击 **「使用 HBuilder 导入示例项目」** 一键体验。

```vue
<template>
  <ms-chart
    type="line"
    :list="sales"
    :height="240"
    show-tip
    show-legend
  />
</template>

<script setup lang="ts">
const sales: Record<string, any>[] = [
  { label: '一月', value: 128 },
  { label: '二月', value: 142 },
  { label: '三月', value: 136 },
  { label: '四月', value: 168 },
]
</script>
```

## 常用配置与方法

| 配置 / 方法 | 说明 |
| --- | --- |
| **type** | 图表类型：line、area、bar、pie、ring、radar、scatter、funnel |
| **list / compare-list** | 主数据数组及可选双系列对比数据（折线/面积/柱状） |
| **height** | 画布高度（px） |
| **stack / show-legend / show-tip** | 堆叠展示、图例切换与点击数据提示 |
| **option** | 原生配置对象（默认内置仪表盘等解析，Web 启用 ECharts 后支持全量透传） |
| **@item-click** | 点击数据项时触发，返回选中项信息 |
| **实例方法** | redraw、select、clearSelection、exportFile、setOption、getChart |

### Web 端可选启用 Apache ECharts 6

如需在 Web 端使用完整 ECharts 交互与全量 option，安装 `echarts` 后在 `App.uvue` 启动处调用一次即可：

```ts
// #ifdef WEB
import { enableMsChartECharts } from
  '@/uni_modules/ms-chart/common/echarts-core'
enableMsChartECharts()
// #endif
```

## Mugsun UI 生态套件

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件 + 一键导入 154 页示例项目）
- 业务与交互：[业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) · [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) · [原生相机扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) · [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview)
- 可视化与内容：[跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) · [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) · [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) · [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) · [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
