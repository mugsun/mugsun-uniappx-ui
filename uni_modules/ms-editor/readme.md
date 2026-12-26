# Mugsun UI 扩展：Markdown 源码编辑器（ms-editor）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方 Markdown 源码编辑器，包含顶部格式化工具条、源码输入区与基于 `ms-markdown` 的实时预览区，全端统一体验并自动适配亮暗主题与软键盘交互。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **组件文档**：https://docs.mugsun.com/uniappx/components/editor
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 核心特性

- **开箱格式化工具条**：内置 `bold`、`italic`、`strike`、`code`、`h2`、`quote`、`list`、`link` 8 项常用命令，支持按需裁剪及追加 `'copy'`、插图按钮。
- **源码 + 实时预览**：下方实时联动 `ms-markdown` 渲染预览，可关闭预览仅保留编辑区，或开启 `read-only` 作为展示态。
- **完善控制方法**：支持光标位置精确插入（未聚焦时追加到末尾）、字数统计（`show-count`）、一键复制源码（`copyable`）以及主动收起键盘。
- **全端蒸汽兼容**：绕开 App 蒸汽模式暂未开放的 `createEditorContextAsync` 限制，在 Web、微信小程序、Android、iOS 与 HarmonyOS 五端稳定运行。

---

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（HBuilderX 会自动拉取依赖的 `ms-ui` 与 `ms-markdown`），在页面中直接使用：

```vue
<template>
  <ms-editor
    v-model="draft"
    :height="220"
    show-count
    copyable
    @command="onCommand"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const draft = ref('## 发布说明\n\n支持 **粗体** 与 *斜体* 实时预览。')

function onCommand(payload: Record<string, any>): void {
  console.log('toolbar command:', payload['name'])
}
</script>
```

---

## 常用属性与方法

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `v-model` | `string` | Markdown 源码内容 |
| `height` | `number` | 源码输入区高度（px，默认 `220`） |
| `toolbar` | `string[]` | 自定义工具条命令列表 |
| `show-preview` | `boolean` | 是否显示实时预览区（默认 `true`） |
| `read-only` / `show-count` / `copyable` | `boolean` | 只读模式、字数统计与复制源码按钮 |
| `on-choose-image` | `() => Promise<string>` | 自定义插图/上传钩子（未传时按需调用 `uni.chooseImage`） |
| `insertText(text)` / `getValue()` / `clear()` / `copy()` / `blur()` | 方法 | 编程式插入内容、取值、清空、复制与失焦收键盘 |

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
- 渲染引擎：[Mugsun UI 扩展：原生 Markdown 渲染 (`ms-markdown`)](https://ext.dcloud.net.cn/plugin?name=ms-markdown)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
