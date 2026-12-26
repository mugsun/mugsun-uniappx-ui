# Mugsun UI 扩展：安全网页容器（ms-webview）

默认拒绝未知域名的安全网页容器：内置定高嵌入、导航工具条与加载异常状态页，从组件层拦截非法协议与恶意跳转，覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+ 五端。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?style=flat&logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/webview) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **默认拒绝主机白名单**：未配置 allow-hosts 时拒绝加载任何外链，仅放行 http 与 https，自动拦截 javascript、file、data 及带认证信息的异常地址。
- **开箱导航与状态页**：自带后退、前进、刷新、复制链接工具条以及加载、拦截、失败状态页（App 端另支持进度条配色及 evalJS 等实例方法）。
- **多端差异自动抹平**：Web 端内置加载超时保护防止禁止嵌入导致无限白屏；微信小程序全屏模式下自动隐藏会被遮挡的工具条。

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 ms-ui），页面直接使用：

```vue
<template>
  <ms-webview
    src="https://docs.mugsun.com/uniappx/"
    :allow-hosts="hosts"
    :height="320"
    @blocked="onBlock"
  />
</template>

<script setup lang="ts">
const hosts: string[] = [
  'docs.mugsun.com',
  '.mugsun.com',
]

function onBlock(e: Record<string, any>): void {
  console.log('已拦截:', e['url'])
}
</script>
```

## 白名单与平台说明

- **白名单写法**：精确域名（如 docs.mugsun.com）匹配单主机，前缀点号（如 .mugsun.com）匹配主域及全部子域；完全受控场景可开启 allow-any-host 跳过组件层校验。

| 平台 | 表现说明 |
| --- | --- |
| **App 三端** | 完整工具条与进度条，暴露 back、forward、reload、stop、evalJS、copyUrl |
| **Web 端** | 内置 load-timeout（默认 12 秒），工具条保留刷新与复制链接 |
| **微信小程序** | 原生全屏承载，自动隐藏工具条（需在微信后台配置业务域名） |

## 相关扩展

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件，全量 MIT 开源）
- 隐私合规弹窗：[业务合规与场景套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
