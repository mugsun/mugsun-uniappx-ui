# Mugsun UI 扩展：Markdown 源码编辑器（ms-editor）

一体化跨端 Markdown 源码编辑器：顶部格式化工具条、源码输入区与实时预览区开箱即用，自动适配亮暗主题与软键盘交互，覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+ 五端。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/editor) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **开箱格式化工具条**：内置粗体、斜体、删除线、代码、标题、引用、列表、链接 8 项常用命令，支持按需裁剪及追加复制、插图按钮。
- **源码与预览实时联动**：内置联动 ms-markdown 实时预览；也可关闭预览仅留轻量编辑区，或开启只读模式直接展示。
- **完善控制能力**：支持光标处精准插入（未聚焦自动追加）、字数统计、一键复制源码、自定义图片上传回调与主动收起键盘。

## 快速上手

点击右上角 **「下载插件并导入HBuilder」**（自动拉取依赖的 ms-ui 与 ms-markdown），页面直接使用：

> **首次安装前置配置**：请在 `manifest.json` 的 `uni-app-x` 中开启 `"vapor": true`、`"styleIsolationVersion": "2"`、`"vapor-default-script-lang": "ts"`，并在 `App.uvue` 的 `<style lang="scss">` 顶部引入 `@import "./uni_modules/ms-ui/styles/index.scss";`（否则小程序端图标字体与暗黑主题不生效）。完整可运行 154 页演示可在 [ms-ui 插件页](https://ext.dcloud.net.cn/plugin?name=ms-ui) 点击 **「使用 HBuilder 导入示例项目」** 一键体验。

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

## Mugsun UI 生态套件

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件 + 一键导入 154 页示例项目）
- 业务与交互：[业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) · [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) · [原生相机扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) · [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview)
- 可视化与内容：[跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) · [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) · [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) · [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) · [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
