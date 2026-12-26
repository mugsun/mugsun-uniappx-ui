# Mugsun UI 扩展：原生 Canvas 关系图（ms-graph）

零第三方图库依赖的原生 2D Canvas 关系图与拓扑图组件：内置**树状、力导向与分层 DAG** 三种自动布局，支持拖拽平移、点击高亮关联边与高清图片导出，五端自动适配亮暗主题。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/graph) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **零依赖原生绘制**：纯 2D Canvas 独立实现，无重型第三方图库包体负担，流畅覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+。
- **丝滑视口交互**：支持手指拖拽平移、按钮缩放与点击节点高亮关联边；仅修改节点文案时原地重绘不丢视口位置。
- **完备编程接口**：组件实例暴露 redraw、fit、selectNode、clearSelection 与 exportFile 方法，方便集成导出与定位。

## 支持布局

| 布局 | 适用场景 |
| --- | --- |
| **tree** | 自上而下树形层级：组织架构图、分类树、家谱 |
| **force** | 力导向自动排布：知识图谱、社交关系、依赖网络 |
| **dagre** | 分层有向无环图：审批流、任务编排、数据血缘 |

## 快速上手

点击右上角 **「下载插件并导入HBuilder」**（自动安装依赖的 ms-ui），页面直接使用：

> **首次安装前置配置**：请在 `manifest.json` 的 `uni-app-x` 中开启 `"vapor": true`、`"styleIsolationVersion": "2"`、`"vapor-default-script-lang": "ts"`，并在 `App.uvue` 的 `<style lang="scss">` 顶部引入 `@import "./uni_modules/ms-ui/styles/index.scss";`（否则小程序端图标字体与暗黑主题不生效）。完整可运行 154 页演示可在 [ms-ui 插件页](https://ext.dcloud.net.cn/plugin?name=ms-ui) 点击 **「使用 HBuilder 导入示例项目」** 一键体验。

```vue
<template>
  <ms-graph
    layout="tree"
    :nodes="nodes"
    :edges="edges"
    :height="340"
    @node-click="onNode"
  />
</template>

<script setup lang="ts">
const nodes: Record<string, any>[] = [
  { id: 'ceo', label: '总经理' },
  { id: 'dev', label: '研发部' },
  { id: 'ops', label: '运营部' },
]
const edges: Record<string, any>[] = [
  { source: 'ceo', target: 'dev' },
  { source: 'ceo', target: 'ops' },
]

function onNode(e: Record<string, any>): void {
  console.log(e['id'])
}
</script>
```

## Mugsun UI 生态套件

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件 + 一键导入 154 页示例项目）
- 业务与交互：[业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) · [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) · [原生相机扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) · [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview)
- 可视化与内容：[跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) · [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) · [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) · [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) · [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
