# ms-graph

`ms-ui` 的可选关系图组件，基于原生 2D `<canvas>` 绘制，内置树形、力导向和分层三种布局，无第三方图库依赖。

## 安装

将 `ms-graph` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-graph layout="tree" :nodes="nodes" :edges="edges" :height="360" />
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
</script>
```

| `layout` | 布局说明 |
| --- | --- |
| `tree` | 自上而下的树形布局 |
| `force` | 力导向布局 |
| `dagre` | 分层有向无环图布局 |

画布支持拖动平移，点击节点会高亮关联边并触发 `node-click` 事件。节点结构或连线变化时会重新布局；仅更新节点文本时原地重绘，保留当前平移位置。

组件暴露 `redraw()`、`fit()`、`selectNode(id)`、`clearSelection()` 和 `exportFile()` 方法。

## 文档

全部属性、事件和方法见 [components/ms-graph/LLM.md](./components/ms-graph/LLM.md)。

带演示的文档见 [docs.mugsun.com/uniappx/components/graph](https://docs.mugsun.com/uniappx/components/graph)。
