# ms-ui

mugsun 的 uni-app x 蒸汽模式 UI 组件库（v1.0.0），零敏感权限依赖、开箱即用。

组件用蒸汽模式和 TypeScript 编写，标签以 `ms-` 开头，需要 HBuilderX 5.38 或更高版本，强烈建议 **5.39 及以上**。

每个组件的属性和演示见 [docs.mugsun.com/uniappx](https://docs.mugsun.com/uniappx/)，AI 编码助手可直接阅读同目录 `LLM.md`。

## 安装（两行零配置）

把整个 `ms-ui` 目录放进工程的 `uni_modules/`，在 `App.uvue` 里各写一行即可：

样式部分：

```scss
@import '@/uni_modules/ms-ui/styles/index.scss';
```

脚本部分（`onLaunch`）：

```ts
import { setupMsUI } from '@/uni_modules/ms-ui'

onLaunch(() => {
	setupMsUI({ themeMode: 'auto', preset: 'default', locale: 'zh-CN' })
})
```

内置图标字体自动按端加载（App 走 ttf、Web 走 woff2、微信小程序走内嵌 `@font-face`），即使未调用 `setupMsUI()`，`<ms-icon>` 也会自愈加载不缺字。

## 使用

组件由 easycom 自动注册，页面里直接写标签：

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
| `components/ms-<名字>/ms-<名字>.uvue` | 组件，一个组件一个目录 |
| `styles/theme.scss` | 颜色的 CSS 变量，有明暗两套 |
| `styles/theme-auto.scss` | 只跟随系统亮暗时用它代替 `theme.scss`，页面不用加类名 |
| `styles/theme-vars.scss` | 上面两个文件和 `ms-config-provider` 共用的变量取值，亮暗各一份 |
| `styles/tokens-core.scss` | 核心颜色、圆角、阴影、间距、字号与动效令牌（轻量基础层） |
| `styles/tokens.scss` | 引入 `tokens-core.scss` 并附加全量组件尺寸令牌（向后兼容） |
| `styles/motion.scss` | 减动效运行时样式类（`.ms-reduced-motion` / `.ms-motion-normal`） |
| `styles/perf.scss` | 低端机分级降级样式类（`.ms-perf-high` / `.ms-perf-balanced` / `.ms-perf-low`） |
| `common/perf-tier.ts` | 智能低端机硬件评分与动态 FPS 迟滞降级引擎（隐私授权前零采集） |
| `common/theme.ts` | 主题运行时：跟随系统、亮色、暗色三个模式，支持隐私延迟采集 |
| `common/consent.ts` | 隐私合规网关：`consentGranted` / `grantMsConsent()` 阻断提前采集 |
| `common/motion.ts` | 纯 JS 减动效运行时（严禁 `@media (prefers-reduced-motion)`） |
| `styles/ms-icons-mp-face.scss` | 微信小程序用的图标字体，以 base64 内嵌 |
| `static/app/fonts/`、`static/web/fonts/` | App 和 Web 用的图标字体文件，各端只打包自己那一份 |
| `styles/FONT-SUBSET.md` | 图标字体的来源、许可和各端的加载方式 |
| `pages/ms-feedback-dialog/` | 内置顶层命令式反馈弹窗页（`uni.openDialogPage`） |
| `types/`、`web-types.json` | 公共 TypeScript 类型、全局组件声明（含 `defineExpose`）与 IDE 智能提示 |
| `llms.txt`、`llms-index.json`、`llms-full.txt`、`registry.json`、`SKILL.md` | AI-Native 单一事实源分发资产（151 组件全量同步） |
| `scripts/ms-ui-doctor.mjs` | 零依赖下游工程一键体检脚本（`node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs .`） |

## 主题

组件只读取 CSS 变量，自己不保存状态，也不监听主题。每个变量都带默认值，所以不引入主题也能用：

```css
.ms-btn { background-color: var(--ms-color-primary, #006ee6); }
```

要换颜色，在工程的全局样式里覆盖变量。App 不支持 `:root`，蒸汽模式下要写在 `page` 上：

```css
page { --ms-color-primary: #6155f5; }
.ms-theme-dark { --ms-color-primary: #6d7cff; }
```

暗色主题由页面在根节点上加 `ms-theme-dark` 这个 class 来切换（使用 `<ms-page>` 时直接写 `<ms-page :class="msThemeClass()" ...>` 即可）。什么时候加可以自己管，也可以交给 `common/theme.ts`，见下面的「跟随系统和手动切换」。只跟着系统走、不做手动切换的，连这个 class 都不用加，见「只跟随系统」。

默认配色按 iOS 系统色。底色分三层：`--ms-color-bg-page` 是页面底，`--ms-color-bg` 是卡片、分组列表和栏，`--ms-color-bg-muted` 是搜索框、默认按钮这类控件的填充。暗色下页面最深，卡片次之，填充最浅。页面根节点的底色用 `--ms-color-bg-page`。

App 端有两条限制：

- 变量不能引用另一个变量，也就是不能写 `--a: var(--b)`。
- 同一个变量的明暗两个值要用同一种颜色格式。

### 只跟随系统

不做手动切换、只跟着系统亮暗走的工程，把 `App.uvue` 里引入的 `theme.scss` 换成 `theme-auto.scss`：

```scss
@import '@/uni_modules/ms-ui/styles/theme-auto.scss';
```

系统是暗色时，变量换成暗色那一套。页面不用加类名，也不用引入 `common/theme.ts`；根节点的底色照旧用 `--ms-color-bg-page`。

App 端还要在 `App.uvue` 的 `onLaunch` 里加一句。App 上这段样式看的是应用主题，不是操作系统，这一句让应用主题跟着系统走：

```ts
// #ifdef APP
uni.setAppTheme({ theme: 'auto' })
// #endif
```

- 原生导航栏的颜色在 `pages.json` 里引用 `theme.json` 的变量，见下面「各端要注意」。
- 不要和 `common/theme.ts` 的手动切换一起用：Web 和微信小程序上，系统是暗色、用户选了亮色时，变量还是暗色那一套。要让用户手动切换就用 `theme.scss`。
- 已验证：Web、iOS 模拟器上，系统外观一变页面跟着变；一台 Android 10 真机上，应用主题是暗色时页面是暗色（这台手机切不了系统暗色）。微信小程序上还没有验证。

### 跟随系统和手动切换

`common/theme.ts` 提供跟随系统、亮色、暗色三个模式：记住用户的选择，告诉每个页面现在是不是暗色，并让原生导航栏跟着变。它要自己引入才生效，没引入的工程不会把它打包进去。

在 `App.uvue` 的 `onLaunch` 里调一次，赶在第一个页面创建之前读出上次的选择：

```ts
import { setupMsTheme } from '@/uni_modules/ms-ui/common/theme'

setupMsTheme()
```

每个页面用 `msThemeClass()` 拼根节点的类名，并在 `onPageShow` 里同步导航栏：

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

根节点要自己铺满页面并画底色，底色用 `--ms-color-bg-page`：类名切了以后，变的是这个节点和它里面的组件。

| 导出 | 作用 |
| --- | --- |
| `setupMsTheme(options)` | 改默认配置并读出上次的选择；不传参数就用默认值 |
| `setMsTheme(mode)` | 切到 `'auto'`（跟随系统）、`'light'` 或 `'dark'`，并记住 |
| `toggleMsTheme()` | 在亮暗之间切。切完固定在那一种，不再跟随系统 |
| `msThemeClass(base)` | 页面根节点的类名：暗色时在 `base` 后面加上 `ms-theme-dark` |
| `syncMsNavBar()` | 让原生导航栏和状态栏文字跟上当前的亮暗 |
| `msThemeMode` | 只读，用户选的模式 |
| `msThemeDark` | 只读，现在显示的是不是暗色 |
| `msSystemDark` | 只读，系统现在是不是暗色 |

`setupMsTheme` 的选项都可以不传：

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `storageKey` | `'ms-theme-mode'` | 记住选择用的存储键；传空字符串表示不记 |
| `defaultMode` | `'auto'` | 用户还没选过时用哪个模式 |
| `navBgLight` | `'#f5f5f7'` | 亮色时原生导航栏的底色 |
| `navBgDark` | `'#000000'` | 暗色时原生导航栏的底色 |

各端要注意：

- 「系统是不是暗色」在 App 端问的是操作系统，在 Web 端问的是浏览器，在微信小程序里问的是微信。
- 微信小程序要在 `manifest.json` 的 `mp-weixin` 节点里设 `"darkmode": true`，微信才会把它的主题告诉小程序。
- 原生导航栏的初始颜色建议在 `pages.json` 里引用 `theme.json` 的变量，页面一创建就是对的颜色。这样写时，`manifest.json` 的 `web` 节点也要设 `"darkmode": true`，否则 Web 端认不出这些变量。
- 页面用自定义导航栏时，`syncMsNavBar()` 改的是状态栏文字的颜色。
- Web 和微信小程序没有「应用主题」这个开关，原生导航栏的初始颜色只跟系统走：用户固定的亮暗和系统相反时，要等 `syncMsNavBar()` 执行完，导航栏才换成用户选的那一种。
- 已验证：Web、微信开发者工具、iOS 模拟器、一台 Android 10 真机。「系统外观变了，页面跟着变」只在 Web 和 iOS 上验证过，Android 和微信小程序上还没有。

## 全局配置与局部上下文（`setupMsUI` / `ms-config-provider`）

除暗色主题外，推荐在 `App.uvue` 中通过统一入口 `setupMsUI()` 一次初始化主题、品牌预设、适老化大字、双语、触觉与弹层基准层级；页面局部区域可用 `<ms-config-provider>` 覆盖 `theme` / `primary` / `size` / `haptic` / `locale` / `zIndexBase`：

| 导出 | 作用 |
| --- | --- |
| `setupMsUI(options)` | 一行初始化主题、品牌色、大字、国际化、触觉、首页回退、`zIndexBase` 与图标字体 |
| `useMsConfig()` | 组件内读取当前 `<ms-config-provider>` 与全局配置（`isDark` / `size` / `haptic` / `locale` / `t` / `triggerHaptic` / `resolveSize`） |
| `useMsZIndex()` | 弹层类组件打开时自动从全局/局部 `zIndexBase` 递增取号，防多层弹层互相遮挡 |
| `useMsFormField()` | 表单输入组件统一接入 `<ms-form>` 禁用、只读与校验状态联动（`ms-form` 同时暴露 `reset()` 与 `resetFields()`） |

## 在本仓库里新增组件

先读仓库根目录的 [AGENTS.md](../../AGENTS.md)。规格卡通过评审之后，才能新建 `components/ms-*` 目录；提交前运行 `node scripts/verify-all.mjs` 确保全部 8 项门禁（含 16 项系统防回归硬检）全绿。

## 许可

MIT。内置的图标来自 Ionicons，同样是 MIT 许可，版权声明和许可全文见 `styles/FONT-SUBSET.md`。
