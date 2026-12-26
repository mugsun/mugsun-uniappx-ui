# ms-ui (`uni_modules/ms-ui`) — uni-app x 蒸汽模式 UI 组件库

> **版本地板**：HBuilderX ≥ 5.38（推荐 ≥ 5.39），标准 TypeScript (`<script setup lang="ts">`)，纯消费 CSS 变量令牌，零商业原生插件依赖，零敏感权限污染；已完成 Web / 微信小程序 / Android / iOS / HarmonyOS 6.0+ 五端蒸汽实测认证。

## 30 秒零配置接入

### 1. 在 `App.uvue` 引入一行样式

```scss
<style lang="scss">
	@import './uni_modules/ms-ui/styles/index.scss';
</style>
```

### 2. 在 `main.ts` 可选调用 `setupMsUI`

```ts
import { setupMsUI, grantMsConsent } from '@/uni_modules/ms-ui'

setupMsUI({
	preset: 'default',       // 'default' | 'obsidian' | 'wechat' | 'indigo'
	themeMode: 'auto',       // 'auto' | 'light' | 'dark'
	scale: 'normal',         // 'normal' | 'lg' (适老化大字模式)
	locale: 'zh-CN',         // 'zh-CN' | 'en-US' | 自定义第三语言
	haptic: true,
	reducedMotion: 'auto',   // 'auto' | true | false（纯 JS 运行时，无 @media）
	consentGranted: true,    // 设为 false 可在隐私同意前阻断全部设备/系统主题采集，同意后调 grantMsConsent()
})
```

### 3. 在页面使用 `<ms-page>` v2

```vue
<template>
	<ms-page title="首页" auto-theme :before-back="onBeforeBack">
		<ms-button @click="onSubmit">立即提交</ms-button>
		<template #overlay>
			<ms-popup v-model="showSheet" placement="bottom" title="操作" />
		</template>
	</ms-page>
</template>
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
- **IDE 类型补全**：`types/components.d.ts`（含 `defineExpose` 实例方法）· `web-types.json`
- **下游工程体检**：`node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs .`
- **单组件文档**：`uni_modules/ms-ui/components/ms-<name>/LLM.md`
