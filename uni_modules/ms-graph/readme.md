# ms-graph

ms-ui 的可选插件，用原生 canvas 画关系图。有树、力导向和分层三种布局，不依赖第三方图库。

## 安装

把 `ms-graph` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-graph layout="tree" :nodes="nodes" :edges="edges" :height="360" />
</template>

<script setup lang="ts">
const nodes: Record<string, any>[] = [
  { id: 'ceo', label: '总经理' },
  { id: 'dev', label: '研发部' },
  { id: 'ops', label: '运营部' }
]

const edges: Record<string, any>[] = [
  { source: 'ceo', target: 'dev' },
  { source: 'ceo', target: 'ops' }
]
</script>
```

| `layout` | 布局 |
| --- | --- |
| `tree` | 树，自上而下 |
| `force` | 力导向 |
| `dagre` | 分层的有向无环图 |

画布可以拖动平移。点击节点会触发 `node-click` 事件。

节点或连线变了会重新布局；只改节点文字时原地重画，拖动后的位置保留。

组件提供 `redraw()` 和 `fit()` 两个方法，分别用来重画和让图适配画布。

## 文档

全部属性、事件和方法见 [components/ms-graph/LLM.md](./components/ms-graph/LLM.md)。

带演示的文档在 [docs.mugsun.com/uniappx/components/graph](https://docs.mugsun.com/uniappx/components/graph)。
