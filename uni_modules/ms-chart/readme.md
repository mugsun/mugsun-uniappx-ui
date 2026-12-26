# ms-chart

`ms-ui` 的可选图表组件，提供简明的 `:type` / `:list` 语法绘制 8 种常用图表，Web 端基于按需裁剪的 Apache ECharts 6 支持完整 `:option` 透传，App 与微信小程序使用原生 2D `<canvas>` 绘制，全端自动同步亮暗主题与品牌色。

## 安装

将 `ms-chart` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。若需编译到 Web 端，请在项目根目录安装 `echarts`：

```bash
npm i echarts
```

## 使用

```vue
<template>
  <ms-chart type="line" :list="sales" :height="260" show-tip />
</template>

<script setup lang="ts">
const sales: Record<string, any>[] = [
  { label: '一月', value: 128 },
  { label: '二月', value: 142 },
  { label: '三月', value: 136 },
]
</script>
```

内置 8 种简明图表类型（`type`）：

```text
line  area  bar  pie  ring  radar  scatter  funnel
```

- 折线、面积和柱状图可通过 `compare-list` 传入第二组对比数据，搭配 `stack` 可开启堆叠模式，搭配 `show-legend` 可交互切换系列显隐。
- 点击数据点会触发 `item-click` 事件；组件暴露 `redraw()`、`select(index)`、`clearSelection()`、`exportFile()` 方法。
- Web 端额外支持传入原生 ECharts `:option` 配置以及 `setOption()`、`getChart()` 方法。

## 文档

全部属性、事件和方法见 [components/ms-chart/LLM.md](./components/ms-chart/LLM.md)。

带演示的文档见 [docs.mugsun.com/uniappx/components/chart](https://docs.mugsun.com/uniappx/components/chart)。
