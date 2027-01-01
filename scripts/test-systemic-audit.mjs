#!/usr/bin/env node
/**
 * systemic-audit.mjs 负样本自测套件（Base-Fail → Head-Pass）：
 * 每条子规则独立拆分为原子夹具并断言精确错误特征串与修复指引，绝不聚合掩盖退化；
 * 测试结束后自动清理仓外临时目录。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'

const AUDIT_SCRIPT = path.resolve('scripts/systemic-audit.mjs')

function writeFixture(root, rel, content) {
	const full = path.join(root, rel)
	fs.mkdirSync(path.dirname(full), { recursive: true })
	fs.writeFileSync(full, content, 'utf8')
}

function runAudit(root, extraArgs = []) {
	return spawnSync('node', [AUDIT_SCRIPT, root, ...extraArgs], { encoding: 'utf8' })
}

const cases = [
	{
		name: 'Types rejects erased exposed methods independently of emit props',
		rule: 'Types',
		mustMatch: 'MsPopup.open 的参数和返回值均退化为 any',
		files: { 'uni_modules/ms-ui/types/components.d.ts':
			"declare module 'vue' { interface GlobalComponents { MsPopup: DefineComponent<{}, { open: (...args: any[]) => any }> } }" },
	},
	{
		name: 'ListenerLeak catches unbalanced shared Escape registration',
		rule: 'ListenerLeak',
		mustMatch: 'removeMsWebEsc',
		files: { 'uni_modules/ms-ui/common/dialog.ts': "pushMsWebEsc('v1', close)" },
	},
	{
		name: 'ListenerLeak catches omitted focus release',
		rule: 'ListenerLeak',
		mustMatch: 'keys.close',
		files: { 'uni_modules/ms-ui/common/dialog.ts': 'const keys = createMsSheetKeyboard(select)' },
	},
	{
		name: 'UndefinedScssVar catches nonexistent $ms-font-ghost even with @import tokens.scss',
		rule: 'UndefinedScssVar',
		mustMatch: '$ms-font-ghost',
		files: {
			'uni_modules/ms-ui/styles/tokens.scss': '$ms-font-md: 14px;\n',
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view /></template>\n<style lang="scss">\n@import '../../styles/tokens.scss';\n.a { font-size: var(--ms-font-2xl, #{$ms-font-ghost}); }\n</style>\n`,
		},
	},
	{
		name: 'UndefinedScssVar catches missing @import tokens.scss',
		rule: 'UndefinedScssVar',
		mustMatch: '$ms-font-2xl',
		files: {
			'uni_modules/ms-ui/styles/tokens.scss': '$ms-font-2xl: 20px;\n',
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view /></template>\n<style lang="scss">.a { font-size: var(--ms-font-2xl, #{$ms-font-2xl}); }</style>\n`,
		},
	},
	{
		name: 'MissingImport catches #ifdef-trapped useMsConfig import',
		rule: 'MissingImport',
		mustMatch: '未被其 import 条件',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\n// #ifdef WEB\nimport { useMsConfig } from '../../common/config-context'\n// #endif\nconst cfg = useMsConfig()\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'MissingImport catches cross-platform #ifdef WEB import called inside #ifdef APP-IOS',
		rule: 'MissingImport',
		mustMatch: 'ifdef:APP-IOS',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\n// #ifdef WEB\nimport { useMsConfig } from '../../common/config-context'\n// #endif\n// #ifdef APP-IOS\nconst cfg = useMsConfig()\n// #endif\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'MissingImport catches missing msT import',
		rule: 'MissingImport',
		mustMatch: '调用了 msT() 但未导入',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst label = msT('ok', '确定')\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'FlattenRedline catches v-if + flatten AFTER nested </template>',
		rule: 'FlattenRedline',
		mustMatch: 'v-if',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst a = 'hi'\n</script>\n<template><view><template #header><text>h</text></template><text v-if="a.length > 0" flatten>{{ a }}</text></view></template>\n`,
		},
	},
	{
		name: 'FlattenRedline catches dynamic :flatten',
		rule: 'FlattenRedline',
		mustMatch: '动态 :flatten',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst f = true\n</script>\n<template><view :flatten="f" /></template>\n`,
		},
	},
	{
		name: 'LongElseIf catches 8 contiguous v-else-if branches even with inner v-if',
		rule: 'LongElseIf',
		mustMatch: '8 个连续 v-else-if',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst k = 1\n</script>\n<template><view><view v-if="k == 0"><text v-if="k == 0">a</text></view>${Array.from({ length: 8 }, (_, i) => `<view v-else-if="k == ${i + 1}"><text v-if="k > 0">${i}</text></view>`).join('')}</view></template>\n`,
		},
	},
	{
		name: 'VaporRedline catches === without whitespace (including in non-setup <script>)',
		rule: 'VaporRedline',
		mustMatch: '严格相等运算符 "==="',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script lang="ts">\nconst bad = 1===1\n</script>\n<script setup lang="ts">\nconst ok = 1 == 1\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'VaporRedline catches uppercase @keyframes',
		rule: 'VaporRedline',
		mustMatch: 'SpinBad',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view /></template>\n<style lang="scss">@keyframes SpinBad { 0% { opacity: 0; } }</style>\n`,
		},
	},
	{
		name: 'VaporRedline catches word-break: break-word inside partial /* #ifndef APP-ANDROID */',
		rule: 'VaporRedline',
		mustMatch: 'word-break: break-word',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view /></template>\n<style lang="scss">/* #ifndef APP-ANDROID */\n.x { word-break: break-word; }\n/* #endif */</style>\n`,
		},
	},
	{
		name: 'I18n catches duplicate keys in i18n.ts',
		rule: 'I18n',
		mustMatch: '词典存在重复键',
		files: {
			'uni_modules/ms-ui/common/i18n.ts': `const zhMessages = new Map([['ok', '确定'], ['ok', '好']])\nconst enMessages = new Map([['ok', 'OK']])\n`,
		},
	},
	{
		name: 'I18n catches mismatched zh/en keys in i18n.ts',
		rule: 'I18n',
		mustMatch: 'missEn=[onlyZh]',
		files: {
			'uni_modules/ms-ui/common/i18n.ts': `const zhMessages = new Map([['ok', '确定'], ['onlyZh', '仅中文']])\nconst enMessages = new Map([['ok', 'OK']])\n`,
		},
	},
	{
		name: 'I18n catches hardcoded Chinese in <template> text node & interpolation',
		rule: 'I18n',
		mustMatch: '静态文本节点硬编码中文',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst ok = true\n</script>\n<template><view><text>确认提交</text><text>{{ ok ? '成功' : '' }}</text></view></template>\n`,
		},
	},
	{
		name: 'Privacy catches raw uni.getDeviceInfo outside whitelist',
		rule: 'Privacy',
		mustMatch: 'uni.getDeviceInfo()',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst d = uni.getDeviceInfo()\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'NoRawHaptic catches direct msHaptic() bypassing useMsConfig()',
		rule: 'NoRawHaptic',
		mustMatch: 'msHaptic()',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nimport { msHaptic } from '../../common/haptic'\nfunction tap() { msHaptic('light') }\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'OnPrimaryMisuse catches tone-inverse consuming --ms-color-on-primary with SCSS interpolation (default-enabled)',
		rule: 'OnPrimaryMisuse',
		mustMatch: 'tone-inverse',
		files: {
			'uni_modules/ms-ui/components/ms-icon/ms-icon.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view /></template>\n<style lang="scss">\n@import '../../styles/tokens.scss';\n.ms-icon--tone-inverse { color: var(--ms-color-on-primary, #{$ms-color-on-primary}); }\n</style>\n`,
		},
	},
	{
		name: 'ScriptAndA11yI18n catches ConditionalExpression Chinese aria-label (default-enabled)',
		rule: 'ScriptAndA11yI18n',
		mustMatch: '对话框',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst t = ''\nconst a = { 'aria-label': t.length > 0 ? t : '对话框' }\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'ScriptAndA11yI18n catches hardcoded Chinese in aria-valuetext & setAttribute (default-enabled)',
		rule: 'ScriptAndA11yI18n',
		mustMatch: '验证码输入',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst el: any = null\nel.setAttribute('aria-label', '验证码输入')\nconst b = { 'aria-valuetext': '加载中' }\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'ScriptAndA11yI18n catches hardcoded Chinese in DEFAULT_PERMISSION_GUIDES (default-enabled)',
		rule: 'ScriptAndA11yI18n',
		mustMatch: 'DEFAULT_PERMISSION_GUIDES',
		files: {
			'uni_modules/ms-kits/index.ts': `export const DEFAULT_PERMISSION_GUIDES = { camera: { title: '相机权限', desc: '用于拍照' } }\n`,
		},
	},
	{
		name: 'ListenerLeak catches window.addEventListener without removeEventListener',
		rule: 'ListenerLeak',
		mustMatch: 'window.removeEventListener',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nwindow.addEventListener('keydown', () => {})\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'AiAssetsSync catches missing llms-index.json (default-enabled)',
		rule: 'AiAssetsSync',
		mustMatch: 'llms-index.json',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'AiAssetsSync catches missing dependencies of rendered nested panels',
		rule: 'AiAssetsSync',
		mustMatch: 'ms-chat 模板依赖应为 [ms-icon,ms-markdown]，可选 [ms-markdown]',
		files: {
			'uni_modules/ms-ui/components/ms-chat/ms-chat.uvue': `<script setup lang="ts">
import ChatRow from './row.uvue'
import Unused from './unused.uvue'
import type { Shape } from './types.uvue'
</script><template><ChatRow /><!-- <Unused /><ms-ignore /> --></template>`,
			'uni_modules/ms-ui/components/ms-chat/row.uvue': `<script setup lang="ts">import InnerView from './inner.uvue'</script>
<template><ms-icon /><inner-view /></template>`,
			'uni_modules/ms-ui/components/ms-chat/inner.uvue': '<template><ms-icon /><ms-markdown /></template>',
			'uni_modules/ms-ui/components/ms-chat/unused.uvue': '<template><ms-unused /></template>',
			'uni_modules/ms-ui/registry.json': '{"items":[{"name":"ms-chat","registryDependencies":[]}]}',
		},
	},
	{
		name: 'AiAssetsSync catches missing owners of sibling and cross-module subcomponents',
		rule: 'AiAssetsSync',
		mustMatch: 'ms-image 模板依赖应为 [ms-empty,ms-panel]',
		files: {
			'uni_modules/ms-ui/components/ms-image/ms-image.uvue': `<script setup lang="ts">
import Art from '../ms-empty/illustration-art.uvue'
import SheetPanel from '../../../ms-kits/components/ms-panel/inner.uvue'
import Unused from '../ms-unused/unused.uvue'
import type { OnlyType } from '../ms-types/types.uvue'
</script><template><Art /><sheet-panel /><!-- <Unused /> --></template>`,
			'uni_modules/ms-ui/components/ms-empty/illustration-art.uvue': '<template><view /></template>',
			'uni_modules/ms-kits/components/ms-panel/inner.uvue': '<template><view /></template>',
			'uni_modules/ms-ui/registry.json': '{"items":[{"name":"ms-image","registryDependencies":[]}]}',
		},
	},
	{
		name: 'AiAssetsSync catches synchronized stale registry and index against defineExpose',
		rule: 'AiAssetsSync',
		mustMatch: 'ms-form 的 expose 与源码 defineExpose 不一致，应为 [validate,validateAsync]',
		files: {
			'uni_modules/ms-ui/components/ms-form/ms-form.uvue': `<script setup lang="ts">
function validate() {}
defineExpose({ validate, async validateAsync() {} })
</script><template><view /></template>`,
			'uni_modules/ms-ui/registry.json': '{"items":[{"name":"ms-form","registryDependencies":[],"expose":["validate"]}]}',
			'uni_modules/ms-ui/llms-index.json': '{"components":[{"n":"ms-form","x":"validate"}]}',
		},
	},
	{
		name: 'AiAssetsSync catches a truncated method index',
		rule: 'AiAssetsSync',
		mustMatch: 'ms-form 的 x 与 registry.json expose 不一致',
		files: {
			'uni_modules/ms-ui/components/ms-form/ms-form.uvue': '<template><view /></template>',
			'uni_modules/ms-ui/registry.json': '{"items":[{"name":"ms-form","registryDependencies":[],"expose":["validate","validateAsync"]}]}',
			'uni_modules/ms-ui/llms-index.json': '{"components":[{"n":"ms-form","x":"validate"}]}',
		},
	},
	{
		name: 'MpToastIconLength catches feedback.ts missing MP >7 CJK char downgrade guard',
		rule: 'MpToastIconLength',
		mustMatch: '自动降级',
		files: {
			'uni_modules/ms-ui/common/feedback.ts': `export function msToast(m: string) { uni.showToast({ title: m, icon: 'success' }) }\n`,
		},
	},
	{
		name: 'MpToastIconLength catches direct uni.showToast with >7 CJK chars and icon="success"',
		rule: 'MpToastIconLength',
		mustMatch: '海报已保存到相册',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nuni.showToast({ title: '海报已保存到相册', icon: 'success' })\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'HoverStartTimeZero catches hover-class without :hover-start-time="0"',
		rule: 'HoverStartTimeZero',
		mustMatch: 'hover-start-time',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view hover-class="ms-demo--pressed" /></template>\n`,
		},
	},
	{
		name: 'MpExternalClasses catches public ms-* component missing externalClasses',
		rule: 'MpExternalClasses',
		mustMatch: 'externalClasses',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\ndefineOptions({ name: 'MsDemo', styleIsolation: 'isolated' })\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'PopupDoublePadding catches composite component wrapping <ms-popup> without :body-padding="false"',
		rule: 'PopupDoublePadding',
		mustMatch: 'body-padding="false"',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst open = ref(false)\n</script>\n<template><ms-popup :visible="open"><view /></ms-popup></template>\n`,
		},
	},
	{
		name: 'RawNativeA11yAttr catches static role and dynamic :aria-disabled on native <view>',
		rule: 'RawNativeA11yAttr',
		mustMatch: 'syncMsA11y',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst disabled = ref(true)\n</script>\n<template><view role="button" :aria-disabled="disabled" /></template>\n`,
		},
	},
	{
		name: 'RawNativeA11yAttr catches tabindex on native <text>',
		rule: 'RawNativeA11yAttr',
		mustMatch: 'tabindex',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><text tabindex="0">Hi</text></template>\n`,
		},
	},
	{
		name: 'TransparentBgTransition catches background-color transition without solid base background',
		rule: 'TransparentBgTransition',
		mustMatch: '.ms-demo__item',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view /></template>\n<style lang="scss">\n.ms-demo__item { transition-property: background-color, opacity; transition-duration: 120ms; }\n</style>\n`,
		},
	},
	{
		name: 'TransparentBgTransition catches explicit transparent background with transition: all',
		rule: 'TransparentBgTransition',
		mustMatch: '.ms-demo__btn',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst x = 1\n</script>\n<template><view /></template>\n<style lang="scss">\n.ms-demo__btn { background-color: transparent; transition: all 120ms ease-out; }\n</style>\n`,
		},
	},
	{
		name: 'UncapturedAnimate catches bare el.animate() call without handle capture',
		rule: 'UncapturedAnimate',
		mustMatch: 'UniAnimation',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nfunction pulse(el: any) { el.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 150 }) }\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'UndefinedTemplateBinding: template references undeclared identifier isCard',
		rule: 'UndefinedTemplateBinding',
		mustMatch: 'isCard',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst props = defineProps<{ isLast: boolean }>()\n</script>\n<template><view v-if="!isCard && !isLast" /></template>\n`,
		},
	},
	{
		name: 'DynamicVForKey catches state-mutated ternary :key on v-for',
		rule: 'DynamicVForKey',
		mustMatch: 'item.isActive',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst items = [{ key: 'p1', isActive: false }]\n</script>\n<template><view v-for="item in items" :key="item.key + (item.isActive ? '-on' : '')" /></template>\n`,
		},
	},
	{
		name: 'UnsafeAnimatorLifecycle catches synchronous cancel() inside onfinish',
		rule: 'UnsafeAnimatorLifecycle',
		mustMatch: 'onfinish',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nlet anim: any = null\nfunction cancelAnim() { anim?.cancel() }\nfunction play(el: any) { anim = el.animate([], {}); anim.onfinish = () => { cancelAnim() } }\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'UnsafeAnimatorLifecycle catches un-isolated overshoot cubic-bezier(y>1)',
		rule: 'UnsafeAnimatorLifecycle',
		mustMatch: '1.15',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst easing = 'cubic-bezier(0.34, 1.15, 0.64, 1)'\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'StateBorderWidthShift catches active state changing border-width from 1px to 2px',
		rule: 'StateBorderWidthShift',
		mustMatch: 'ms-code-input__cell--active',
		files: {
			'uni_modules/ms-ui/components/ms-code-input/ms-code-input.uvue': `<script setup lang="ts">\n</script>\n<template><view /></template>\n<style lang="scss">\n.ms-code-input__cell--outline { border-width: 1px; }\n.ms-code-input__cell--active { border-width: 2px; }\n</style>\n`,
		},
	},
	{
		name: 'NoRealCompanyOrMockLeak catches real logistics/company brand in demo page',
		rule: 'NoRealCompanyOrMockLeak',
		mustMatch: '顺丰',
		files: {
			'pages/demo/display/timeline.uvue': `<script setup lang="ts">\nconst desc = '顺丰速运已揽件'\n</script>\n<template><text>{{ desc }}</text></template>\n`,
		},
	},
	{
		name: 'SceneComponentFirst catches >=3 auto-play ms-animation and hand-rolled st-card',
		rule: 'SceneComponentFirst',
		mustMatch: 'auto-play',
		files: {
			'pages/scene/settings.uvue': `<script setup lang="ts">\n</script>\n<template><view><ms-animation :auto-play="true" /><ms-animation :auto-play="true" /><ms-animation :auto-play="true" /><view class="st-card" /></view></template>\n`,
		},
	},
	{
		name: 'CellArrowOpticalScale catches undersized sm right arrow in ms-cell',
		rule: 'CellArrowOpticalScale',
		mustMatch: 'chevron-forward',
		files: {
			'uni_modules/ms-ui/components/ms-cell/ms-cell.uvue': `<script setup lang="ts">\n</script>\n<template><view><ms-icon name="chevron-forward" size="sm" /></view></template>\n`,
		},
	},
	{
		name: 'CrossAxisMinSizeWithPadding catches flex-row min-height combined with vertical padding',
		rule: 'CrossAxisMinSizeWithPadding',
		mustMatch: 'ms-collapse__header',
		files: {
			'uni_modules/ms-ui/components/ms-collapse/collapse-panel.uvue': `<script setup lang="ts">\n</script>\n<template><view class="ms-collapse__header" /></template>\n<style lang="scss">\n.ms-collapse__header { flex-direction: row; min-height: 52px; padding-top: 12px; padding-bottom: 12px; }\n</style>\n`,
		},
	},
	{
		name: 'NoCalcOrPctMaxWidthInAppStyle catches unguarded calc() and max-width: 100%',
		rule: 'NoCalcOrPctMaxWidthInAppStyle',
		mustMatch: 'max-width: 100%',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\n</script>\n<template><view class="ms-demo" /></template>\n<style lang="scss">\n.ms-demo { max-width: 100%; height: calc(100% - 10px); }\n</style>\n`,
		},
	},
	{
		name: 'VForSingleLetterWithChild catches single-letter v-for var wrapping ms-tag',
		rule: 'VForSingleLetterWithChild',
		mustMatch: '"n"',
		files: {
			'pages/demo/feedback/popup.uvue': `<script setup lang="ts">\n</script>\n<template><view v-for="n in 3" :key="n"><ms-tag>ok</ms-tag></view></template>\n`,
		},
	},
	{
		name: 'PageScrollNeedsDisableScroll catches root scroll-view page missing disableScroll in pages.json',
		rule: 'PageScrollNeedsDisableScroll',
		mustMatch: 'pages/scene/app-shell',
		files: {
			'pages.json': JSON.stringify({ pages: [{ path: 'pages/scene/app-shell', style: { navigationStyle: 'custom' } }] }),
			'pages/scene/app-shell.uvue': `<template><view><scroll-view class="wb-scroll" direction="vertical"><view /></scroll-view></view></template>\n`,
		},
	},
	{
		name: 'NonModalToastNoDialogPage catches unconditional openDialogWithFallback in msToast()',
		rule: 'NonModalToastNoDialogPage',
		mustMatch: 'openDialogPage',
		files: {
			'uni_modules/ms-ui/common/feedback.ts': `export function msToast(input: string): void {\n  openDialogWithFallback({ id: '1', kind: 'toast' }, () => {})\n}\n`,
		},
	},
	{
		name: 'NoDecorativeSvg catches decorative .svg image in non-ms-svg component',
		rule: 'NoDecorativeSvg',
		mustMatch: 'data:image/svg+xml',
		files: {
			'uni_modules/ms-ui/components/ms-empty/ms-empty.uvue': `<script setup lang="ts">\nconst src = 'data:image/svg+xml,<svg/>'\n</script>\n<template><image :src="src" /></template>\n`,
		},
	},
	{
		name: 'PageScrollViewExplicitBounces catches non-refresher page <scroll-view> missing :bounces="false"',
		rule: 'PageScrollViewExplicitBounces',
		mustMatch: ':bounces="false"',
		files: {
			'pages/demo/basic/sample.uvue': `<template><scroll-view direction="vertical" :show-scrollbar="false"><view /></scroll-view></template>\n<script setup lang="ts"></script>\n`,
		},
	},
	{
		name: 'PageScrollViewExplicitBounces catches :bounces="true" with :refresher-enabled="false"',
		rule: 'PageScrollViewExplicitBounces',
		mustMatch: ':bounces="false"',
		files: {
			'pages/demo/basic/sample2.uvue': `<template><scroll-view direction="vertical" :refresher-enabled="false" :bounces="true"><view /></scroll-view></template>\n<script setup lang="ts"></script>\n`,
		},
	},
	{
		name: 'FormControlDoubleDisabledFade catches useMsFormField control with $ms-opacity-disabled lacking formItemDisabled guard',
		rule: 'FormControlDoubleDisabledFade',
		mustMatch: 'formItemDisabled',
		files: {
			'uni_modules/ms-ui/components/ms-sample-input/ms-sample-input.uvue': `<script setup lang="ts">\nimport { useMsFormField } from '../../common/form-field'\nconst formField = useMsFormField()\n</script>\n<template><view class="ms-sample--disabled" /></template>\n<style lang="scss">\n.ms-sample--disabled { opacity: $ms-opacity-disabled; }\n</style>\n`,
		},
	},
	{
		name: 'FormControlDoubleDisabledFade catches inline restOpacity() writing 0.45 without formItemDisabled guard',
		rule: 'FormControlDoubleDisabledFade',
		mustMatch: 'restOpacity',
		files: {
			'uni_modules/ms-ui/components/ms-sample-board/ms-sample-board.uvue': `<script setup lang="ts">\nimport { useMsFormField } from '../../common/form-field'\nconst formField = useMsFormField()\nconst effectiveDisabled = ref(false)\nfunction restOpacity(): string { return effectiveDisabled.value ? '0.45' : '1' }\n</script>\n<template><view :class="effectiveDisabled && !formField.formItemDisabled.value ? 'a' : ''" /></template>\n`,
		},
	},
	{
		name: 'OffThemeChangeNumericId catches passing callback function to uni.offOsThemeChange / offAppThemeChange',
		rule: 'OffThemeChangeNumericId',
		mustMatch: 'offOsThemeChange',
		files: {
			'uni_modules/ms-ui/components/ms-sample-theme/ms-sample-theme.uvue': `<script setup lang="ts">\nlet cb: ((res: any) => void) | null = null\ncb = () => {}\nuni.offOsThemeChange(cb)\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'ListenerLeak catches unpaired uni.onOsThemeChange and MutationObserver without disconnect',
		rule: 'ListenerLeak',
		mustMatch: 'offOsThemeChange',
		files: {
			'uni_modules/ms-ui/components/ms-sample-obs/ms-sample-obs.uvue': `<script setup lang="ts">\nuni.onOsThemeChange(() => {})\nconst obs = new MutationObserver(() => {})\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'MotionStaticCascadeOrder catches --reduced-motion declared before later non-zero modifier',
		rule: 'MotionStaticCascadeOrder',
		mustMatch: '.ms-demo--reduced-motion',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts"></script>\n<template><view /></template>\n<style lang="scss">\n.ms-demo--reduced-motion { transition-duration: 0ms; }\n.ms-demo--clickable { transition-duration: 150ms; }\n</style>\n`,
		},
	},
	{
		name: 'MpEventMethodGuard catches unguarded preventDefault() reachable in MP-WEIXIN',
		rule: 'MpEventMethodGuard',
		mustMatch: '.preventDefault()',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nfunction onMove(evt: any) { evt.preventDefault() }\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'MpGlobalThisAccess catches bare globalThis.wx inside #ifdef MP-WEIXIN',
		rule: 'MpGlobalThisAccess',
		mustMatch: 'globalThis.wx',
		files: {
			'uni_modules/ms-ui/common/sample.ts': `// #ifdef MP-WEIXIN\nconst w = (globalThis as any).wx\n// #endif\n`,
		},
	},
	{
		name: 'MpUsingComponentsSync catches cross-dir non-easycom .uvue import missing in pages.json',
		rule: 'MpUsingComponentsSync',
		mustMatch: 'sub-part.uvue',
		files: {
			'pages.json': JSON.stringify({ globalStyle: { 'mp-weixin': { usingComponents: {} } } }),
			'uni_modules/ms-ui/components/ms-a/sub-part.uvue': `<template><view /></template>\n`,
			'uni_modules/ms-ui/components/ms-b/ms-b.uvue': `<script setup lang="ts">\nimport SubPart from '../ms-a/sub-part.uvue'\n</script>\n<template><SubPart /></template>\n`,
		},
	},
	{
		name: 'TimerMapKeyParity catches suffixed Map timer missing suffixed delete',
		rule: 'TimerMapKeyParity',
		mustMatch: '-done',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst timers = new Map<string, number>()\nfunction arm(id: string) { timers.set(id + '-done', setTimeout(() => {}, 10)) }\nfunction clearOne(id: string) { timers.delete(id) }\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'AnimateFastPathCancel catches reducedMotion early return before clearing active animation',
		rule: 'AnimateFastPathCancel',
		mustMatch: '早退分支',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nlet anim: any = null\nfunction clearAnim() { if (anim != null) { anim.cancel(); anim = null } }\nfunction play(el: any, msConfig: any) {\n  if (msConfig.reducedMotion.value) return\n  clearAnim()\n  anim = el.animate([{ opacity: '0' }, { opacity: '1' }], { duration: 180 })\n}\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'NoMpGlobalNextTick catches bare nextTick() inside #ifdef MP-WEIXIN',
		rule: 'NoMpGlobalNextTick',
		mustMatch: 'msNextTick',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\n// #ifdef MP-WEIXIN\nnextTick(() => {})\n// #endif\n</script>\n<template><view /></template>\n`,
		},
	},
	{
		name: 'FlattenDynamicStyle catches flatten paired with dynamic :style',
		rule: 'FlattenDynamicStyle',
		mustMatch: '动态 :style',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst st = { opacity: 1 }\n</script>\n<template><view :style="st" flatten /></template>\n`,
		},
	},
	{
		name: 'NoReflowTransition catches transition-property animating width/height',
		rule: 'NoReflowTransition',
		mustMatch: '"height"',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts"></script>\n<template><view /></template>\n<style lang="scss">\n.ms-demo { transition-property: height, opacity; }\n</style>\n`,
		},
	},
	{
		name: 'DynamicStyleNullable catches inline ternary :style returning undefined',
		rule: 'DynamicStyleNullable',
		mustMatch: 'undefined 或 null',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst open = true\nconst boxStyle = { width: '100px' }\n</script>\n<template><view :style="open ? boxStyle : undefined" /></template>\n`,
		},
	},
	{
		name: 'DynamicStyleNullable catches :style helper function returning undefined',
		rule: 'DynamicStyleNullable',
		mustMatch: 'stageStyleFor',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nfunction stageStyleFor(idx: number): Record<string, string> | undefined {\n\tif (idx == 0) return { opacity: '1' }\n\treturn undefined\n}\n</script>\n<template><view :style="stageStyleFor(0)" /></template>\n`,
		},
	},
	{
		name: 'TouchCancelPair catches gesture view with @touchstart + @touchend missing @touchcancel',
		rule: 'TouchCancelPair',
		mustMatch: '缺少 @touchcancel',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nfunction onStart(): void {}\nfunction onEnd(): void {}\n</script>\n<template><view @touchstart="onStart" @touchend="onEnd" /></template>\n`,
		},
	},
	{
		name: 'StatefulRegExpReuse catches /g regex .test() without lastIndex = 0',
		rule: 'StatefulRegExpReuse',
		mustMatch: 'lastIndex = 0',
		files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue': `<script setup lang="ts">\nconst numRe = /^\\d+$/g\nfunction isDigits(s: string): boolean {\n\treturn numRe.test(s)\n}\n</script>\n<template><view /></template>\n`,
		},
	},
]

// One SFC per case keeps --only isolation testable, including fixtures with unrelated violations.
function platformCase(rule, name, expect, script = '', template = '<view />', css = '', mustMatch, expectedHits) {
	cases.push({ rule, name: rule + ' ' + name, expect, mustMatch, expectedHits, files: {
		'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue':
			`<template>\n${template}\n</template>\n<script setup lang="ts">\n${script}\n</script>\n<style>\n${css}\n</style>`,
	} })
}

const unmountRule = 'IosUnmountNativeContext'
platformCase(unmountRule, 'selector query stored in a local variable', 'fail', `
	onBeforeUnmount(() => {
		const q = uni.createSelectorQuery()
		q.in(proxy)
	})`, undefined, '', 'uni.createSelectorQuery().in')
platformCase(unmountRule, 'follows typed query aliases across a helper boundary', 'fail', `
	const q = uni.createSelectorQuery()
	const alias = q as Query
	function cleanup() { alias.in(proxy) }
	onUnmounted(cleanup)`)
platformCase(unmountRule, 'ignores unrelated in methods and cyclic aliases', 'pass', `
	const a = b, b = a
	const group = makeGroup()
	onBeforeUnmount(() => { group.in(proxy); nextTick(a) })`)
cases.push({
	name: 'IosUnmountNativeContext reports each distinct call on one line exactly once',
	rule: unmountRule, expectedHits: 4,
	files: { 'uni_modules/ms-ui/common/cleanup.ts': `
		const cleanup = () => { uni.createSelectorQuery().in(a); uni.createSelectorQuery().in(b); uni.createMapContext('v1'); uni.createMapContext('v2') }
		onBeforeUnmount(cleanup)
		onUnmounted(cleanup)
	` },
})
for (const invoke of [
	'nextTick(cleanup)', 'msNextTick(cleanup)', 'queueMicrotask(cleanup)', 'setTimeout(cleanup, 0)',
	'requestAnimationFrame(cleanup)', 'task.then(cleanup)', 'task.then(null, cleanup)',
	'task.finally(cleanup)', 'items.forEach(cleanup)',
]) {
	platformCase(unmountRule, 'follows ' + invoke, 'fail', `
		const cleanup = () => uni.createWebViewContext('v1', proxy)
		onBeforeUnmount(() => ${invoke})`)
}
for (const callback of ['cond ? cleanupA : cleanupB', 'cleanupB || cleanupA', '(cleanupB as Handler)']) {
	platformCase(unmountRule, 'follows ' + callback, 'fail', `
		function cleanupA() {}
		function cleanupB() { uni.createCameraContext() }
		onBeforeUnmount(${callback})`)
}
for (const remove of [
	'uni.offWindowResize(onResize)', "removeEventListener('resize', onResize)", 'listeners.delete(onResize)',
	'listeners.delete(() => uni.createSelectorQuery().in(proxy))',
]) {
	platformCase(unmountRule, 'does not invoke ' + remove, 'pass', `
		function onResize() { uni.createSelectorQuery().in(proxy) }
		onUnmounted(() => ${remove})`)
}
platformCase(unmountRule, 'timer arguments and forEach thisArg are not callbacks', 'pass', `
	const cleanup = () => uni.createMapContext('v1')
	onBeforeUnmount(() => { setTimeout(noop, 0, cleanup); items.forEach(noop, cleanup) })`)
platformCase(unmountRule, 'scheduled helper is only called outside iOS', 'pass', `
	const cleanup = () => uni.createCameraContext()
	onUnmounted(() => {
		// #ifndef APP-IOS
		nextTick(cleanup)
		// #endif
	})`)
for (const api of ['createWebViewContext', 'createCanvasContext', 'createCanvasContextAsync',
	'createVideoContext', 'createMapContext', 'createCameraContext', 'createSelectorQuery().in']) {
	platformCase(unmountRule, 'rejects direct ' + api, 'fail',
		`onBeforeUnmount(() => uni.${api}(proxy))`, undefined, '', 'uni.' + api)
}
cases.push({
	name: 'IosUnmountNativeContext follows named callbacks and local helpers in TS',
	rule: unmountRule, mustMatch: 'uni.createWebViewContext',
	files: { 'uni_modules/ms-ui/common/frame.ts': `
		onUnmounted(dispose)
		function dispose() { stop() }
		const stop = () => callNative()
		function callNative() { uni.createWebViewContext('v1', proxy) }
	` },
})
platformCase(unmountRule, 'aliased Vue hook schedules an inline callback', 'fail', `
	import { onUnmounted as dispose } from 'vue'
	dispose(() => nextTick(() => uni.createSelectorQuery().in(proxy)))`)
platformCase(unmountRule, 'Android-only helper call', 'pass', `
	function stop() { uni.createWebViewContext('v1', proxy) }
	onBeforeUnmount(() => {
		// #ifdef APP-ANDROID
		stop()
		// #endif
	})`)
platformCase(unmountRule, 'non-iOS native call inside helper', 'pass', `
	const dispose = () => {
		// #ifndef APP-IOS
		uni.createMapContext('v1')
		// #endif
	}
	onUnmounted(dispose)`)
platformCase(unmountRule, 'iOS else branch of a non-iOS guard', 'fail', `
	// #ifdef APP-ANDROID || APP-HARMONY
	onUnmounted(() => {})
	// #else
	onUnmounted(() => uni.createVideoContext('v1'))
	// #endif`)
platformCase(unmountRule, 'mounted-only helper and unused teardown declaration', 'pass', `
	function init() { uni.createCameraContext() }
	onMounted(init)
	onUnmounted(() => { const unused = () => init() })`)
platformCase(unmountRule, 'non-iOS hook with an unguarded shared helper', 'pass', `
	const cleanup = () => uni.createCanvasContext('v1')
	// #ifdef WEB || MP-WEIXIN
	onUnmounted(cleanup)
	// #endif`)
platformCase(unmountRule, 'scoped names and recursive helpers', 'pass', `
	function cleanup() { uni.createVideoContext('v1') }
	onBeforeUnmount(() => {
		function cleanup(n) { if (n) cleanup(n - 1) }
		cleanup(1)
	})`)

const missing = 'MissingImport'
platformCase(missing, 'native text does not use the imported Text symbol', 'pass',
	"// #ifdef WEB\nimport { Text } from 'vue'\nconst node = Text\n// #endif", '<text>v1</text>')
platformCase(missing, 'named imports in ifdef and ifndef', 'pass', `
// #ifdef APP
import { emitMsDiagnostic } from './app'
// #endif
// #ifndef APP
import { emitMsDiagnostic } from './other'
// #endif
emitMsDiagnostic()`)
cases.push({ rule: 'VaporRedline', name: 'VaporRedline also covers other uni_modules', mustMatch: '非 setup',
	files: { 'uni_modules/other/components/demo.uvue': '<script lang="ts">const v = 1</script>' } })
const webImport = "// #ifdef WEB\nimport { msSafeString } from '../../common/runtime-safe'\n// #endif\n"
platformCase(missing, 'enum initializer', 'fail', webImport + "enum Key { label = msSafeString('v1') }",
	undefined, '', 'msSafeString')
platformCase(missing, 'bind shorthand', 'fail', webImport, '<view :ms-safe-string />', '', 'msSafeString')
platformCase(missing, 'slot default initializer', 'fail', webImport,
	'<template #default="{ label = msSafeString }">{{ label }}</template>', '', 'msSafeString')
platformCase(missing, 'barcode value on native platforms', 'fail', webImport + 'const safe = msSafeString(props.value)',
	undefined, '', 'msSafeString')
platformCase(missing, 'unconditional helper and iOS-only draw', 'pass', `
import { msSafeString } from '../../common/runtime-safe'
const safe = msSafeString(props.value)
// #ifdef APP-IOS
import { queueIosDraw } from './ios-draw-queue'
queueIosDraw(draw)
// #endif`)
platformCase(missing, 'default package import used as a value', 'fail',
	"// #ifndef APP\nimport engine from 'pkg'\n// #endif\nconst options = { engine }", undefined, '', 'engine')
platformCase(missing, 'namespace in interpolation', 'fail',
	"// #ifdef WEB\nimport * as fmt from './fmt'\n// #endif", '<text>{{ fmt.label }}</text>', '', 'fmt')
platformCase(missing, 'renamed import in a template handler', 'fail',
	"// #ifdef WEB\nimport { emitMsDiagnostic as report } from '../log'\n// #endif",
	'<!-- #ifdef APP-IOS --><view @click="report"/><!-- #endif -->', '', 'report')
platformCase(missing, 'conditional component tag', 'fail',
	"// #ifdef WEB\nimport WebPanel from './panel.uvue'\n// #endif", '<web-panel />', '', 'WebPanel')
platformCase(missing, 'complementary branches and guarded template', 'pass', `
 // #ifdef WEB
 import { view } from './web'
 import { label } from 'pkg'
 // #else
 import { view } from './native'
 // #endif
 const selected = view`, '<!-- #ifdef H5 --><text>{{ label }}</text><!-- #endif -->')
platformCase(missing, 'type imports, property names and shadowing', 'pass', `
 // #ifdef WEB
 import type { Config } from './types'
 import { type Options, msWarnOnce as warn } from './warn'
 // #endif
 type C = Config & Options & typeof warn
 const rec = { warn: 1 }
 const result = rec.warn
 function local(warn: string) { return warn }
 `, '<view v-for="warn in rows">{{ warn }}</view><view #default="{warn}">{{ warn }}</view>')
cases.push({ rule: missing, name: 'MissingImport covers common TS and guarded specifiers', mustMatch: 'logOnce', files: {
	'uni_modules/ms-ui/common/sample.ts': `import {
 // #ifdef WEB
 msWarnOnce as logOnce,
 // #endif
 other
} from './log'
other(logOnce)`,
} })
for (const [name, expect, code] of [
	['iOS queue', 'fail', '// #ifdef APP-IOS\nconst queue = []\n// #endif'],
	['unguarded module', 'fail', 'const state = 1'],
	['App Harmony else', 'fail', '// #ifndef APP-HARMONY\n// empty\n// #else\nrun()\n// #endif'],
	['Web overlay', 'pass', '// #ifdef WEB\nlet overlays = 0\n// #endif'],
	['no App statements', 'pass', '// comment\n// #ifndef APP\nlet value = 1\n// #endif'],
]) {
	cases.push({ rule: 'VaporRedline', name: 'VaporRedline non-setup ' + name, expect,
		mustMatch: '非 setup', files: {
			'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue':
				`<script lang="ts">\n${code}\n</script><script setup lang="ts">const ok = 1</script><template><view/></template>`,
		} })
}

const nullable = 'NullablePropDereference'
const props = `interface Props { rows?: string[] | null; text?: string; title: string }
const props = withDefaults(defineProps<Props>(), { text: '' })
const alias = props.rows\n`
platformCase(nullable, 'nullable alias after unrelated guard', 'fail', props + 'if (alias != null) alias.join(); alias.map(f)')
platformCase(nullable, 'index access', 'fail', props + 'const first = props.rows[i]')
platformCase(nullable, 'optional string', 'fail', 'const p = defineProps<{s?: string}>(); p.s.trim()')
platformCase(nullable, 'destructured alias', 'fail', props + 'const { rows: list } = props; list.filter(f)')
platformCase(nullable, 'positive paths and shadowing', 'pass', props + `
import { msSafeArray } from './runtime-safe'
function safe(v) { return Array.isArray(v) ? v : [] }
function check() { if (alias == null) return; alias.slice() }
function shadow(alias: string) { return alias.length }
if (Array.isArray(props.rows)) alias[0]
alias?.length; (alias ?? []).join(); props.title.trim(); props.text.trim()
alias != null && alias.filter(f); msSafeArray(alias).map(f); safe(alias).slice()`)

const reset = 'NativeStyleKeyReset'
const box = '<view :style="box" />'
platformCase(reset, 'inline symmetric difference', 'fail', '', '<view :style="on ? {color: a} : {height: b}" />', '', 'color, height')
platformCase(reset, 'computed', 'fail', 'const box = computed(() => on ? {height: h} : {})', box)
platformCase(reset, 'early helper return', 'fail', 'function st(){ if (ok) return {}; return {width: 1} }', '<view :style="st()" />')
platformCase(reset, 'incremental indexed write', 'fail', "const box = computed(() => {const st = {}; const k = 'flex'; if(on) st[k] = 1; return st})", box)
platformCase(reset, 'explicit reset', 'pass', "const box = computed(() => {const st = {flex:'none'}; if(on) st.flex=1; return st})", box)
platformCase(reset, 'branch writes on both paths', 'pass', "const box = computed(() => {const st = {}; if(on) st.flex=1; else st.flex='none'; return st})", box)
for (const [target, expect] of [['MP', 'pass'], ['APP-HARMONY', 'fail']]) {
	platformCase(reset, target + ' conditional return', expect, `function stage() {
// #ifdef ${target}
if (ok) return { transform: x }
// #endif
return {}
}`, '<view :style="stage()" />', '', 'transform')
	platformCase(reset, target + ' inline', expect, '',
		`<!-- #ifdef ${target} --><view :style="on ? {x:1} : {}"/><!-- #endif -->`)
}
const harmonyOnly = html => '<!-- #ifdef APP-HARMONY -->' + html + '<!-- #endif -->'
platformCase(reset, 'Harmony binding with explicit reset', 'pass',
	'// #ifdef APP-HARMONY\nconst box = computed(() => on ? {width:w} : {width:0})\n// #endif', harmonyOnly(box))
platformCase(reset, 'Android default does not reset Harmony', 'fail', `
const box = computed(() => {
	const result = {
		// #ifdef APP-ANDROID
		height: 0,
		// #endif
	}
	if (on) result.height = h
	return result
})`, box, '', 'height', 1)
platformCase(reset, 'different keys at the same site', 'fail', `
function stage() {
	// #ifdef APP-ANDROID
	if (on) return { height:h }
	// #else
	if (on) return { width:w }
	// #endif
	return {}
}`, '<view :style="stage()" />', '', 'width', 2)
platformCase(reset, 'shared violation counted once', 'fail', 'const box = on ? {height:h} : {}', box, '', 'height', 1)
platformCase(reset, 'subtree recreated', 'pass', '', '<view v-if="on"><view :style="on ? {width: w} : {}"/></view>')

const slot = 'ComplexNativeSlotFallback'
for (const el of ['<image />', '<view v-for="x in rows"/>', '<slot name="icon"/>']) {
	platformCase(slot, el, 'fail', '', '<slot><view>' + el + '</view></slot>')
}
platformCase(slot, 'wrong slot guard', 'fail', 'const slots = useSlots()', '<slot v-if="slots.other"><image /></slot>')
platformCase(slot, 'matching branch', 'pass', 'const slots = useSlots(); const has = computed(() => !!slots.icon)',
	'<view v-if="has"><slot name="icon"><image /></slot></view><slot><text /></slot>')
platformCase(slot, 'inactive image', 'pass', '', '<slot><!-- #ifdef APP-IOS --><image /><!-- #endif --></slot>')
const guardedSlot = '<slot v-if="slots.icon" name="icon"><image /></slot>'
platformCase(slot, 'Harmony-only fallback', 'fail', '', harmonyOnly('<slot><image /></slot>'))
platformCase(slot, 'Harmony-only matching guard', 'pass',
	'// #ifdef APP-HARMONY\nconst slots = useSlots()\n// #endif', harmonyOnly(guardedSlot))
platformCase(slot, 'Android guard cannot cover shared fallback on Harmony', 'fail',
	'// #ifdef APP-ANDROID\nconst slots = useSlots()\n// #endif', guardedSlot, '', 'image', 1)
platformCase(slot, 'Harmony-only alias inside a shared computed guard', 'fail', `
const slots = useSlots()
const has = computed(() => {
	// #ifdef APP-HARMONY
	return !!slots.icon
	// #else
	return true
	// #endif
})`, guardedSlot.replace('slots.icon', 'has'), '', 'image', 1)

const flat = 'FlattenContextRedline'
platformCase(flat, 'inside fallback', 'fail', '', '<slot><view><text flatten /></view></slot>')
platformCase(flat, 'nested', 'fail', '', '<view flatten><text flatten /></view>')
const faded = '<view class="wrap fade"><view><text flatten /></view></view>'
platformCase(flat, 'ancestor opacity', 'fail', '', faded, '.fade { transition-property: transform, opacity; }')
platformCase(flat, 'ancestor all', 'fail', '', faded, '.fade { transition-property: all; }')
platformCase(flat, 'unrelated or inactive CSS', 'pass', '', faded, '.other { transition-property: opacity; } .fade { /* #ifdef MP */ transition-property: all; /* #endif */ }')
platformCase(flat, 'only dynamic flatten', 'pass', '', '<slot><view :flatten="true" /></slot>')
platformCase(flat, 'Harmony-only opacity', 'fail', '', harmonyOnly(faded),
	'.fade { /* #ifdef APP-HARMONY */ transition-property: opacity; /* #endif */ }')
platformCase(flat, 'Android opacity does not affect Harmony', 'pass', '', harmonyOnly(faded),
	'/* #ifdef APP-ANDROID */ .fade { transition-property: all; } /* #endif */')
platformCase(flat, 'shared ancestor with Harmony-only nested flatten', 'fail', '',
	'<view flatten>' + harmonyOnly('<text flatten />') + '</view>')
platformCase(flat, 'two identical shared sites on one line', 'fail', '',
	'<view flatten><text flatten /><text flatten /></view>', '', 'flatten', 2)

const web = 'WebOnlyA11yWatcher'
platformCase(web, 'direct', 'fail', 'watch(x, () => syncMsA11y(el, {}))')
platformCase(web, 'indirect', 'fail', 'function update(){ bindMsA11y(el, {}) } watchEffect(update)')
platformCase(web, 'Android escape', 'fail', '// #ifndef WEB\npushMsWebEsc(id, close)\n// #endif')
platformCase(web, 'Harmony-only escape', 'fail', '// #ifdef APP-HARMONY\npushMsWebEsc(id, close)\n// #endif')
platformCase(web, 'escape unreachable in nested Harmony branch', 'pass',
	'// #ifdef APP-HARMONY\n// #ifdef WEB\npushMsWebEsc(id, close)\n// #endif\n// #endif')
platformCase(web, 'shared escape counted once', 'fail', 'pushMsWebEsc(id, close)', undefined, '', 'pushMsWebEsc', 1)
platformCase(web, 'web only and mixed callback', 'pass', `// #ifdef WEB
watchEffect(() => syncMsA11y(el, {}))
pushMsWebEsc(id, close)
// #endif
watch(x, v => { other.value = v; syncMsA11y(el, {}) })`)

const overshoot = "const easing = 'cubic-bezier(0.4, 1.15, 0.6, 1)'"
for (const [condition, expect] of [
	['#ifndef APP-ANDROID', 'fail'], ['#ifdef APP-ANDROID', 'pass'], ['#ifndef APP-HARMONY', 'pass'],
	['#ifdef WEB\n// #else', 'fail'], ['#ifdef APP-HARMONY\n// #else', 'pass'],
	['#ifdef APP-HARMONY || WEB', 'fail'], ['#ifdef APP-ANDROID || APP-IOS', 'pass'],
]) {
	platformCase('UnsafeAnimatorLifecycle', condition.replace('\n// ', ' '), expect,
		`// ${condition}\n${overshoot}\n// #endif`, undefined, '', 'cubic-bezier')
}
platformCase('UnsafeAnimatorLifecycle', 'nested universal symbol on Harmony', 'fail',
	`// #ifdef APP-HARMONY\n// #ifdef UNI-APP-X\n${overshoot}\n// #endif\n// #endif`)
const breakWord = '.title { word-break: break-word; }'
for (const [name, css, expect] of [
	['inline Harmony', `/* #ifdef APP-HARMONY */ ${breakWord} /* #endif */`, 'fail'],
	['inline non-App', `/* #ifndef APP */ ${breakWord} /* #endif */`, 'pass'],
	['WEB else', `/* #ifdef WEB */\n/* #else */\n${breakWord}\n/* #endif */`, 'fail'],
	['APP else', `/* #ifdef APP */\n/* #else */\n${breakWord}\n/* #endif */`, 'pass'],
	['nested universal symbol', `/* #ifdef APP-HARMONY */\n/* #ifdef UNI-APP-X */\n${breakWord}\n/* #endif */\n/* #endif */`, 'fail'],
	['offset after SCSS line comment', `// ignored before the guard\n/* #ifdef WEB */\n${breakWord}\n/* #endif */`, 'pass'],
	['same line after endif', `/* #ifdef WEB */ ${breakWord} /* #endif */ ${breakWord}`, 'fail'],
	['comments', `/* ${breakWord} */\n// ${breakWord}`, 'pass'],
]) {
	platformCase('VaporRedline', 'break-word ' + name, expect, '', undefined, css, 'word-break: break-word', 1)
}

const syntax = 'IfdefSyntaxAndPlatformGuard'
platformCase(syntax, 'typo', 'fail', '// #ifdef APP-ANDRIOD\n// #endif', undefined, '', 'APP-ANDRIOD')
platformCase(syntax, 'unmatched', 'fail', '// #endif')
platformCase(syntax, 'duplicate else', 'fail', '// #ifdef WEB\n// #else\n// #else\n// #endif')
platformCase(syntax, 'cross-block', 'fail', '// #endif', '<!-- #ifdef MP --><view/>')
platformCase(syntax, 'unclosed style', 'fail', '', undefined, '/* #ifndef APP */')
platformCase(syntax, 'nested + numeric', 'pass', '// #ifdef uniVersion < 5.38\n// #ifndef VUE3-VAPOR\n// #endif\n// #else\n// #endif',
	'<!-- #ifdef MP-ALIPAY || MP-BAIDU || MP-TOUTIAO --><view/><!-- #endif -->', '/* #ifdef APP || H5 */ .a{} /* #endif */')

platformCase(nullable, 'pass-through named like a normalizer', 'fail', props + 'function msSafeList(x) {return x}; msSafeList(alias).join()')
platformCase(nullable, 'assigned alias', 'fail', props + 'let rows; rows = alias; rows.length')
platformCase(reset, 'symbolic incremental key', 'fail', 'const box = computed(() => {const st = {}; if(on) st[k] = 1; return st})', box)
platformCase(web, 'direct callback', 'fail', 'watch(source, syncMsA11y)')

let passed = 0
let failed = 0
const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-ui-audit-test-'))

try {
	for (const tc of cases) {
		const dir = fs.mkdtempSync(path.join(tmpBase, 'case-'))
		for (const [rel, content] of Object.entries(tc.files)) {
			writeFixture(dir, rel, content)
		}
		const args = ['--only', tc.rule, ...(tc.extraArgs ?? [])]
		const res = runAudit(dir, args)
		const combined = `${res.stdout}\n${res.stderr}`
		const hits = combined.split(`[${tc.rule}]`).length - 1
		const hitRule = tc.expectedHits == null ? hits > 0 : hits === tc.expectedHits
		const hitDetail = !tc.mustMatch || combined.includes(tc.mustMatch)
		const hitFix = combined.includes('修复：')
		const pass = (tc.expect ?? 'fail') === 'pass'
		const label = pass ? 'Head-Pass' : 'Base-Fail'
		if (pass ? res.status === 0 && combined.includes('SYSTEMIC_AUDIT_PASS') : res.status === 1 && hitRule && hitDetail && hitFix) {
			passed++
			console.log(`PASS [${label}] ${tc.name}`)
		} else {
			failed++
			console.error(
				`FAIL [${label}] ${tc.name} (exit=${res.status}, hitRule=${hitRule}, hitDetail=${hitDetail}, hitFix=${hitFix})`,
			)
			console.error(combined.trim())
		}
	}

	// 生成一份完整的旧版本，再只改组件签名。三个 API 资产都必须报错，检查过程不能自修复。
	const fixture = fs.mkdtempSync(path.join(tmpBase, 'props-'))
	const component = 'uni_modules/ms-ui/components/ms-demo/ms-demo.uvue'
	const source = (props) => `<script setup lang="ts">defineProps<{${props}}>()</script><template><view /></template>`
	writeFixture(fixture, component, source('current?: number'))
	writeFixture(fixture, 'uni_modules/ms-ui/SKILL.md', 'demo')
	execFileSync(process.execPath, [path.resolve('scripts/gen-ai-assets.mjs'), fixture])
	const clean = runAudit(fixture, ['--only', 'AiAssetsSync'])
	assert.equal(clean.status, 0, clean.stderr)
	const assets = ['types/components.d.ts', 'llms-full.txt', 'web-types.json']
	const readAsset = (name) => fs.readFileSync(path.join(fixture, 'uni_modules/ms-ui', name), 'utf8')
	const originals = assets.map(readAsset)
	for (const props of ['current?: number | null', "current?: number; clearTrigger?: 'focus' | 'always'"]) {
		writeFixture(fixture, component, source(props))
		const drift = runAudit(fixture, ['--only', 'AiAssetsSync'])
		const report = drift.stdout + drift.stderr
		assert.equal(drift.status, 1, report)
		assert.match(report, /\[AiAssetsSync\]/)
		for (const name of assets) assert.ok(report.includes(name + ':'), report)
		assert.deepEqual(assets.map(readAsset), originals)
	}
	passed++
	console.log('PASS [Base-Fail] AiAssetsSync detects stale nullable and missing union props without rewriting files')

	// Keep names constant so a registry-only check cannot detect these changes.
	const api = `<script setup lang="ts">
type Choice = 'left' | 'right'
function show(side: Choice = 'left'): void {}
const lookup = async (key?: string | null): Promise<number> => 1
defineExpose({ open: show, lookup, reset(): void {}, join: (...parts: string[]): string => parts.join() })
</script><template><view /></template>`
	writeFixture(fixture, component, api)
	const generate = () => execFileSync(process.execPath, [path.resolve('scripts/gen-ai-assets.mjs'), fixture])
	generate()
	const outputs = [...assets, 'llms-index.json', 'llms.txt', 'registry.json']
	const baseline = outputs.map(readAsset)
	assert.match(baseline[0], /open: \(side\?: Choice\) => void/)
	assert.match(baseline[0], /lookup: \(key\?: string \| null\) => Promise<number>/)
	assert.match(baseline[0], /reset: \(\) => void/)
	assert.match(baseline[0], /join: \(\.\.\.parts: string\[\]\) => string/)
	generate()
	assert.deepEqual(outputs.map(readAsset), baseline)
	for (const mutated of [
		api.replace('string | null', 'string'),
		api.replace('Promise<number>', 'Promise<boolean>'),
		api.replace("'left' | 'right'", "'left' | 'right' | 'top'"),
		api.replace("side: Choice = 'left'", 'side: Choice'),
	]) {
		writeFixture(fixture, component, mutated)
		const drift = runAudit(fixture, ['--only', 'AiAssetsSync'])
		assert.equal(drift.status, 1, drift.stderr)
		assert.match(drift.stdout + drift.stderr, /\[AiAssetsSync\][\s\S]*types\/components\.d\.ts:/)
		assert.deepEqual(outputs.map(readAsset), baseline)
	}
	writeFixture(fixture, component, api)
	for (const name of outputs) writeFixture(fixture, 'uni_modules/ms-ui/' + name, readAsset(name) + '\n')
	const drift = runAudit(fixture, ['--only', 'AiAssetsSync'])
	assert.equal(drift.status, 1)
	for (const name of outputs) assert.ok((drift.stdout + drift.stderr).includes(name + ':'), name)
	assert.deepEqual(outputs.map(readAsset), baseline.map(value => value + '\n'))
	passed++
	console.log('PASS [Base-Fail] AiAssetsSync detects signature-only drift and all six edited assets without writing')

	// Ratchet on the same path: neither duplication nor a replacement may borrow a signature.
	const legacy = fs.mkdtempSync(path.join(tmpBase, 'residual-'))
	const legacyRule = 'ComplexNativeSlotFallback'
	const legacySlot = '<slot><image /></slot>'
	const writeLegacy = html => writeFixture(legacy, component, '<template><view>' + html + '</view></template>')
	const scan = () => runAudit(legacy, ['--only', legacyRule])
	writeLegacy(legacySlot)
	const signature = scan().stderr.match(/\[([a-f0-9]{20})\]/)?.[1]
	assert.ok(signature, 'missing site fingerprint')
	writeFixture(legacy, 'scripts/baselines/systemic-android.json', JSON.stringify({ [legacyRule]: { [component]: [signature] } }))
	assert.equal(scan().status, 0)
	writeLegacy(legacySlot.repeat(2))
	assert.equal(scan().status, 1)
	writeLegacy(harmonyOnly(legacySlot))
	const moved = scan()
	assert.equal(moved.status, 1, 'a Harmony-only site must not consume an Android fingerprint')
	assert.match(moved.stderr, /已失效的基线指纹/)
	writeLegacy('<slot><slot name="inner"/></slot>')
	assert.equal(scan().status, 1)
	passed++
	console.log('PASS [Ratchet] one fingerprint covers one unchanged site only')

	// A Harmony-only match must never cover a second site, a shared site, or a changed fallback.
	writeFixture(legacy, 'scripts/baselines/systemic-android.json', '{}')
	writeFixture(legacy, 'scripts/baselines/systemic-harmony.json', JSON.stringify({ [legacyRule]: { [component]: [signature] } }))
	writeLegacy(harmonyOnly(legacySlot))
	const isolated = scan()
	assert.equal(isolated.status, 0, isolated.stderr)
	assert.match(isolated.stdout, /DEFERRED APP-HARMONY ComplexNativeSlotFallback/)
	assert.match(isolated.stdout, /0 deferred, 1 Harmony deferred/)
	writeLegacy(harmonyOnly(legacySlot.repeat(2)))
	assert.equal(scan().status, 1)
	writeLegacy(legacySlot)
	assert.equal(scan().status, 1)
	writeLegacy(harmonyOnly('<slot><slot name="inner"/></slot>'))
	assert.equal(scan().status, 1)
	writeLegacy('')
	const stale = scan()
	assert.equal(stale.status, 1)
	assert.match(stale.stderr, /systemic-harmony\.json/)
	passed++
	console.log('PASS [Ratchet] Harmony deferrals stay visible, one-to-one and isolated from Android')

	// Head-Pass: real repo must exit 0
	const realRes = runAudit(process.cwd())
	if (realRes.status === 0 && realRes.stdout.includes('SYSTEMIC_AUDIT_PASS')) {
		passed++
		console.log('PASS [Head-Pass] Real repository passes AST systemic-audit')
	} else {
		failed++
		console.error('FAIL [Head-Pass] Real repository failed AST systemic-audit:')
		console.error(realRes.stdout)
		console.error(realRes.stderr)
	}
} finally {
	fs.rmSync(tmpBase, { recursive: true, force: true })
}

if (failed > 0) {
	console.error(`TEST_SYSTEMIC_AUDIT_FAILED: ${failed} failed, ${passed} passed`)
	process.exit(1)
}
console.log(`TEST_SYSTEMIC_AUDIT_PASS: ${passed}/${passed + failed} atomic negative+positive fixtures verified`)
