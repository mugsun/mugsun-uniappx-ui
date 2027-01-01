# Mugsun UI（ms-ui）

为 **uni-app x 蒸汽模式** 从零打造的跨端 UI 组件库：**151 个组件 + 9 套整页生产模板**，一套标准 TypeScript 源码覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+ 五端，100% MIT 开源免费。

[![GitHub Star](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui) [![Version](https://img.shields.io/badge/version-v1.1.6-334155)](https://github.com/mugsun/mugsun-uniappx-ui/blob/main/CHANGELOG.md) [![HBuilderX](https://img.shields.io/badge/HBuilderX-%E2%89%A55.38-42b883)](https://www.dcloud.io/hbuilderx.html) [![License](https://img.shields.io/badge/license-MIT-6b7280)](https://github.com/mugsun/mugsun-uniappx-ui/blob/main/LICENSE)

**[在线文档](https://mugsun.com/uniappx/)** · **[在线演示](https://mugsun.com/demo/)** · **[GitHub 源码 ⭐](https://github.com/mugsun/mugsun-uniappx-ui)** · **[更新日志](https://github.com/mugsun/mugsun-uniappx-ui/blob/main/CHANGELOG.md)**

## 为什么选择 Mugsun UI

- **真·原生蒸汽 + 标准 TS**：从零按 uni-app x 蒸汽模式规范编写，非旧版 H5 样式搬运，一套源码原生跑通五端，无历史包袱。
- **151 组件 + 9 套可直抄场景页**：核心包内置 137 个高频组件，配合 9 个按需扩展包与 9 套完整生产页面（工作台、消息、登录、搜索、筛选、表单等），开箱即用。
- **内置 AI 对话与现代交互**：自带流式聊天、深度思考态、提示词卡片、引用来源与语音输入，快速搭建 AI 应用界面。
- **旗舰视觉与自适应稳帧**：内置亮/暗立体层级主题、4 套品牌预设、大字号与中英双语；扩展包支持 iOS 26 原生液态玻璃，低端机自动性能降级保流畅。
- **上架审核更省心**：核心包零敏感权限（相机、网页容器、合规与重型能力全部独立拆包），内置隐私授权前置网关，用户同意前不读取设备信息。
- **100% MIT 永久开源免费**：无加密代码、无收费墙，内置 388 个离线图标（零外部 CDN 依赖），自带完整 TS 类型与 AI 编码索引。

## 旗舰特性一览

![Mugsun UI 旗舰特性：iOS 26 原生液态玻璃、暗黑换肤与 4 套品牌气质、零依赖 2D Canvas 图表、原生关系图画布](https://cdn.jsdelivr.net/gh/mugsun/mugsun-uniappx-ui@main/docs/assets/showcase/dcloud-showcase-v2.png)

> 一套源码五端原生渲染（Web · 微信小程序 · Android · iOS · HarmonyOS 6.0+）；页面预览图另含首页亮暗、工作台、AI 对话与性能压测实拍，完整 151 组件与动效交互可直接在 [在线演示](https://mugsun.com/demo/) 中体验。

## 支持平台与环境

需 **HBuilderX 5.38+**（推荐 **5.39+**，解锁 iOS 26 原生液态玻璃等最新蒸汽特性）。

| 支持平台 | 最低要求与特性 |
| --- | --- |
| **Web** | 现代桌面 / 移动浏览器 |
| **微信小程序** | 支持 uni-app x 的基础库 |
| **Android** | Android 6.0+，蒸汽模式原生渲染 |
| **iOS** | iOS 15.0+，蒸汽模式原生渲染（iOS 26+ 支持液态玻璃） |
| **HarmonyOS** | HarmonyOS 6.0+，蒸汽模式原生渲染 |

## 3 步快速上手

### 1. 导入插件并开启蒸汽模式

点击右上角 **「下载插件并导入HBuilder」**，确认 `manifest.json` 已开启蒸汽模式与标准 TS：

```json
{
  "uni-app-x": {
    "vapor": true,
    "styleIsolationVersion": "2",
    "vapor-default-script-lang": "ts",
    "vapor-render-target": "bytecode"
  },
  "app": { "defaultAppTheme": "auto" }
}
```

### 2. 引入全局样式与可选初始化

在 `App.uvue` 引入样式即可使用全部组件；如需定制主题、品牌预设、大字号、语言或隐私延迟采集，可在 `onLaunch` 调用 `setupMsUI()`：

```scss
/* App.uvue <style lang="scss"> */
@import './uni_modules/ms-ui/styles/index.scss';
```

```ts
// App.uvue <script setup lang="ts">（可选）
import { setupMsUI } from '@/uni_modules/ms-ui'
onLaunch(() => {
  setupMsUI({
    themeMode: 'auto', // auto | light | dark
    preset: 'default', // 4 套品牌预设
    locale: 'zh-CN',   // zh-CN | en-US
  })
})
```

让 `manifest.json` 的 `app.defaultAppTheme` 与 `themeMode` 保持一致，避免启动时先显示另一套颜色。若设置了 `app-ios` 或 `app-android` 的同名选项，也要检查覆盖值。

**可选诊断（v1.1.5+）** 默认关闭。在 `main.ts` 创建应用后调用 `const detach = attachMsErrorHandler(app)`，它会保留原有 Vue 错误处理器。在上面的初始化中合并 `diagnostics: { enabled: true }`，最小写法为 `setupMsUI({ diagnostics })`。从 `@/uni_modules/ms-ui` 导入这些函数。

用 `setMsDiagnosticHandler(handler)` 接收单条事件，用 `const stop = onMsDiagnosticsChanged(refresh)` 监听变化并在 `refresh` 中读取 `getMsDiagnostics()`。宿主负责上报。撤回授权会清空缓存。结束监听时调用 `stop()`，移除全局回调和错误处理器时分别调用 `setMsDiagnosticHandler(null)` 与 `detach()`。

### 3. 页面中直接使用

组件由 easycom 自动注册。`<ms-page>` 默认开启 `autoTheme`，自动应用明暗主题、品牌预设和字号。自定义页面根节点时，从 `@/uni_modules/ms-ui` 导入 `msThemeClass` 并在根 `<view>` 绑定 `:class="msThemeClass('page')"`。两种页面都在 `onPageShow` 调用 `syncMsNavBar()` 同步原生导航栏。

```vue
<template>
  <ms-page title="首页">
    <ms-button theme="primary">保存</ms-button>
    <ms-button variant="outline">取消</ms-button>
  </ms-page>
</template>

<script setup lang="ts">
import { syncMsNavBar } from '@/uni_modules/ms-ui'
onPageShow(() => { syncMsNavBar() })
</script>
```

> **一键体检与完整配置**：运行 `node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs . --print-snippets` 获取完整 `theme.json`、`pages.json`（含 `ms-feedback-dialog` 与微信小程序 `usingComponents`）与 `tsconfig.json` 配置片段；新项目也可直接克隆预配好的 [mugsun-app](https://github.com/mugsun/mugsun-app)，常见排障见 [接入清单与排障](https://mugsun.com/uniappx/troubleshooting)。
>
> **TypeScript 模板类型补全（可选）**：在工程 `tsconfig.json` 的 `include` 中加入 `"uni_modules/ms-ui/types/components.d.ts"`，或在 `App.uvue` 引入 `@/uni_modules/ms-ui`，即可获得全部 151 个组件的属性、事件、插槽与实例方法提示；也可点击本页右上角 **「使用 HBuilder 导入示例项目」** 一键运行全量 154 页演示工程。

上游仓库的 `verify-all` 包含 18 项门禁，覆盖 59 条 AST 规则。宿主工程使用上面的 Doctor 命令检查接入配置。

## 核心组件全景（137 个）

| 分类 | 核心能力覆盖 |
| --- | --- |
| **基础布局** | 按钮、离线图标、单元格、标签、徽标、分割线、安全区、间距、一键复制、过渡动效 |
| **表单录入** | 输入框、文本域、表单校验、开关、单/多选、滚轮/日期/省市区选择器、日历、验证码、上传、搜索、步进器、滑块、评分 |
| **导航骨架** | 导航栏、底部标签栏、选项卡、页面容器、底栏操作条、宫格、索引栏、分页、步骤条、吸顶 |
| **数据展示** | 卡片、表格、分页列表、虚拟长列表、瀑布流、折叠面板、描述列表、骨架屏、大图预览、富文本、时间轴、树形、二维码、水印 |
| **交互反馈** | 轻提示、弹窗、弹层、抽屉、动作面板、浮动面板、气泡、下拉菜单、下拉刷新、滑动单元格、加载态 |
| **AI 与媒体** | AI 流式对话、输入发送栏、深度思考态、提示词卡片、引用来源、音频播放、语音输入、图片裁剪、电子签名 |

完整 151 个组件 API、9 套可直抄生产场景页与实时交互体验，请见 [在线文档](https://mugsun.com/uniappx/) 与 [在线演示](https://mugsun.com/demo/)。

## 官方扩展包（按需导入）

重型与业务合规能力拆分为 9 个官方扩展包，保持核心包轻量且无敏感权限；导入任意扩展包时 HBuilderX 会自动安装核心包：

| 官方扩展包 | 核心能力 |
| --- | --- |
| [业务合规套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits) | 隐私合规弹窗、Android 权限用途浮层、国内证件与车牌输入、收银台、登录协议栏、海报分享 |
| [跨端图表 (ms-chart)](https://ext.dcloud.net.cn/plugin?name=ms-chart) | 8 种常用图表，五端内置 2D Canvas 零依赖直出，Web 可选接入 Apache ECharts 6 |
| [原生 Markdown (ms-markdown)](https://ext.dcloud.net.cn/plugin?name=ms-markdown) | 免网页容器原生渲染，支持 AI 流式光标、代码复制与长文档加速 |
| [Markdown 编辑器 (ms-editor)](https://ext.dcloud.net.cn/plugin?name=ms-editor) | 格式化工具条、插图回调、字数统计与实时预览 |
| [关系图画布 (ms-graph)](https://ext.dcloud.net.cn/plugin?name=ms-graph) | 原生 2D Canvas 树状、力导向与分层 DAG 布局 |
| [磨砂与液态玻璃 (ms-blur)](https://ext.dcloud.net.cn/plugin?name=ms-blur) | iOS 26+ 原生液态玻璃交互光泽，其余端自动降级为毛玻璃或磨砂材质 |
| [原生相机与扫码 (ms-camera)](https://ext.dcloud.net.cn/plugin?name=ms-camera) | 拍照、录像、变焦、前后摄切换、闪光灯与实时扫码 |
| [SVG 矢量图 (ms-svg)](https://ext.dcloud.net.cn/plugin?name=ms-svg) | 本地路径与内联源码动态着色，内置鸿蒙缓存解码 |
| [安全网页容器 (ms-webview)](https://ext.dcloud.net.cn/plugin?name=ms-webview) | 自带导航栏、加载态与默认拒绝的主机白名单校验 |

## 主题与品牌定制

组件全部由 CSS 变量驱动，在全局样式中覆盖主色即可换肤（内置亮/暗双色与 4 套品牌预设）：

```scss
page { --ms-color-primary: #6155f5; }
.ms-theme-dark { --ms-color-primary: #6d7cff; }
```

完整的亮暗手动切换、系统跟随、导航栏配色同步、局部主题覆盖与隐私授权延迟激活说明，请见 [在线文档](https://mugsun.com/uniappx/)。

## 开源支持与反馈

> ⭐ 151 个组件与 9 套生产模板全部 **MIT 开源免费**，无加密、无收费墙。如果 Mugsun UI 帮你的项目省下了时间，欢迎去 [GitHub 点一颗 Star](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，也欢迎在 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues) 反馈建议。

内置图标取自 [Remix Icon](https://remixicon.com/) 4.6.0（Apache-2.0），详见 [字体子集说明](https://github.com/mugsun/mugsun-uniappx-ui/blob/main/uni_modules/ms-ui/styles/FONT-SUBSET.md)。
