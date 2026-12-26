# ms-markdown

ms-ui 的可选插件，把 Markdown 文本渲染成原生组件。它不用 webview，也没有第三方依赖。

## 安装

把 `ms-markdown` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-markdown :value="doc" @link="onLink" />
</template>

<script setup lang="ts">
const doc = '# 标题\n\n一段**加粗**的文字，和一个[链接](https://docs.mugsun.com/)。'

function onLink(payload: Record<string, any>): void {
  console.log(payload['href'])
}
</script>
```

点击链接时组件只触发 `link` 事件，跳转由你自己处理。

## 支持的语法

| 类别 | 语法 |
| --- | --- |
| 标题 | `#` 到 `###` |
| 列表 | `-`、`*`、`+` 和 `1.` |
| 引用和分割线 | `>` 和 `---` |
| 代码 | 围栏代码块和行内代码 |
| 表格 | 用竖线分隔的表格 |
| 行内样式 | 粗体、斜体、删除线和链接 |

目前不支持：

- 代码块的语法高亮
- 数学公式
- 内嵌 HTML
- 图片预览
- 嵌套列表

## 文档

全部属性和事件见 [components/ms-markdown/LLM.md](./components/ms-markdown/LLM.md)。

带演示的文档在 [docs.mugsun.com/uniappx/components/markdown](https://docs.mugsun.com/uniappx/components/markdown)。
