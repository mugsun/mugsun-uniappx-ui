# Mugsun UI 扩展：跨端图表组件（ms-chart）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方图表扩展组件。提供简洁的 `:type` / `:list` 语法绘制 **8 种常用图表**：App 与微信小程序采用原生 2D `<canvas>` 绘制（零第三方包体积负担），Web 端基于 Apache ECharts 6 支持完整 `:option` 透传，全端自动适配亮暗主题与品牌色。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **组件文档**：https://docs.mugsun.com/uniappx/components/chart
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 核心特性

- **8 种开箱图表**：`line`（折线）、`area`（面积）、`bar`（柱状）、`pie`（饼图）、`ring`（环形）、`radar`（雷达）、`scatter`（散点）、`funnel`（漏斗）。
- **对比与交互**：折线、面积与柱状图支持 `compare-list` 双系列对比、`stack` 堆叠模式、`show-legend` 图例显隐切换、`show-tip` 数据提示与 `item-click` 点击选中。
- **双引擎跨端**：App（Android / iOS / HarmonyOS）与微信小程序使用轻量原生 2D `<canvas>` 渲染；Web 端直接接入 ECharts 6，支持任意原生 `:option` 配置。
- **亮暗自动换肤**：自动读取 Mugsun UI 主题变量，切换暗色或品牌色时无需重配调色板。

---

## 快速上手

### 1. 导入插件

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 `ms-ui`）。若需编译到 **Web 端**，在项目根目录执行：

```bash
npm i echarts
```

### 2. 在页面中使用

```vue
<template>
  <ms-chart type="line" :list="sales" :height="260" show-tip show-legend />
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

---

## 常用属性与方法

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `type` | `string` | 图表类型：`line` / `area` / `bar` / `pie` / `ring` / `radar` / `scatter` / `funnel` |
| `list` | `Record<string, any>[]` | 主数据数组（含 `label`、`value` 等字段） |
| `compare-list` | `Record<string, any>[]` | 可选第二组对比数据（折线/面积/柱状） |
| `height` | `number` | 画布高度（px） |
| `stack` / `show-legend` / `show-tip` | `boolean` | 堆叠、图例交互切换与点击提示 |
| `option` | `Record<string, any>` | Web 端透传原生 ECharts 6 配置 |
| `@item-click` | 事件 | 点击数据项时触发 |
| `redraw()` / `select(index)` / `clearSelection()` / `exportFile()` | 方法 | 重绘、选中、清除选中与导出图片（Web 端另暴露 `setOption()`、`getChart()`） |

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
- 关系图画布：[Mugsun UI 扩展：原生 Canvas 关系图 (`ms-graph`)](https://ext.dcloud.net.cn/plugin?name=ms-graph)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
