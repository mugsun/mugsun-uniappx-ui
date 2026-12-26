# Mugsun UI 扩展：业务合规与场景套件（ms-kits）

专为国内 App 上架合规与高频交易场景打造，提供 **6 个开箱组件**与手机号、身份证、车牌国标校验工具；独立拆包按需引入，不给核心 UI 库增加任何敏感权限。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [在线文档](https://docs.mugsun.com/uniappx/) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 包含组件（6 个）

| 组件 | 核心能力 |
| --- | --- |
| **ms-privacy-modal** | App 与微信小程序隐私弹窗：协议改版自动重弹、微信隐私授权桥接、返回键防绕过 |
| **ms-permission-banner** | Android 权限用途顶部浮层：HX 5.39+ 自动监听系统权限申请，内置 14 项中英说明 |
| **ms-china-input** | 大陆手机号、18 位身份证、燃油及新能源车牌输入：自动分段、脱敏、国标校验与表单联动 |
| **ms-pay-sheet** | 底部收银台面板：金额展示、多渠道切换与可选 6 位密文支付密码键盘 |
| **ms-auth-bar** | 登录合规栏：内置协议勾选校验闭环，微信小程序透传原生手机号授权按钮 |
| **ms-share-sheet** | 分享与原生 Canvas 海报面板：支持微信转发、PNG 预览、保存相册与复制链接 |

## 快速上手

点击右上角 **「下载插件并导入HBuilder」**（自动安装依赖的 ms-ui，需 HBuilderX ≥ 5.38，Android 自动权限监听需 ≥ 5.39），模板直接写标签即可：

> **首次安装前置配置**：请在 `manifest.json` 的 `uni-app-x` 中开启 `"vapor": true`、`"styleIsolationVersion": "2"`、`"vapor-default-script-lang": "ts"`，并在 `App.uvue` 的 `<style lang="scss">` 顶部引入 `@import "./uni_modules/ms-ui/styles/index.scss";`（否则小程序端图标字体与暗黑主题不生效）。完整可运行 154 页演示可在 [ms-ui 插件页](https://ext.dcloud.net.cn/plugin?name=ms-ui) 点击 **「使用 HBuilder 导入示例项目」** 一键体验。

```vue
<template>
  <ms-privacy-modal
    v-model="show"
    version="1.0.0"
    @agree="grantMsConsent"
  />
  <ms-china-input
    v-model="phone"
    mode="phone"
    label="手机号"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import {
  grantMsConsent,
} from '@/uni_modules/ms-ui'

const show = ref(true)
const phone = ref('')
</script>
```

内置国内证件、手机号与车牌格式化及校验函数，可直接按需导入：

```ts
import {
  cleanChinaPhone,
  formatChinaPhone,
  validateChinaPhone,
  formatChinaIdCard,
  validateChinaIdCard,
  validateChinaPlate,
  getDefaultPermissionGuide,
} from '@/uni_modules/ms-kits'
```

## 平台与权限

- 覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+，自动适配亮暗主题与中英双语。
- 默认零敏感权限，仅当用户在分享面板主动点击保存相册或复制链接时按需调用系统能力。

## Mugsun UI 生态套件

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件 + 一键导入 154 页示例项目）
- 业务与交互：[业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) · [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) · [原生相机扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) · [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview)
- 可视化与内容：[跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) · [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) · [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) · [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) · [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
