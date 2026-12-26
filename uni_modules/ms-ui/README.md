# Mugsun UI（ms-ui）

面向 **uni-app x 蒸汽模式** 的跨端 UI 组件库，基于标准 TypeScript（`<script setup lang="ts">`）与样式隔离 2.0 编写，内置 **137 个核心组件**，覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+ 五端，MIT 开源免费。

> **在线文档**：https://docs.mugsun.com/uniappx/
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 核心特点

- **原生蒸汽架构**：全部组件按 uni-app x 蒸汽模式与样式隔离 2.0 规范原生编写，非旧版 H5 样式表搬运，源码直接跑通五端。
- **核心库零敏感权限**：`ms-ui` 核心包不夹带相机、支付、分享、网页容器等敏感模块，方便应用商店与小程序顺畅过审；重型与业务合规能力拆为官方扩展包按需导入。
- **开箱即用的视觉与主题**：内置亮/暗双色主题、4 套品牌色预设（`default` / `obsidian` / `wechat` / `indigo`）、大字号模式（`.ms-scale-lg`）与中英双语，支持低端机动态性能降级。
- **隐私合规友好**：提供 `setupMsUI({ consentGranted: false })` 与 `grantMsConsent()` 网关，支持在用户同意隐私政策前阻断系统主题与设备信息读取。
- **离线图标与完整类型**：内置 Remix Icon 4.6.0（Apache-2.0）离线字体子集（388 个图标名，不依赖外部 CDN），随包提供 TypeScript 类型声明与 `web-types.json` 代码提示。

---

## 平台与环境要求

需要 **HBuilderX 5.38 或更高版本**，推荐 **5.39+**（支持 `caret-color`、滚轮 `indicator-class`、iOS 26 原生液态玻璃等最新蒸汽特性）。

| 平台 | 最低要求 | 渲染说明 |
| --- | --- | --- |
| Web | 现代桌面 / 移动浏览器 | VDOM 渲染，自动加载 `woff2` 字体 |
| 微信小程序 | 支持 uni-app x 的基础库 | VDOM 渲染，样式表内嵌 `@font-face` |
| Android | Android 6.0+ | 蒸汽模式原生渲染，加载本地 `ttf` 字体 |
| iOS | iOS 15.0+ | 蒸汽模式原生渲染，加载本地 `ttf` 字体 |
| HarmonyOS | HarmonyOS 6.0+ | 蒸汽模式原生渲染，加载本地 `ttf` 字体 |

---

## 快速上手

### 1. 导入插件

点击本页右上角 **「使用 HBuilderX 导入插件」**，将 `ms-ui` 导入项目的 `uni_modules/` 目录。

确认工程根目录 `manifest.json` 已开启蒸汽模式、样式隔离 2.0 与标准 TypeScript：

```json
{
  "uni-app-x": {
    "vapor": true,
    "styleIsolationVersion": "2",
    "vapor-default-script-lang": "ts"
  }
}
```

### 2. 引入全局样式与初始化（可选）

在 `App.uvue` 中引入样式入口：

```scss
/* App.uvue <style lang="scss"> */
@import './uni_modules/ms-ui/styles/index.scss';
```

如需配置主题模式、品牌预设、字号缩放、语言或隐私延迟采集，可在 `App.uvue` 的 `onLaunch` 中调用 `setupMsUI()`：

```ts
// App.uvue <script setup lang="ts">
import { setupMsUI } from '@/uni_modules/ms-ui'

onLaunch(() => {
  setupMsUI({
    themeMode: 'auto',   // 'auto' | 'light' | 'dark'
    preset: 'default',   // 'default' | 'obsidian' | 'wechat' | 'indigo'
    scale: 'normal',     // 'normal' | 'lg'
    locale: 'zh-CN',     // 'zh-CN' | 'en-US'
  })
})
```

> 即使不调用 `setupMsUI()`，组件与内置图标也能正常渲染，`<ms-icon>` 会在首次使用时自动加载对应端字体。

### 3. 在页面中直接使用

