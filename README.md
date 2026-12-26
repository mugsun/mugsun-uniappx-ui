<div align="center">
  <img src="./docs/assets/brand/avatar-144.png" width="76" height="76" alt="ms-ui" />
  <h1>mugsun-uniappx-ui</h1>
  <p>面向 uni-app x 蒸汽模式的 UI 组件库，基于标准 TypeScript 与样式隔离 2.0，共 151 个组件。</p>
  <p>
    <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/version-v1.0.0-006ee6" alt="Version" /></a>
    <a href="https://www.dcloud.io/hbuilderx.html"><img src="https://img.shields.io/badge/HBuilderX-%E2%89%A55.38-42b883" alt="HBuilderX" /></a>
    <a href="https://github.com/mugsun/mugsun-uniappx-ui/actions/workflows/ci.yml"><img src="https://github.com/mugsun/mugsun-uniappx-ui/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-6b7280" alt="License: MIT" /></a>
  </p>
  <p>
    <strong>简体中文</strong> · <a href="./README.en.md">English</a>
    &nbsp;&nbsp;|&nbsp;&nbsp;
    <a href="https://docs.mugsun.com/uniappx/">文档</a> ·
    <a href="https://docs.mugsun.com/demo/">在线演示</a> ·
    <a href="https://ext.dcloud.net.cn/plugin?name=ms-ui">DCloud 插件市场</a> ·
    <a href="./CHANGELOG.md">更新日志</a>
  </p>
</div>

