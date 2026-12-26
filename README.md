<div align="center">
  <img src="./docs/assets/brand/avatar-144.png" width="76" height="76" alt="Mugsun UI" />
  <h1>mugsun-uniappx-ui</h1>
  <p>原生为 uni-app x 蒸汽模式打造的五端 UI 组件库：151 个组件、9 套整页场景模板，标准 TypeScript，100% MIT 开源。</p>
  <p>
    <a href="https://github.com/mugsun/mugsun-uniappx-ui"><img src="https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?style=flat&logo=github&color=006ee6&label=Star" alt="GitHub Stars" /></a>
    <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/version-v1.0.1-006ee6" alt="Version" /></a>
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

![Mugsun UI 五端界面预览](./docs/assets/showcase/preview.png)

<p align="center"><sub>实拍预览：亮色首页、暗色首页、iOS 26 原生液态玻璃（ms-blur）与交互折线图（ms-chart）。打开 <a href="https://docs.mugsun.com/demo/">在线演示</a> 直接体验全部组件。</sub></p>

> ⭐ **151 个组件与 9 套场景模板全部 MIT 开源免费，无加密、无收费墙。** 如果 Mugsun UI 帮你的 uni-app x 项目省下了时间，欢迎点一下右上角的 **Star** 支持持续维护，也欢迎在 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues) 提需求。

## 为什么选择 Mugsun UI

- **从零原生蒸汽 + 标准 TypeScript**：不是旧版 H5 样式搬运。全部组件基于 uni-app x 蒸汽模式编写，一套源码直接跑通 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+ 五端。
- **151 个组件 + 9 套可整页复制场景模板**：涵盖基础交互、表单、导航、展示、反馈与 **AI 对话套件**（流式消息、深度思考、提示词、语音输入、原生 Markdown），并附带工作台、登录、消息列表、信息填写、瀑布流与筛选等 9 套生产模板。
- **旗舰级原生质感与自适应稳帧**：内置亮/暗三层表面层次、4 套品牌主题、大字号模式与中英双语；`ms-blur` 在 iOS 26+ 支持原生液态玻璃（`<glass-effect-view>`），低端设备自动降级保流畅。
- **上架过审更省心**：核心库 `ms-ui` 零敏感系统权限，相机、图表、网页容器与国内业务合规组件拆为 9 个按需扩展包；内置隐私授权前置阻断网关，应用商店与小程序审核不踩雷。
- **开箱即用，对 IDE 与 AI 友好**：内置 388 个离线图标（零外链依赖），随包提供完整 TypeScript 类型、`web-types.json` 与 `llms.txt`，个人与商业项目均可自由使用。

## 五端真机与核心能力实拍

![五端真机与模拟器实拍：iOS 26 原生液态玻璃、Android 蒸汽真机、HarmonyOS 与微信小程序](./docs/assets/showcase/showcase-platforms.png)

<p align="center"><sub>五端同源实拍：iOS 26 原生液态玻璃、Android 蒸汽真机、鸿蒙 HarmonyOS 原生直出与微信小程序。</sub></p>

![核心能力实拍：9 套生产级场景模板、AI 流式对话与思考链、原生关系图与 60 FPS 自适应性能分级](./docs/assets/showcase/showcase-features.png)

<p align="center"><sub>核心差异化能力：9 套生产级场景模板、AI 流式对话与思考链、原生关系图与 60 FPS 自适应性能分级。</sub></p>

## 平台与环境要求