`uni_modules` 下组件通过 easycom 自动按需注册，直接在模板中写标签即可：

```vue
<template>
  <ms-button theme="primary" @click="save">保存</ms-button>
  <ms-button variant="outline" size="sm">取消</ms-button>
</template>

<script setup lang="ts">
function save(): void {
  console.log('save')
}
</script>
```

---

## 核心组件总览（137 个）

| 分组 | 代表组件 |
| --- | --- |
| 基础 | `ms-button`、`ms-icon`、`ms-cell`、`ms-cell-group`、`ms-tag`、`ms-badge`、`ms-divider`、`ms-safe-area`、`ms-space`、`ms-copy`、`ms-transition` |
| 表单 | `ms-input`、`ms-textarea`、`ms-form`、`ms-form-item`、`ms-switch`、`ms-radio`、`ms-checkbox`、`ms-picker`、`ms-picker-date`、`ms-picker-city`、`ms-calendar`、`ms-between-time`、`ms-otp-input`、`ms-upload`、`ms-search`、`ms-stepper`、`ms-slider`、`ms-rate` |
| 导航 | `ms-navbar`、`ms-tabbar`、`ms-tabs`、`ms-page`、`ms-footer-bar`、`ms-action-bar`、`ms-grid`、`ms-indexbar`、`ms-pagination`、`ms-steps`、`ms-sticky` |
| 展示 | `ms-card`、`ms-table`、`ms-list-page`、`ms-virtual-list`、`ms-waterfall`、`ms-collapse`、`ms-descriptions`、`ms-empty`、`ms-result`、`ms-skeleton`、`ms-image`、`ms-image-viewer`、`ms-html`、`ms-timeline`、`ms-tree`、`ms-tree-flat`、`ms-qrcode`、`ms-watermark` |
| 反馈 | `ms-toast`、`ms-modal`、`ms-popup`、`ms-drawer`、`ms-action-sheet`、`ms-floating-panel`、`ms-popover`、`ms-dropdown`、`ms-pull-refresh`、`ms-swipe-cell`、`ms-snackbar`、`ms-loading` |
| AI 与媒体 | `ms-chat`、`ms-chat-composer`、`ms-thinking`、`ms-prompts`、`ms-citation`、`ms-audio`、`ms-voice-input`、`ms-cropper`、`ms-sign-board` |