![ms-ui 演示工程预览](https://docs.mugsun.com/readme/uniappx-demo.png)

<p align="center"><sub>演示工程示例：首页（暗色模式）、按钮、图表与设置页，可在 <a href="https://docs.mugsun.com/demo/">在线演示</a> 中直接体验全部组件。</sub></p>

## 特性

- 基于 uni-app x 蒸汽模式、标准 TypeScript（`<script setup lang="ts">`）和样式隔离 2.0 编写，组件标签以 `ms-` 开头。
- 同一份组件源码覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+ 五端，核心库 `ms-ui` 不引入敏感系统权限。
- 涵盖基础交互、表单、导航、数据展示、反馈与 AI 对话等常见场景；图表、Markdown、关系图、相机等重型能力拆为独立可选包，按需复制。
- 通过 CSS 变量驱动亮暗双色主题，内置 4 套品牌预设（`default`、`obsidian`、`wechat`、`indigo`）、大字号模式（`.ms-scale-lg`）与中英双语。
- 图标字体取自 Remix Icon 4.6.0，随库内置 `ttf`、`woff2` 与微信小程序内嵌样式，不依赖外部 CDN。
- 随包提供 TypeScript 类型声明、`web-types.json` 与 `llms.txt` 索引，方便 IDE 提示与 AI 辅助开发。

## 平台与环境要求

需要 [HBuilderX](https://www.dcloud.io/hbuilderx.html) **5.38 或更高版本**，推荐 **5.39+**（支持 iOS 26 原生 `<glass-effect-view>`、`caret-color`、`picker-view` `indicator-class` 等特性）。

| 平台 | 最低要求 | 说明 |
| --- | --- | --- |
| Web | 现代桌面 / 移动浏览器 | 采用 VDOM 渲染，共用同一份组件源码 |
| 微信小程序 | 支持 uni-app x 的基础库 | 采用 VDOM 渲染，图标字体通过内嵌 `@font-face` 加载 |
| Android | Android 6.0+ | 蒸汽模式原生渲染 |
| iOS | iOS 15.0+ | 蒸汽模式原生渲染；`ms-blur` 在 iOS 26+ 支持 `<glass-effect-view>` |
| HarmonyOS | HarmonyOS 6.0+ | 蒸汽模式原生渲染 |

## 快速开始

### 1. 安装组件目录

推荐通过 [DCloud 插件市场](https://ext.dcloud.net.cn/plugin?name=ms-ui) 在 HBuilderX 中一键导入 `ms-ui`（其余可选扩展包均已同步上架，导入时会自动解析依赖），也可直接将本仓库的 `uni_modules/ms-ui` 复制到你工程的 `uni_modules/` 目录。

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

### 2. 引入样式与可选初始化

在 `App.uvue` 中引入总样式入口：

```scss
/* App.uvue <style lang="scss"> */
@import './uni_modules/ms-ui/styles/index.scss';
```

如需配置主题模式、品牌预设、字号缩放或默认语言，可在 `App.uvue` 的 `onLaunch` 中调用 `setupMsUI()`（可选）：

```ts
// App.uvue <script setup lang="ts">
import { setupMsUI } from '@/uni_modules/ms-ui'

onLaunch(() => {
  setupMsUI({
    themeMode: 'auto', // 'auto' | 'light' | 'dark'
    preset: 'default', // 'default' | 'obsidian' | 'wechat' | 'indigo'
    scale: 'normal',   // 'normal' | 'lg'
    locale: 'zh-CN',   // 'zh-CN' | 'en-US'
  })
})
```

内置图标字体会自动按端加载（App 读 `ttf`，Web 读 `woff2`，微信小程序通过上方样式表内嵌加载）；即便不调用 `setupMsUI()`，首次使用 `<ms-icon>` 时也会自动加载字体。

### 3. 在页面中使用

`uni_modules` 下的组件由 easycom 自动按需注册，在页面模板中直接书写标签即可：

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

## 组件与扩展包

| 分组 | 数量 | 代表组件 |
| --- | --- | --- |
| 基础 | 19 | `ms-button`、`ms-icon`、`ms-cell`、`ms-safe-area`、`ms-space`、`ms-copy` |
| 表单 | 27 | `ms-input`、`ms-form`、`ms-picker`、`ms-calendar`、`ms-between-time`、`ms-otp-input` |
| 导航 | 17 | `ms-navbar`、`ms-tabbar`、`ms-page`、`ms-footer-bar`、`ms-action-bar` |
| 展示 | 31 | `ms-table`、`ms-list-page`、`ms-virtual-list`、`ms-html`、`ms-timeline`、`ms-descriptions` |
| 反馈 | 16 | `ms-toast`、`ms-modal`、`ms-popup`、`ms-drawer`、`ms-floating-panel` |
| AI 与媒体 | 18 | `ms-chat`、`ms-chat-composer`、`ms-thinking`、`ms-prompts`、`ms-audio`、`ms-voice-input` |
| 进阶与可视化 | 6 | `ms-chart`、`ms-graph`、`ms-editor`、`ms-tree-flat`、`ms-text-cloud`、`ms-devtool` |
| 业务套件（`ms-kits`） | 6 | `ms-privacy-modal`、`ms-permission-banner`、`ms-china-input`、`ms-pay-sheet`、`ms-auth-bar`、`ms-share-sheet` |

上表为演示首页收录的 140 个主推组件；加上 3 个向后兼容入口（`ms-code-input`、`ms-more`、`ms-swiper-fx`）与 8 个配套子组件（如 `ms-form-item`、`ms-cell-group`、`ms-feedback-host`），全库共 **151 个组件**（`ms-ui` 137 个 + `ms-kits` 6 个 + 8 个独立扩展包各 1 个）。仓库的 `pages/scene/` 目录另含 9 个完整场景页。完整属性、事件与在线示例见 [组件文档](https://docs.mugsun.com/uniappx/)。

### 可选扩展包

除核心库 [`ms-ui`](./uni_modules/ms-ui/README.md) 外，以下 9 个包均为 `uni_modules/` 下的独立目录，按需复制即可。所有可选包均依赖 `ms-ui`；其中 `ms-editor` 的预览额外依赖 `ms-markdown`，`ms-chart` 编译到 Web 端时需在项目根目录安装 `echarts`。

| 包 | 说明 |
| --- | --- |
| [`ms-kits`](./uni_modules/ms-kits/readme.md) | 隐私合规弹窗、Android 权限用途浮层、国内证件与车牌输入、收银台、登录合规栏与分享海报 |
| [`ms-chart`](./uni_modules/ms-chart/readme.md) | 8 种常用图表简写（App 与小程序使用原生 2D `<canvas>`，Web 端基于 Apache ECharts 6 并支持标准 `:option`） |
| [`ms-graph`](./uni_modules/ms-graph/readme.md) | 原生 `<canvas>` 关系图，支持树状、力导向与分层布局 |
| [`ms-markdown`](./uni_modules/ms-markdown/readme.md) | 原生渲染 Markdown，不依赖 `<web-view>` |
| [`ms-editor`](./uni_modules/ms-editor/readme.md) | 带工具条与实时预览的 Markdown 源码编辑器 |
| [`ms-camera`](./uni_modules/ms-camera/readme.md) | 封装原生 `<camera>` 的取景、拍照与扫码容器 |
| [`ms-webview`](./uni_modules/ms-webview/readme.md) | 带导航栏与主机白名单校验的 `<web-view>` 容器 |
| [`ms-svg`](./uni_modules/ms-svg/readme.md) | SVG 渲染组件，支持文件路径与内联源码着色 |
| [`ms-blur`](./uni_modules/ms-blur/readme.md) | 磨砂遮罩层（iOS 26+ 原生 `<glass-effect-view>`，Web 与小程序走 `backdrop-filter`，其余端自动降级） |

## 主题与暗色模式

组件通过 CSS 变量读取配色并自带默认值。页面根节点添加 `ms-theme-dark` 类即可切换暗色主题，也可以结合 `msThemeClass()` 与 `syncMsNavBar()` 实现系统外观跟随、手动切换与原生导航栏联动。

在全局样式中覆盖变量即可定制主色（App 端不支持 `:root`，需写在 `page` 选择器上，且避免变量之间互相引用）：

```scss
page {
  --ms-color-primary: #6155f5;
}

.ms-theme-dark {
  --ms-color-primary: #6d7cff;
}
```

如果只需要跟随系统外观、不需要手动切换，可按需引入 `styles/theme-auto.scss` 替代 `theme.scss`（见 [只跟随系统](./uni_modules/ms-ui/README.md#只跟随系统)）；完整的三层背景色变量与手动切换用法见 [ms-ui 文档](./uni_modules/ms-ui/README.md#跟随系统和手动切换)。

## 本地运行与参与贡献

使用 HBuilderX 5.38+ 打开本仓库根目录（不要只打开 `uni_modules/ms-ui`），即可将演示工程运行至浏览器、微信开发者工具、Android、iOS 或 HarmonyOS。根目录 `package.json` 仅用于本地校验脚本与演示工程依赖，组件库本身通过 `uni_modules/` 目录分发。

改动代码后请在根目录运行本地检查，确认全部通过后再提交 PR：

```bash
npm install
npm run verify -- --ci
```

协作流程与提交规范见 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [COMMIT_CONVENTION.md](./.github/COMMIT_CONVENTION.md)，安全漏洞请按 [SECURITY.md](./SECURITY.md) 私密上报。

## 开源许可

本仓库采用 [MIT](./LICENSE) 许可开源。

内置图标取自 [Remix Icon](https://remixicon.com/) 4.6.0（Apache-2.0 许可），字体子集说明与版权信息见 [FONT-SUBSET.md](./uni_modules/ms-ui/styles/FONT-SUBSET.md)。
