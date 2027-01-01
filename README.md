<div align="center">
  <a href="https://mugsun.com/uniappx/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://mugsun.com/logo-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="https://mugsun.com/logo.svg" />
      <img src="https://mugsun.com/logo.svg" alt="Mugsun" width="220" />
    </picture>
  </a>

  <h1>mugsun-uniappx-ui</h1>

  <p><strong>原生为 uni-app x 蒸汽模式与标准 TypeScript 打造的五端 UI 组件库：151 个组件、9 套生产场景模板，内置 <code>llms.txt</code> 与 <code>registry.json</code>，100% MIT 开源。</strong></p>

  <p>
    <a href="https://github.com/mugsun/mugsun-uniappx-ui/releases/latest"><img src="https://img.shields.io/github/v/release/mugsun/mugsun-uniappx-ui?style=flat-square&color=1d84ff" alt="Release" /></a>
    <a href="https://github.com/mugsun/mugsun-uniappx-ui/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/mugsun/mugsun-uniappx-ui/ci.yml?branch=main&style=flat-square&label=CI" alt="CI" /></a>
    <a href="#组件与扩展包"><img src="https://img.shields.io/badge/components-151-2B9939?style=flat-square" alt="151 Components" /></a>
    <a href="#五端原生渲染矩阵"><img src="https://img.shields.io/badge/platforms-5-006ee6?style=flat-square" alt="5 Platforms" /></a>
    <a href="https://www.dcloud.io/hbuilderx.html"><img src="https://img.shields.io/badge/HBuilderX-%E2%89%A55.38-42B883?style=flat-square" alt="HBuilderX >= 5.38" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/github/license/mugsun/mugsun-uniappx-ui?style=flat-square&color=2ea44f" alt="License: MIT" /></a>
  </p>

  <p>
    <strong>简体中文</strong> · <a href="./README.en.md">English</a>
    &nbsp;&nbsp;|&nbsp;&nbsp;
    <a href="https://mugsun.com/uniappx/">在线文档</a> ·
    <a href="https://mugsun.com/demo/">在线演示</a> ·
    <a href="https://ext.dcloud.net.cn/plugin?name=ms-ui">DCloud 插件市场</a> ·
    <a href="https://gitee.com/mugsun/mugsun-uniappx-ui">Gitee 镜像</a> ·
    <a href="./CHANGELOG.md">更新日志</a>
  </p>
</div>

<p align="center">
  <img src="./docs/assets/showcase/showcase-platforms.png" alt="Mugsun UI 四端真机实拍：iOS 26 原生液态玻璃、Android 蒸汽真机、HarmonyOS 与微信小程序" width="100%" />
</p>

<p align="center"><sub>四端真机实拍（iOS 26 原生液态玻璃 / Android 蒸汽真机 / HarmonyOS 原生直出 / 微信小程序），另支持 <a href="https://mugsun.com/demo/">Web H5 在线体验</a> 全部组件。</sub></p>

<details>
<summary>展开动态演示与核心差异化实拍（暗黑换肤动效 · 零依赖图表与 AI 思考链 · 9 套场景模板）</summary>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/assets/showcase/demo-theme-studio.gif" alt="实时暗黑切换、4 套品牌预设与工作台场景动态演示" width="280" /><br/>
      <sub>实时明暗切换 · 4 套品牌气质（微信绿 / 科技靛蓝 / 黑曜石）· 工作台场景</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/assets/showcase/demo-chart-ai.gif" alt="零依赖 2D Canvas 图表切换、AI 深度思考与流式对话动态演示" width="280" /><br/>
      <sub>零依赖 2D Canvas 图表交互 · AI 深度思考（<code>ms-thinking</code>）· 流式对话（<code>ms-chat</code>）</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./docs/assets/showcase/showcase-features.png" alt="Mugsun UI 核心能力实拍：9 套生产级场景模板、AI 流式对话与思考链、原生关系图与 60 FPS 自适应性能分级" width="100%" />
</p>

<p align="center"><sub>核心差异化能力：9 套生产级场景模板、AI 流式对话与思考链（<code>ms-chat</code> / <code>ms-thinking</code>）、原生关系图（<code>ms-graph</code>）与 60 FPS 自适应性能分级（<code>perf-lab</code>）。</sub></p>