完整组件列表、9 套生产级场景页模板与交互预览，请查看 [在线文档](https://docs.mugsun.com/uniappx/) 与 [在线演示](https://docs.mugsun.com/demo/)。

---

## 官方配套扩展包（按需导入）

为保持核心库轻量且不引入敏感权限，以下 9 个重型与业务合规能力拆分为独立官方扩展包（导入任意扩展包时 HBuilderX 会自动拉取 `ms-ui`）：

| 扩展包 | 功能简介 | 插件市场 |
| --- | --- | --- |
| **业务合规套件** (`ms-kits`) | 隐私弹窗、Android 权限用途浮层、国内证件/车牌输入、收银台、登录协议栏、Canvas 分享海报 | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-kits) |
| **跨端图表** (`ms-chart`) | 8 种常用图表，App/小程序原生 2D Canvas，Web 支持 Apache ECharts 6 | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-chart) |
| **原生 Markdown 渲染** (`ms-markdown`) | 免 `<web-view>` 原生渲染，支持 AI 流式光标、代码复制与长文档快速模式 | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-markdown) |
| **Markdown 编辑器** (`ms-editor`) | 格式化工具条、插图回调、字数统计与实时预览 | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-editor) |
| **关系图画布** (`ms-graph`) | 原生 2D Canvas 树状、力导向与分层 DAG 布局 | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-graph) |
| **磨砂与液态玻璃** (`ms-blur`) | iOS 26+ 原生 `<glass-effect-view>` 液态玻璃、Web/小程序 `backdrop-filter` | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-blur) |
| **原生相机与扫码** (`ms-camera`) | 拍照、录像、变焦、前后摄翻转、闪光灯与实时扫码 | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-camera) |
| **SVG 矢量图** (`ms-svg`) | 静态路径与内联源码 `currentColor` 动态着色，内置鸿蒙缓存解码 | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-svg) |
| **安全网页容器** (`ms-webview`) | 带导航工具条、加载状态与默认拒绝的主机白名单校验 | [前往安装](https://ext.dcloud.net.cn/plugin?name=ms-webview) |

---

## 主题定制与暗色模式

组件通过 CSS 变量读取配色并自带默认值。如需定制品牌主色，在全局样式中覆盖变量即可（App 端不支持 `:root`，需写在 `page` 选择器上，且避免变量之间互相引用 `--a: var(--b)`）：

```scss
page {
  --ms-color-primary: #6155f5;
}

.ms-theme-dark {
  --ms-color-primary: #6d7cff;
}
```

页面背景色采用三层语义变量，业务页面同样推荐复用：

| 变量 | 用途 | 亮色默认值 | 暗色默认值 |
| --- | --- | --- | --- |
| `--ms-color-bg-page` | 页面底色 | `#f5f5f7` | `#000000` |
| `--ms-color-bg` | 卡片、列表与导航栏 | `#ffffff` | `#1c1c1e` |
| `--ms-color-bg-muted` | 输入框、默认按钮填充 | `#e9e9ed` | `#2c2c2e` |

### 只跟随系统

不需要手动切换开关、只需跟随系统亮暗的工程，可按需引入 `theme-auto.scss` 替代 `theme.scss`（微信小程序端需保留图标字体引入并在 `manifest.json` 的 `mp-weixin` 节点配置 `"darkmode": true`）：

```scss
@import './uni_modules/ms-ui/styles/theme-auto.scss';
/* #ifdef MP-WEIXIN */
@import './uni_modules/ms-ui/styles/ms-icons-mp-face.scss';
/* #endif */
```

App 端在 `App.uvue` 的 `onLaunch` 补充：

```ts
// #ifdef APP
uni.setAppTheme({ theme: 'auto' })
// #endif
```

### 跟随系统和手动切换

需要允许用户在「跟随系统 / 亮色 / 暗色」间手动切换时，使用 `common/theme.ts`（调用 `setupMsUI()` 时已自动初始化）：

```vue
<template>
  <view :class="rootClass">
    <ms-button theme="primary" @click="toggleMsTheme">切换亮暗</ms-button>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { msThemeClass, syncMsNavBar, toggleMsTheme } from '@/uni_modules/ms-ui/common/theme'

const rootClass = computed((): string => msThemeClass('page'))

onPageShow(() => {
  syncMsNavBar()
})
</script>

<style>
.page {
  flex: 1;
  padding: 16px;
  background-color: var(--ms-color-bg-page, #f5f5f7);
}
</style>
```

| 常用导出 | 说明 |
| --- | --- |
| `setupMsUI(options)` | 统一初始化主题、品牌预设、大字缩放、国际化、触觉、隐私状态与性能分级 |
| `grantMsConsent()` | 配合 `consentGranted: false`，在用户同意隐私政策后激活系统主题与设备档位读取 |
| `setMsTheme(mode)` / `toggleMsTheme()` | 切换 `'auto'` / `'light'` / `'dark'` 并本地持久化 |
| `msThemeClass(base)` / `syncMsNavBar()` | 拼接页面根节点主题类名并同步原生导航栏与状态栏配色 |
| `<ms-config-provider>` | 在页面局部区域覆盖 `theme`、`primary`、`size`、`locale`、`zIndexBase` |

---

## 开源协议与反馈

- 代码遵循 **MIT 协议** 开源，可免费用于个人及商业项目。
- 内置图标取自 [Remix Icon](https://remixicon.com/) 4.6.0（Apache-2.0 协议），详见 [FONT-SUBSET.md](https://github.com/mugsun/mugsun-uniappx-ui/blob/main/uni_modules/ms-ui/styles/FONT-SUBSET.md)。
- 问题反馈与功能建议欢迎提交至 [GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
