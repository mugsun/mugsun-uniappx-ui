# mugsun-uniappx-ui

[文档](https://docs.mugsun.com/uniappx/) | [在线演示](https://docs.mugsun.com/demo/) | [更新日志](./CHANGELOG.md)

[![HBuilderX](https://img.shields.io/badge/HBuilderX-%E2%89%A5%205.38%20(5.39%20%E6%8E%A8%E8%8D%90)-brightgreen)](https://www.dcloud.io/hbuilderx.html)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

ms-ui 是 mugsun 的 uni-app x 组件库。组件用蒸汽模式和 TypeScript 编写，标签以 `ms-` 开头。

全库共 151 个组件（含 `ms-ui` 核心库、`ms-kits` 业务合规与高频套件及独立按需可视化/媒体增强包）。现已完成 Web、微信小程序、iOS 模拟器、Android 真机与 HarmonyOS 6.0+ 五端蒸汽实测认证。

![演示工程的四个页面](https://docs.mugsun.com/readme/uniappx-demo.png)

上图从左到右是演示工程的首页、按钮、图表和设置页，首页用的是深色主题。不用安装也能在[在线演示](https://docs.mugsun.com/demo/)里操作每个组件。

> [!NOTE]
> 当前为 **`ms-ui v1.0.0`** 首个正式开源版本（MIT 许可），具备 **48 项 AST 静态门禁**与状态机属性测试、WCAG AA 对比度与暗黑浮层层级、16 场景统一分层 SVG 1.1 矢量插画、智能低端机 FPS 动态降级（`perf-tier`）、`<ms-page>` 轻量化架构、隐私延迟采集、双语及可扩展国际化与全套 AI-Native 分发资产。

## 运行演示工程

需要 [HBuilderX](https://www.dcloud.io/hbuilderx.html) 5.38 或更高版本，强烈建议 **5.39 及以上**（完整享受 iOS 26 原生 `<glass-effect-view>` 液态玻璃、`caret-color`、`picker-view` `indicator-class`、`android-refresher-color`、纯 CSS `@keyframes` 动效与 `<waterflow>`/`scroll-anchoring` 全量蒸汽性能优化）。

1. 在 HBuilderX 里选择「文件 → 打开目录」，打开仓库的根目录。不要只打开 `uni_modules/ms-ui`。
2. 运行到浏览器、微信开发者工具、iOS 模拟器、Android 真机或 HarmonyOS 模拟器。
3. 首页 `pages/index/index` 按分组列出所有演示页，最上面一组是场景页。

根目录的 `package.json` 只有维护脚本用到的 Node 依赖，组件库不通过 npm 发布。

## 在自己的工程里使用（两行零摩擦开箱即用）

1. 把 `uni_modules/ms-ui` 复制到你的工程的 `uni_modules/` 目录（零敏感权限模块污染）。
2. 需要业务合规/支付/权限浮层或图表/Markdown 等可选包时，再按需复制 `uni_modules/ms-kits`、`uni_modules/ms-chart` 等独立目录。
3. 在 `App.uvue` 中仅需两行完成主题、4 套品牌气质预设、适老化大字、国际化、微触觉与内置图标字体初始化：

```scss
/* App.uvue <style lang="scss"> */
@import '@/uni_modules/ms-ui/styles/index.scss';
```

```ts
// App.uvue <script setup lang="ts">
import { setupMsUI } from '@/uni_modules/ms-ui'

onLaunch(() => {
	setupMsUI({
		themeMode: 'auto',
		preset: 'default', // default | obsidian | wechat | indigo
		scale: 'normal', // normal | lg（适老化大字）
		locale: 'zh-CN', // zh-CN | en-US
	})
})
```

4. 在页面里直接写标签。easycom 会自动按需注册组件，不需要 import（即使忘了调用 `setupMsUI`，`<ms-icon>` 也会自动兜底加载图标字体）：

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

第 3、4 步里的图标字体三端各用各的：微信小程序的样式读不了包内的字体文件，用的是内嵌了字体的样式；App 用 ttf，Web 用 woff2。少了对应的一步，那一端的图标显示不出来。

你的工程需要开启蒸汽模式：在 `manifest.json` 的可视化界面勾选蒸汽模式，对应源码里 `uni-app-x` 节点的 `"vapor": true`。

## 有哪些组件

| 分组 | 数量 | 例如 |
| --- | --- | --- |
| 基础 | 19 | `ms-button`、`ms-icon`、`ms-cell`、`ms-safe-area`、`ms-space`、`ms-copy` |
| 表单 | 27 | `ms-input`、`ms-picker`、`ms-calendar`、`ms-between-time`、`ms-otp-input` |
| 导航 | 17 | `ms-navbar`、`ms-tabbar`、`ms-page`、`ms-footer-bar`、`ms-action-bar` |
| 展示 | 31 | `ms-table`、`ms-list-page`、`ms-virtual-list`、`ms-html`、`ms-timeline`、`ms-descriptions` |
| 反馈 | 16 | `ms-toast`、`ms-modal`、`ms-popup`、`ms-floating-panel` |
| AI 与媒体 | 18 | `ms-chat`、`ms-chat-composer`、`ms-thinking`、`ms-prompts`、`ms-audio`、`ms-voice-input` |
| 进阶与可视化 | 6 | `ms-chart`、`ms-graph`、`ms-editor`、`ms-tree-flat`、`ms-text-cloud`、`ms-devtool` |
| 业务套件（`ms-kits`） | 6 | `ms-privacy-modal`、`ms-permission-banner`、`ms-china-input`、`ms-pay-sheet`、`ms-auth-bar`、`ms-share-sheet` |

上表对应首页目录收录的 140 个主推演示项；另保留 3 个向后兼容演示页（`ms-code-input`、`ms-more`、`ms-swiper-fx`）与 8 个配套子组件（含 `ms-form-item`、`ms-cell-group`、`ms-feedback-host`），全库合计 **151 个组件**。

每个组件的属性、事件和插槽见[文档站](https://docs.mugsun.com/uniappx/)，每一页都带可以操作的演示。

`pages/scene/` 下还有 9 个完整场景页与性能压测页，用组件拼出了登录、设置、列表、表单与压测实验室等常见页面，可以直接参考。

除核心库 `ms-ui` 外，其余 9 个可选套件与插件各自是独立的 `uni_modules` 目录，用到哪个复制哪个：

| 插件 / 套件 | 作用 |
| --- | --- |
| [ms-kits](./uni_modules/ms-kits/LLM.md) | 业务合规与高频套件（隐私弹窗、权限用途浮层、证件与号牌输入、收银台、登录合规栏、分享海报） |
| [ms-chart](./uni_modules/ms-chart/readme.md) | 内置 Apache ECharts 6 引擎，支持标准 `:option` 与八种零配置常用图表 |
| [ms-graph](./uni_modules/ms-graph/readme.md) | 用 canvas 画的关系图，有树、力导向和分层三种布局 |
| [ms-markdown](./uni_modules/ms-markdown/readme.md) | 渲染 Markdown，不依赖 webview |
| [ms-editor](./uni_modules/ms-editor/readme.md) | Markdown 源码编辑器，带工具条和实时预览 |
| [ms-camera](./uni_modules/ms-camera/readme.md) | 相机取景框，带拍照、翻转与扫码模式 |
| [ms-webview](./uni_modules/ms-webview/readme.md) | 网页容器，带导航工具条和主机白名单 |
| [ms-svg](./uni_modules/ms-svg/readme.md) | 显示 SVG，支持内联源码、着色与鸿蒙本地缓存解码 |
| [ms-blur](./uni_modules/ms-blur/readme.md) | 磨砂遮罩层（支持 iOS 26 原生 `<glass-effect-view>` 液态玻璃与多端磨砂降级） |

除 `ms-blur` 外，可选插件都依赖 `ms-ui`。`ms-editor` 的预览还要用到 `ms-markdown`。

## 主题

默认配色为克制的现代原生美学（WCAG AA ≥ 4.5:1）：主色 `#006ee6`（暗色 `#0a74e6`），页面底色 `#f5f5f7`，暗色浮层采用独立光学抬升面 `--ms-color-bg-elevated`（`#252528`）与深色遮罩恒定前景色 `--ms-color-on-overlay`（`#ffffff`）。组件只读取 CSS 变量并自带令牌回退值，引入 `styles/index.scss` 后可一键切换 4 套品牌气质（`default`/`obsidian`/`wechat`/`indigo`）、适老化大字（`.ms-scale-lg`）与减动效模式（`.ms-reduced-motion`）。自定义颜色可在样式里覆盖变量：

```scss
page {
  --ms-color-primary: #6155f5;
}

.ms-theme-dark {
  --ms-color-primary: #6d7cff;
}
```

暗色主题由你的页面在根节点上加 `ms-theme-dark` 这个 class 来切换，组件自己不监听主题。

什么时候加这个 class 可以自己管，也可以交给库里的 `common/theme.ts`：它提供跟随系统、亮色、暗色三个模式，记住用户的选择，并让原生导航栏跟着变。用法见 [ms-ui 的说明](./uni_modules/ms-ui/README.md#跟随系统和手动切换)。

只跟着系统亮暗走、不做手动切换的，把引入的 `theme.scss` 换成 `theme-auto.scss`，页面不用加 class，见 [只跟随系统](./uni_modules/ms-ui/README.md#只跟随系统)。

底色分三层，页面自己的样式也按这三层取色：

| 变量 | 用在哪里 | 亮色 | 暗色 |
| --- | --- | --- | --- |
| `--ms-color-bg-page` | 页面底 | `#f5f5f7` | `#000000` |
| `--ms-color-bg` | 卡片、分组列表、顶栏和底栏 | `#ffffff` | `#1c1c1e` |
| `--ms-color-bg-muted` | 搜索框、默认按钮这类控件的填充 | `#e9e9ed` | `#2c2c2e` |

尺寸、圆角和间距这类设计变量是 SCSS 变量，都在 `uni_modules/ms-ui/styles/tokens.scss` 里。

App 端对 CSS 变量有两条限制。变量不能引用另一个变量，也就是不能写 `--a: var(--b)`。同一个变量的明暗两个值要用同一种颜色格式。

## 平台和版本

| 项目 | 说明 |
| --- | --- |
| HBuilderX | 5.38 或更高，强烈建议 5.39 及以上 |
| 运行模式 | uni-app x 蒸汽模式，`manifest.json` 里的 `uni-app-x.vapor` 为 `true` |
| 脚本 | 标准 TypeScript，`<script setup lang="ts">`，独立的逻辑文件是 `.ts` |
| 图标 | 取自 Ionicons，232 个图标都有实心和线性两款，另有 8 个品牌图标；字体文件随库提供，不用外部 CDN |
| 已验证的平台 | Web、微信小程序、iOS、Android、HarmonyOS 6.0+（五端全量实测认证） |

蒸汽模式目前只在 App 端生效。按官方说明，编译到 Web 和小程序时暂时以 VDOM 方式运行，同一份组件源码在这几端都能用。

### 从 uts 版本升级

早期版本的组件脚本是 `lang="uts"`。改成标准 TypeScript 以后，组件的属性、事件和插槽的名字与默认值都没有变，需要留意的有三点：

- HBuilderX 最低版本从 5.23 提高到 5.33。标准 TypeScript 脚本是 5.33 正式版才加入的。
- 传给组件的数据项和组件抛出的事件参数都是普通对象，类型写成 `Record<string, any>`，用 `item['label']` 这样的写法读写。`getString`、`getNumber`、`set` 这些 `UTSJSONObject` 的方法不能再用。
- 取不到的键返回 `undefined`，不再是 `null`。判断空值请写 `== null`，它对两种情况都成立。

## 代码结构

| 路径 | 内容 |
| --- | --- |
| `uni_modules/ms-ui/` | 核心库。组件在 `components/`，主题和设计变量在 `styles/`，主题运行时在 `common/`，顶层弹窗页在 `pages/`，类型提示在 `types/` 与 `web-types.json` |
| `uni_modules/ms-kits/` 等 9 个目录 | 可选增强套件与重型插件（业务套件、图表、关系图、Markdown、编辑器等） |
| `pages/index/` | 演示工程的首页 |
| `pages/demo/` | 组件演示页（分包按分类组织） |
| `pages/scene/` | 9 个完整场景页与压测页 |
| `styles/` | 演示工程专用样式（`demo-common.scss` / `scene-common.scss`，不随 `ms-ui` 分发） |
| `scripts/` | 检查脚本与工具脚本 |

## 和其他仓库的关系

```mermaid
flowchart LR
    APP["mugsun-app<br/>移动端应用"]
    UI["mugsun-uniappx-ui<br/>界面组件"]
    SDK["mugsun-uniappx-sdk<br/>原生能力"]
    BOOT["mugsun-boot<br/>后端"]

    APP -.->|"HTTP"| BOOT
    APP -.->|"计划引用"| UI
    APP -.->|"计划引用"| SDK
    UI -.->|"可选"| SDK
```

[mugsun-app](https://github.com/mugsun/mugsun-app) 和 [mugsun-uniappx-sdk](https://github.com/mugsun/mugsun-uniappx-sdk) 目前都还没有代码，图里的虚线都是计划中的关系。

## 目前的限制

- 没有发布到 npm 和 DCloud 插件市场，只能复制目录使用。
- `ms-blur` 开启 `glass` 时在 iOS 26+ 渲染原生 `<glass-effect-view>` 液态玻璃（iOS 15–25 降级系统毛玻璃）；Android 与鸿蒙受限于系统 CSS 清单暂不支持 `backdrop-filter`，自动降级为半透明磨砂底与微边。
- `ms-editor` 编辑的是 Markdown 源码，不是所见即所得。

## 参与贡献

改动组件后，请在仓库根目录先运行 `npm run verify`（全套 AST、样式、生命周期、演示与状态机门禁）确认全绿，再用 HBuilderX 把涉及的演示页在 Web、微信开发者工具、iOS 模拟器、Android 真机与 HarmonyOS 模拟器里核验无退化。

提交信息的格式见 [COMMIT_CONVENTION.md](./.github/COMMIT_CONVENTION.md)，其余约定见[贡献指南](./CONTRIBUTING.md)和 [AGENTS.md](./AGENTS.md)。

## 许可

MIT，见 [LICENSE](./LICENSE)。

内置的图标来自 [Ionicons](https://ionic.io/ionicons)，MIT 许可，版权声明和许可全文见 [FONT-SUBSET.md](./uni_modules/ms-ui/styles/FONT-SUBSET.md)。
