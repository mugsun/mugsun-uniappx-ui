# ms-chart

ms-ui 的可选图表插件，内置按需裁剪的 Apache ECharts 6 引擎：支持标准 `:option` 透传，也向下兼容零配置简明语法，全端自动同步亮暗主题与品牌色。

## 安装

把 `ms-chart` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`，并在项目根目录安装 `echarts`（`npm i echarts`）。

## 使用

```vue
<template>
  <ms-chart type="line" :list="sales" :height="260" show-tip />
</template>

<script setup lang="ts">
const sales: Record<string, any>[] = [
  { label: '一月', value: 128 },
  { label: '二月', value: 142 },
  { label: '三月', value: 136 }
]
</script>
```

`type` 有八种取值：

```text
line  area  bar  pie  ring  radar  scatter  funnel
```

折线、面积和柱状图可以用 `compareList` 传入第二组数据，加上 `stack` 后柱状和面积会堆叠显示。

点击数据点会触发 `item-click` 事件，也支持直接传入 `:option="echartsOption"` 使用完整 ECharts 配置（仪表盘、双轴混合、自定义渐变等），并暴露 `setOption()` / `getChart()` / `redraw()` / `exportFile()` 方法。

## 文档

全部属性、事件和方法见 [components/ms-chart/LLM.md](./components/ms-chart/LLM.md)。

带演示的文档在 [docs.mugsun.com/uniappx/components/chart](https://docs.mugsun.com/uniappx/components/chart)。
