# Mugsun UI 扩展：安全网页容器（ms-webview）

默认拒绝未知域名的安全网页容器：内置定高嵌入、导航工具条与加载异常状态页，从组件层拦截非法协议与恶意跳转，覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+ 五端。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://mugsun.com/uniappx/components/webview) · [在线演示](https://mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **默认拒绝主机白名单**：未配置 allow-hosts 时拒绝加载任何外链，仅放行 http 与 https，自动拦截 javascript、file、data 及带认证信息的异常地址。
- **开箱导航与状态页**：自带后退、前进、刷新、复制链接工具条以及加载、拦截、失败状态页（App 端另支持进度条配色及 evalJS 等实例方法）。
- **多端差异自动抹平**：Web 端内置加载超时保护防止禁止嵌入导致无限白屏；微信小程序全屏模式下自动隐藏会被遮挡的工具条。

## 快速上手

点击右上角 **「下载插件并导入HBuilder」**（自动安装依赖的 ms-ui），页面直接使用：

> **首次安装前置配置**：请在 `manifest.json` 的 `uni-app-x` 中开启 `"vapor": true`、`"styleIsolationVersion": "2"`、`"vapor-default-script-lang": "ts"`，并在 `App.uvue` 的 `<style lang="scss">` 顶部引入 `@import "./uni_modules/ms-ui/styles/index.scss";`（否则小程序端图标字体与暗黑主题不生效）。完整可运行 154 页演示可在 [ms-ui 插件页](https://ext.dcloud.net.cn/plugin?name=ms-ui) 点击 **「使用 HBuilder 导入示例项目」** 一键体验。

```vue
<template>
  <ms-webview
    src="https://mugsun.com/uniappx/"
    :allow-hosts="hosts"
    :height="320"
    @blocked="onBlock"
  />
</template>

<script setup lang="ts">
const hosts: string[] = [
  'mugsun.com',
  '.mugsun.com',
]

function onBlock(e: Record<string, any>): void {
  console.log('已拦截:', e['url'])
}
</script>
```

## 白名单与平台说明

- **白名单写法**：精确域名（如 mugsun.com）匹配单主机，前缀点号（如 .mugsun.com）匹配主域及全部子域；完全受控场景可开启 allow-any-host 跳过组件层校验。
- App 和 Web 如需加载可信的包内页面，可写 `<ms-webview src="/static/help/index.v1.html" :allow-local-static="true" />`。`allowLocalStatic` 默认关闭，微信小程序不支持。只接受 `/static/` 下以 `.html` 结尾的原始路径，目录和文件名各段限英数字、下划线和短横线，文件名允许单点分段。路径不能含空白、查询参数、片段或百分号编码。撤销授权后组件卸载本地页面，拦截时依次发送 `blocked` 和 `error`。外链仍按主机白名单校验。

| 平台 | 表现说明 |
| --- | --- |
| **App 三端** | 完整工具条与进度条，暴露 back、forward、reload、stop、evalJS、copyUrl |
| **Web 端** | 内置 load-timeout（默认 12 秒），工具条保留刷新与复制链接 |
| **微信小程序** | 原生全屏承载，自动隐藏工具条（需在微信后台配置业务域名） |

## Mugsun UI 生态套件

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件 + 一键导入 154 页示例项目）
- 业务与交互：[业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) · [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) · [原生相机扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) · [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview)
- 可视化与内容：[跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) · [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) · [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) · [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) · [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
