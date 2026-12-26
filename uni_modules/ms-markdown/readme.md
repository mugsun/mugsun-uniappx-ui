# Mugsun UI 扩展：原生 Markdown 渲染（ms-markdown）

免 web-view 纯原生渲染 Markdown，无缝融入页面滚动与亮暗主题，零白屏闪烁；自带 **AI 流式输出光标**、代码块一键复制、图片大图预览与长文档加速模式。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?style=flat&logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/markdown) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **纯原生零白屏**：直接渲染为原生节点，稳定覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+。
- **专为 AI 对话打磨**：开启 streaming 即可呈现末尾流式光标，搭配 ms-ui 内置对话与思考态组件，轻松搭出 AI 问答流。
- **开箱实用交互**：代码块带语言标签与右上角复制，图片支持点击大图预览，任务列表支持勾选触发回调。
- **长文档加速**：App 端超长静态文档可开启 fast-mode 走原生富文本模式，显著减少节点开销。

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 ms-ui），页面直接使用：

```vue
<template>
  <ms-markdown
    :content="doc"
    copy-code
    preview-image
    @link-click="onLink"
  />
</template>

<script setup lang="ts">
const doc = [
  '# 发布说明',
  '支持 **粗体**、*斜体* 与代码复制。',
  '- [x] 五端亮暗主题适配',
  '- [ ] 按需扩展更多能力',
].join('\n\n')

function onLink(e: Record<string, any>): void {
  console.log(e['href'])
}
</script>
```

## 支持语法一览

| 类别 | 支持范围 |
| --- | --- |
| **标题与行内样式** | 一至三级标题，粗体、斜体、删除线、行内代码与链接 |
| **列表与任务项** | 无序与有序列表，可勾选任务项（触发 task-toggle） |
| **代码块与表格** | 围栏代码块（带语言标签与复制按钮）、宽表格横向滚动 |
| **引用与图片** | 引用块、分割线与图片点击放大预览 |

暂不支持代码语法着色、LaTeX 公式、内嵌原始 HTML 与多层嵌套列表。

## 相关扩展

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件，全量 MIT 开源）
- 配套编辑器：[Markdown 源码编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