</details>

## 为什么选择 Mugsun UI

- **从零原生蒸汽 + 标准 TypeScript**：专为 uni-app x 蒸汽模式与样式隔离 2.0 编写（非旧版 H5 样式搬运），一份 `<script setup lang="ts">` 源码覆盖 Android、iOS、HarmonyOS NEXT（6.0+）、微信小程序与 Web 五端原生/跨端渲染。
- **151 个组件 + 9 套生产场景模板**：覆盖基础、表单、导航、展示、反馈、**AI 对话套件**（流式消息、深度思考折叠、快捷提示词、引用角标、语音输入、原生 Markdown）、可视化与业务合规套件，附带 9 套可整页复制的生产页面（`pages/scene/`）。
- **AI-Native 与 IDE 一等公民**：随包提供 `llms.txt`、`llms-index.json`（≤ 30 KB）、`llms-full.txt`、`registry.json`、`SKILL.md`、`web-types.json` 与 `components.d.ts`，外加 388 个离线字体图标（零外链 CDN）与 16 场景双色矢量插画。
- **旗舰原生质感 + 自适应稳帧引擎**：内置亮/暗三层表面层次、WCAG AA 对比度、4 套品牌主题、大字号与减动效无障碍；`ms-blur` 在 iOS 26+ 支持原生 `<glass-effect-view>` 液态玻璃，`perf-tier` 按设备档位与帧率自动降级保流畅。
- **上架过审省心 + 18 项自动化门禁**：核心包 `ms-ui` 零敏感系统权限，相机/图表/网页容器/合规拆为 9 个按需扩展包；内置 `consentGranted: false` 隐私授权前置门禁，门禁包含 59 条 AST 规则与状态机属性验证。

## 60 秒快速开始

