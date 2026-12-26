# ms-editor

`ms-ui` 的可选 Markdown 源码编辑器：顶部是插入标记的工具条，中间是源码输入区，下方提供实时预览。

## 安装

将 `ms-editor`、`ms-markdown` 和 `ms-ui` 三个目录一起放进工程的 `uni_modules/`（实时预览依赖 `ms-markdown`）。

## 使用

```vue
<template>
  <ms-editor v-model="draft" :height="220" />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const draft = ref('')
</script>
```

工具条默认包含 8 个常用命令，可通过 `toolbar` 按需裁剪（也支持加入 `'copy'`）：

```text
bold  italic  strike  code  h2  quote  list  link
```

- 设置 `read-only` 会隐藏工具条；将 `show-preview` 设为 `false` 可仅保留源码输入区；`show-count` 与 `copyable` 控制字数统计与一键复制源码。
- 组件暴露 `insertText(text)`（在当前光标处插入，未聚焦时追加至末尾）、`getValue()`、`clear()`、`copy()` 与 `blur()` 方法。

## 为什么编辑的是源码

所见即所得编辑依赖 `uni.createEditorContextAsync`，该接口在 Android 与 iOS 蒸汽模式下暂未开放，因此组件采用 Markdown 源码编辑加实时预览的跨端方案。

## 文档

全部属性、事件和方法见 [components/ms-editor/LLM.md](./components/ms-editor/LLM.md)。

带演示的文档见 [docs.mugsun.com/uniappx/components/editor](https://docs.mugsun.com/uniappx/components/editor)。
