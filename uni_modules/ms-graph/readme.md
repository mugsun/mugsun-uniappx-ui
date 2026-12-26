# Mugsun UI 扩展：原生 Canvas 关系图（ms-graph）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方关系图与拓扑图组件。基于原生 2D `<canvas>` 独立实现，无第三方图库依赖，内置树状、力导向与分层 DAG 三种布局，支持拖拽平移、点击高亮关联边与高清图片导出。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **组件文档**：https://docs.mugsun.com/uniappx/components/graph
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 支持布局

| `layout` | 说明 | 适用场景 |
| --- | --- | --- |
| `tree` | 自上而下的树形层级布局 | 组织架构图、分类树、家谱 |
| `force` | 力导向自动排布 | 知识图谱、社交关系、依赖网络 |
| `dagre` | 分层有向无环图（DAG） | 审批流、任务编排、数据血缘 |

---

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 `ms-ui`），在页面中直接使用：

```vue
<template>
  <ms-graph
    layout="tree"
    :nodes="nodes"
    :edges="edges"
    :height="360"
    @node-click="onNodeClick"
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

function onNodeClick(payload: Record<string, any>): void {
  console.log('selected:', payload['id'])
}
</script>
```

---

## 交互与暴露方法

- 画布支持手指拖拽平移与按钮缩放；点击节点自动高亮关联边并派发 `node-click` 事件。
- 仅修改节点文案时原地重绘并保留当前视口平移位置；节点拓扑变化时自动重新布局。
- 组件实例暴露 `redraw()`、`fit()`、`selectNode(id)`、`clearSelection()` 与 `exportFile()` 方法。
- 覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+，自动适配亮暗主题。

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
- 跨端图表：[Mugsun UI 扩展：跨端图表组件 (`ms-chart`)](https://ext.dcloud.net.cn/plugin?name=ms-chart)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
