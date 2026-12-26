# Mugsun UI 扩展：原生 Markdown 渲染（ms-markdown）

免 web-view 纯原生渲染 Markdown，无缝融入页面滚动与亮暗主题，零白屏闪烁；自带 **AI 流式输出光标**、代码块一键复制、图片大图预览与长文档加速模式。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/markdown) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **纯原生零白屏**：直接渲染为原生节点，稳定覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+。
- **专为 AI 对话打磨**：开启 streaming 即可呈现末尾流式光标，搭配 ms-ui 内置对话与思考态组件，轻松搭出 AI 问答流。
- **开箱实用交互**：代码块带语言标签与右上角复制，图片支持点击大图预览，任务列表支持勾选触发回调。
- **长文档加速**：App 端超长静态文档可开启 fast-mode 走原生富文本模式，显著减少节点开销。

## 快速上手

点击右上角 **「下载插件并导入HBuilder」**（自动安装依赖的 ms-ui），页面直接使用：

> **首次安装前置配置**：请在 `manifest.json` 的 `uni-app-x` 中开启 `"vapor": true`、`"styleIsolationVersion": "2"`、`"vapor-default-script-lang": "ts"`，并在 `App.uvue` 的 `<style lang="scss">` 顶部引入 `@import "./uni_modules/ms-ui/styles/index.scss";`（否则小程序端图标字体与暗黑主题不生效）。完整可运行 154 页演示可在 [ms-ui 插件页](https://ext.dcloud.net.cn/plugin?name=ms-ui) 点击 **「使用 HBuilder 导入示例项目」** 一键体验。

```vue
<template>
  <ms-markdown
    :value="doc"
    copy-code
    preview-image
    @link="onLink"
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

## Mugsun UI 生态套件

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件 + 一键导入 154 页示例项目）
- 业务与交互：[业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) · [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) · [原生相机扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) · [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview)
- 可视化与内容：[跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) · [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) · [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) · [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) · [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
