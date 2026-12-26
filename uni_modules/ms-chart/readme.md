# Mugsun UI 扩展：跨端图表组件（ms-chart）

一套简洁数据配置画齐 **8 种常用图表**：App 与微信小程序采用原生 2D Canvas 零三方包体积负担，Web 端直连 Apache ECharts 6 支持完整原生配置，五端自动跟随亮暗与品牌色换肤。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?style=flat&logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/chart) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **8 种高频图表开箱即用**：折线、面积、柱状、饼图、环形、雷达、散点、漏斗，传数组即出图。
- **双引擎兼顾包体与扩展性**：App（含 HarmonyOS 6.0+）与小程序原生绘制零额外依赖；Web 端支持原生 ECharts 6 全量 option 透传。
- **对比交互与自动换肤**：支持双系列对比、堆叠、图例显隐切换、点击提示与导出图片，切换暗色或品牌主色无需重配调色板。

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 ms-ui）；仅编译到 **Web 端** 时需在项目根目录执行 `npm i echarts`。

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
| **option** | Web 端透传原生 Apache ECharts 6 配置对象 |
| **@item-click** | 点击数据项时触发，返回选中项信息 |
| **实例方法** | redraw、select、clearSelection、exportFile（Web 另含 setOption、getChart） |

## 相关扩展

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件，全量 MIT 开源）
- 拓扑与关系图：[原生 Canvas 关系图 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