> 环境要求：[HBuilderX](https://www.dcloud.io/hbuilderx.html) **5.38+**（推荐 **5.39+**，解锁 iOS 26 原生液态玻璃、`caret-color` 与最新蒸汽能力）。
>
> **新项目推荐直接起手**：使用已预配好 `manifest.json`、`theme.json`、`pages.json` 与暗黑同步的 `mugsun-app` 基座模板（暂未公开，文档见 [mugsun.com/app/](https://mugsun.com/app/)），省去逐项配置。

### 1. 安装核心包并开启蒸汽模式

通过 [DCloud 插件市场](https://ext.dcloud.net.cn/plugin?name=ms-ui) 在 HBuilderX 中一键导入 `ms-ui`（9 个扩展包已同步上架并自动解析依赖），或直接复制本仓库 `uni_modules/ms-ui` 至项目根目录，并确认 `manifest.json` 已开启蒸汽模式与标准 TypeScript：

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

在 `App.uvue` 中引入总样式入口：

```scss
/* App.uvue <style lang="scss"> */
@import './uni_modules/ms-ui/styles/index.scss';
```

如需统一配置主题模式、品牌预设、字号缩放、语言或隐私延迟采集，可在 `App.uvue` 的 `onLaunch`（或 `main.ts`）中调用 `setupMsUI()`：

```ts
// App.uvue <script setup lang="ts">（可选）
import { setupMsUI } from '@/uni_modules/ms-ui'

onLaunch(() => {
  setupMsUI({
    themeMode: 'auto',     // 'auto' | 'light' | 'dark'
    preset: 'default',     // 'default' | 'obsidian' | 'wechat' | 'indigo'
    scale: 'normal',       // 'normal' | 'lg'
    locale: 'zh-CN',       // 'zh-CN' | 'en-US'
    consentGranted: true,  // 上架合规可设为 false，用户同意后再调 grantMsConsent()
  })
})
```

让 `manifest.json` 的 `app.defaultAppTheme` 与 `themeMode` 保持一致，避免启动时先显示另一套颜色。若设置了 `app-ios` 或 `app-android` 的同名选项，也要检查覆盖值。

**可选诊断（v1.1.5+）** 默认关闭。在 `main.ts` 创建应用后调用 `const detach = attachMsErrorHandler(app)`，它会保留原有 Vue 错误处理器。在上面的初始化中合并 `diagnostics: { enabled: true }`，最小写法为 `setupMsUI({ diagnostics })`。从 `@/uni_modules/ms-ui` 导入这些函数。

用 `setMsDiagnosticHandler(handler)` 接收单条事件，用 `const stop = onMsDiagnosticsChanged(refresh)` 监听变化并在 `refresh` 中读取 `getMsDiagnostics()`。宿主负责上报。撤回授权会清空缓存。结束监听时调用 `stop()`，移除全局回调和错误处理器时分别调用 `setMsDiagnosticHandler(null)` 与 `detach()`。

### 3. 在页面中使用组件

组件由 easycom 自动注册。`<ms-page>` 默认开启 `autoTheme`，自动应用明暗主题、品牌预设和字号。自定义页面根节点时，从 `@/uni_modules/ms-ui` 导入 `msThemeClass` 并在根 `<view>` 绑定 `:class="msThemeClass('page')"`。两种页面都在 `onPageShow` 调用 `syncMsNavBar()` 同步原生导航栏。

```vue
<template>
  <ms-page title="首页">
    <ms-button theme="primary" @click="onSubmit">立即提交</ms-button>
    <ms-button variant="outline" size="sm">取消</ms-button>
    <template #overlay>
      <ms-feedback-host />
    </template>
  </ms-page>
</template>

<script setup lang="ts">
import { showMsToast, syncMsNavBar } from '@/uni_modules/ms-ui'

onPageShow(() => {
  syncMsNavBar()
})

function onSubmit(): void {
  showMsToast({ message: '已提交', type: 'success' })
}
</script>
```

<details>
<summary>完整配置清单（弹窗页 / 微信小程序 / TS 补全 / CLI <code>src/</code> 目录）</summary>

1. 运行下方命令，直接打印可直接粘贴的 `manifest.json`、`theme.json`、`pages.json`（含 `ms-feedback-dialog` 与微信小程序 6 项内部静态子组件 `usingComponents`）、`tsconfig.json`、`App.uvue` 与首页模板：

```bash
node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs . --print-snippets
```

2. 若使用 CLI 创建的工程，请将 `theme.json`、`pages.json`、`App.uvue`、`pages/` 放在 `src/` 下，并在 `App.uvue` 使用相对路径引入 `../uni_modules/ms-ui/styles/index.scss`（或 `@/uni_modules/ms-ui/styles/index.scss`）。
3. 常见翻车排查（暗黑不生效、图标空白、原生弹窗回退、小程序组件静默消失等）见 [接入清单与排障](https://mugsun.com/uniappx/troubleshooting)。

</details>

### 4. AI-Native 开发流与工程体检

将 `uni_modules/ms-ui` 接入项目后，AI 编程助手与 IDE 可直接读取随包附带的机器可读资产，避免幻觉属性与蒸汽红线违规：

| 随包资产 | 用途 |
| --- | --- |
| [`uni_modules/ms-ui/llms.txt`](./uni_modules/ms-ui/llms.txt) | 151 个组件速查索引与接入规范入口 |
| [`uni_modules/ms-ui/llms-index.json`](./uni_modules/ms-ui/llms-index.json) | ≤ 30 KB 轻量组件索引，`p/e` 为属性和事件摘要，`x` 为完整公开方法名列表 |
| [`uni_modules/ms-ui/llms-full.txt`](./uni_modules/ms-ui/llms-full.txt) | 全量 Props、Events、Slots 与 `defineExpose` API 手册 |
| [`uni_modules/ms-ui/registry.json`](./uni_modules/ms-ui/registry.json) | 151 个组件源码路径、模块归属与组件依赖图 |
| [`uni_modules/ms-ui/SKILL.md`](./uni_modules/ms-ui/SKILL.md) | 面向下游应用的蒸汽模式集成与红线指南 |
| [`uni_modules/ms-ui/web-types.json`](./uni_modules/ms-ui/web-types.json) / [`types/components.d.ts`](./uni_modules/ms-ui/types/components.d.ts) | HBuilderX / JetBrains / VS Code 模板智能补全与全局类型 |

发版前可在下游应用根目录执行零依赖体检脚本，自动排查接入遗漏与蒸汽规范风险：

```bash
node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs .
```

## 架构一览

```mermaid
flowchart LR
  SRC["单一标准 TS 源码<br/>uni-app x 蒸汽模式 · 样式隔离 2.0"]
  CORE["核心包 ms-ui<br/>137 个组件 · 零敏感权限 · CSS 变量"]
  EXT["9 个按需扩展包<br/>ms-kits / chart / markdown / blur / camera 等"]
  PLAT["五端原生与 Web 输出<br/>Android · iOS · HarmonyOS · 微信小程序 · Web"]

  SRC --> CORE
  SRC --> EXT
  EXT -.->|"自动依赖"| CORE
  CORE --> PLAT
  EXT --> PLAT
```

核心包 `ms-ui` 严格不触碰定位、相机、支付、分享等敏感系统能力；重型可视化与合规组件独立拆分为 9 个 `uni_modules/ms-*` 扩展包，确保主包体积轻量与各应用商店审核一次通过。

## 五端原生渲染矩阵

| 平台 | 最低要求 | 渲染内核与专属增强 |
| --- | --- | --- |
| **Android** | Android 6.0+ | 蒸汽模式原生渲染（UTS 编译）；内置系统权限用途浮层（`ms-permission-banner`）与原生刷新色 |
| **iOS** | iOS 15.0+ | 蒸汽模式原生渲染（UTS 编译）；iOS 26+ 支持原生 `<glass-effect-view>` 液态玻璃（`ms-blur`） |
| **HarmonyOS NEXT** | HarmonyOS 6.0+ | 蒸汽模式原生渲染（UTS 编译）；内置鸿蒙本地缓存 SVG 解码与系统返回栈托管 |
| **微信小程序** | 支持 uni-app x 的基础库 | 共用同一份源码，无敏感权限污染、内嵌精简字体子集与轻量主包控制 |
| **Web (H5)** | 现代桌面 / 移动浏览器 | 共用同一份源码，`ms-chart` 默认 2D Canvas 零依赖直出并可选接入完整 Apache ECharts 6 `:option`，支持键盘 `Escape` 返回栈 |

## 组件与扩展包

全库共 **10 个 `uni_modules/ms-*` 组件包**、**151 个组件**（**140 个主组件** + **8 个伴生子组件** + **3 个兼容组件**）与 **9 套可整页复制的生产场景模板**。完整属性、事件与交互示例见 [在线文档](https://mugsun.com/uniappx/) 与 [在线演示](https://mugsun.com/demo/)。

### 10 个 `uni_modules/ms-*` 组件包

| 组件包 | 组件数 | 定位与依赖说明 |
| --- | ---: | --- |
| [`ms-ui`](./uni_modules/ms-ui/README.md) | 137 | **核心包**：基础、表单、导航、展示、反馈、AI 对话与媒体组件，零敏感权限，内置 388 个离线图标 |
| [`ms-kits`](./uni_modules/ms-kits/readme.md) | 6 | **业务合规套件**：隐私授权弹窗、Android 权限用途浮层、证件/车牌输入、收银台、登录协议栏、分享海报（依赖 `ms-ui`） |
| [`ms-chart`](./uni_modules/ms-chart/readme.md) | 1 | **跨端图表**：8 种常用图表简写；五端内置 2D Canvas 零依赖直出，Web 端可选安装 `echarts` 接入完整 Apache ECharts 6（依赖 `ms-ui`） |
| [`ms-markdown`](./uni_modules/ms-markdown/readme.md) | 1 | **原生 Markdown**：免 `<web-view>` 原生渲染，支持 AI 流式光标、代码复制与长文档 `fastMode`（依赖 `ms-ui`） |
| [`ms-editor`](./uni_modules/ms-editor/readme.md) | 1 | **Markdown 编辑器**：带格式化工具条、插图回调、字数统计与实时预览（依赖 `ms-ui`、`ms-markdown`） |
| [`ms-graph`](./uni_modules/ms-graph/readme.md) | 1 | **关系图画布**：原生 2D Canvas 树状、力导向与分层 DAG 布局（依赖 `ms-ui`） |
| [`ms-blur`](./uni_modules/ms-blur/readme.md) | 1 | **磨砂与液态玻璃**：iOS 26+ 原生 `<glass-effect-view>`，Web 与小程序 `backdrop-filter`，其余端自动降级（依赖 `ms-ui`） |
| [`ms-camera`](./uni_modules/ms-camera/readme.md) | 1 | **原生相机与扫码**：封装原生 `<camera>` 的取景、拍照、录像、变焦与实时扫码容器（依赖 `ms-ui`） |
| [`ms-svg`](./uni_modules/ms-svg/readme.md) | 1 | **SVG 矢量图**：支持本地路径与内联源码动态着色，内置鸿蒙缓存解码（依赖 `ms-ui`） |
| [`ms-webview`](./uni_modules/ms-webview/readme.md) | 1 | **安全网页容器**：带导航工具条、加载态与默认拒绝的主机白名单校验（依赖 `ms-ui`） |

### 151 个组件能力全景

| 分组 | 主推数 | 覆盖能力与代表组件 |
| --- | ---: | --- |
| 基础 | 19 | 按钮、离线图标、单元格、局部主题容器、安全区、间距、一键复制、过渡动效（`ms-button`、`ms-icon`、`ms-config-provider`、`ms-safe-area`） |
| 表单 | 27 | 输入框、表单校验、滚轮/日期/省市区选择器、日历、时段选择、验证码、手写签名、上传（`ms-input`、`ms-form`、`ms-picker`、`ms-calendar`） |
| 导航 | 17 | 页面框架、导航栏、底部标签栏、吸底操作栏、选项卡、索引栏、步骤条（`ms-page`、`ms-navbar`、`ms-tabbar`、`ms-action-bar`） |
| 展示 | 31 | 表格、虚拟列表、分页列表、瀑布流、富文本、时间轴、条形码与二维码、水印（`ms-table`、`ms-virtual-list`、`ms-list-page`、`ms-waterfall`） |
| 反馈 | 16 | 轻提示、模态弹窗、弹层、抽屉、浮动面板、下拉菜单、滑动操作、操作引导（`ms-toast`、`ms-modal`、`ms-popup`、`ms-floating-panel`） |
| AI 与媒体 | 18 | AI 流式对话、对话输入栏、深度思考折叠、提示词胶囊、引用角标、指令条、语音输入、图片裁剪（`ms-chat`、`ms-thinking`、`ms-prompts`、`ms-voice-input`） |
| 进阶与可视化 | 6 | 跨端图表、关系图画布、Markdown 编辑器、扁平树、词云与页内调试面板（`ms-chart`、`ms-graph`、`ms-editor`、`ms-tree-flat`） |
| 业务合规套件 | 6 | 隐私合规弹窗、Android 权限用途浮层、国内证件/车牌输入、收银台、登录协议栏、分享海报（`ms-kits`） |

<details>
<summary>查看 9 套可整页复制的生产场景模板（<code>pages/scene/</code>）</summary>

| 场景模板 | 覆盖场景 |
| --- | --- |
| `app-shell.uvue` | 三页签完整应用壳（工作台 / 消息 / 我的）：滚动渐变导航栏、KPI 滚动数据卡、应用宫格、待办列表与底部标签栏 |
| `form-login.uvue` | 验证码与密码双方式登录：倒计时发码、协议勾选确认弹窗与第三方登录入口 |
| `form-create.uvue` | 复杂业务录入页：七段分组表单、完成度进度条、联动校验、上传/签名/滑动验证、本地草稿与吸底提交栏 |
| `feed-list.uvue` | 消息会话列表：下拉刷新、触底加载、搜索与分段筛选、骨架屏/空态、未读徽标、左滑操作与删除撤销提示条 |
| `content-waterfall.uvue` | 双列不等高内容发现瀑布流：频道选项卡、下拉刷新、双列骨架屏、按比例防抖占位与点赞交互 |
| `nav-search-header.uvue` | 搜索全流程页：导航搜索栏、搜索历史与清空确认、双列热门榜单、输入联想高亮与分段排序结果列表 |
| `drawer-panel.uvue` | 工单排序与多维筛选页：顶部排序栏、状态快捷标签与底部弹出（`ms-popup`）草稿式多维筛选面板 |
| `settings.uvue` | 系统设置页：账号安全等级卡、安全与通知开关、亮暗外观、4 套品牌预设、适老化大字、语言切换与确认弹窗 |
| `perf-lab.uvue` | 性能压测实验室：设备档位与实时 FPS 监测、视效降级对照、4K 行列表、1K 卡片瀑布流、5 万字长文档与 120Hz 跟手拖拽 |

</details>

## 设计令牌、暗色模式与无障碍

| 能力维度 | 实现机制与内置规范 |
| --- | --- |
| **纯 CSS 变量令牌** | 全组件统一消费 `var(--ms-*, #{$ms-*})`（禁止变量嵌套），亮/暗三层表面层次、浮层底色（`--ms-color-bg-elevated`）与遮罩前景色（`--ms-color-on-overlay`） |
| **亮/暗双模式** | `<ms-page>` 默认开启 `autoTheme`，自定义根节点调用 `msThemeClass('page')`，在 `onPageShow` 用 `syncMsNavBar()` 同步原生导航栏 |
| **4 套预设 + 局部换肤** | 内置 `default` / `obsidian` / `wechat` / `indigo` 4 套品牌预设；`<ms-config-provider>` 支持暗页嵌亮卡、亮页嵌暗卡及局部品牌色派生 |
| **WCAG AA 与无障碍** | 语义色板遵循 WCAG AA 对比度；内置 `.ms-scale-lg` 适老化大字模式、纯 JS 减动效运行时（`.ms-reduced-motion`）与语义无障碍属性绑定 |
| **自适应稳帧引擎** | `perf-tier` 按设备档位与实时帧率自动切换 `high` / `balanced` / `low`，低端机自动剥离高开销模糊与阴影 |
| **隐私前置门禁** | `setupMsUI({ consentGranted: false })` 在同意前阻断设备与系统信息读取。同意后调用 `grantMsConsent()`，撤回时调用 `revokeMsConsent()` 复位 UI 内存授权 |
| **离线图标与多语言** | 内置 Remix Icon 4.6.0（Apache-2.0）388 个离线命名图标与 16 场景双色 SVG 插画；内置 `zh-CN` / `en-US` 并支持 `registerMsMessages()` 扩展任意语种 |

覆写全局品牌主色只需几行样式：

```scss
page {
  --ms-color-primary: #6155f5;
}

.ms-theme-dark {
  --ms-color-primary: #6d7cff;
}
```

完整主题 API 与局部覆写规范见 [`ms-ui` 说明](./uni_modules/ms-ui/README.md) 与 [在线文档](https://mugsun.com/uniappx/)。

## AI 编程助手与 TypeScript 补全

- **Agent Skill 一键接入**：安装 [mugsun-skills](https://github.com/mugsun/mugsun-skills) 中的 [`mugsun-ui`](https://github.com/mugsun/mugsun-skills/blob/main/skills/mugsun-ui/SKILL.md)（或直接复制本仓整个 [`skills/ms-ui/`](./skills/ms-ui/) 目录（含 `references/`）至项目的 `.agents/skills/`、`.claude/skills/` 或 `.cursor/skills/`），AI 编程助手即可自动遵循蒸汽模式规范、精准检索 151 个组件 API 并调用 `ms-ui-doctor.mjs` 体检。
- **结构化 AI 索引**：在线文档提供 [uniappx/llms.txt](https://mugsun.com/uniappx/llms.txt) 与 [llms-full.txt](https://mugsun.com/uniappx/llms-full.txt)，核心包随包附带 `llms-index.json`（≤ 30 KB）与 `registry.json`。
- **TypeScript 模板补全与蒸汽字节码说明**：在业务工程 `tsconfig.json` 的 `include` 中添加 `"uni_modules/ms-ui/types/components.d.ts"`（或在 `App.uvue` 引入 `@/uni_modules/ms-ui`），即可获得全部 151 个组件的属性、事件、插槽与 `defineExpose` 方法提示。本库面向 uni-app x **蒸汽字节码模式 + 标准 TypeScript**（`vapor-render-target: "bytecode"`, `vapor-default-script-lang: "ts"`），内部按需使用 `WeakMap` 与标准 TS 泛型，不面向非字节码纯原生 UTS 转译模式。

## 本地运行与质量门禁

本演示仓库是标准 HBuilderX uni-app x 工程（不含 `npm run dev` / `npm run build` Vite 脚本）。请使用 HBuilderX 5.38+ 打开仓库根目录运行至浏览器、微信开发者工具、Android、iOS 或 HarmonyOS。提交 PR 前请运行全部 18 项门禁，覆盖 59 条蒸汽模式 AST 规则、样式与生命周期、回归测试、更新日志、录屏工具、TypeScript 契约及 Agent Skill 同步检查与自测。`--ci` 仅在缺少本机对标目录时跳过 `peer-copy-check`。

第 7b 项 `module-release-parity` 按各包版本标签检查运行时改动，标签不可用时回退到 `--base <ref>`。开发时未升版会有警告。发布前运行 `npm run verify -- --release`，未升版或缺少基线都会阻止发布。版本记录或常量不一致、扩展引用缺失在两种模式下都会失败。

```bash
npm install
npm run verify -- --ci
npm run doctor
```

## Mugsun 开源生态

| 仓库 | 版本 | 定位 |
| --- | --- | --- |
| [mugsun-boot](https://github.com/mugsun/mugsun-boot) | `v1.1.0` | Spring Boot 4 模块化后端（权限、多租户、工作流、埋点、GIS、AI，六库方言） |
| [mugsun-pc](https://github.com/mugsun/mugsun-pc) | `v1.1.0` | Vue 3.5 + Vite 7 + Element Plus 管理后台，动态菜单权限与亮暗双主题 |
| [mugsun-core](https://github.com/mugsun/mugsun-core) | `v1.1.0` | Maven Central 公共基座（BOM + 零 Spring 工具包 + 17 个 Spring Boot 4 Starter） |
| [mugsun-track](https://github.com/mugsun/mugsun-track) | `v1.0.0` | 自托管浏览器埋点 SDK（`@mugsun/track-web`，行为、Web Vitals、错误与会话回放） |
| **[mugsun-uniappx-ui](https://github.com/mugsun/mugsun-uniappx-ui)** | **`v1.1.6`** | **原生 uni-app x 蒸汽模式五端 UI 组件库（151 个组件 + 9 套场景模板）** |
| `mugsun-app`（暂未公开） | `v1.1.0` | 跨端 uni-app x 应用基座模板，预配 `ms-ui`、暗黑主题、合规与后端对接（[文档](https://mugsun.com/app/)） |
| [mugsun-docs](https://github.com/mugsun/mugsun-docs) | `v1.1.0` | 双语文档站 [mugsun.com](https://mugsun.com/) 与 `llms.txt` 源码 |
| [mugsun-skills](https://github.com/mugsun/mugsun-skills) | `v2.0.0` | 19 套 Agent Skills 工程化协作技能包（含 `mugsun-ui` 蒸汽开发、技术文章、规划、多库迁移、TDD、巡检与审查） |

> ⭐ **100% MIT 开源，无加密包、无商业墙。** 如果 Mugsun UI 帮你的 uni-app x 项目省下了搭建与适配时间，欢迎点亮右上角的 **Star**，或在 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues) 提出建议与需求。

## 参与贡献与许可

- 提交前请阅读[贡献指南](./CONTRIBUTING.md)与[提交规范](./.github/COMMIT_CONVENTION.md)；安全漏洞请按 [SECURITY.md](./SECURITY.md)（或组织安全策略 [SECURITY.md](https://github.com/mugsun/.github/blob/main/SECURITY.md)）私下报告，切勿开启公开 Issue。
- 本项目采用 [MIT](./LICENSE) 协议开源。内置图标取自 [Remix Icon](https://remixicon.com/) 4.6.0（Apache-2.0），详见 [FONT-SUBSET.md](./uni_modules/ms-ui/styles/FONT-SUBSET.md)。
- 社区致谢：感谢 [LINUX DO](https://linux.do/) 社区的技术交流与支持。
