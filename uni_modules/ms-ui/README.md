# ms-ui

mugsun 的 uni-app x 蒸汽模式核心 UI 组件库（v1.0.0），包含 137 个核心组件，不依赖额外系统权限。

组件使用蒸汽模式和标准 TypeScript（`<script setup lang="ts">`）编写，标签以 `ms-` 开头，需要 HBuilderX ≥ 5.38，推荐 **5.39 及以上**。

每个组件的属性、事件和在线演示见 [docs.mugsun.com/uniappx](https://docs.mugsun.com/uniappx/)，AI 编码工具可直接阅读同目录 [LLM.md](./LLM.md) 与 [llms.txt](./llms.txt)。

## 安装

将整个 `ms-ui` 目录放进工程的 `uni_modules/`，在 `App.uvue` 中引入样式并初始化：

样式部分（`<style lang="scss">`）：

```scss
@import './uni_modules/ms-ui/styles/index.scss';
```

脚本部分（`onLaunch`）：

```ts
import { setupMsUI } from '@/uni_modules/ms-ui'

onLaunch(() => {
  setupMsUI({ themeMode: 'auto', preset: 'default', locale: 'zh-CN' })
})
```

内置图标字体按端自动加载（App 用 `ttf`，Web 用 `woff2`，微信小程序通过 `styles/index.scss` 内嵌 `@font-face`）。即使未主动调用 `setupMsUI()`，`<ms-icon>` 也会按需兜底加载字体。

## 使用

组件通过 easycom 自动注册，页面中直接写标签即可：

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

## 目录

| 路径 | 内容 |
| --- | --- |
| `components/ms-<名称>/ms-<名称>.uvue` | 组件源码与同目录 `LLM.md` 说明 |
| `styles/index.scss` | 默认总入口：聚合主题、品牌预设、大字缩放、减动效、性能分级与小程序图标字体 |
| `styles/theme.scss` | 明暗两套颜色 CSS 变量（配合页面类名 `.ms-theme-dark` 切换） |
| `styles/theme-auto.scss` | 仅跟随系统明暗时可替代 `theme.scss`，页面无需手动加类名 |
| `styles/theme-vars.scss` | `theme.scss`、`theme-auto.scss` 与 `ms-config-provider` 共用的明暗变量定义 |
| `styles/theme-presets.scss` | 4 套内置品牌色预设（`default` / `obsidian` / `wechat` / `indigo`） |
| `styles/tokens-core.scss` | 核心颜色、圆角、阴影、间距、字号与动效 SCSS 令牌 |
| `styles/tokens.scss` | 引入 `tokens-core.scss` 并附加组件尺寸令牌 |
| `styles/scale.scss` | 大字模式样式类（`.ms-scale-lg`） |
| `styles/motion.scss` | 减动效运行时样式类（`.ms-reduced-motion` / `.ms-motion-normal`） |
| `styles/perf.scss` | 性能分级降级样式类（`.ms-perf-high` / `.ms-perf-balanced` / `.ms-perf-low`） |
| `common/config.ts` | 统一初始化入口 `setupMsUI()` 与运行时配置 |
| `common/theme.ts` | 主题运行时：支持跟随系统、亮色、暗色及隐私延迟读取 |
| `common/consent.ts` | 隐私授权网关：`consentGranted` 与 `grantMsConsent()` 阻断同意前设备读取 |
| `common/motion.ts` | 纯 JS 减动效运行时 |
| `common/perf-tier.ts` | 设备性能分级与动态 FPS 迟滞降级引擎（隐私授权前不采集设备信息） |
| `styles/ms-icons-mp-face.scss` | 微信小程序图标字体（base64 内嵌 `@font-face`） |
| `static/app/fonts/`、`static/web/fonts/` | App 与 Web 端图标字体文件，各端仅打包所需文件 |
| `styles/FONT-SUBSET.md` | 图标字体来源、Apache-2.0 许可说明与各端加载方式 |
| `pages/ms-feedback-dialog/` | 内置顶层命令式反馈弹窗页（`uni.openDialogPage`） |
| `types/`、`web-types.json` | 公共 TypeScript 类型、全局组件声明（含 `defineExpose`）与 IDE 补全描述 |
| `llms.txt`、`llms-index.json`、`llms-full.txt`、`registry.json`、`SKILL.md` | 面向 AI 编码助手与工具链的组件元数据清单（151 组件同步生成） |
| `scripts/ms-ui-doctor.mjs` | 零依赖下游工程体检脚本（`node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs .`） |

## 主题

组件只读取 CSS 变量，本身不保存状态也不监听主题；每个变量都带默认值，因此即使不引入主题样式也能正常显示：

```css
.ms-btn { background-color: var(--ms-color-primary, #006ee6); }
```

需要自定义品牌色时，在工程全局样式中覆盖变量。App 端不支持 `:root`，蒸汽模式下写在 `page` 与 `.ms-theme-dark` 上：

```css
page { --ms-color-primary: #6155f5; }
.ms-theme-dark { --ms-color-primary: #6d7cff; }
```

暗色主题由页面根节点添加 `ms-theme-dark` 类名触发（使用 `<ms-page>` 时写 `<ms-page :class="msThemeClass()" ...>` 即可）。切换逻辑可以自行维护，也可以交给 `common/theme.ts`（见下方「跟随系统和手动切换」）；若只需跟随系统外观而不提供手动开关，见「只跟随系统」。

默认亮色主色为 `#006ee6`（暗色 `#0a74e6`）。页面底色分三层：`--ms-color-bg-page` 用于页面背景，`--ms-color-bg` 用于卡片、分组列表与导航栏，`--ms-color-bg-muted` 用于搜索框、默认按钮等控件填充；暗色浮层另提供抬升背景 `--ms-color-bg-elevated` 与遮罩前景 `--ms-color-on-overlay`。

App 端使用 CSS 变量有两条限制：

- 变量不能引用另一个变量，即不能写 `--a: var(--b)`。
- 同一个变量的明暗两个取值须保持相同的颜色格式。

### 只跟随系统

不需要手动切换、仅跟随系统亮暗的工程，可按需直接引入 `theme-auto.scss`（替代 `styles/index.scss` 中的 `theme.scss`，微信小程序端记得同时保留图标字体引入）：

```scss
@import './uni_modules/ms-ui/styles/theme-auto.scss';
/* #ifdef MP-WEIXIN */
@import './uni_modules/ms-ui/styles/ms-icons-mp-face.scss';
/* #endif */
```

系统处于暗色模式时变量自动切换，页面无需加 `.ms-theme-dark`，也无需引入 `common/theme.ts`；根节点底色照常使用 `--ms-color-bg-page`。

App 端需在 `App.uvue` 的 `onLaunch` 中补一行设置，让应用主题跟随操作系统外观：

```ts
// #ifdef APP
uni.setAppTheme({ theme: 'auto' })
// #endif
```

- 原生导航栏配色可在 `pages.json` 中引用 `theme.json` 变量，详见下方「各端注意事项」。
- `theme-auto.scss` 基于 `@media (prefers-color-scheme: dark)`，不要与 `common/theme.ts` 的手动切换混用；若需允许用户在系统暗色下手动切回亮色，请使用 `theme.scss`。
- 微信小程序需在 `manifest.json` 的 `mp-weixin` 节点配置 `"darkmode": true`。

### 跟随系统和手动切换

`common/theme.ts` 提供跟随系统、亮色、暗色三种模式：自动持久化用户选择、计算页面根类名并同步原生导航栏。需要时按需引入即可，未引入的工程不会打包这部分代码。

在 `App.uvue` 的 `onLaunch` 中调用一次（若已调用 `setupMsUI()` 则会自动完成主题初始化）：

```ts
import { setupMsTheme } from '@/uni_modules/ms-ui/common/theme'

setupMsTheme()
```

在页面中用 `msThemeClass()` 拼接根节点类名，并在 `onPageShow` 中同步导航栏：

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

根节点应铺满页面并设置 `--ms-color-bg-page` 作为底色，切换类名时根节点与其内部组件会同步换肤。

| 导出 | 作用 |
| --- | --- |
| `setupMsTheme(options)` | 设置默认选项并读取上次持久化选择，不传参数使用默认值 |
| `setMsTheme(mode)` | 切换为 `'auto'`（跟随系统）、`'light'` 或 `'dark'` 并持久化 |
| `toggleMsTheme()` | 在亮暗之间切换并固定为所选模式，不再跟随系统 |
| `msThemeClass(base)` | 返回页面根节点类名，暗色模式下追加 `ms-theme-dark` |
| `syncMsNavBar()` | 同步原生导航栏底色与状态栏文字颜色 |
| `msThemeMode` | 只读，当前选定模式 |
| `msThemeDark` | 只读，当前是否处于暗色显示 |
| `msSystemDark` | 只读，当前系统是否为暗色 |

`setupMsTheme` 常用选项（均可省略）：

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `storageKey` | `'ms-theme-mode'` | 持久化存储键；传空字符串表示不持久化 |
| `defaultMode` | `'auto'` | 尚未保存选择时的默认模式 |
| `navBgLight` | `'#f5f5f7'` | 亮色时原生导航栏底色 |
| `navBgDark` | `'#000000'` | 暗色时原生导航栏底色 |

各端注意事项：

- 「系统是否为暗色」在 App 端读取操作系统设置，Web 端读取浏览器媒体查询，微信小程序读取微信客户端主题。
- 微信小程序需在 `manifest.json` 的 `mp-weixin` 节点开启 `"darkmode": true`，才能接收微信主题状态。
- 建议在 `pages.json` 中通过 `theme.json` 变量配置导航栏初始色；同时使用该写法时，`manifest.json` 的 `web` 节点也需配置 `"darkmode": true`。
- 使用自定义导航栏的页面，调用 `syncMsNavBar()` 会同步状态栏前景色。
- Web 和微信小程序没有独立的「应用级主题」开关，若用户固定亮暗与系统相反，原生导航栏会在 `syncMsNavBar()` 执行后更新为目标配色。

## 全局配置与局部上下文（`setupMsUI` / `ms-config-provider`）

推荐在 `App.uvue` 通过统一入口 `setupMsUI()` 初始化主题、品牌预设、大字模式、国际化、触觉、隐私延迟采集、性能分级与弹层基准层级；页面局部区域可用 `<ms-config-provider>` 覆盖 `theme` / `primary` / `size` / `haptic` / `locale` / `zIndexBase`：

| 导出 | 作用 |
| --- | --- |
| `setupMsUI(options)` | 初始化主题、品牌色、大字缩放、国际化、触觉、隐私授权状态、性能分级、`homeUrl`、`zIndexBase` 与图标字体 |
| `grantMsConsent()` | 配合 `setupMsUI({ consentGranted: false })` 使用，在用户同意隐私政策后激活系统主题与硬件信息读取 |
| `useMsConfig()` | 组件内读取当前 `<ms-config-provider>` 与全局配置（`isDark` / `size` / `haptic` / `locale` / `t` / `triggerHaptic` / `resolveSize`） |
| `useMsZIndex()` | 弹层组件打开时从全局或局部 `zIndexBase` 递增分配层级，避免多层遮挡 |
| `useMsFormField()` | 表单输入组件接入 `<ms-form>` 禁用、只读与校验状态联动（`ms-form` 同时暴露 `reset()` 与 `resetFields()`） |

## 在本仓库新增组件

请先阅读仓库根目录的 [CONTRIBUTING.md](../../CONTRIBUTING.md)。提交前在仓库根目录运行 `npm run verify -- --ci`，确认全部质量检查通过。

## 许可

MIT。内置图标字体取自 [Remix Icon](https://remixicon.com/) 4.6.0（Apache-2.0 许可，包含 388 个图标名称），来源、许可说明与构建脚本见 [styles/FONT-SUBSET.md](./styles/FONT-SUBSET.md)。
