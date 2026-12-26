# ms-markdown

`ms-ui` 的可选 Markdown 原生渲染组件，不依赖 `<web-view>` 和第三方解析库，支持代码块一键复制、流式输出光标、图片点击预览及 App 端长文档加速通道。

## 安装

将 `ms-markdown` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-markdown :value="doc" preview-image @link="onLink" />
</template>

<script setup lang="ts">
const doc = '# 标题\n\n一段**加粗**的文字，和一个[链接](https://docs.mugsun.com/)。'

function onLink(payload: Record<string, any>): void {
  console.log(payload['href'])
}
</script>
```

- 点击链接时组件触发 `link` 事件，跳转逻辑由业务方自行决定。
- 开启 `streaming` 可在末尾显示流式输出光标，适合 AI 对话场景；开启 `copy-code`（默认开启）会在代码块右上角显示复制按钮；超长静态文档在 App 端可开启 `fast-mode` 走原生 `<rich-text mode="native">` 渲染。

## 支持的语法

| 类别 | 语法 |
| --- | --- |
| 标题 | `#` 到 `###` |
| 列表与任务项 | `-`、`*`、`+`、`1.` 以及 `- [ ]` / `- [x]`（触发 `task-toggle`） |
| 引用和分割线 | `>` 与 `---` |
| 代码 | 围栏代码块（支持语言标签与复制）与行内代码 |
| 表格 | 管道分隔表格（支持横向滚动） |
| 图片 | `![alt](src)`（开启 `preview-image` 可调用 `uni.previewImage` 大图预览） |
| 行内样式 | 粗体、斜体、删除线和链接 |

暂不支持：代码块语法着色、数学公式、内嵌 HTML、多层嵌套列表。

## 文档

全部属性和事件见 [components/ms-markdown/LLM.md](./components/ms-markdown/LLM.md)。

带演示的文档见 [docs.mugsun.com/uniappx/components/markdown](https://docs.mugsun.com/uniappx/components/markdown)。
