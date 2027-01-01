# ms-ui (`uni_modules/ms-ui`) — uni-app x 蒸汽模式 UI 组件库

> **版本地板与运行时**：HBuilderX ≥ 5.38（推荐 ≥ 5.39），uni-app x **蒸汽字节码模式 + 标准 TypeScript**（`vapor-render-target: "bytecode"`、`vapor-default-script-lang: "ts"`；按需使用 `WeakMap` 与标准 TS 泛型，不适用于非字节码纯原生 UTS 转译），纯消费 CSS 变量令牌，零商业原生插件依赖，零敏感权限污染；已完成 Web / 微信小程序 / Android / iOS / HarmonyOS 6.0+ 五端蒸汽实测认证。

## 30 秒零配置接入

### 1. 在 `App.uvue` 引入一行样式

```scss
<style lang="scss">
	@import './uni_modules/ms-ui/styles/index.scss';
</style>
```

### 2. 在启动时调用一次 `setupMsUI`

可放在 `App.uvue` 的 `onLaunch` 或 `main.ts`。在 `manifest.json` 的 `app` 节点合并 `"defaultAppTheme": "auto"`，使 `app.defaultAppTheme` 和平台覆盖值与 `themeMode` 一致。

```ts
import { setupMsUI, grantMsConsent, revokeMsConsent } from '@/uni_modules/ms-ui'

setupMsUI({
	preset: 'default',       // 'default' | 'obsidian' | 'wechat' | 'indigo'
	themeMode: 'auto',       // 'auto' | 'light' | 'dark'
	scale: 'normal',         // 'normal' | 'lg' (适老化大字模式)
	locale: 'zh-CN',         // 'zh-CN' | 'en-US' | 自定义第三语言
	haptic: true,
	reducedMotion: 'auto',   // 'auto' | true | false（纯 JS 运行时，无 @media）
	consentGranted: false,   // 默认阻断设备与系统主题采集，用户同意隐私政策后调用 grantMsConsent()
})
```

用户撤回时调用 `revokeMsConsent()`（等同于 `setMsConsentGranted(false)`）同步复位 UI 内存授权。宿主负责清理持久授权、网络与推送监听。再次同意时调用 `grantMsConsent()`。

**可选诊断（v1.1.5+）** 默认关闭。创建应用后用 `const detach = attachMsErrorHandler(app)` 接入 Vue 错误，保留原有处理器。把 `const diagnostics = { enabled: true }` 传给 `setupMsUI({ diagnostics })`，已有初始化时合并参数。用 `setMsDiagnosticHandler(handler)` 接收事件，`onMsDiagnosticsChanged(refresh)` 返回取消订阅函数，回调内可读 `getMsDiagnostics()`。撤回授权清空缓存，宿主自行管理上报。移除全局回调时传 `null`，恢复错误处理器时调用 `detach()`。

### 3. 在页面使用 `<ms-page>` v2

组件由 easycom 自动注册。`<ms-page>` 默认开启 `autoTheme`，自动应用明暗主题、品牌预设和字号。自定义页面根节点时，从 `@/uni_modules/ms-ui` 导入 `msThemeClass` 并在根 `<view>` 绑定 `:class="msThemeClass('page')"`。两种页面都在 `onPageShow` 调用 `syncMsNavBar()` 同步原生导航栏。

```vue
<template>
	<ms-page title="首页" :before-back="onBeforeBack">
		<ms-button @click="onSubmit">立即提交</ms-button>
		<template #overlay>
			<ms-popup v-model="showSheet" placement="bottom" title="操作" />
		</template>
	</ms-page>
</template>
<script setup lang="ts">
import { syncMsNavBar } from '@/uni_modules/ms-ui'
onPageShow(() => { syncMsNavBar() })
</script>
```

## 核心设计约束（AI 写码必读）

