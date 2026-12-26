# Mugsun UI 扩展：Markdown 源码编辑器（ms-editor）

一体化跨端 Markdown 源码编辑器：顶部格式化工具条、源码输入区与实时预览区开箱即用，自动适配亮暗主题与软键盘交互，覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+ 五端。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?style=flat&logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/editor) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **开箱格式化工具条**：内置粗体、斜体、删除线、代码、标题、引用、列表、链接 8 项常用命令，支持按需裁剪及追加复制、插图按钮。
- **源码与预览实时联动**：内置联动 ms-markdown 实时预览；也可关闭预览仅留轻量编辑区，或开启只读模式直接展示。
- **完善控制能力**：支持光标处精准插入（未聚焦自动追加）、字数统计、一键复制源码、自定义图片上传回调与主动收起键盘。

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动拉取依赖的 ms-ui 与 ms-markdown），页面直接使用：

```vue
<template>
  <ms-editor
    v-model="draft"
    :height="220"
    show-count
    copyable
    @command="onCmd"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const draft = ref('## 笔记\n\n支持 **粗体**')

function onCmd(e: Record<string, any>): void {
  console.log(e['name'])
}
</script>
```

## 常用配置与方法

| 配置 / 方法 | 说明 |
| --- | --- |
| **v-model / height** | 绑定 Markdown 源码与输入区高度（默认 220px） |
| **toolbar** | 自定义工具条命令列表，按需增减操作按钮 |
| **show-preview / read-only** | 开关实时预览区（默认开启）或切换只读态 |
| **show-count / copyable** | 显示字数统计与一键复制源码按钮 |
| **on-choose-image** | 自定义插图上传钩子，未传时默认调用系统选图 |
| **实例方法** | insertText、getValue、clear、copy、blur |

## 相关扩展

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件，全量 MIT 开源）
- 渲染引擎：[原生 Markdown 渲染 (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