需要 [HBuilderX](https://www.dcloud.io/hbuilderx.html) **5.38 或更高版本**，推荐 **5.39+**（支持 iOS 26 原生液态玻璃、`caret-color` 等最新蒸汽特性）。

| 平台 | 最低要求 | 说明 |
| --- | --- | --- |
| Android | Android 6.0+ | 蒸汽模式原生渲染 |
| iOS | iOS 15.0+ | 蒸汽模式原生渲染；iOS 26+ 支持原生 `<glass-effect-view>` 液态玻璃 |
| HarmonyOS | HarmonyOS 6.0+ | 蒸汽模式原生渲染 |
| 微信小程序 | 支持 uni-app x 的基础库 | 共用同一份组件源码，主包轻量 |
| Web | 现代桌面 / 移动浏览器 | 共用同一份组件源码，`ms-chart` 支持完整 ECharts 6 配置 |

## 快速开始

### 1. 安装组件

推荐通过 [DCloud 插件市场](https://ext.dcloud.net.cn/plugin?name=ms-ui) 在 HBuilderX 中一键导入 `ms-ui`（9 个可选扩展包均已同步上架并自动解析依赖），也可以直接复制本仓库 `uni_modules/ms-ui` 到你的项目。

确认根目录 `manifest.json` 已开启蒸汽模式与标准 TypeScript：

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

如需统一配置主题模式、品牌预设、字号缩放、语言或隐私前置门禁，可在 `App.uvue` 的 `onLaunch` 中调用 `setupMsUI()`（可选）：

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

### 3. 直接在页面中使用

`uni_modules` 下的组件由 easycom 自动按需注册，无需手动 import：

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

演示工程首页收录 **140 个主推组件**与 **9 套生产场景页**（`pages/scene/`），连同表单/单元格等配套子组件在内全库共 **151 个组件**。完整属性、事件与交互示例见 [在线文档](https://docs.mugsun.com/uniappx/) 与 [在线演示](https://docs.mugsun.com/demo/)。

| 分组 | 数量 | 覆盖能力与代表组件 |
| --- | --- | --- |
| 基础 | 19 | 按钮、图标、单元格、安全区、间距、一键复制、过渡动效（ms-button、ms-icon、ms-cell、ms-safe-area） |
| 表单 | 27 | 输入框、表单校验、滚轮与省市区选择器、日历、时段选择、验证码、上传（ms-input、ms-form、ms-picker、ms-calendar） |
| 导航 | 17 | 导航栏、底部栏、吸底操作栏、选项卡、索引栏、步骤条（ms-navbar、ms-tabbar、ms-page、ms-action-bar） |
| 展示 | 31 | 表格、虚拟列表、下拉分页列表、瀑布流、富文本、时间轴、二维码（ms-table、ms-virtual-list、ms-list-page、ms-waterfall） |
| 反馈 | 16 | 轻提示、模态弹窗、弹层、抽屉、浮动面板、下拉菜单、滑动操作（ms-toast、ms-modal、ms-popup、ms-floating-panel） |
| AI 与媒体 | 18 | AI 对话流、输入栏、深度思考折叠、快捷提示词、引用角标、语音输入、图片裁剪（ms-chat、ms-thinking、ms-prompts、ms-voice-input） |
| 进阶与可视化 | 6 | 跨端图表、关系图画布、Markdown 编辑器、扁平树、词云与调试面板（ms-chart、ms-graph、ms-editor、ms-tree-flat） |
| 业务合规套件 | 6 | 隐私合规弹窗、Android 权限用途浮层、国内证件/车牌输入、收银台、登录协议栏、分享海报（ms-kits） |

### 9 个独立可选扩展包

除核心包 [`ms-ui`](./uni_modules/ms-ui/README.md)（137 个组件）外，以下 9 个重型与业务合规包均可按需导入，所有扩展包自动依赖 `ms-ui`（`ms-editor` 预览另依赖 `ms-markdown`；`ms-chart` 编译 Web 端需安装 `echarts`）：

| 扩展包 | 说明 |
| --- | --- |
| [`ms-kits`](./uni_modules/ms-kits/readme.md) | 隐私合规弹窗、Android 权限用途浮层、国内证件与车牌输入、收银台、登录协议栏与分享海报 |
| [`ms-chart`](./uni_modules/ms-chart/readme.md) | 8 种常用图表简写（App 与小程序走原生 2D Canvas，Web 端支持 Apache ECharts 6 完整 `:option`） |
| [`ms-markdown`](./uni_modules/ms-markdown/readme.md) | 免 `<web-view>` 原生渲染 Markdown，支持 AI 流式光标、代码复制与长文档快速模式 |
| [`ms-editor`](./uni_modules/ms-editor/readme.md) | 带格式化工具条与实时预览的 Markdown 编辑器 |
| [`ms-graph`](./uni_modules/ms-graph/readme.md) | 原生 2D Canvas 关系图画布，支持树状、力导向与分层 DAG 布局 |
| [`ms-blur`](./uni_modules/ms-blur/readme.md) | 磨砂与液态玻璃遮罩（iOS 26+ 原生 `<glass-effect-view>`，Web 与小程序走 `backdrop-filter`，其余端自动降级） |
| [`ms-camera`](./uni_modules/ms-camera/readme.md) | 封装原生 `<camera>` 的取景、拍照、录像与实时扫码容器 |
| [`ms-svg`](./uni_modules/ms-svg/readme.md) | SVG 矢量图组件，支持本地路径与内联源码动态着色 |
| [`ms-webview`](./uni_modules/ms-webview/readme.md) | 带导航工具条与主机白名单校验的安全 `<web-view>` 容器 |

## 主题定制与暗色模式

页面根节点添加 `ms-theme-dark` 类即可切换暗色主题，配合 `msThemeClass()` 与 `syncMsNavBar()` 可实现跟随系统、手动切换与原生导航栏同步。覆盖品牌主色只需几行全局样式：

```scss
page {
  --ms-color-primary: #6155f5;
}

.ms-theme-dark {
  --ms-color-primary: #6d7cff;
}
```

完整主题 API、4 套预设配色与局部 `<ms-config-provider>` 用法，请查看 [`ms-ui` 说明](./uni_modules/ms-ui/README.md) 与 [在线文档](https://docs.mugsun.com/uniappx/)。

## 本地运行与参与贡献

使用 HBuilderX 5.38+ 打开本仓库根目录，即可将演示工程运行至浏览器、微信开发者工具、Android、iOS 或 HarmonyOS。提交 PR 前请在根目录运行全量校验：

```bash
npm install
npm run verify -- --ci
```

协作规范见 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [COMMIT_CONVENTION.md](./.github/COMMIT_CONVENTION.md)，安全问题请按 [SECURITY.md](./SECURITY.md) 私密上报。

## 开源许可

本仓库采用 [MIT](./LICENSE) 许可开源。内置图标取自 [Remix Icon](https://remixicon.com/) 4.6.0（Apache-2.0），详见 [FONT-SUBSET.md](./uni_modules/ms-ui/styles/FONT-SUBSET.md)。