- **Easycom 自动按需引入**：所有 `ms-*` 组件免 `import`，直接在 `<template>` 使用；小程序开启 `"lazyCodeLoading": "requiredComponents"` 按需打包。
- **双绑定与统一别名兼容**：全部交互组件支持 `v-model`（`modelValue`）与旧 `:value`；弹层类支持 `v-model` 与 `v-model:visible`；全库兼容 `border`↔`bordered`、`position`↔`placement`、`danger`↔`error`、`primary`↔`brand`、`closeOnClickOverlay`↔`closeOnOverlayClick`、`desc`↔`description`。
- **暗黑对比度与光学浮层层级**：暗底/遮罩/反色图标统一消费 `--ms-color-on-overlay`（恒定 `#ffffff`，严禁误用 `--ms-color-on-primary`）；浮层表面统一消费 `--ms-color-bg-elevated` / `--ms-color-border-elevated`。
- **`<ms-page>` v2 轻量化与独立反馈宿主**：`<ms-page>` 不再静态捆绑弹窗组件；需小程序页内命令式弹窗降级时按需挂载 `<ms-feedback-host />`；多 TabBar 页在 `onPageShow` 调用 `activateFeedbackHost()`；页面弹层建议放入 `#overlay` 槽，切换空态/加载态不销毁。
- **全局命令式反馈**：`showMsToast()` / `showMsModal()` / `showMsActionSheet()` / `showMsLoading()` 优先通过 `uni.openDialogPage` 覆盖原生导航栏与 tabBar，未配弹窗页时自动降级。
- **100% 第三语言国际化与减动效**：支持 `registerMsMessages()` 注册任意第三语言（未覆写键回退 `en-US` 零中文泄露）；动效敏感请用 `setMsReducedMotion()` 或 `<ms-config-provider :reduced-motion="true">`，严禁手写 `@media (prefers-reduced-motion)`。
- **蒸汽极致性能**：
  - 长列表：`ms-list-page` / `ms-chat` 在 App 端自动启用 `<list-view>`（含 5.25+ `scroll-anchoring` / `initial-scroll-bottom` / `android-scrollbar-draggable`）；`ms-list-page` 推荐传 `:data` + `#item="{ item, index }"` 实现五端零 `#ifdef` 原生回收。
  - 瀑布流：`ms-waterfall` 在 App 端自动启用原生 `<waterflow>`。
  - 富文本：`ms-html` 与 `ms-markdown`（`fastMode`）在 App 端走 C 语言 `<rich-text mode="native">`。
  - 60+ 高频组件已系统开启蒸汽 `flatten`；全部拖拽组件在 App/Web 走 120Hz 直写 `UniElement.style`。
- **样式穿透与无障碍**：全库 151 个组件支持 `externalClasses: ['custom-class']`（微信小程序 `styleIsolation: 'isolated'` 穿透生效）；核心交互与弹层组件接入 `syncMsA11y()`（全双语 `role` / `aria-*`）及 Web `Esc` 键盘关闭。
- **权限零污染**：核心库 `ms-ui` 严禁引入定位/登录/支付/分享/录音模块；中国 App 专属合规与重能力请安装同级可选包 `uni_modules/ms-kits`。

## AI-Native 分发资产与一键体检

- **机器检索入口**：`llms.txt` · `llms-index.json`（≤ 30 KB，151 组件全覆盖）· `llms-full.txt` · `registry.json` · `SKILL.md`
- **方法查询**　`llms-index.json` 的 `p`、`e` 分别最多列出 6 个属性和 5 个事件。`x` 列出全部公开方法名，以逗号分隔，无方法时省略。完整名单与 `registry.json` 的 `items[].expose` 一致，参数和返回值见组件文档。
- **模板依赖**　`registryDependencies` 包括内部模板引用及跨目录子组件的所属组件，`optionalDependencies` 是其中按需安装的子集。例如 `ms-chat` 仅渲染 Markdown 正文时需要 `ms-markdown`。
- **IDE 类型补全**：`types/components.d.ts`（含 `defineExpose` 实例方法）· `web-types.json`
- 上游 `verify-all` 共 18 项门禁，包含 59 条 AST 规则。
- **下游工程体检**：`node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs .`
- **单组件文档**：`uni_modules/ms-ui/components/ms-<name>/LLM.md`
