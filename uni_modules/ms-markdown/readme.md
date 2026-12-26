# Mugsun UI 扩展：原生 Markdown 渲染（ms-markdown）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方 Markdown 渲染组件。基于原生组件直接渲染文档内容，不依赖 `<web-view>`，支持 **AI 流式输出光标**、代码块一键复制、图片大图预览、交互式任务列表及长文档快速模式。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **组件文档**：https://docs.mugsun.com/uniappx/components/markdown
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 核心特性

- **纯原生免 `<web-view>`**：直接融入页面滚动与明暗主题，零白屏闪烁，覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+。
- **适配 AI 对话场景**：开启 `streaming` 可在末尾显示流式输出光标，配合 `ms-ui` 内置的 `ms-chat` / `ms-thinking` 直接搭建 AI 对话流。
- **实用交互**：代码块自带语言标签与右上角复制按钮（`copy-code`），文档图片支持点击放大预览（`preview-image`），支持勾选任务项触发 `task-toggle`。
- **长文档优化**：超长静态文档在 App 端可开启 `fast-mode` 走原生 `<rich-text mode="native">` 渲染，大幅减少节点数。

---

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 `ms-ui`），在页面中直接使用：

```vue
<template>
  <ms-markdown
    :content="doc"
    :copy-code="true"
    :preview-image="true"
    @link-click="onLinkClick"
  />
</template>

<script setup lang="ts">
const doc = `# 发布说明

支持 **粗体**、*斜体*、行内 \`code\` 与 [链接](https://docs.mugsun.com/uniappx/)。

- [x] 五端亮暗主题适配
- [ ] 更多自定义扩展`

function onLinkClick(payload: Record<string, any>): void {
  console.log(payload['href'])
}
</script>
```

---

## 支持的语法

| 类别 | 语法 |
| --- | --- |
| 标题 | `#` 至 `###` |
| 列表与任务项 | `-`、`*`、`+`、`1.` 以及 `- [ ]` / `- [x]`（触发 `task-toggle`） |
| 引用与分割线 | `>` 与 `---` |
| 代码 | 围栏代码块（带语言标签与复制按钮）与行内代码 |
| 表格 | 管道分隔表格（宽表格支持横向滚动） |
| 图片 | `![alt](src)`（开启 `preview-image` 自动调用 `uni.previewImage`） |
| 行内样式 | 粗体、斜体、删除线与链接 |

> 当前暂不支持代码块语法高亮着色、LaTeX 数学公式、内嵌原始 HTML 与多层嵌套列表。

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
- 源码编辑器：[Mugsun UI 扩展：Markdown 源码编辑器 (`ms-editor`)](https://ext.dcloud.net.cn/plugin?name=ms-editor)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
