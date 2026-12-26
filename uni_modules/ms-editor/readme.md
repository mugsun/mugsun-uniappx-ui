# ms-editor

ms-ui 的可选插件，一个 Markdown 源码编辑器。上面是插入标记的工具条，中间是源码输入区，下面是实时预览。

## 安装

把 `ms-editor`、`ms-markdown` 和 `ms-ui` 三个目录都放进工程的 `uni_modules/`。

预览用的是 `ms-markdown`，所以它也要装。

## 使用

```vue
<template>
  <ms-editor v-model="draft" :height="220" />
</template>

<script setup lang="ts">
const draft = ref('')
</script>
```

工具条默认有八个按钮，可以用 `toolbar` 属性减少：

```text
bold  italic  strike  code  h2  quote  list  link
```

加上 `read-only` 后工具条会隐藏。把 `show-preview` 设为 `false` 可以只留源码区。

组件提供 `insertText(text)` 方法，在光标处插入文本。输入区还没有获得过焦点时，文本插在末尾。

## 为什么编辑的是源码

所见即所得的编辑需要 `uni.createEditorContextAsync`。

这个接口在 Android 和 iOS 的蒸汽模式下还不支持，所以组件改为编辑 Markdown 源码。

## 文档

全部属性、事件和方法见 [components/ms-editor/LLM.md](./components/ms-editor/LLM.md)。

带演示的文档在 [docs.mugsun.com/uniappx/components/editor](https://docs.mugsun.com/uniappx/components/editor)。
