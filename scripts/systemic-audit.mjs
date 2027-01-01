#!/usr/bin/env node
/**
 * ms-ui AST 级系统防回归门禁（OpenAI Harness Engineering 风格，退出码 0 才通过）：
 * 基于官方 @vue/compiler-sfc（Vue Template AST）+ @babel/parser（TypeScript AST），
 * 每条报错自带修复指引（Remediation-Injected Errors），杜绝正则盲区与反复踩坑：
 *
 * 1.  [Privacy]           AST 检查 uni.getDeviceInfo / getSystemInfo* 仅限受控懒读白名单；校验 ms-devtool 懒读；
 * 2.  [ConfigProvider]    全部 UI size 组件消费 useMsConfig()，弹层接入 useMsZIndex()；
 * 3.  [NoRawHaptic]       组件层禁止绕过 useMsConfig() 直接调用 msHaptic()；
 * 4.  [FormField]         全部 28 个表单/输入组件均已接入 useMsFormField()；
 * 5.  [ScaleLg]           核心阅读/交互组件（含 ms-markdown / ms-pay-sheet）无未消费 --ms-font-* 的可见字号；
 * 6.  [I18n]              AST 检查 i18n.ts 词典 1:1 对齐去重 + Vue Template AST 零漏国际化中文；
 * 7.  [Types]             components.d.ts 包含关键组件的 defineExpose 实例方法提示；
 * 8.  [MissingImport]     TS AST + 条件编译栈感知导入校验（支持多行 import、双 <script> 与跨平台 #ifdef 错配检测）；
 * 9.  [FlattenRedline]    Vue Template AST 扫描：严禁 flatten 与 v-if/v-else-if/v-else/v-show/ref/@event/:flatten/selectable/hover-class 共存；
 * 10. [LongElseIf]        Vue Template AST 兄弟链校验：禁止同级连续 v-else-if >= 8 个分支；
 * 11. [VaporRedline]      TS AST 禁 === / !==，样式禁大写 @keyframes 与未真正隔离 APP 蒸汽的 word-break: break-word；
 * 12. [ListenerLeak]      TS AST 校验全局事件/窗口/主题/键盘/网络监听配对注销；
 * 13. [UndefinedScssVar]  按文件真实 @import/@use 依赖图校验全仓 $ms-* SCSS 变量均已定义；
 * 14. [OnPrimaryMisuse]   禁止暗底/遮罩/滑块等非 primary 表面误消费 --ms-color-on-primary；
 * 15. [ScriptAndA11yI18n] 校验 aria-label（含三元/模板字符串）与 ms-kits DEFAULT_PERMISSION_GUIDES 零漏国际化中文；
 * 16. [AiAssetsSync]      只读复算六份生成资产，含 props 联合类型、可空性与实例方法签名；
 * 17. [MpToastIconLength] 校验小程序带图标 Toast 文案防 7 字截断降级；
 * 18. [HoverStartTimeZero] 交互节点 hover-class 必须显式配 :hover-start-time="0"；
 * 19. [MpExternalClasses] 公开 ms-* 组件必须声明 externalClasses；
 * 20. [PopupDoublePadding] 复合组件封装 <ms-popup> 必须传 :body-padding="false"；
 * 21. [RawNativeA11yAttr] 禁止在原生蒸汽节点上直写 role / tabindex / aria-*（须改用 syncMsA11y() 避免五端编译属性告警）；
 * 22. [TransparentBgTransition] 禁止对无显式非透明底色的选择器做 background-color / all 过渡（根治 App / 鸿蒙蒸汽黑闪）；
 * 23. [UncapturedAnimate] 禁止未接管句柄的裸 el.animate() 调用（根治连点/重触发动画竞态抖动）；
 * 24. [UndefinedTemplateBinding] Vue Template AST 校验模板表达式引用的标识符均已在脚本/Props/v-for/v-slot 中声明（根治 Android/iOS 蒸汽运行时 ReferenceError 闪退）；
 * 25. [DynamicVForKey] Vue Template AST 禁止 v-for 的 :key 拼接选中/活跃等动态布尔三元后缀（根治鸿蒙点击列表消失）；
 * 26. [UnsafeAnimatorLifecycle] TS AST 禁止在 UniAnimation.onfinish 回调内同步调用 .cancel()，并禁止未隔离鸿蒙的 y>1 越界 cubic-bezier（根治鸿蒙 ms-transition 卡死）；
 * 27. [StateBorderWidthShift] 禁止输入/验证码组件在 active/error/filled 状态改变 border-width（根治输入抖动）；
 * 28. [NoRealCompanyOrMockLeak] 禁止 uni_modules/ 内含业务/英文模拟数据与第三方品牌词，禁止 pages/ 内含真实注册公司或物流品牌名；
 * 29. [SceneComponentFirst] 巡检 pages/scene/*.uvue：禁止首屏 >=3 个 auto-play <ms-animation>、禁止手写替代自家 ms-* 的伪卡片/伪按钮/伪徽章/伪进度条；
 * 30. [CellArrowOpticalScale] Vue Template AST 强制列表/表单/选择器导航右箭头尺寸不低于光学可读档位（ms-cell 右箭头 >= lg / 18px，其他导航箭头非 xs/sm）；
 * 31. [CrossAxisMinSizeWithPadding] 蒸汽技能红线：禁止 flex-direction: row 容器同时写 min-height 与非零垂直 padding/border（防 App 蒸汽高度膨胀）；
 * 32. [NoCalcOrPctMaxWidthInAppStyle] 蒸汽技能红线：禁止 App 样式出现未隔离的 calc() 或 max-width: 100%；
 * 33. [VForSingleLetterWithChild] 蒸汽技能红线：禁止 v-for 含子组件时使用单字母循环变量（防小程序静态提升冲突）；
 * 34. [PageScrollNeedsDisableScroll] 蒸汽页面自带原生 scroll-view：凡使用整页 <scroll-view> / <ms-page> 的页面，pages.json 必须配 disableScroll: true；
 * 35. [NonModalToastNoDialogPage] 非阻断全局 Toast（mask !== true）在 App 端严禁走全屏拦截触摸的 openDialogPage；
 * 36. [NoDecorativeSvg] 除 ms-svg 组件与演示页外，禁止装饰性 .svg 或 data:image/svg 引用；
 * 37. [PageScrollViewExplicitBounces] Vue Template AST 校验非下拉刷新页面 <scroll-view> 必须显式关闭 :bounces="false"；
 * 38. [FormControlDoubleDisabledFade] AST+样式校验接入 useMsFormField 的控件（含子面板与内联 opacity）必须消费 formItemDisabled 守卫；
 * 39. [OffThemeChangeNumericId] TS AST 拦截向 uni.offOsThemeChange / offAppThemeChange / offHostThemeChange 传入回调函数而非数值 listenerId（根治 Android 原生 ClassCastException）；
 * 40. [MotionStaticCascadeOrder] 样式层叠顺序检查：--static / --no-motion / --reduced-motion 修饰类之后禁止出现同前缀非零 transition/animation 覆盖；
 * 41. [MpEventMethodGuard] TS AST 校验 MP-WEIXIN 可达路径调用 event.preventDefault()/stopPropagation() 必须带 typeof == 'function' 守卫；
 * 42. [MpGlobalThisAccess] TS AST 禁止 #ifdef MP-WEIXIN / MP 内裸读 globalThis.wx / globalThis.__wxConfig（须先检 typeof）；
 * 43. [MpUsingComponentsSync] 静态检查跨目录非 easycom .uvue 导入与 globalStyle.usingComponents 子组件已在 pages.json 登记；
 * 44. [TimerMapKeyParity] TS AST 检查 Map 多键拼接定时器（id + '-suffix'）单键清理函数必须配对清理所有后缀键；
 * 45. [AnimateFastPathCancel] TS AST 校验含 el.animate() 的函数在 reducedMotion / durMs<=0 早退前必须先取消既有动画句柄；
 * 46. [NoMpGlobalNextTick] TS AST 禁止 #ifdef MP-WEIXIN / MP 块内直接调用全局 nextTick()（须改用 msNextTick() 防死锁）；
 * 47. [FlattenDynamicStyle] Vue Template AST 禁止 flatten 与动态 :style 共存（防原生重绘失效）；
 * 48. [NoReflowTransition] 样式检查禁止 transition(-property) 动画触发布局重排的几何属性（width/height/top/left/margin/padding/font-size 等）；
 * 49. [DynamicStyleNullable] Vue Template + TS AST 禁止动态 :style 表达式或绑定函数/计算属性返回 undefined/null（根治 Android 16 蒸汽 5.39 TypeError 闪退）；
 * 50. [TouchCancelPair] Vue Template AST 强制绑定了 @touchstart 与 @touchend 回调的手势元素成对补齐 @touchcancel 复位（防打断卡死或误提交）；
 * 51. [StatefulRegExpReuse] TS AST 禁止带 g/y 标志的复用 RegExp 调用 .test() 前未重置 .lastIndex = 0（根治表单/解析交替误判）。
 * 52. [NullablePropDereference] 可空字符串、数组属性解引用前须归一化或判空。
 * 53. [NativeStyleKeyReset] 持久节点切换状态时须恢复原生样式键。
 * 54. [ComplexNativeSlotFallback] 复杂插槽回退独立渲染。
 * 55. [FlattenContextRedline] 插槽、折叠与透明度过渡祖先检查。
 * 56. [WebOnlyA11yWatcher] 无障碍专用监听仅在 Web 注册。
 * 57. [IfdefSyntaxAndPlatformGuard] 各区块独立校验条件编译。
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runGate } from './lib/verify-gate.mjs'
import { auditPlatforms, guards } from './lib/platform-audit.mjs'
import {
	buildIfdefLineStacks,
	exposedMethodNames,
	extractIdentifiers,
	normalizePosix,
	parseTsAst,
	parseUvueSfc,
	templateDependencies,
	walkBabelAst,
	walkIdentifiers,
	walkTemplateAst,
} from './lib/ast-loader.mjs'

const argv = process.argv.slice(2)
let ROOT = path.resolve('.')
let onlyRules = null
let enableOnPrimary = true
let enableScriptI18n = true
let enableAiSync = true

for (let i = 0; i < argv.length; i++) {
	const a = argv[i]
	if (a === '--only' && argv[i + 1]) {
		onlyRules = new Set(argv[++i].split(',').map((s) => s.trim()))
	} else if (a === '--enable-on-primary') {
		enableOnPrimary = true
	} else if (a === '--enable-script-i18n') {
		enableScriptI18n = true
	} else if (a === '--enable-ai-sync') {
		enableAiSync = true
	} else if (a === '--strict-v9') {
		enableOnPrimary = true
		enableScriptI18n = true
		enableAiSync = true
	} else if (!a.startsWith('-')) {
		ROOT = path.resolve(a)
	}
}

const activeRules = new Set()
function ruleActive(id, defaultEnabled = true) {
	const enabled = onlyRules ? onlyRules.has(id) : defaultEnabled
	if (enabled) activeRules.add(id)
	return enabled
}

const failures = []
function fail(ruleId, loc, reason, fix) {
	failures.push({ ruleId, loc, reason, fix })
}

function walk(dir, exts, out = []) {
	if (!fs.existsSync(dir)) return out
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name)
		if (e.isDirectory()) walk(p, exts, out)
		else if (exts.some((ext) => e.name.endsWith(ext))) out.push(p)
	}
	return out
}

/** 引号感知剥离 CSS/SCSS 注释并保留行号（绝不误伤 url("https://...")，可选保留 #ifdef/#ifndef/#endif 指令） */
function stripCssCommentsPreserveLines(css, keepIfdef = false) {
	let out = ''
	let i = 0
	let quote = ''
	while (i < css.length) {
		const ch = css[i]
		const next = css[i + 1]
		if (quote) {
			out += ch
			if (ch === '\\' && i + 1 < css.length) {
				out += next
				i += 2
				continue
			}
			if (ch === quote) quote = ''
			i++
			continue
		}
		if (ch === '"' || ch === "'") {
			quote = ch
			out += ch
			i++
			continue
		}
		if (ch === '/' && next === '*') {
			const end = css.indexOf('*/', i + 2)
			const block = end < 0 ? css.slice(i) : css.slice(i, end + 2)
			if (keepIfdef && /^\/\*\s*#(?:ifdef|ifndef|endif)\b/.test(block)) {
				out += block
			} else {
				out += block.replace(/[^\n]/g, ' ')
			}
			i = end < 0 ? css.length : end + 2
			continue
		}
		if (ch === '/' && next === '/') {
			const nl = css.indexOf('\n', i + 2)
			const line = nl < 0 ? css.slice(i) : css.slice(i, nl)
			if (keepIfdef && /^\/\/\s*#(?:ifdef|ifndef|endif)\b/.test(line)) {
				out += line
			} else out += ' '.repeat(line.length)
			i = nl < 0 ? css.length : nl
			continue
		}
		out += ch
		i++
	}
	return out
}

function lineNumberAt(str, index) {
	let line = 1
	for (let i = 0; i < index && i < str.length; i++) {
		if (str.charCodeAt(i) === 10) line++
	}
	return line
}

/** 判断某条 CSS 预处理栈是否已完全排除 App 平台（APP / APP-ANDROID / APP-IOS / APP-HARMONY） */
function isAppExcludedByCssStack(stack) {
	for (const frame of stack ?? []) {
		let kind = ''
		let expr = ''
		if (typeof frame === 'string') {
			const colon = frame.indexOf(':')
			if (colon < 0) continue
			kind = frame.slice(0, colon)
			expr = frame.slice(colon + 1)
		} else if (frame && typeof frame === 'object') {
			kind = frame.kind ?? ''
			expr = frame.expr ?? ''
		} else {
			continue
		}
		const tokens = expr
			.split(/\|\||&&/)
			.map((t) => t.trim())
			.filter(Boolean)
		if (kind === 'ifndef') {
			// 仅精确排除整个 APP（如 #ifndef APP 或 #ifndef APP || MP），绝不把 #ifndef APP-ANDROID 当成排除 iOS/Harmony
			if (tokens.includes('APP')) return true
		} else if (kind === 'ifdef') {
			// 仅当 #ifdef 条件里没有任何 APP* 令牌（例如 #ifdef WEB、#ifdef H5、#ifdef MP-WEIXIN）才算排除 APP
			if (tokens.length > 0 && tokens.every((t) => !t.startsWith('APP') && t !== 'APP-PLUS')) {
				return true
			}
		}
	}
	return false
}

const uniModulesDir = path.join(ROOT, 'uni_modules')
const moduleDirs = fs.existsSync(uniModulesDir)
	? fs
			.readdirSync(uniModulesDir, { withFileTypes: true })
			.filter((d) => d.isDirectory() && d.name.startsWith('ms-'))
			.map((d) => path.join(uniModulesDir, d.name))
	: []

const msCodeFiles = []
const msScssFiles = []
for (const d of moduleDirs) {
	walk(d, ['.uvue', '.ts'], msCodeFiles)
	walk(d, ['.scss'], msScssFiles)
}
const uvueFiles = msCodeFiles.filter((f) => f.endsWith('.uvue'))

// 单次解析全部 .uvue（同时解析 <script> 与 <script setup>）与 .ts AST
const parsedCache = new Map()
function parseCodeFile(f) {
	const rel = normalizePosix(path.relative(ROOT, f))
	const raw = fs.readFileSync(f, 'utf8')
	if (f.endsWith('.uvue')) {
		const sfc = parseUvueSfc(raw, rel)
		const scripts = []
		if (sfc.descriptor.script && sfc.descriptor.script.content.length > 0) {
			scripts.push({
				kind: 'script',
				code: sfc.descriptor.script.content,
				offset: sfc.descriptor.script.loc.start.line - 1,
				ast: parseTsAst(sfc.descriptor.script.content),
			})
		}
		if (sfc.descriptor.scriptSetup && sfc.descriptor.scriptSetup.content.length > 0) {
			scripts.push({
				kind: 'scriptSetup',
				code: sfc.descriptor.scriptSetup.content,
				offset: sfc.descriptor.scriptSetup.loc.start.line - 1,
				ast: parseTsAst(sfc.descriptor.scriptSetup.content),
			})
		}
		const styles = sfc.descriptor.styles.map((st) => ({
			content: st.content,
			offset: st.loc.start.line - 1,
		}))
		return {
			rel,
			raw,
			isUvue: true,
			template: sfc.descriptor.template,
			scripts,
			combinedScript: scripts.map((s) => s.code).join('\n'),
			styles,
		}
	} else {
		const scripts = rel.endsWith('.d.ts') ? [] : [{ kind: 'ts', code: raw, offset: 0, ast: parseTsAst(raw) }]
		return {
			rel,
			raw,
			isUvue: false,
			template: null,
			scripts,
			combinedScript: raw,
			styles: [],
		}
	}
}
for (const f of msCodeFiles) parsedCache.set(f, parseCodeFile(f))

// 1. [Privacy] AST 扫描 uni.getDeviceInfo / getSystemInfo* 调用
const allowedDeviceInfo = new Set([
	'uni_modules/ms-ui/common/theme.ts',
	'uni_modules/ms-ui/common/perf-tier.ts',
	'uni_modules/ms-ui/components/ms-config-provider/ms-config-provider.uvue',
	'uni_modules/ms-ui/components/ms-devtool/ms-devtool.uvue',
])
let privacyBypassCount = 0
if (ruleActive('Privacy')) {
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		if (allowedDeviceInfo.has(item.rel)) continue
		for (const sc of item.scripts) {
			walkBabelAst(sc.ast, (node) => {
				if (
					node.type === 'CallExpression' &&
					node.callee?.type === 'MemberExpression' &&
					node.callee.object?.type === 'Identifier' &&
					node.callee.object.name === 'uni' &&
					node.callee.property?.type === 'Identifier' &&
					(node.callee.property.name === 'getDeviceInfo' ||
						node.callee.property.name === 'getSystemInfo' ||
						node.callee.property.name === 'getSystemInfoSync')
				) {
					privacyBypassCount++
					const ln = (node.loc?.start.line ?? 1) + sc.offset
					fail(
						'Privacy',
						`${item.rel}:${ln}`,
						`禁止组件直接调用 uni.${node.callee.property.name}() 绕过隐私懒读控制`,
						'改用 useMsConfig().isDark 或 useWindowSize() / useSafeArea()，严禁在白名单外读取设备信息',
					)
				}
			})
		}
	}
	const devtoolPath = path.join(ROOT, 'uni_modules/ms-ui/components/ms-devtool/ms-devtool.uvue')
	if (fs.existsSync(devtoolPath)) {
		const item = parsedCache.get(devtoolPath)
		for (const sc of item?.scripts ?? []) {
			walkBabelAst(sc.ast, (node) => {
				if (node.type === 'CallExpression' && node.callee?.type === 'Identifier' && node.callee.name === 'onMounted') {
					const cb = node.arguments[0]
					const body = cb?.body
					if (
						body?.type === 'CallExpression' &&
						body.callee?.type === 'Identifier' &&
						body.callee.name === 'refreshEnv'
					) {
						fail(
							'Privacy',
							`${item.rel}:${(body.loc?.start.line ?? 1) + sc.offset}`,
							'ms-devtool.uvue 在 onMounted 无条件直接调用 refreshEnv()（会提前触发 uni.getDeviceInfo）',
							'仅在 isOpen.value 为 true 时调用 refreshEnv()，并在 watch(isOpen) 中首次展开时懒读',
						)
					} else if (body?.type === 'BlockStatement') {
						for (const stmt of body.body) {
							if (
								stmt.type === 'ExpressionStatement' &&
								stmt.expression?.type === 'CallExpression' &&
								stmt.expression.callee?.type === 'Identifier' &&
								stmt.expression.callee.name === 'refreshEnv'
							) {
								fail(
									'Privacy',
									`${item.rel}:${(stmt.loc?.start.line ?? 1) + sc.offset}`,
									'ms-devtool.uvue 在 onMounted 无条件直接调用 refreshEnv()（会提前触发 uni.getDeviceInfo）',
									'仅在 isOpen.value 为 true 时调用 refreshEnv()，并在 watch(isOpen) 中首次展开时懒读',
								)
							}
						}
					}
				}
			})
		}
	}
	const perfTierPath = path.join(ROOT, 'uni_modules/ms-ui/common/perf-tier.ts')
	if (fs.existsSync(perfTierPath)) {
		const perfRaw = fs.readFileSync(perfTierPath, 'utf8')
		if (perfRaw.includes('getDeviceInfo') && !perfRaw.includes('isMsConsentGranted')) {
			fail(
				'Privacy',
				'uni_modules/ms-ui/common/perf-tier.ts:1',
				'perf-tier.ts 调用了 uni.getDeviceInfo() 但未通过 isMsConsentGranted() 守卫隐私授权状态',
				'在调用 uni.getDeviceInfo() 前先检查 isMsConsentGranted() 并通过 onMsConsentGranted() 懒激活',
			)
		}
	}
}

// 2 & 3. [ConfigProvider / ZIndex / NoRawHaptic]
let zIndexUsers = 0
let configUsers = 0
let rawHapticCount = 0
let sizeNoCfgCount = 0
const intrinsicSizeExempt = new Set(['ms-icon', 'ms-svg', 'ms-qrcode', 'ms-barcode', 'ms-config-provider'])

for (const f of msCodeFiles) {
	const item = parsedCache.get(f)
	if (item.raw.includes('useMsZIndex')) zIndexUsers++
	if (item.raw.includes('useMsConfig')) configUsers++
}
if (ruleActive('ZIndex') && zIndexUsers < 12) {
	fail(
		'ZIndex',
		'uni_modules/ms-ui/common/config-context.ts:1',
		`useMsZIndex 接入弹层数不足（当前 ${zIndexUsers}，要求 >= 12）`,
		'在基础/独立弹层组件中接入 useMsZIndex(() => props.zIndex, () => isOpen.value)',
	)
}
if (ruleActive('ConfigProvider') && configUsers < 120) {
	fail(
		'ConfigProvider',
		'uni_modules/ms-ui/common/config-context.ts:1',
		`useMsConfig 接入组件数不足（当前 ${configUsers}，要求 >= 120）`,
		'将所有含 haptic / 标准 size 的组件接入 const msConfig = useMsConfig()',
	)
}

for (const f of uvueFiles) {
	const item = parsedCache.get(f)
	const base = path.basename(f, '.uvue')

	if (ruleActive('NoRawHaptic') && item.rel !== 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog.uvue') {
		for (const sc of item.scripts) {
			walkBabelAst(sc.ast, (node) => {
				if (node.type === 'CallExpression' && node.callee?.type === 'Identifier' && node.callee.name === 'msHaptic') {
					rawHapticCount++
					const ln = (node.loc?.start.line ?? 1) + sc.offset
					fail(
						'NoRawHaptic',
						`${item.rel}:${ln}`,
						'组件直接调用 msHaptic() 会绕过 <ms-config-provider :haptic="false"> 局部开关',
						"导入 useMsConfig 并将 msHaptic('light') 改为 msConfig.triggerHaptic('light')",
					)
				}
			})
		}
	}

	if (
		ruleActive('ConfigProvider') &&
		base.startsWith('ms-') &&
		!intrinsicSizeExempt.has(base) &&
		/\bsize\s*\??\s*:/.test(item.combinedScript) &&
		/(['"])(xs|sm|md|lg|xl)\1/.test(item.combinedScript) &&
		!item.combinedScript.includes('useMsConfig')
	) {
		sizeNoCfgCount++
		fail(
			'ConfigProvider',
			`${item.rel}:1`,
			`标准尺寸组件 ${base} 未消费 useMsConfig()`,
			'引入 useMsConfig() 并通过 msConfig.resolveSize(props.size, "md", [...]) 解析尺寸，移除 withDefaults 中固定 size 默认值',
		)
	}
}

// 4. [FormField] 全部 28 个表单/输入组件必须接入 useMsFormField()
const requiredFormComponents = [
	'uni_modules/ms-ui/components/ms-input/ms-input.uvue',
	'uni_modules/ms-ui/components/ms-textarea/ms-textarea.uvue',
	'uni_modules/ms-ui/components/ms-switch/ms-switch.uvue',
	'uni_modules/ms-ui/components/ms-checkbox/ms-checkbox.uvue',
	'uni_modules/ms-ui/components/ms-checkbox-group/ms-checkbox-group.uvue',
	'uni_modules/ms-ui/components/ms-radio/ms-radio.uvue',
	'uni_modules/ms-ui/components/ms-radio-group/ms-radio-group.uvue',
	'uni_modules/ms-ui/components/ms-slider/ms-slider.uvue',
	'uni_modules/ms-ui/components/ms-stepper/ms-stepper.uvue',
	'uni_modules/ms-ui/components/ms-rate/ms-rate.uvue',
	'uni_modules/ms-ui/components/ms-picker/ms-picker.uvue',
	'uni_modules/ms-ui/components/ms-picker-date/ms-picker-date.uvue',
	'uni_modules/ms-ui/components/ms-picker-city/ms-picker-city.uvue',
	'uni_modules/ms-ui/components/ms-picker-selected/ms-picker-selected.uvue',
	'uni_modules/ms-ui/components/ms-between-time/ms-between-time.uvue',
	'uni_modules/ms-ui/components/ms-calendar/ms-calendar.uvue',
	'uni_modules/ms-ui/components/ms-cascader/ms-cascader.uvue',
	'uni_modules/ms-ui/components/ms-upload/ms-upload.uvue',
	'uni_modules/ms-ui/components/ms-code-input/ms-code-input.uvue',
	'uni_modules/ms-ui/components/ms-otp-input/ms-otp-input.uvue',
	'uni_modules/ms-ui/components/ms-input-tag/ms-input-tag.uvue',
	'uni_modules/ms-ui/components/ms-mention/ms-mention.uvue',
	'uni_modules/ms-ui/components/ms-color-picker/ms-color-picker.uvue',
	'uni_modules/ms-ui/components/ms-search/ms-search.uvue',
	'uni_modules/ms-ui/components/ms-weekbar/ms-weekbar.uvue',
	'uni_modules/ms-ui/components/ms-tree-select/ms-tree-select.uvue',
	'uni_modules/ms-ui/components/ms-sign-board/ms-sign-board.uvue',
	'uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue',
]
let formFieldOk = 0
if (ruleActive('FormField')) {
	for (const rel of requiredFormComponents) {
		const full = path.join(ROOT, rel)
		if (!fs.existsSync(full)) continue
		if (fs.readFileSync(full, 'utf8').includes('useMsFormField')) {
			formFieldOk++
		} else {
			fail(
				'FormField',
				`${rel}:1`,
				'表单控件缺少 useMsFormField() 接入，无法响应父级 <ms-form disabled/readonly> 与校验联动',
				'引入 useMsFormField()，计算 effectiveDisabled/effectiveReadonly 并在值变更/失焦时调用 formField.notifyChange()/notifyBlur()',
			)
		}
	}
}

// 5. [ScaleLg] 关键阅读/交互组件静态 font-size 检查
const scaleCritical = [
	'uni_modules/ms-markdown/components/ms-markdown/ms-markdown.uvue',
	'uni_modules/ms-ui/components/ms-cell/ms-cell.uvue',
	'uni_modules/ms-ui/components/ms-cell-group/ms-cell-group.uvue',
	'uni_modules/ms-ui/components/ms-chat/chat-row.uvue',
	'uni_modules/ms-ui/components/ms-chat/ms-chat.uvue',
	'uni_modules/ms-ui/components/ms-segmented/ms-segmented.uvue',
	'uni_modules/ms-ui/components/ms-guide/ms-guide.uvue',
	'uni_modules/ms-ui/components/ms-loading/ms-loading.uvue',
	'uni_modules/ms-ui/components/ms-modal-page/ms-modal-page.uvue',
	'uni_modules/ms-ui/components/ms-pull-refresh/ms-pull-refresh.uvue',
	'uni_modules/ms-ui/components/ms-upload/ms-upload.uvue',
	'uni_modules/ms-ui/components/ms-code-input/ms-code-input.uvue',
	'uni_modules/ms-ui/components/ms-otp-input/ms-otp-input.uvue',
	'uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue',
	'uni_modules/ms-kits/components/ms-pay-sheet/ms-pay-sheet.uvue',
	'uni_modules/ms-kits/components/ms-share-sheet/ms-share-sheet.uvue',
]
if (ruleActive('ScaleLg')) {
	for (const rel of scaleCritical) {
		const full = path.join(ROOT, rel)
		if (!fs.existsSync(full)) continue
		const item = parsedCache.get(full)
		for (const st of item.styles) {
			const cleanCss = stripCssCommentsPreserveLines(st.content, false)
			for (const m of cleanCss.matchAll(/font-size\s*:\s*([^;]+);/g)) {
				const val = m[1].trim()
				if (
					!val.includes('--ms-font-') &&
					val !== '$ms-upload-add-icon' &&
					val !== '1px' &&
					!(rel.endsWith('ms-pay-sheet.uvue') && val === '32px')
				) {
					const ln = st.offset + lineNumberAt(cleanCss, m.index)
					fail(
						'ScaleLg',
						`${rel}:${ln}`,
						`静态字号 "${val}" 不响应适老化大字模式（.ms-scale-lg）`,
						'改为 font-size: var(--ms-font-md, #{$ms-font-md});（按档位选 sm/md/lg/xl/2xl 及同名 tokens.scss 回退）',
					)
				}
			}
		}
	}
}

// 6. [I18n] TS AST 词典 1:1 对齐去重 + Vue Template AST 零漏国际化中文
let zhCount = 0
let enCount = 0
if (ruleActive('I18n')) {
	const i18nPath = path.join(ROOT, 'uni_modules/ms-ui/common/i18n.ts')
	if (fs.existsSync(i18nPath)) {
		const i18nItem = parsedCache.get(i18nPath)
		const zhList = []
		const enList = []
		for (const sc of i18nItem?.scripts ?? []) {
			walkBabelAst(sc.ast, (node) => {
				if (
					node.type === 'VariableDeclarator' &&
					node.id?.type === 'Identifier' &&
					(node.id.name === 'zhMessages' || node.id.name === 'enMessages') &&
					node.init?.type === 'NewExpression' &&
					node.init.arguments[0]?.type === 'ArrayExpression'
				) {
					const target = node.id.name === 'zhMessages' ? zhList : enList
					for (const el of node.init.arguments[0].elements) {
						if (el?.type === 'ArrayExpression' && el.elements[0]?.type === 'StringLiteral') {
							target.push({ key: el.elements[0].value, line: el.loc?.start.line ?? 1 })
						}
					}
				}
			})
		}
		const findDups = (list) => {
			const seen = new Set()
			const dups = []
			for (const entry of list) {
				if (seen.has(entry.key)) dups.push(`${entry.key}(L${entry.line})`)
				else seen.add(entry.key)
			}
			return { set: seen, dups }
		}
		const zhRes = findDups(zhList)
		const enRes = findDups(enList)
		zhCount = zhRes.set.size
		enCount = enRes.set.size
		if (zhRes.dups.length > 0 || enRes.dups.length > 0) {
			fail(
				'I18n',
				'uni_modules/ms-ui/common/i18n.ts:1',
				`词典存在重复键: zhDups=[${zhRes.dups.join(',')}] enDups=[${enRes.dups.join(',')}]`,
				'在 zhMessages / enMessages 中删除重复词条键，保证每条 key 唯一',
			)
		}
		const missEn = [...zhRes.set].filter((k) => !enRes.set.has(k))
		const missZh = [...enRes.set].filter((k) => !zhRes.set.has(k))
		if (missEn.length > 0 || missZh.length > 0) {
			fail(
				'I18n',
				'uni_modules/ms-ui/common/i18n.ts:1',
				`词典中英键未 1:1 对齐: missEn=[${missEn.join(',')}] missZh=[${missZh.join(',')}]`,
				'为缺失的 key 同步补齐 zhMessages 与 enMessages 双语译文',
			)
		}
	}

	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type === 2 && /[\u4e00-\u9fff]/.test(node.content)) {
				const ln = node.loc?.start.line ?? 1
				fail(
					'I18n',
					`${item.rel}:${ln}`,
					`<template> 静态文本节点硬编码中文 "${node.content.trim().slice(0, 24)}"`,
					`改用 {{ msConfig.t('key', '${node.content.trim().slice(0, 16)}') }} 并在 common/i18n.ts 注册双语键`,
				)
			} else if (node.type === 5 && node.content?.content) {
				const expr = node.content.content.replace(/(?:msT|msTDefault|\.t|\.tDefault)\s*\([^)]*\)/g, '')
				if (/[\u4e00-\u9fff]/.test(expr)) {
					const ln = node.loc?.start.line ?? 1
					fail(
						'I18n',
						`${item.rel}:${ln}`,
						`<template> 插值表达式含未走国际化的中文: {{ ${node.content.content.trim().slice(0, 40)} }}`,
						'将中文常量迁入 common/i18n.ts 并使用 msConfig.t() / msT() 包裹',
					)
				}
			}
		})
	}
}

// 7. [Types] components.d.ts 必须包含 defineExpose 实例方法声明
if (ruleActive('Types')) {
	const dtsPath = path.join(ROOT, 'uni_modules/ms-ui/types/components.d.ts')
	if (fs.existsSync(dtsPath)) {
		const dtsSrc = fs.readFileSync(dtsPath, 'utf8')
		// Inspect instance members only. Variadic emit props and slots have different contracts.
		const required = new Map([
			['MsForm', ['validate', 'validateAsync', 'resetFields']],
			['MsPopup', ['open', 'close']],
			['MsPrivacyModal', ['checkAndOpen']],
			['MsPermissionBanner', ['openSetting']],
		])
		let declarationAst
		try {
			declarationAst = parseTsAst(dtsSrc)
		} catch (error) {
			fail('Types', 'uni_modules/ms-ui/types/components.d.ts:' + (error.loc?.line ?? 1),
				'无法解析实例类型声明: ' + error.message, '运行 node scripts/gen-ai-assets.mjs 重新生成组件类型')
		}
		if (declarationAst) walkBabelAst(declarationAst, node => {
			if (node.type !== 'TSPropertySignature') return
			const component = node.key.name
			const type = node.typeAnnotation?.typeAnnotation
			if (type?.typeName?.name !== 'DefineComponent') return
			const instance = (type.typeParameters ?? type.typeArguments)?.params[1]
			const members = instance?.members ?? []
			for (const method of required.get(component) ?? []) {
				const member = members.find(m => m.key?.name === method)
				if (member?.typeAnnotation?.typeAnnotation.type !== 'TSFunctionType') {
					fail('Types', 'uni_modules/ms-ui/types/components.d.ts:' + node.loc.start.line,
						`缺少 ${component}.${method} 的实例方法声明`, '检查 defineExpose 并运行 node scripts/gen-ai-assets.mjs')
				}
			}
			required.delete(component)
			for (const member of members) {
				const fn = member.typeAnnotation?.typeAnnotation
				if (fn?.type !== 'TSFunctionType') continue
				const param = (fn.parameters ?? fn.params)?.[0]
				const arg = param?.typeAnnotation?.typeAnnotation
				if (param?.type === 'RestElement' && arg?.elementType?.type === 'TSAnyKeyword' &&
					(fn.typeAnnotation ?? fn.returnType)?.typeAnnotation.type === 'TSAnyKeyword') {
					fail('Types', 'uni_modules/ms-ui/types/components.d.ts:' + member.loc.start.line,
						`${component}.${member.key.name} 的参数和返回值均退化为 any`, '保留实例方法的真实签名并重新生成类型')
				}
			}
		})
		for (const component of required.keys()) {
			fail('Types', 'uni_modules/ms-ui/types/components.d.ts:1', '缺少关键组件类型声明: ' + component,
				'运行 node scripts/gen-ai-assets.mjs 重新生成组件类型')
		}
	}
}

// 8. [MissingImport] Merge all value imports by local name, including complementary branches.
const guardedSymbols = new Set(['msHaptic', 'msT', 'msTDefault', 'useMsFormField', 'useMsConfig', 'useMsZIndex'])
const scriptGuards = sc => guards(sc.code, sc.offset, () => {}, 'script', sc.ast.comments)

// Template expressions have their own local bindings (v-for, v-slot and inline functions).
function checkTemplateImports(tpl, check) {
	const at = guards(tpl.content, tpl.loc.start.line - 1, () => {}, 'template')
	const flag = node => at(node.loc.start.offset - tpl.loc.start.offset)
	const camelize = name => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
	function expression(exp, locals) {
		if (!exp?.content) return
		let tree
		try { tree = parseTsAst('(' + exp.content + ')') } catch {
			try { tree = parseTsAst(exp.content) } catch { return }
		}
		walkIdentifiers(tree.program, id => {
			if (!locals.has(id.name)) check(id.name, flag(exp), exp.loc.start.line + id.loc.start.line - 1)
		})
	}
	function visit(node, outer) {
		let locals = outer
		if (node.type === 5) expression(node.content, locals)
		if (node.type === 1) {
			const dirs = node.props.filter(p => p.type === 7)
			for (const dir of dirs) {
				const loop = dir.forParseResult
				if (loop) expression(loop.source, outer)
				const aliases = loop ? [loop.value, loop.key, loop.index] : dir.name === 'slot' ? [dir.exp] : []
				for (const alias of aliases) {
					if (!alias?.content) continue
					if (locals === outer) locals = new Set(outer)
					try {
						const fn = parseTsAst('(' + alias.content + ') => {}').program.body[0].expression
						// Destructuring defaults can themselves depend on an import.
						walkIdentifiers(fn, id => {
							if (!locals.has(id.name)) check(id.name, flag(alias), alias.loc.start.line)
						})
						for (const param of fn.params) {
							for (const id of extractIdentifiers(param)) locals.add(id.name)
						}
					} catch { /* malformed alias */ }
				}
			}
			for (const dir of dirs) {
				if (dir.arg && !dir.arg.isStatic) expression(dir.arg, locals)
				if (dir.name === 'bind' && dir.arg?.isStatic && !dir.exp) {
					const name = camelize(dir.arg.content)
					if (!locals.has(name)) check(name, flag(dir), dir.loc.start.line)
				}
				if (dir.name !== 'for' && dir.name !== 'slot') expression(dir.exp, locals)
			}
			if (node.tagType === 1) {
				const tag = camelize(node.tag.split('.')[0])
				for (const name of [tag, tag[0]?.toUpperCase() + tag.slice(1)]) {
					if (!locals.has(name)) check(name, flag(node), node.loc.start.line)
				}
			}
		}
		for (const child of node.children ?? []) visit(child, locals)
	}
	visit(tpl.ast, new Set())
}

function checkImports(item) {
	const bindings = new Map()
	let conditional = false
	const scripts = item.scripts.map(sc => ({ ...sc, at: scriptGuards(sc) }))
	const legacy = !item.rel.includes('/common/')
	function register(name, guard) {
		if (guard.label) conditional = true
		if (!bindings.has(name)) bindings.set(name, new Set())
		for (const target of guard.active) bindings.get(name).add(target)
	}
	for (const { ast, at } of scripts) {
		for (const node of ast.program.body) {
			if (node.type === 'ImportDeclaration' && node.importKind !== 'type') {
				for (const spec of node.specifiers) {
					if (spec.importKind !== 'type') register(spec.local.name, at(spec.start))
				}
			}
			const fn = node.declaration ?? node
			if (fn.type === 'FunctionDeclaration' && guardedSymbols.has(fn.id?.name)) register(fn.id.name, at(fn.start))
		}
	}
	const reported = new Set()
	function check(name, guard, line, call = false) {
		if (reported.has(name) || !guard.active.length) return
		const available = bindings.get(name)
		if (!available) {
			if (!legacy || !call || !guardedSymbols.has(name)) return
			fail('MissingImport', item.rel + ':' + line, '调用了 ' + name + '() 但未导入（运行时会抛出 ReferenceError）',
				'在脚本顶部导入 ' + name)
		} else {
			const missing = guard.active.filter(t => !available.has(t))
			if (!missing.length) return
			fail('MissingImport', item.rel + ':' + line,
				name + ' 引用条件 [' + (guard.label || 'top-level') + '] 未被其 import 条件覆盖，缺失平台 ' + missing.join(', '),
				'将 ' + name + ' 移至公共导入区，或为引用补齐平台条件')
		}
		reported.add(name)
	}
	for (const { ast, at, offset } of scripts) {
		function reference(id, parent, ancestors) {
			if (!bindings.has(id.name) && !guardedSymbols.has(id.name)) return
			if (parent?.type === 'ExportSpecifier' && (parent.exportKind === 'type' || ancestors.at(-2)?.exportKind === 'type')) return
			check(id.name, at(id.start), id.loc.start.line + offset, parent?.type === 'CallExpression' && parent.callee === id)
		}
		walkIdentifiers(ast.program, reference)
		// Vue skips TS declarations, but these initializers are evaluated at runtime.
		if (conditional) walkBabelAst(ast, node => {
			if (node.type === 'TSEnumMember' && node.initializer) walkIdentifiers(node.initializer, reference)
			if (node.type === 'TSParameterProperty' && node.parameter.type === 'AssignmentPattern') {
				walkIdentifiers(node.parameter.right, reference)
			}
		})
	}
	if (conditional && item.template?.ast) checkTemplateImports(item.template, check)
}
if (ruleActive('MissingImport')) {
	for (const item of parsedCache.values()) checkImports(item)
}

// 9. [FlattenRedline] Vue Template AST 5.38-5.39 拍平避坑红线
let flattenBadCount = 0
if (ruleActive('FlattenRedline')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1 || !Array.isArray(node.props)) return
			let hasFlatten = false
			let hasDynamicFlatten = false
			const badReasons = []
			for (const p of node.props) {
				if (p.type === 6) {
					if (p.name === 'flatten') hasFlatten = true
					else if (p.name === 'ref') badReasons.push('ref')
					else if (p.name === 'selectable' || p.name === 'user-select') badReasons.push(p.name)
					else if (p.name === 'hover-class') badReasons.push('hover-class')
				} else if (p.type === 7) {
					if (p.name === 'bind' && p.arg?.content === 'flatten') hasDynamicFlatten = true
					else if (p.name === 'if' || p.name === 'else-if' || p.name === 'else' || p.name === 'show') {
						badReasons.push(`v-${p.name}`)
					} else if (p.name === 'on') {
						badReasons.push(`@${p.arg?.content ?? 'event'}`)
					} else if (p.name === 'bind' && p.arg?.content === 'ref') {
						badReasons.push(':ref')
					} else if (p.name === 'bind' && (p.arg?.content === 'selectable' || p.arg?.content === 'user-select')) {
						badReasons.push(`:${p.arg.content}`)
					} else if (p.name === 'bind' && p.arg?.content === 'hover-class') {
						badReasons.push(':hover-class')
					}
				}
			}
			if (hasDynamicFlatten) {
				flattenBadCount++
				fail(
					'FlattenRedline',
					`${item.rel}:${node.loc?.start.line ?? 1}`,
					`<${node.tag}> 使用了动态 :flatten（官方文档明确 flatten 仅初始化生效，不支持动态修改）`,
					'移除 :flatten 动态绑定；仅对静态纯展示节点使用无值 flatten 属性',
				)
			} else if (hasFlatten && badReasons.length > 0) {
				flattenBadCount++
				fail(
					'FlattenRedline',
					`${item.rel}:${node.loc?.start.line ?? 1}`,
					`<${node.tag}> 同时包含 flatten 与禁用特性 [${badReasons.join(', ')}]（违反 5.38-5.39 蒸汽拍平红线）`,
					`移除该 <${node.tag}> 上的 flatten 属性（见 AGENTS.md 5.38-5.39 避坑红线）`,
				)
			}
		})
	}
}

// 10. [LongElseIf] Vue Template AST 同级兄弟链检查（连续 v-else-if >= 8）
if (ruleActive('LongElseIf')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (!Array.isArray(node.children) || node.children.length === 0) return
			let cur = 0
			let maxChain = 0
			let chainLine = 1
			for (const child of node.children) {
				if (child.type !== 1) continue
				const hasElseIf = child.props?.some((p) => p.type === 7 && p.name === 'else-if')
				if (hasElseIf) {
					cur++
					if (cur > maxChain) {
						maxChain = cur
						chainLine = child.loc?.start.line ?? 1
					}
				} else {
					cur = 0
				}
			}
			if (maxChain >= 8) {
				fail(
					'LongElseIf',
					`${item.rel}:${chainLine}`,
					`同级存在 ${maxChain} 个连续 v-else-if 分支（要求 < 8，超长链在蒸汽模式易引发编译与更新退化）`,
					'拆分为多组独立的 v-if 分支块或抽离为独立子组件',
				)
			}
		})
	}
}

// 11. [VaporRedline] TS AST ===/!== + 去注释大写 @keyframes + 精确栈解析未隔离 word-break: break-word
function checkAppScript(sc, rel) {
	const at = scriptGuards(sc)
	const { directives, body } = sc.ast.program
	const statement = [...directives, ...body].find(node => node.type !== 'EmptyStatement' &&
		at(node.start).active.some(platform => platform.startsWith('APP-')))
	if (statement) {
		fail('VaporRedline', rel + ':' + (sc.offset + statement.loc.start.line),
			'非 setup <script> 含 App 蒸汽可达代码', '共享逻辑移至独立 .ts 模块，在 <script setup> 中按端导入')
	}
}
if (ruleActive('VaporRedline')) {
	// The component-specific audits only index ms-* packages. Vapor applies to every .uvue.
	for (const file of walk(uniModulesDir, ['.uvue'])) {
		if (parsedCache.has(file)) continue
		const rel = normalizePosix(path.relative(ROOT, file))
		const block = parseUvueSfc(fs.readFileSync(file, 'utf8'), rel).descriptor.script
		if (block) checkAppScript({ code: block.content, offset: block.loc.start.line - 1, ast: parseTsAst(block.content) }, rel)
	}
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			if (sc.kind === 'script') checkAppScript(sc, item.rel)
			walkBabelAst(sc.ast, (node) => {
				if (node.type === 'BinaryExpression' && (node.operator === '===' || node.operator === '!==')) {
					const ln = (node.loc?.start.line ?? 1) + sc.offset
					fail(
						'VaporRedline',
						`${item.rel}:${ln}`,
						`检测到严格相等运算符 "${node.operator}"（本仓统一规范为 == / !=）`,
						`将 "${node.operator}" 替换为 "${node.operator.slice(0, 2)}"`,
					)
				}
			})
		}
		for (const st of item.styles) {
			const cleanNoComment = stripCssCommentsPreserveLines(st.content, false)
			for (const m of cleanNoComment.matchAll(/@keyframes\s+([A-Za-z0-9_-]+)/g)) {
				if (/[A-Z]/.test(m[1])) {
					const ln = st.offset + lineNumberAt(cleanNoComment, m.index)
					fail(
						'VaporRedline',
						`${item.rel}:${ln}`,
						`@keyframes 名称 "${m[1]}" 包含大写字母（App 蒸汽模式下大写关键帧名会静默失效）`,
						`改为全小写 kebab-case 名称（如 "${m[1].toLowerCase()}"）并同步更新 animation-name`,
					)
				}
			}
			if (cleanNoComment.includes('word-break') && cleanNoComment.includes('break-word')) {
				const at = guards(st.content, st.offset, () => {}, 'style')
				for (const m of cleanNoComment.matchAll(/\bword-break\s*:\s*break-word\b/g)) {
					if (!at(m.index).active.some(t => t.startsWith('APP-'))) continue
					fail(
						'VaporRedline',
						`${item.rel}:${st.offset + lineNumberAt(st.content, m.index)}`,
						'word-break: break-word 未完整隔离 App 蒸汽平台（App 蒸汽仅支持 normal | break-all）',
						'用 /* #ifndef APP */ word-break: break-word; /* #endif */ 包裹，App 侧使用 word-break: break-all',
					)
				}
			}
		}
	}
}

// iOS Vapor 卸载时，原生上下文查找可能再次访问正在释放的组件根节点。
const nativeContextFactories = new Set([
	'createWebViewContext', 'createCanvasContext', 'createCanvasContextAsync',
	'createVideoContext', 'createMapContext', 'createCameraContext',
])
const callbackInvokers = new Set([
	'nextTick', 'msNextTick', 'queueMicrotask', 'setTimeout', 'requestAnimationFrame',
	'then', 'finally', 'forEach',
])
function checkIosUnmount(sc, rel) {
	if (!sc.code.includes('onBeforeUnmount') && !sc.code.includes('onUnmounted')) return
	const at = scriptGuards(sc)
	const isCall = n => n?.type === 'CallExpression' || n?.type === 'OptionalCallExpression'
	const isFunction = n => ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod'].includes(n?.type)
	const member = n => n?.computed ? n.property?.value : n?.property?.name
	const uniMethod = n => n?.object?.name === 'uni' && member(n)
	const hooks = []
	const hookNames = new Set(['onBeforeUnmount', 'onUnmounted'])
	const scopes = new Map()
	const bindings = new Map()

	// Index declarations first so named callbacks, forward references and shadowing work.
	walkBabelAst(sc.ast, (node, parent) => {
		if (!at(node.start).active.includes('APP-IOS')) return false
		const scope = bindings.has(parent) ? parent : scopes.get(parent)
		scopes.set(node, scope)
		if (node.type === 'Program' || node.type === 'BlockStatement' || isFunction(node)) {
			bindings.set(node, new Map())
		}
		if (node.type === 'FunctionDeclaration' && node.id) bindings.get(scope)?.set(node.id.name, node)
		if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
			bindings.get(scope)?.set(node.id.name, node.init)
		}
		if (node.type === 'ImportSpecifier' && parent?.source?.value === 'vue' && hookNames.has(node.imported.name)) {
			hookNames.add(node.local.name)
		}
		if (isCall(node) && hookNames.has(node.callee.name ?? member(node.callee))) hooks.push(node)
	})
	// Resolve local aliases for both hook callbacks and selector query receivers.
	function resolve(node, trail = new Set()) {
		if (!node || trail.has(node) || !at(node.start).active.includes('APP-IOS')) return
		if (['ParenthesizedExpression', 'TSAsExpression', 'TSNonNullExpression'].includes(node.type)) {
			return resolve(node.expression, trail)
		}
		if (node?.type !== 'Identifier') return node
		trail.add(node)
		for (let scope = scopes.get(node); scope; scope = scopes.get(scope)) {
			const names = bindings.get(scope)
			if (names?.has(node.name)) return resolve(names.get(node.name), trail)
		}
	}

	const seen = new Set()
	const reported = new Set()
	function follow(ref, hook) {
		const fn = resolve(ref)
		if (!fn || seen.has(fn)) return
		seen.add(fn)
		if (fn.type === 'ConditionalExpression') {
			follow(fn.consequent, hook)
			return follow(fn.alternate, hook)
		}
		if (fn.type === 'LogicalExpression') {
			follow(fn.left, hook)
			return follow(fn.right, hook)
		}
		if (!isFunction(fn)) return
		walkBabelAst(fn.body, node => {
			// An uncalled nested declaration is not part of the teardown path.
			if (isFunction(node) || !at(node.start).active.includes('APP-IOS')) return false
			if (!isCall(node)) return
			const callee = node.callee
			const api = uniMethod(callee)
			const query = member(callee) === 'in' ? resolve(callee.object) : null
			const scopedQuery = isCall(query) && uniMethod(query.callee) === 'createSelectorQuery'
			if (nativeContextFactories.has(api) || scopedQuery) {
				const site = node.start + ':' + (scopedQuery ? 'createSelectorQuery.in' : api)
				if (reported.has(site)) return
				reported.add(site)
				fail('IosUnmountNativeContext', rel + ':' + (sc.offset + node.loc.start.line),
					hook + ' 在 APP-IOS 卸载时调用 uni.' + (scopedQuery ? 'createSelectorQuery().in' : api),
					'在挂载期间获取上下文，或用 #ifndef APP-IOS 隔离卸载时的原生调用')
			}
			follow(callee, hook)
			const name = callee.name ?? member(callee)
			// Timer data and forEach's thisArg are not callbacks. Promise.then has two.
			if (callbackInvokers.has(name)) {
				follow(node.arguments[0], hook)
				if (name === 'then') follow(node.arguments[1], hook)
			} else if (!/^(?:off|remove|delete)(?:[A-Z]|$)/.test(name)) {
				// Keep inline callbacks conservative, except for listener removal.
				for (const arg of node.arguments) if (isFunction(arg)) follow(arg, hook)
			}
		})
	}
	for (const hook of hooks) follow(hook.arguments[0], hook.callee.name ?? member(hook.callee))
}
if (ruleActive('IosUnmountNativeContext')) {
	for (const file of walk(uniModulesDir, ['.uvue', '.ts'])) {
		const item = parsedCache.get(file) ?? parseCodeFile(file)
		for (const sc of item.scripts) checkIosUnmount(sc, item.rel)
	}
}

// 12. [ListenerLeak] TS AST 校验全局监听与观察者必须配对清理
const listenerPairs = [
	['uni', 'onWindowResize', 'offWindowResize'],
	['uni', 'onThemeChange', 'offThemeChange'],
	['uni', 'onOsThemeChange', 'offOsThemeChange'],
	['uni', 'onAppThemeChange', 'offAppThemeChange'],
	['uni', 'onHostThemeChange', 'offHostThemeChange'],
	['uni', 'onKeyboardHeightChange', 'offKeyboardHeightChange'],
	['uni', 'onNetworkStatusChange', 'offNetworkStatusChange'],
	['window', 'addEventListener', 'removeEventListener'],
	['document', 'addEventListener', 'removeEventListener'],
]
const listenerLeakExempt = new Set([
	'uni_modules/ms-ui/common/theme.ts', // 进程级全局主题单例
])
if (ruleActive('ListenerLeak')) {
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		if (listenerLeakExempt.has(item.rel)) continue
		const called = new Map()
		const sheetControllers = new Map()
		let hasMutationObserver = 0
		let hasIntersectionObserver = 0
		let hasDisconnect = false
		for (const sc of item.scripts) {
			walkBabelAst(sc.ast, (node) => {
				if (node.type === 'CallExpression' && ['pushMsWebEsc', 'removeMsWebEsc'].includes(node.callee.name)) {
					called.set(node.callee.name, node.loc.start.line + sc.offset)
				}
				if (node.type === 'VariableDeclarator' && node.init?.callee?.name === 'createMsSheetKeyboard') {
					sheetControllers.set(node.id.name, node.loc.start.line + sc.offset)
				}
				if (node.type === 'CallExpression' && node.callee.name === 'onBeforeUnmount') {
					const callback = node.arguments[0]
					if (callback?.type === 'MemberExpression' && callback.property.name === 'close') {
						called.set(callback.object.name + '.close', node.loc.start.line + sc.offset)
					}
				}
				if (
					node.type === 'NewExpression' &&
					node.callee?.type === 'Identifier' &&
					node.callee.name === 'MutationObserver' &&
					!hasMutationObserver
				) {
					hasMutationObserver = (node.loc?.start.line ?? 1) + sc.offset
				}
				if (node.type === 'CallExpression' && node.callee?.type === 'MemberExpression') {
					const propName = node.callee.property?.type === 'Identifier' ? node.callee.property.name : ''
					if (propName === 'disconnect') hasDisconnect = true
					if (propName === 'createIntersectionObserver' && !hasIntersectionObserver) {
						hasIntersectionObserver = (node.loc?.start.line ?? 1) + sc.offset
					}
					if (node.callee.object?.type === 'Identifier' && propName) {
						const k = `${node.callee.object.name}.${propName}`
						if (!called.has(k)) called.set(k, (node.loc?.start.line ?? 1) + sc.offset)
					}
				}
			})
		}
		if (called.has('pushMsWebEsc') && !called.has('removeMsWebEsc')) {
			fail('ListenerLeak', item.rel + ':' + called.get('pushMsWebEsc'), '缺少配对的 removeMsWebEsc()',
				'关闭和卸载时使用相同标识移除 Escape 回调')
		}
		for (const [name, line] of sheetControllers) {
			if (!called.has(name + '.close')) {
				fail('ListenerLeak', item.rel + ':' + line, '动作面板未释放键盘焦点: ' + name + '.close',
					'关闭及卸载时释放焦点并清理键盘状态')
			}
		}
		for (const [obj, onMethod, offMethod] of listenerPairs) {
			const onKey = `${obj}.${onMethod}`
			const offKey = `${obj}.${offMethod}`
			if (called.has(onKey) && !called.has(offKey)) {
				fail(
					'ListenerLeak',
					`${item.rel}:${called.get(onKey)}`,
					`注册了 ${onKey}() 但全文件未配对调用 ${offKey}()`,
					`在 onBeforeUnmount 中调用 ${offKey}(handler/id) 防止页面卸载后回调泄漏`,
				)
			}
		}
		if (hasMutationObserver && !hasDisconnect) {
			fail(
				'ListenerLeak',
				`${item.rel}:${hasMutationObserver}`,
				'创建了 MutationObserver 但全文件未调用 .disconnect()',
				'在 onBeforeUnmount 中调用 observer.disconnect() 并置空引用',
			)
		}
		if (hasIntersectionObserver && !hasDisconnect) {
			fail(
				'ListenerLeak',
				`${item.rel}:${hasIntersectionObserver}`,
				'创建了 createIntersectionObserver 但全文件未调用 .disconnect()',
				'在 onBeforeUnmount 中调用 observer.disconnect() 并置空引用',
			)
		}
	}
}

// 13. [UndefinedScssVar] 按文件真实 @import/@use 依赖图校验 $ms-* SCSS 变量
let undefinedScssCount = 0
if (ruleActive('UndefinedScssVar')) {
	const scssDefCache = new Map()

	function resolveScssImport(fromFile, rawTarget) {
		if (!rawTarget || rawTarget.startsWith('sass:')) return null
		let target = rawTarget.trim()
		if (target.startsWith('@/')) target = path.join(ROOT, target.slice(2))
		else target = path.resolve(path.dirname(fromFile), target)
		const candidates = [
			target,
			target + '.scss',
			path.join(path.dirname(target), '_' + path.basename(target)),
			path.join(path.dirname(target), '_' + path.basename(target) + '.scss'),
		]
		for (const c of candidates) {
			if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
		}
		return null
	}

	function collectImportedScssDefs(filePath, visited = new Set()) {
		if (scssDefCache.has(filePath)) return scssDefCache.get(filePath)
		const defs = new Set()
		if (visited.has(filePath) || !fs.existsSync(filePath)) return defs
		visited.add(filePath)
		const clean = stripCssCommentsPreserveLines(fs.readFileSync(filePath, 'utf8'), false)
		for (const m of clean.matchAll(/(\$ms-[a-zA-Z0-9_-]+)\s*:/g)) {
			defs.add(m[1])
		}
		for (const m of clean.matchAll(/@(?:import|use|forward)\s+['"]([^'"]+)['"]/g)) {
			const resolved = resolveScssImport(filePath, m[1])
			if (resolved) {
				for (const d of collectImportedScssDefs(resolved, visited)) defs.add(d)
			}
		}
		scssDefCache.set(filePath, defs)
		return defs
	}

	function checkScssChunk(fullPath, rel, css, lineOffset) {
		const clean = stripCssCommentsPreserveLines(css, false)
		const visibleDefs = new Set()
		// 本块内定义的变量
		for (const m of clean.matchAll(/(\$ms-[a-zA-Z0-9_-]+)\s*:/g)) {
			visibleDefs.add(m[1])
		}
		// 本块显式 @import / @use / @forward 引入的变量
		for (const m of clean.matchAll(/@(?:import|use|forward)\s+['"]([^'"]+)['"]/g)) {
			const resolved = resolveScssImport(fullPath, m[1])
			if (resolved) {
				for (const d of collectImportedScssDefs(resolved)) visibleDefs.add(d)
			}
		}
		// 校验全部 $ms-* 引用
		for (const m of clean.matchAll(/\$ms-[a-zA-Z0-9_-]+/g)) {
			const name = m[0]
			const after = clean.slice(m.index + name.length)
			if (/^\s*:/.test(after)) continue
			if (!visibleDefs.has(name)) {
				undefinedScssCount++
				const ln = lineOffset + lineNumberAt(clean, m.index)
				fail(
					'UndefinedScssVar',
					`${rel}:${ln}`,
					`引用了当前作用域未定义的 SCSS 令牌 "${name}"（缺少 @import tokens.scss 或令牌不存在，mp-weixin / App 编译必失败）`,
					`确认已在 <style lang="scss"> 顶部 @import 对应 tokens.scss，且 ${name} 已在 tokens.scss 中正式定义`,
				)
			}
		}
	}

	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const st of item.styles) {
			checkScssChunk(f, item.rel, st.content, st.offset)
		}
	}
	for (const f of msScssFiles) {
		const rel = normalizePosix(path.relative(ROOT, f))
		checkScssChunk(f, rel, fs.readFileSync(f, 'utf8'), 0)
	}
}

// 14. [OnPrimaryMisuse] 禁止暗底/遮罩/滑块等非 primary 表面误消费 --ms-color-on-primary（支持 SCSS #{} 插值大括号）
function extractCssBlocks(css) {
	const blocks = []
	let i = 0
	while (i < css.length) {
		const open = css.indexOf('{', i)
		if (open < 0) break
		if (open > 0 && css[open - 1] === '#') {
			i = open + 1
			continue
		}
		const selector = css.slice(i, open).split(';').pop().trim()
		let depth = 1
		let j = open + 1
		while (j < css.length && depth > 0) {
			if (css[j] === '{') depth++
			else if (css[j] === '}') depth--
			j++
		}
		blocks.push({ selector, body: css.slice(open + 1, j - 1), index: i })
		i = j
	}
	return blocks
}

const nonPrimarySelectorPattern =
	/(?:tone-inverse|__inverse|--inverse|ghost-default|slider__thumb|progress__label--plump(?!-primary|-default)|overlay|scrim|toast|viewer)/
if (ruleActive('OnPrimaryMisuse', enableOnPrimary)) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const st of item.styles) {
			const clean = stripCssCommentsPreserveLines(st.content, false)
			for (const blk of extractCssBlocks(clean)) {
				const { selector, body, index } = blk
				if (!body.includes('--ms-color-on-primary') && !body.includes('$ms-color-on-primary')) continue
				if (nonPrimarySelectorPattern.test(selector) && !/primary|brand/.test(selector)) {
					const ln = st.offset + lineNumberAt(clean, index)
					fail(
						'OnPrimaryMisuse',
						`${item.rel}:${ln}`,
						`非主色底面选择器 "${selector.replace(/\s+/g, ' ').slice(0, 60)}" 误消费了 --ms-color-on-primary（曜石黑暗黑下主色翻白导致前景变黑隐身）`,
						'暗底/遮罩白字改用 var(--ms-color-on-overlay, #{$ms-color-on-overlay})，滑块改用 $ms-color-switch-thumb',
					)
				}
			}
		}
	}
}

// 15. [ScriptAndA11yI18n] 校验 aria-label（递归遍历，覆盖三元/模板字符串）与 ms-kits DEFAULT_PERMISSION_GUIDES
function isI18nCallNode(node) {
	if (node?.type !== 'CallExpression') return false
	if (node.callee?.type === 'Identifier') {
		return node.callee.name === 'msT' || node.callee.name === 'msTF' || node.callee.name === 'msTDefault'
	}
	if (node.callee?.type === 'MemberExpression' && node.callee.property?.type === 'Identifier') {
		const p = node.callee.property.name
		return p === 't' || p === 'tf' || p === 'tDefault'
	}
	return false
}

if (ruleActive('ScriptAndA11yI18n', enableScriptI18n)) {
	const a11yAttrKeys = new Set(['aria-label', 'aria-valuetext', 'ariaLabel'])
	function checkA11yExpr(expr, item, sc, fallbackLine, attrName) {
		walkBabelAst(expr, (sub) => {
			if (isI18nCallNode(sub)) return false
			if (sub.type === 'StringLiteral' && /[\u4e00-\u9fff]/.test(sub.value)) {
				const ln = (sub.loc?.start.line ?? fallbackLine) + sc.offset
				fail(
					'ScriptAndA11yI18n',
					`${item.rel}:${ln}`,
					`无障碍 ${attrName} 硬编码中文 "${sub.value.slice(0, 24)}"，英文/第三语言读屏泄露中文`,
					`改用 msT('a11y...', '${sub.value.slice(0, 20)}') 并在 common/i18n.ts 注册双语键`,
				)
			} else if (sub.type === 'TemplateElement' && /[\u4e00-\u9fff]/.test(sub.value?.raw ?? '')) {
				const ln = (sub.loc?.start.line ?? fallbackLine) + sc.offset
				fail(
					'ScriptAndA11yI18n',
					`${item.rel}:${ln}`,
					`无障碍 ${attrName} 模板字符串硬编码中文 "${(sub.value?.raw ?? '').trim().slice(0, 24)}"`,
					'改用 msTF() 词典占位模板并在 common/i18n.ts 注册双语键',
				)
			}
		})
	}
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		if (item.rel.endsWith('i18n.ts')) continue
		for (const sc of item.scripts) {
			walkBabelAst(sc.ast, (node) => {
				if (
					node.type === 'ObjectProperty' &&
					((node.key?.type === 'StringLiteral' && a11yAttrKeys.has(node.key.value)) ||
						(node.key?.type === 'Identifier' && a11yAttrKeys.has(node.key.name)))
				) {
					const attrName = node.key.type === 'StringLiteral' ? node.key.value : node.key.name
					checkA11yExpr(node.value, item, sc, node.loc?.start.line ?? 1, attrName)
				} else if (
					node.type === 'CallExpression' &&
					node.callee?.type === 'MemberExpression' &&
					node.callee.property?.type === 'Identifier' &&
					node.callee.property.name === 'setAttribute' &&
					node.arguments.length >= 2 &&
					node.arguments[0]?.type === 'StringLiteral' &&
					a11yAttrKeys.has(node.arguments[0].value)
				) {
					checkA11yExpr(node.arguments[1], item, sc, node.loc?.start.line ?? 1, node.arguments[0].value)
				}
			})
		}
	}
	const kitsIndex = path.join(ROOT, 'uni_modules/ms-kits/index.ts')
	if (fs.existsSync(kitsIndex)) {
		const item = parsedCache.get(kitsIndex)
		for (const sc of item?.scripts ?? []) {
			walkBabelAst(sc.ast, (node) => {
				if (
					node.type === 'VariableDeclarator' &&
					node.id?.type === 'Identifier' &&
					node.id.name === 'DEFAULT_PERMISSION_GUIDES'
				) {
					walkBabelAst(node.init, (sub) => {
						if (isI18nCallNode(sub)) return false
						if (sub.type === 'StringLiteral' && /[\u4e00-\u9fff]/.test(sub.value)) {
							fail(
								'ScriptAndA11yI18n',
								`${item.rel}:${(sub.loc?.start.line ?? 1) + sc.offset}`,
								`DEFAULT_PERMISSION_GUIDES 权限说明硬编码中文 "${sub.value.slice(0, 20)}"`,
								'改为通过 msT() 词典按需解析（如 getDefaultPermissionGuide(key)），支持任意第三语言',
							)
						}
					})
				}
			})
		}
	}
}

// 16. [AiAssetsSync] 校验 AI-Native 资产与全量组件同步不漂移
if (ruleActive('AiAssetsSync', enableAiSync)) {
	const requiredAssets = [
		'uni_modules/ms-ui/llms-index.json',
		'uni_modules/ms-ui/llms.txt',
		'uni_modules/ms-ui/llms-full.txt',
		'uni_modules/ms-ui/registry.json',
		'uni_modules/ms-ui/types/components.d.ts',
		'uni_modules/ms-ui/web-types.json',
		'uni_modules/ms-ui/SKILL.md',
	]
	for (const rel of requiredAssets) {
		const full = path.join(ROOT, rel)
		if (!fs.existsSync(full)) {
			fail(
				'AiAssetsSync',
				`${rel}:1`,
				`缺少 AI-Native 分发资产 ${rel}`,
				'运行 node scripts/gen-ai-assets.mjs 生成全量 AI 知识资产',
			)
		}
	}
	// 只读复算完整内容，覆盖 prop 缺失、联合类型缩窄、null 漂移及同名方法换参或返回类型变化。
	const generator = fileURLToPath(new URL('./gen-ai-assets.mjs', import.meta.url))
	const parity = runGate({ name: 'gen-ai-assets --check', cmd: process.execPath, args: [generator, ROOT, '--check'] }, ROOT)
	if (parity.failure) {
		fail('AiAssetsSync', 'uni_modules/ms-ui:1',
			`${parity.failure} ${(parity.stderr || '').trim().slice(0, 900)}`,
			'运行 node scripts/gen-ai-assets.mjs 重新同步全部生成资产')
	}
	// 计算真实组件总数（uni_modules/ms-*/components/ms-*/ms-*.uvue）
	const entries = new Map()
	for (const f of uvueFiles) {
		const rel = normalizePosix(path.relative(ROOT, f))
		const m = rel.match(/^uni_modules\/ms-[^/]+\/components\/(ms-[^/]+)\/(ms-[^/]+)\.uvue$/)
		if (m && m[1] === m[2]) entries.set(m[1], f)
	}
	const expectedMin = Math.max(entries.size, 1)

	const indexedMethods = new Map()
	const idxPath = path.join(ROOT, 'uni_modules/ms-ui/llms-index.json')
	if (fs.existsSync(idxPath)) {
		const bytes = fs.statSync(idxPath).size
		if (bytes > 30 * 1024) {
			fail(
				'AiAssetsSync',
				'uni_modules/ms-ui/llms-index.json:1',
				`llms-index.json 体积超标（${bytes} B > 30720 B）`,
				'压缩键名与字段，确保 llms-index.json 严格 <= 30 KB',
			)
		}
		try {
			const data = JSON.parse(fs.readFileSync(idxPath, 'utf8'))
			const list = Array.isArray(data.components) ? data.components : []
			for (const c of list) indexedMethods.set(c.n || c.name, c.x ?? '')
			if (indexedMethods.size < expectedMin) {
				fail(
					'AiAssetsSync',
					'uni_modules/ms-ui/llms-index.json:1',
					`llms-index.json 组件数滞后（${indexedMethods.size} < ${expectedMin}）`,
					'运行 node scripts/gen-ai-assets.mjs 重新同步全部组件',
				)
			}
			for (const name of entries.keys()) {
				if (!indexedMethods.has(name)) {
					fail(
						'AiAssetsSync',
						'uni_modules/ms-ui/llms-index.json:1',
						`llms-index.json 遗漏组件 ${name}`,
						'运行 node scripts/gen-ai-assets.mjs 重新同步全部组件',
					)
				}
			}
		} catch (err) {
			fail('AiAssetsSync', 'uni_modules/ms-ui/llms-index.json:1', `JSON 解析失败: ${err.message}`, '重新生成合法 JSON')
		}
	}

	const regPath = path.join(ROOT, 'uni_modules/ms-ui/registry.json')
	if (fs.existsSync(regPath)) {
		try {
			const reg = JSON.parse(fs.readFileSync(regPath, 'utf8'))
			const byName = new Map((reg.items ?? []).map((x) => [x.name, x]))
			for (const [name, file] of entries) {
				const item = byName.get(name)
				if (!item) {
					fail(
						'AiAssetsSync',
						'uni_modules/ms-ui/registry.json:1',
						`registry.json 遗漏组件 ${name}`,
						'运行 node scripts/gen-ai-assets.mjs 重新同步组件注册表',
					)
					continue
				}
				const { registryDependencies: deps, optionalDependencies: optional = [] } =
					templateDependencies(file, (f) => parsedCache.get(f))
				if (
					JSON.stringify(item.registryDependencies) !== JSON.stringify(deps) ||
					JSON.stringify(item.optionalDependencies ?? []) !== JSON.stringify(optional)
				) {
					fail('AiAssetsSync', 'uni_modules/ms-ui/registry.json:1',
						`${name} 模板依赖应为 [${deps}]，可选 [${optional}]`, '运行 node scripts/gen-ai-assets.mjs')
				}
				const methods = exposedMethodNames(parsedCache.get(file).scripts)
				if (JSON.stringify(item.expose ?? []) !== JSON.stringify(methods)) {
					fail('AiAssetsSync', 'uni_modules/ms-ui/registry.json:1',
						`${name} 的 expose 与源码 defineExpose 不一致，应为 [${methods}]`, '运行 node scripts/gen-ai-assets.mjs')
				}
				if (indexedMethods.has(name) && indexedMethods.get(name) !== (item.expose ?? []).join(',')) {
					fail('AiAssetsSync', 'uni_modules/ms-ui/llms-index.json:1',
						`${name} 的 x 与 registry.json expose 不一致`, '运行 node scripts/gen-ai-assets.mjs')
				}
			}
		} catch (err) {
			fail('AiAssetsSync', 'uni_modules/ms-ui/registry.json:1', `JSON 解析失败: ${err.message}`, '重新生成合法 registry.json')
		}
	}

	const wtPath = path.join(ROOT, 'uni_modules/ms-ui/web-types.json')
	if (fs.existsSync(wtPath)) {
		try {
			const wt = JSON.parse(fs.readFileSync(wtPath, 'utf8'))
			const wtNames = new Set((wt.contributions?.html?.elements ?? []).map((x) => x.name))
			for (const name of entries.keys()) {
				if (!wtNames.has(name)) {
					fail(
						'AiAssetsSync',
						'uni_modules/ms-ui/web-types.json:1',
						`web-types.json 遗漏组件 ${name}`,
						'运行 node scripts/gen-ai-assets.mjs 重新同步 web-types.json',
					)
				}
			}
		} catch (err) {
			fail('AiAssetsSync', 'uni_modules/ms-ui/web-types.json:1', `JSON 解析失败: ${err.message}`, '重新生成合法 web-types.json')
		}
	}
}

// 17. [MpToastIconLength] 微信小程序 uni.showToast 带图标硬截断（超过 7 汉字 / 14 显示单位自动降级 icon: 'none'）
if (ruleActive('MpToastIconLength')) {
	const fbRel = 'uni_modules/ms-ui/common/feedback.ts'
	const fbPath = path.join(ROOT, fbRel)
	if (fs.existsSync(fbPath)) {
		const fbSrc = fs.readFileSync(fbPath, 'utf8')
		const hasMpGuard = fbSrc.includes('#ifdef MP-WEIXIN') && fbSrc.includes("icon = 'none'") && fbSrc.includes('14')
		if (!hasMpGuard) {
			fail(
				'MpToastIconLength',
				`${fbRel}:1`,
				'feedback.ts 的 uni.showToast 兜底缺少微信小程序 >7 汉字（14 显示单位）自动降级 icon="none" 保护，长文案将被截断丢字',
				'在 #ifdef MP-WEIXIN 分支测算文案显示单位（非 ASCII 计 2、ASCII 计 1），> 14 时降级 icon = "none"',
			)
		}
	}
	const calcUnits = (s) => {
		let u = 0
		for (let i = 0; i < s.length; i++) u += s.charCodeAt(i) > 127 ? 2 : 1
		return u
	}
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			walkBabelAst(sc.ast, (node) => {
				if (
					node.type === 'CallExpression' &&
					node.callee?.type === 'MemberExpression' &&
					node.callee.object?.name === 'uni' &&
					node.callee.property?.name === 'showToast' &&
					node.arguments?.[0]?.type === 'ObjectExpression'
				) {
					let titleStr = null
					let iconStr = null
					for (const prop of node.arguments[0].properties ?? []) {
						if (prop.type !== 'ObjectProperty') continue
						const k = prop.key?.name ?? prop.key?.value
						if (k === 'title' && prop.value?.type === 'StringLiteral') titleStr = prop.value.value
						if (k === 'icon' && prop.value?.type === 'StringLiteral') iconStr = prop.value.value
					}
					if (titleStr && (iconStr === 'success' || iconStr === 'error') && calcUnits(titleStr) > 14) {
						const ln = (node.loc?.start.line ?? 1) + sc.offset
						fail(
							'MpToastIconLength',
							`${item.rel}:${ln}`,
							`直接调用 uni.showToast({ title: "${titleStr}", icon: "${iconStr}" }) 超过微信小程序带图标 7 汉字上限`,
							'改用 showMsToast()（内置超长自动降级 icon="none"）或精简文案至 ≤ 7 个汉字',
						)
					}
				}
			})
		}
	}
}

// 18. [HoverStartTimeZero] 交互节点使用 hover-class 必须显式配 :hover-start-time="0" 保证 0ms 瞬时按压反馈
if (ruleActive('HoverStartTimeZero')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1) return
			let hoverAttr = null
			let hasStartTime = false
			for (const p of node.props ?? []) {
				if (p.type === 6 && p.name === 'hover-class' && p.value?.content && p.value.content !== 'none') {
					hoverAttr = p
				} else if (p.type === 7 && p.name === 'bind' && p.arg?.content === 'hover-class') {
					hoverAttr = p
				} else if (
					(p.type === 6 && p.name === 'hover-start-time') ||
					(p.type === 7 && p.name === 'bind' && p.arg?.content === 'hover-start-time')
				) {
					hasStartTime = true
				}
			}
			if (hoverAttr && !hasStartTime) {
				const ln = hoverAttr.loc?.start.line ?? node.loc?.start.line ?? 1
				fail(
					'HoverStartTimeZero',
					`${item.rel}:${ln}`,
					`<${node.tag}> 声明了 hover-class 但缺少 :hover-start-time="0"（默认 50ms 延迟导致点击粘滞）`,
					'补齐 :hover-start-time="0" :hover-stay-time="70"',
				)
			}
		})
	}
}

// 19. [MpExternalClasses] 公开组件必须声明 externalClasses 保障微信小程序 custom-class 生效
if (ruleActive('MpExternalClasses')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		// 仅检查公开组件入口 uni_modules/ms-*/components/ms-foo/ms-foo.uvue
		if (!item.rel.includes('/components/')) continue
		const dirName = path.basename(path.dirname(f))
		const baseName = path.basename(f, '.uvue')
		if (!dirName.startsWith('ms-') || dirName !== baseName) continue
		if (!item.raw.includes('externalClasses')) {
			fail(
				'MpExternalClasses',
				`${item.rel}:1`,
				`公开组件 ${baseName} 未在 defineOptions 中声明 externalClasses（微信小程序 custom-class 将失效）`,
				"在 defineOptions 中添加 externalClasses: ['custom-class']",
			)
		}
	}
}

// 20. [PopupDoublePadding] 封装 <ms-popup> 的复合组件必须传 :body-padding="false" 避免 16+16=32px 双重留白
if (ruleActive('PopupDoublePadding')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1 || node.tag !== 'ms-popup') return
			let hasBodyPaddingFalse = false
			for (const p of node.props ?? []) {
				if (
					p.type === 7 &&
					p.name === 'bind' &&
					(p.arg?.content === 'body-padding' || p.arg?.content === 'bodyPadding') &&
					p.exp?.content?.trim() === 'false'
				) {
					hasBodyPaddingFalse = true
				}
			}
			if (!hasBodyPaddingFalse) {
				const ln = node.loc?.start.line ?? 1
				fail(
					'PopupDoublePadding',
					`${item.rel}:${ln}`,
					'复合组件封装 <ms-popup> 未传 :body-padding="false"，将与内部 padding 叠加造成 32px 双重留白与断头分割线',
					'在 <ms-popup> 上显式传 :body-padding="false"，由子面板独占通栏布局与单层 16px 内边距',
				)
			}
		})
	}
}

// 21. [RawNativeA11yAttr] 禁止在非 WEB 专属的原生蒸汽元素上直写 role / tabindex / aria-* 属性（App/鸿蒙蒸汽编译触发非法属性告警）
if (ruleActive('RawNativeA11yAttr')) {
	const vueMetaTags = new Set(['slot', 'template', 'component', 'transition', 'keep-alive', 'teleport'])
	function buildHtmlIfdefStacks(source) {
		const lines = source.split('\n')
		const stacks = new Array(lines.length + 2)
		const cur = []
		for (let i = 0; i < lines.length; i++) {
			const line = lines[i]
			const mOpen = line.match(/<!--\s*#(ifdef|ifndef)\s+(.+?)\s*-->/)
			if (mOpen) {
				cur.push(`${mOpen[1]}:${mOpen[2].replace(/\s+/g, ' ').trim()}`)
				stacks[i + 1] = cur.slice()
			} else if (/<!--\s*#endif\b/.test(line)) {
				stacks[i + 1] = cur.slice()
				if (cur.length > 0) cur.pop()
			} else {
				stacks[i + 1] = cur.slice()
			}
		}
		return stacks
	}
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		const htmlStacks = buildHtmlIfdefStacks(item.raw)
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1 || node.tag.startsWith('ms-') || vueMetaTags.has(node.tag)) return
			for (const p of node.props ?? []) {
				const attrName =
					p.type === 6 ? p.name : p.type === 7 && p.name === 'bind' ? p.arg?.content ?? '' : ''
				if (!attrName) continue
				if (attrName === 'role' || attrName === 'tabindex' || attrName.startsWith('aria-')) {
					const ln = p.loc?.start.line ?? node.loc?.start.line ?? 1
					const st = htmlStacks[ln] ?? []
					if (st.includes('ifdef:WEB')) continue
					fail(
						'RawNativeA11yAttr',
						`${item.rel}:${ln}`,
						`原生节点 <${node.tag}> 模板直写了 "${attrName}"，在 App / 鸿蒙蒸汽编译中会产生不支持的属性告警`,
						'移除模板上的 role / tabindex / aria-*，在 <script setup> 中通过 syncMsA11y(refEl, { role, label, disabled, ... }) 或 bindMsA11y() 仅在 Web 端安全同步',
					)
				}
			}
		})
	}
}

// 22. [TransparentBgTransition] 禁止无显式非透明底色的选择器声明 background-color / all 过渡（根治 App/鸿蒙蒸汽非预乘 RGBA 黑闪）
let transparentBgTransCount = 0
if (ruleActive('TransparentBgTransition')) {
	const isSolidBgBody = (body) => {
		const re = /(?:^|[;\s])background(?:-color)?\s*:\s*([^;]+)/gi
		let m
		let foundSolid = false
		while ((m = re.exec(body)) !== null) {
			const val = m[1].trim().toLowerCase()
			if (val === 'transparent' || val === 'none' || /rgba\([^)]*,\s*0(?:\.0+)?\s*\)/.test(val)) {
				foundSolid = false
			} else {
				foundSolid = true
			}
		}
		return foundSolid
	}
	const hasExplicitTransparentBg = (body) => {
		const re = /(?:^|[;\s])background(?:-color)?\s*:\s*([^;]+)/gi
		let m
		while ((m = re.exec(body)) !== null) {
			const val = m[1].trim().toLowerCase()
			if (val === 'transparent' || /rgba\([^)]*,\s*0(?:\.0+)?\s*\)/.test(val)) return true
		}
		return false
	}
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const st of item.styles) {
			const clean = stripCssCommentsPreserveLines(st.content, true)
			const cssStacks = buildIfdefLineStacks(clean)
			// 剥离 @import / @use / $var: ...; 顶层语句（保留换行以便精确计算行号）
			const noDirectives = clean
				.replace(/^\s*@(?:import|use|forward)\b[^;\n]*;?/gm, (m) => m.replace(/[^\n]/g, ' '))
				.replace(/^\s*\$[a-zA-Z0-9_-]+\s*:[^;\n]*;?/gm, (m) => m.replace(/[^\n]/g, ' '))
			// 逐块扫描顶层规则，跳过 @keyframes / @media 嵌套外框
			const rules = []
			const ruleMap = new Map()
			let i = 0
			const len = noDirectives.length
			while (i < len) {
				while (i < len && /\s/.test(noDirectives[i])) i++
				if (i >= len) break
				// 跳过行内条件编译注释
				if (noDirectives[i] === '/' && noDirectives[i + 1] === '*') {
					const end = noDirectives.indexOf('*/', i + 2)
					i = end < 0 ? len : end + 2
					continue
				}
				if (noDirectives[i] === '/' && noDirectives[i + 1] === '/') {
					const nl = noDirectives.indexOf('\n', i + 2)
					i = nl < 0 ? len : nl + 1
					continue
				}
				const braceIdx = noDirectives.indexOf('{', i)
				if (braceIdx < 0) break
				const headerRaw = noDirectives.slice(i, braceIdx)
				// 去掉 header 里夹杂的条件编译注释
				const header = headerRaw
					.replace(/\/\*[\s\S]*?\*\//g, ' ')
					.replace(/\/\/[^\n]*/g, ' ')
					.replace(/\s+/g, ' ')
					.trim()
				// 找匹配的闭合花括号
				let depth = 1
				let j = braceIdx + 1
				while (j < len && depth > 0) {
					if (noDirectives[j] === '{') depth++
					else if (noDirectives[j] === '}') depth--
					j++
				}
				const body = noDirectives.slice(braceIdx + 1, j - 1)
				const line = st.offset + lineNumberAt(noDirectives, braceIdx)
				if (header.length > 0 && !header.startsWith('@')) {
					rules.push({ sel: header, body, line })
					for (const s of header.split(',')) {
						const key = s.trim()
						if (!key) continue
						if (!ruleMap.has(key)) ruleMap.set(key, [])
						ruleMap.get(key).push(body)
					}
				}
				i = j
			}
			for (const r of rules) {
				const stStack = cssStacks[r.line - st.offset] ?? []
				if (isAppExcludedByCssStack(stStack)) continue
				const hasBgTrans =
					/(?:^|[;\s])transition-property\s*:[^;]*(?:\bbackground-color\b|\bbackground\b|\ball\b)/i.test(r.body) ||
					/(?:^|[;\s])transition\s*:[^;]*(?:\bbackground-color\b|\bbackground\b|\ball\b)/i.test(r.body)
				if (!hasBgTrans) continue
				const sels = r.sel
					.split(',')
					.map((s) => s.trim())
					.filter(Boolean)
				for (const s of sels) {
					const base = s.includes('--') ? s.split('--')[0] : s
					const ownBodies = ruleMap.get(s) ?? []
					const baseBodies = base !== s ? ruleMap.get(base) ?? [] : []
					const explicitTransparent = ownBodies.some(hasExplicitTransparentBg)
					const hasSolid = !explicitTransparent && (ownBodies.some(isSolidBgBody) || baseBodies.some(isSolidBgBody))
					if (!hasSolid) {
						transparentBgTransCount++
						fail(
							'TransparentBgTransition',
							`${item.rel}:${r.line}`,
							`选择器 "${s}" 声明了 background-color / all 过渡，但基础态未显式声明非透明 background-color（App/鸿蒙蒸汽非预乘 RGBA 插值将出现黑底闪动）`,
							'要么为该选择器补充显式实体底色（如 background-color: var(--ms-color-bg, #{$ms-color-bg})），要么将 transition-property 收窄为 opacity / transform / border-color',
						)
						break
					}
				}
			}
		}
	}
}

// 23. [UncapturedAnimate] 禁止组件中未接管返回句柄的裸 el.animate() 调用（连点/重触发时无法 cancel 导致叠动画闪动）
let uncapturedAnimateCount = 0
if (ruleActive('UncapturedAnimate')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			walkBabelAst(sc.ast, (node, parent) => {
				const isAnimateCall =
					(node.type === 'CallExpression' || node.type === 'OptionalCallExpression') &&
					(node.callee?.type === 'MemberExpression' || node.callee?.type === 'OptionalMemberExpression') &&
					node.callee.property?.type === 'Identifier' &&
					node.callee.property.name === 'animate'
				if (!isAnimateCall) return
				const captured =
					parent &&
					(parent.type === 'VariableDeclarator' ||
						parent.type === 'AssignmentExpression' ||
						parent.type === 'ReturnStatement')
				if (!captured) {
					uncapturedAnimateCount++
					const ln = (node.loc?.start.line ?? 1) + sc.offset
					fail(
						'UncapturedAnimate',
						`${item.rel}:${ln}`,
						'裸调用 el.animate() 未保存返回的 UniAnimation 句柄，快速重复触发或卸载时无法 .cancel() 旧动画，将产生叠加抖动或残影',
						'用模块/组件级句柄变量接收返回值（如 activeAnim = el.animate(...)），在重触发前与 onUnmounted 中先调用 activeAnim.cancel()',
					)
				}
			})
		}
	}
}

// 24. [UndefinedTemplateBinding] 禁止模板引用未声明的顶层标识符（Web 静默 undefined，但 Android/iOS 蒸汽运行态直接 ReferenceError 闪退）
let undefinedTemplateBindingCount = 0
if (ruleActive('UndefinedTemplateBinding')) {
	const TPL_GLOBALS = new Set([
		'$event',
		'$slots',
		'$attrs',
		'$emit',
		'$props',
		'$refs',
		'$el',
		'Math',
		'Number',
		'String',
		'Boolean',
		'Array',
		'Object',
		'Date',
		'JSON',
		'parseInt',
		'parseFloat',
		'isNaN',
		'isFinite',
		'encodeURIComponent',
		'decodeURIComponent',
		'undefined',
		'null',
		'true',
		'false',
		'NaN',
		'Infinity',
		'console',
		'uni',
		'Symbol',
		'Set',
		'Map',
		'RegExp',
		'Error',
	])
	const addPat = (node, set) => {
		if (!node) return
		if (node.type === 'Identifier') set.add(node.name)
		else if (node.type === 'ObjectPattern') {
			for (const p of node.properties) addPat(p.type === 'RestElement' ? p.argument : p.value, set)
		} else if (node.type === 'ArrayPattern') {
			for (const el of node.elements) addPat(el, set)
		} else if (node.type === 'AssignmentPattern') addPat(node.left, set)
		else if (node.type === 'RestElement') addPat(node.argument, set)
	}
	const collectBindingsFromAst = (ast, set) => {
		const typeMap = new Map()
		for (const st of ast.program.body) {
			const s = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st
			if (s.type === 'TSTypeAliasDeclaration') typeMap.set(s.id.name, s.typeAnnotation)
			else if (s.type === 'TSInterfaceDeclaration') typeMap.set(s.id.name, s.body)
		}
		const addTypeMembers = (t) => {
			if (!t) return
			const members = t.members || t.body
			if (Array.isArray(members)) {
				for (const m of members) {
					if (m.key && m.key.type === 'Identifier') set.add(m.key.name)
					else if (m.key && m.key.type === 'StringLiteral') set.add(m.key.value)
				}
			} else if (t.type === 'TSTypeReference' && t.typeName && t.typeName.type === 'Identifier') {
				addTypeMembers(typeMap.get(t.typeName.name))
			} else if (t.type === 'TSIntersectionType') {
				for (const sub of t.types) addTypeMembers(sub)
			}
		}
		const checkMacro = (expr) => {
			if (!expr || expr.type !== 'CallExpression') return
			const fn = expr.callee && expr.callee.type === 'Identifier' ? expr.callee.name : ''
			if (fn === 'withDefaults') {
				checkMacro(expr.arguments[0])
				const def = expr.arguments[1]
				if (def && def.type === 'ObjectExpression') {
					for (const p of def.properties) {
						if (p.key && p.key.type === 'Identifier') set.add(p.key.name)
						else if (p.key && p.key.type === 'StringLiteral') set.add(p.key.value)
					}
				}
			} else if (fn === 'defineProps') {
				const typeArgs = expr.typeParameters ?? expr.typeArguments
				if (typeArgs && typeArgs.params && typeArgs.params[0]) {
					addTypeMembers(typeArgs.params[0])
				}
				const arg = expr.arguments[0]
				if (arg && arg.type === 'ObjectExpression') {
					for (const p of arg.properties) {
						if (p.key && p.key.type === 'Identifier') set.add(p.key.name)
						else if (p.key && p.key.type === 'StringLiteral') set.add(p.key.value)
					}
				} else if (arg && arg.type === 'ArrayExpression') {
					for (const el of arg.elements) if (el && el.type === 'StringLiteral') set.add(el.value)
				}
			} else if (fn === 'defineModel') {
				const arg = expr.arguments[0]
				if (arg && arg.type === 'StringLiteral') set.add(arg.value)
				else set.add('modelValue')
			}
		}
		for (const st of ast.program.body) {
			const s = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st
			if (s.type === 'ImportDeclaration') {
				for (const sp of s.specifiers) if (sp.local) set.add(sp.local.name)
			} else if (s.type === 'VariableDeclaration') {
				for (const d of s.declarations) {
					addPat(d.id, set)
					checkMacro(d.init)
				}
			} else if (s.type === 'FunctionDeclaration' && s.id) {
				set.add(s.id.name)
			} else if (s.type === 'ClassDeclaration' && s.id) {
				set.add(s.id.name)
			} else if (s.type === 'ExpressionStatement') {
				checkMacro(s.expression)
			}
		}
	}
	const findMissingIdents = (exprStr, locals) => {
		const out = []
		if (!exprStr || !exprStr.trim()) return out
		let ast
		try {
			ast = parseTsAst(`(${exprStr})`)
		} catch {
			try {
				ast = parseTsAst(exprStr)
			} catch {
				return out
			}
		}
		const walkExpr = (node, scope, parent, key) => {
			if (!node || typeof node !== 'object') return
			if (Array.isArray(node)) {
				for (const c of node) walkExpr(c, scope, parent, key)
				return
			}
			if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression') {
				const sub = new Set(scope)
				for (const p of node.params || []) addPat(p, sub)
				walkExpr(node.body, sub, node, 'body')
				return
			}
			if (node.type === 'VariableDeclarator') {
				addPat(node.id, scope)
				walkExpr(node.init, scope, node, 'init')
				return
			}
			if (node.type === 'Identifier') {
				if (parent && (parent.type === 'MemberExpression' || parent.type === 'OptionalMemberExpression') && key === 'property' && !parent.computed) return
				if (parent && parent.type === 'ObjectProperty' && key === 'key' && !parent.computed) return
				if (parent && parent.type === 'TSTypeReference') return
				if (!scope.has(node.name)) out.push(node.name)
				return
			}
			for (const [k, v] of Object.entries(node)) {
				if (k === 'loc' || k === 'start' || k === 'end' || k === 'type' || k === 'extra') continue
				walkExpr(v, scope, node, k)
			}
		}
		walkExpr(ast.program.body, locals, null, null)
		return out
	}
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast || item.scripts.length === 0) continue
		const bindings = new Set(TPL_GLOBALS)
		for (const sc of item.scripts) collectBindingsFromAst(sc.ast, bindings)
		const reported = new Set()
		const walkTpl = (node, scope) => {
			if (!node) return
			let cur = scope
			if (node.type === 1 && Array.isArray(node.props)) {
				for (const p of node.props) {
					if (p.type === 7 && p.name === 'for' && p.exp) {
						const m = p.exp.content.match(/^\s*(?:\(([^)]+)\)|([A-Za-z_$][\w$]*))\s+(?:in|of)\s+([\s\S]+)$/)
						if (m) {
							for (const id of findMissingIdents(m[3], cur)) {
								const ln = p.loc?.start.line ?? 1
								const key = `${ln}:${id}`
								if (!reported.has(key)) {
									reported.add(key)
									undefinedTemplateBindingCount++
									fail(
										'UndefinedTemplateBinding',
										`${item.rel}:${ln}`,
										`模板 v-for 引用了未在 <script setup> 或 defineProps 中声明的标识符 "${id}"（App 蒸汽渲染时将直接抛出 ReferenceError 闪退）`,
										`在 <script setup> 中声明 "${id}" 或从模板中移除该无效引用`,
									)
								}
							}
							cur = new Set(cur)
							const lhs = m[1] || m[2]
							for (const part of lhs.split(',')) {
								const cleaned = part.replace(/[{}[\]\s]/g, '')
								if (cleaned) cur.add(cleaned)
							}
						}
					}
					if (p.type === 7 && p.name === 'slot' && p.exp) {
						cur = new Set(cur)
						for (const part of p.exp.content.replace(/[{}()[\]]/g, ' ').split(/[\s,:]+/)) {
							if (part && /^[A-Za-z_$][\w$]*$/.test(part)) cur.add(part)
						}
					}
				}
				for (const p of node.props) {
					if (p.type === 7 && p.name !== 'for' && p.name !== 'slot' && p.exp) {
						for (const id of findMissingIdents(p.exp.content, cur)) {
							const ln = p.loc?.start.line ?? 1
							const key = `${ln}:${id}`
							if (!reported.has(key)) {
								reported.add(key)
								undefinedTemplateBindingCount++
								fail(
									'UndefinedTemplateBinding',
									`${item.rel}:${ln}`,
									`模板指令引用了未在 <script setup> 或 defineProps 中声明的标识符 "${id}"（App 蒸汽渲染时将直接抛出 ReferenceError 闪退）`,
									`在 <script setup> 中补齐 "${id}" 的声明或删除模板中的残留绑定`,
								)
							}
						}
					}
				}
			} else if (node.type === 5 && node.content?.content) {
				for (const id of findMissingIdents(node.content.content, cur)) {
					const ln = node.loc?.start.line ?? 1
					const key = `${ln}:${id}`
					if (!reported.has(key)) {
						reported.add(key)
						undefinedTemplateBindingCount++
						fail(
							'UndefinedTemplateBinding',
							`${item.rel}:${ln}`,
							`模板插值引用了未在 <script setup> 或 defineProps 中声明的标识符 "${id}"（App 蒸汽渲染时将直接抛出 ReferenceError 闪退）`,
							`在 <script setup> 中声明 "${id}" 或修正模板插值表达式`,
						)
					}
				}
			}
			if (Array.isArray(node.children)) {
				for (const ch of node.children) walkTpl(ch, cur)
			}
		}
		walkTpl(item.template.ast, bindings)
	}
}

// 25. [DynamicVForKey] 禁止 v-for 节点 :key 拼接三元状态后缀（如 isActive ? '-on' : ''），鸿蒙 ArkUI 蒸汽重排会销毁列表
let dynamicVForKeyCount = 0
if (ruleActive('DynamicVForKey')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1 || !Array.isArray(node.props)) return
			const hasFor = node.props.some((p) => p.type === 7 && p.name === 'for')
			if (!hasFor) return
			const keyProp = node.props.find(
				(p) => p.type === 7 && p.name === 'bind' && p.arg?.type === 4 && p.arg.content === 'key' && p.exp,
			)
			if (!keyProp) return
			const expr = keyProp.exp.content
			if (/\?[^:]+:/.test(expr) && /(?:active|selected|checked|open|expanded|current|focus)/i.test(expr)) {
				dynamicVForKeyCount++
				fail(
					'DynamicVForKey',
					`${item.rel}:${keyProp.loc?.start.line ?? 1}`,
					`v-for 的 :key="${expr}" 拼接了动态选中/激活三元态，点击切换时破坏列表节点复用键（鸿蒙蒸汽下会导致整排项消失）`,
					'改用稳定的项主键（如 :key="item.key" 或固定槽位键），选中样式仅通过 :class 切换',
				)
			}
		})
	}
}

// 26. [UnsafeAnimatorLifecycle] 禁止 onfinish 回调内同步调用 .cancel()，并禁止未隔离 APP-HARMONY 的 y>1 越界 cubic-bezier
let unsafeAnimatorCount = 0
if (ruleActive('UnsafeAnimatorLifecycle')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			const at = scriptGuards(sc)
			// 先收集含 .cancel() 的辅助函数名（如 cancelActiveAnim）
			const cancelHelpers = new Set()
			walkBabelAst(sc.ast, (node) => {
				if (node.type === 'FunctionDeclaration' && node.id?.name) {
					let hasCancel = false
					walkBabelAst(node.body, (inner) => {
						if (
							(inner.type === 'CallExpression' || inner.type === 'OptionalCallExpression') &&
							inner.callee?.property?.name === 'cancel'
						) {
							hasCancel = true
						}
					})
					if (hasCancel) cancelHelpers.add(node.id.name)
				}
			})
			// 二次传播：调用了 cancelHelper 的函数（如 finishEnter）也视为同步调用 cancel
			const syncCancelCallers = new Set(cancelHelpers)
			walkBabelAst(sc.ast, (node) => {
				if (node.type === 'FunctionDeclaration' && node.id?.name) {
					let callsHelper = false
					walkBabelAst(node.body, (inner) => {
						if (inner.type === 'CallExpression' && inner.callee?.type === 'Identifier' && cancelHelpers.has(inner.callee.name)) {
							callsHelper = true
						}
					})
					if (callsHelper) syncCancelCallers.add(node.id.name)
				}
			})
			// 检查 anim.onfinish = () => { ... } 内是否同步调用 cancel / syncCancelCallers（排除 setTimeout 异步包裹）
			walkBabelAst(sc.ast, (node) => {
				if (
					node.type === 'AssignmentExpression' &&
					node.left?.type === 'MemberExpression' &&
					node.left.property?.name === 'onfinish' &&
					(node.right?.type === 'ArrowFunctionExpression' || node.right?.type === 'FunctionExpression')
				) {
					const checkBody = (cur) => {
						if (!cur || typeof cur !== 'object') return
						if (Array.isArray(cur)) {
							for (const c of cur) checkBody(c)
							return
						}
						if (
							cur.type === 'CallExpression' &&
							cur.callee?.type === 'Identifier' &&
							(cur.callee.name === 'setTimeout' || cur.callee.name === 'queueMicrotask' || cur.callee.name === 'nextTick')
						) {
							return
						}
						if (
							(cur.type === 'CallExpression' || cur.type === 'OptionalCallExpression') &&
							((cur.callee?.property?.name === 'cancel') ||
								(cur.callee?.type === 'Identifier' && syncCancelCallers.has(cur.callee.name)))
						) {
							unsafeAnimatorCount++
							const ln = (cur.loc?.start.line ?? 1) + sc.offset
							fail(
								'UnsafeAnimatorLifecycle',
								`${item.rel}:${ln}`,
								'UniAnimation.onfinish 回调内同步调用了 .cancel()（或其包装函数），在鸿蒙 ArkUI 蒸汽动画线程会触发重入死锁卡死',
								'在 onfinish 回调中仅置空引用（activeAnim = null）或用 setTimeout(..., 0) 异步收尾，切勿在 onfinish 内同步 cancel()',
							)
						}
						for (const [k, v] of Object.entries(cur)) {
							if (k === 'loc' || k === 'start' || k === 'end' || k === 'type') continue
							checkBody(v)
						}
					}
					checkBody(node.right.body)
				}
				// 检查未隔离 APP-HARMONY 的 y>1 越界 cubic-bezier（如 cubic-bezier(0.34, 1.15, 0.64, 1)）
				if (node.type === 'StringLiteral' && /cubic-bezier\s*\(/.test(node.value)) {
					const m = node.value.match(/cubic-bezier\s*\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/)
					if (m) {
						const y1 = parseFloat(m[2])
						const y2 = parseFloat(m[4])
						if ((y1 > 1 || y2 > 1 || y1 < 0 || y2 < 0) && at(node.start).active.includes('APP-HARMONY')) {
							const ln = (node.loc?.start.line ?? 1) + sc.offset
							unsafeAnimatorCount++
							fail(
								'UnsafeAnimatorLifecycle',
								`${item.rel}:${ln}`,
								`脚本动画缓动 "${node.value}" 含越界控制点（y ∉ [0, 1]）且未隔离 APP-HARMONY，鸿蒙蒸汽原生动画插值器会卡死或异常`,
								'改为全端安全的 [0,1] 曲线（如 cubic-bezier(0.22, 1, 0.36, 1)），或在 #ifndef APP-HARMONY 中做平台隔离',
							)
						}
					}
				}
			})
		}
	}
}

// 27. [StateBorderWidthShift] 禁止输入/验证码控件在 active/error/focused 态改变 border-width（导致输入抖动）
let borderShiftCount = 0
if (ruleActive('StateBorderWidthShift')) {
	const inputLikeRe = /(?:ms-code-input|ms-otp-input|ms-input|ms-textarea|ms-search|ms-china-input)\.uvue$/
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!inputLikeRe.test(item.rel)) continue
		for (const st of item.styles) {
			const clean = stripCssCommentsPreserveLines(st.content, false)
			const rules = []
			let idx = 0
			while (idx < clean.length) {
				const ob = clean.indexOf('{', idx)
				if (ob < 0) break
				const sel = clean.slice(idx, ob).trim()
				let depth = 1
				let j = ob + 1
				while (j < clean.length && depth > 0) {
					if (clean[j] === '{') depth++
					else if (clean[j] === '}') depth--
					j++
				}
				const body = clean.slice(ob + 1, j - 1)
				const line = st.offset + lineNumberAt(clean, ob)
				if (!sel.startsWith('@')) rules.push({ sel, body, line })
				idx = j
			}
			const readBorderWidth = (body) => {
				const m = body.match(/(?:^|[;\s])border-width\s*:\s*([0-9.]+px)/i)
				return m ? m[1] : null
			}
			const baseWidths = new Map()
			for (const r of rules) {
				const bw = readBorderWidth(r.body)
				if (!bw) continue
				for (const s of r.sel.split(',').map((x) => x.trim())) {
					if (!s.includes('--active') && !s.includes('--error') && !s.includes('--focused')) {
						const rootPrefix = s.split('--')[0]
						if (!baseWidths.has(rootPrefix)) baseWidths.set(rootPrefix, new Set())
						baseWidths.get(rootPrefix).add(bw)
					}
				}
			}
			for (const r of rules) {
				const bw = readBorderWidth(r.body)
				if (!bw) continue
				for (const s of r.sel.split(',').map((x) => x.trim())) {
					if (s.includes('--active') || s.includes('--error') || s.includes('--focused')) {
						const rootPrefix = s.split('--')[0]
						const prevSet = baseWidths.get(rootPrefix)
						if (prevSet && [...prevSet].some((prev) => prev !== bw)) {
							borderShiftCount++
							fail(
								'StateBorderWidthShift',
								`${item.rel}:${r.line}`,
								`状态选择器 "${s}" 将 border-width 改为 ${bw}，与基础态（${[...prevSet].join('/')}）不一致，输入/聚焦时会引发盒模型抖动`,
								'所有状态保持恒定 border-width（仅切换 border-color 或使用透明占位边框），彻底消除输入抖动',
							)
						}
					}
				}
			}
		}
	}
}

// 28. [NoRealCompanyOrMockLeak] 禁止 uni_modules/ 含业务/英文 mock 或冗余品牌注释，禁止 pages/ 含真实注册公司与物流品牌名
let realCompanyLeakCount = 0
if (ruleActive('NoRealCompanyOrMockLeak')) {
	const REAL_COMPANY_PATTERNS = [
		/广州信瑞化妆品/,
		/创明展览设计/,
		/上海盟威实业/,
		/国都期货/,
		/山西宇达集团/,
		/博达网络有限公司/,
		/东辉仪器有限公司/,
		/古兰电子科技/,
		/邦达礼品公司/,
		/顺丰速运|顺丰已揽件/,
		/丰巢智能柜|放丰巢柜/,
		/中通快递|圆通速递|韵达快递|申通快递|极兔速递|菜鸟裹裹/,
	]
	const UNI_MODULE_BRAND_PATTERNS = [/阿里\s*iconfont|阿里矢量图标库/, /California|New York City/]
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		const lines = item.raw.split('\n')
		for (let i = 0; i < lines.length; i++) {
			for (const re of [...REAL_COMPANY_PATTERNS, ...UNI_MODULE_BRAND_PATTERNS]) {
				if (re.test(lines[i])) {
					realCompanyLeakCount++
					fail(
						'NoRealCompanyOrMockLeak',
						`${item.rel}:${i + 1}`,
						`组件库源码中出现真实企业/第三方品牌或英文模拟数据（命中 ${re}）`,
						'替换为中性虚构示例文案或通用技术术语（如「自定义图标字体」）',
					)
				}
			}
		}
	}
	const pagesDir = path.join(ROOT, 'pages')
	if (fs.existsSync(pagesDir)) {
		const pageFiles = []
		walk(pagesDir, ['.uvue', '.ts'], pageFiles)
		for (const pf of pageFiles) {
			const rel = normalizePosix(path.relative(ROOT, pf))
			const lines = fs.readFileSync(pf, 'utf8').split('\n')
			for (let i = 0; i < lines.length; i++) {
				for (const re of REAL_COMPANY_PATTERNS) {
					if (re.test(lines[i])) {
						realCompanyLeakCount++
						fail(
							'NoRealCompanyOrMockLeak',
							`${rel}:${i + 1}`,
							`演示/场景页出现真实注册企业或快递品牌名（命中 ${re}），存在商标与合规风险`,
							'替换为明显虚构的测试名称（如「示例企业 A」「智能快递柜」「示例速运」）',
						)
					}
				}
			}
		}
	}
}

// 29. [SceneComponentFirst] 巡检 pages/scene/*.uvue：禁止首屏 >=3 个 auto-play <ms-animation>、禁止手写伪卡片/伪退出按钮/伪徽章
let sceneViolationCount = 0
if (ruleActive('SceneComponentFirst')) {
	const sceneDir = path.join(ROOT, 'pages/scene')
	if (fs.existsSync(sceneDir)) {
		const sceneFiles = fs
			.readdirSync(sceneDir)
			.filter((n) => n.endsWith('.uvue'))
			.map((n) => path.join(sceneDir, n))
		for (const sf of sceneFiles) {
			const rel = normalizePosix(path.relative(ROOT, sf))
			const raw = fs.readFileSync(sf, 'utf8')
			const sfc = parseUvueSfc(raw, rel)
			if (!sfc.descriptor.template?.ast) continue
			let autoPlayAnimCount = 0
			let firstAutoAnimLine = 1
			const handRolledCls = new Set(['st-card', 'st-logout', 'st-hero-badge', 'st-safe-bar', 'sr-card', 'sr-flag'])
			walkTemplateAst(sfc.descriptor.template.ast, (node) => {
				if (node.type !== 1) return
				if (node.tag === 'ms-animation') {
					const hasAuto = (node.props ?? []).some(
						(p) =>
							(p.type === 6 && p.name === 'auto-play') ||
							(p.type === 7 &&
								p.name === 'bind' &&
								p.arg?.content === 'auto-play' &&
								p.exp?.content?.trim() === 'true'),
					)
					if (hasAuto) {
						autoPlayAnimCount++
						if (autoPlayAnimCount === 1) firstAutoAnimLine = node.loc?.start.line ?? 1
					}
				}
				const clsAttr = (node.props ?? []).find((p) => p.type === 6 && p.name === 'class' && p.value)
				if (clsAttr) {
					const tokens = clsAttr.value.content.split(/\s+/)
					for (const tok of tokens) {
						if (handRolledCls.has(tok)) {
							sceneViolationCount++
							fail(
								'SceneComponentFirst',
								`${rel}:${clsAttr.loc?.start.line ?? 1}`,
								`场景页使用手写伪组件类 ".${tok}" 替代自家 ms-* 组件（违反 component-first）`,
								'改用自家 <ms-cell-group theme="card"> / <ms-button> / <ms-tag> / <ms-progress> 组件实现',
							)
						}
					}
				}
			})
			if (autoPlayAnimCount >= 3) {
				sceneViolationCount++
				fail(
					'SceneComponentFirst',
					`${rel}:${firstAutoAnimLine}`,
					`场景页首屏同时挂载 ${autoPlayAnimCount} 个 auto-play <ms-animation>，与原生页面转场叠加将导致打开卡顿掉帧`,
					'移除首屏堆叠入场动画（保留 <= 1 个克制微动效或直出），确保进页丝滑不卡顿',
				)
			}
		}
	}
}

// 30. [CellArrowOpticalScale] 强制 ms-cell / ms-collapse / 列表导航右箭头具备清晰光学尺寸
let cellArrowSmallCount = 0
if (ruleActive('CellArrowOpticalScale')) {
	const arrowNames = new Set(['chevron-forward', 'arrow-right-s-line'])
	const targetFiles = new Set([
		'uni_modules/ms-ui/components/ms-cell/ms-cell.uvue',
		'uni_modules/ms-ui/components/ms-form-item/ms-form-item.uvue',
		'uni_modules/ms-ui/components/ms-between-time/ms-between-time.uvue',
		'uni_modules/ms-ui/components/ms-cascader/ms-cascader.uvue',
	])
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!targetFiles.has(item.rel) || !item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1 || node.tag !== 'ms-icon') return
			const nameProp = (node.props ?? []).find((p) => p.type === 6 && p.name === 'name' && p.value)
			if (!nameProp || !arrowNames.has(nameProp.value.content)) return
			const sizeProp = (node.props ?? []).find((p) => p.type === 6 && p.name === 'size' && p.value)
			const sz = sizeProp?.value?.content ?? ''
			const numericSz = parseFloat(sz)
			const ok = sz === 'md' || sz === 'lg' || sz === 'xl' || (!Number.isNaN(numericSz) && numericSz >= 16)
			if (!ok) {
				cellArrowSmallCount++
				fail(
					'CellArrowOpticalScale',
					`${item.rel}:${node.loc?.start.line ?? 1}`,
					`导航右箭头 <ms-icon name="${nameProp.value.content}" size="${sz}" /> 光学尺寸偏小（移动端视觉权重不足）`,
					'升级为 size="md"（16px）/ size="lg"（18px）或 >= 16px，保持清晰克制的列表导航光学比例',
				)
			}
		})
	}
}

// 31. [CrossAxisMinSizeWithPadding] 蒸汽技能红线：禁止 flex-direction: row 容器同时写 min-height 与非零垂直 padding/border（App 蒸汽交叉轴 min-height 不含 padding/border，会膨胀出两侧之和）
let crossAxisMinSizeCount = 0
if (ruleActive('CrossAxisMinSizeWithPadding')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const st of item.styles) {
			const clean = stripCssCommentsPreserveLines(st.content, false)
			const stacks = buildIfdefLineStacks(st.content)
			for (const blk of extractCssBlocks(clean)) {
				const { selector, body, index } = blk
				const ln = st.offset + lineNumberAt(clean, index)
				const relLn = lineNumberAt(clean, index)
				const stStack = stacks[relLn] ?? []
				if (stStack.some((tag) => tag === 'ifdef:WEB' || tag === 'ifndef:APP' || tag === 'ifdef:MP-WEIXIN')) continue
				if (!/flex-direction\s*:\s*row\b/.test(body)) continue
				if (!/\bmin-height\s*:/.test(body)) continue
				const hasPadV = /\bpadding(?:-(?:top|bottom))?\s*:(?!\s*0(?:px|rpx)?\s*(?:;|$))/m.test(body)
				const hasBorderV = /\bborder(?:-(?:top|bottom))?-width\s*:(?!\s*0(?:px|rpx)?\s*(?:;|$))/m.test(body)
				if (hasPadV || hasBorderV) {
					crossAxisMinSizeCount++
					fail(
						'CrossAxisMinSizeWithPadding',
						`${item.rel}:${ln}`,
						`横向容器 "${selector.replace(/\s+/g, ' ').slice(0, 60)}" 同时写了 min-height 与垂直内边距/边框（App 蒸汽模式高度会额外加上两侧 padding/border 严重膨胀）`,
						'固定单行高度改用 height 去掉 min-height；需随内容增高则去掉 min-height 只留 padding+line-height，或把留白移到子节点 margin',
					)
				}
			}
		}
	}
}

// 32. [NoCalcOrPctMaxWidthInAppStyle] 蒸汽技能红线：App 样式禁止未隔离的 calc() 与 max-width: 100%
let appCssBadCount = 0
if (ruleActive('NoCalcOrPctMaxWidthInAppStyle')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const st of item.styles) {
			const stacks = buildIfdefLineStacks(st.content)
			const lines = st.content.split('\n')
			for (let i = 0; i < lines.length; i++) {
				const rawLine = lines[i]
				if (/^\s*\/\//.test(rawLine) || /^\s*\/\*/.test(rawLine)) continue
				const stStack = stacks[i + 1] ?? []
				const webOnly = stStack.some(
					(tag) =>
						tag === 'ifdef:WEB' ||
						tag === 'ifndef:APP' ||
						tag === 'ifdef:MP-WEIXIN' ||
						tag === 'ifdef:WEB || MP-WEIXIN' ||
						tag === 'ifdef:MP-WEIXIN || WEB',
				)
				if (webOnly) continue
				if (/\bcalc\s*\(/.test(rawLine)) {
					appCssBadCount++
					fail(
						'NoCalcOrPctMaxWidthInAppStyle',
						`${item.rel}:${st.offset + i + 1}`,
						'App 蒸汽样式出现未隔离的 calc()，蒸汽引擎不支持 calc()',
						'改用 flex 布局或将 calc() 隔离在 /* #ifdef WEB */ 内',
					)
				}
				if (/\bmax-width\s*:\s*100%/.test(rawLine)) {
					appCssBadCount++
					fail(
						'NoCalcOrPctMaxWidthInAppStyle',
						`${item.rel}:${st.offset + i + 1}`,
						'App 蒸汽样式出现未隔离的 max-width: 100%（编译告警 property value 100% is not supported for max-width）',
						'用 flex-shrink: 1 / flex: 1 收缩限宽，或将 max-width: 100% 隔离在 /* #ifndef APP */ 内',
					)
				}
			}
		}
	}
}

// 33. [VForSingleLetterWithChild] 蒸汽技能红线：v-for 循环体含自定义组件时禁止使用单字母循环变量（小程序静态提升变量冲突）
let singleLetterVForCount = 0
if (ruleActive('VForSingleLetterWithChild')) {
	const checkFiles = [...uvueFiles]
	const pagesDir = path.join(ROOT, 'pages')
	if (fs.existsSync(pagesDir)) {
		walk(pagesDir, ['.uvue'], checkFiles)
	}
	function subtreeHasCustomChild(node) {
		let found = false
		walkTemplateAst(node, (sub) => {
			if (sub !== node && sub.type === 1 && (sub.tag.startsWith('ms-') || sub.tag === 'loading')) {
				found = true
			}
		})
		return found
	}
	for (const f of checkFiles) {
		const raw = fs.readFileSync(f, 'utf8')
		const rel = normalizePosix(path.relative(ROOT, f))
		const sfc = parseUvueSfc(raw, rel)
		if (!sfc.descriptor.template?.ast) continue
		walkTemplateAst(sfc.descriptor.template.ast, (node) => {
			if (node.type !== 1) return
			const vfor = (node.props ?? []).find((p) => p.type === 7 && p.name === 'for')
			if (!vfor) return
			const exp = vfor.exp?.content ?? ''
			const m = exp.match(/^\s*(?:\(\s*)?([a-zA-Z])\s*(?:,|\s+in\b)/)
			if (m && subtreeHasCustomChild(node)) {
				singleLetterVForCount++
				fail(
					'VForSingleLetterWithChild',
					`${rel}:${vfor.loc?.start.line ?? 1}`,
					`v-for 使用了单字母循环变量 "${m[1]}" 且内部包含子组件（小程序编译静态属性提升变量 a/b/c... 同名将引发运行时异常）`,
					`将单字母循环变量 "${m[1]}" 改为语义名称（如 item / row / idxItem）`,
				)
			}
		})
	}
}

// 34. [PageScrollNeedsDisableScroll] 蒸汽模式页面自带原生 scroll-view：凡模板使用整页/满高 <scroll-view> 的页面，pages.json 必须配 disableScroll: true
let missingDisableScrollCount = 0
if (ruleActive('PageScrollNeedsDisableScroll')) {
	const pagesJsonPath = path.join(ROOT, 'pages.json')
	if (fs.existsSync(pagesJsonPath)) {
		try {
			const pj = JSON.parse(fs.readFileSync(pagesJsonPath, 'utf8'))
			const globalDisable = pj.globalStyle?.disableScroll === true
			const allPages = []
			for (const p of pj.pages ?? []) allPages.push({ route: p.path, style: p.style ?? {} })
			for (const sp of pj.subPackages ?? []) {
				for (const p of sp.pages ?? []) allPages.push({ route: `${sp.root}/${p.path}`, style: p.style ?? {} })
			}
			for (const pg of allPages) {
				const uvuePath = path.join(ROOT, `${pg.route}.uvue`)
				if (!fs.existsSync(uvuePath)) continue
				const raw = fs.readFileSync(uvuePath, 'utf8')
				const hasPageScroll =
					/<template>\s*<scroll-view\b/.test(raw) ||
					/<ms-page\b/.test(raw) ||
					/<scroll-view[^>]*class="[^"]*\b(wb-scroll|demo-scroll|demo-page|home-scroll)\b/.test(raw)
				const disabled = pg.style.disableScroll === true || (pg.style.disableScroll !== false && globalDisable)
				if (hasPageScroll && !disabled) {
					missingDisableScrollCount++
					fail(
						'PageScrollNeedsDisableScroll',
						`pages.json (${pg.route})`,
						`页面模板自带整页 <scroll-view>，但 pages.json 未设 "disableScroll": true（App 蒸汽会额外套一层页面级 scroll-view 导致网页式上下拖拽与双重滚动）`,
						`在 pages.json 对应路由的 style 中补充 "disableScroll": true`,
					)
				}
			}
		} catch (_e) {
			/* ignore malformed fixture */
		}
	}
}

// 35. [NonModalToastNoDialogPage] 非阻断全局 Toast（mask !== true）在 App 端禁止打开全屏拦截触摸的 openDialogPage
let blockingToastDialogCount = 0
if (ruleActive('NonModalToastNoDialogPage')) {
	const fbPath = path.join(ROOT, 'uni_modules/ms-ui/common/feedback.ts')
	if (fs.existsSync(fbPath)) {
		const raw = fs.readFileSync(fbPath, 'utf8')
		const fnIdx = raw.indexOf('export function msToast(')
		if (fnIdx >= 0) {
			const fnBody = raw.slice(fnIdx, fnIdx + 1800)
			const callsOpenDialog = fnBody.includes('openDialogWithFallback')
			const guardsAppNonMask =
				/APP/.test(fnBody) && /(?:opts\.mask\s*==\s*true|!isBlocking|blockingMask|mask\s*!=\s*true)/.test(fnBody)
			if (callsOpenDialog && !guardsAppNonMask) {
				blockingToastDialogCount++
				fail(
					'NonModalToastNoDialogPage',
					`uni_modules/ms-ui/common/feedback.ts:${lineNumberAt(raw, fnIdx)}`,
					'msToast() 在 App 端无条件走 uni.openDialogPage 全屏弹窗页，导致「订单号已复制」等轻提示未消失前锁死整屏无法点击其他按钮',
					'在 #ifdef APP 下仅当 opts.mask == true 时才走 openDialogPage；非阻断轻提示必须走同页宿主或原生 uni.showToast({ mask: false })',
				)
			}
		}
	}
}

// 36. [NoDecorativeSvg] 除 ms-svg 组件自身与演示页外，禁止在 uni_modules/ 与 pages/ 使用装饰性 .svg 或 data:image/svg
let decorativeSvgCount = 0
if (ruleActive('NoDecorativeSvg')) {
	const scanTargets = [...uvueFiles]
	const pagesDir = path.join(ROOT, 'pages')
	if (fs.existsSync(pagesDir)) {
		walk(pagesDir, ['.uvue', '.ts'], scanTargets)
	}
	for (const f of scanTargets) {
		const rel = normalizePosix(path.relative(ROOT, f))
		if (rel.startsWith('uni_modules/ms-svg/') || rel === 'pages/demo/media/svg.uvue') continue
		const raw = fs.readFileSync(f, 'utf8')
		const m = raw.match(/(?:data:image\/svg\+xml|\/static\/[^\s"'`]+\.svg\b)/)
		if (m) {
			decorativeSvgCount++
			fail(
				'NoDecorativeSvg',
				`${rel}:${lineNumberAt(raw, m.index)}`,
				`业务/组件源码引用了装饰性 SVG 资源 "${m[0]}"（跨端渲染一致性差且与统一视觉风格割裂）`,
				'改用 Nano Banana 生成的统一 2D 扁平双色透明 PNG 插画或 ms-icon 图标字体',
			)
		}
	}
}

// 37. [PageScrollViewExplicitBounces] 非下拉刷新的页面级 <scroll-view> 必须显式绑定 :bounces="false"（或动态表达式），杜绝 HarmonyOS/iOS 橡皮筋顶白回弹
let missingBouncesCount = 0
if (ruleActive('PageScrollViewExplicitBounces')) {
	const pagesDir = path.join(ROOT, 'pages')
	const pageFiles = []
	if (fs.existsSync(pagesDir)) {
		walk(pagesDir, ['.uvue'], pageFiles)
	}
	for (const f of pageFiles) {
		const raw = fs.readFileSync(f, 'utf8')
		const rel = normalizePosix(path.relative(ROOT, f))
		const sfc = parseUvueSfc(raw, rel)
		if (!sfc.descriptor.template?.ast) continue
		walkTemplateAst(sfc.descriptor.template.ast, (node) => {
			if (node.type !== 1 || node.tag !== 'scroll-view') return
			const props = node.props ?? []
			const refresherProp = props.find(
				(p) =>
					(p.type === 6 && p.name === 'refresher-enabled') ||
					(p.type === 7 && p.name === 'bind' && p.arg?.content === 'refresher-enabled'),
			)
			const refresherExplicitlyFalse =
				refresherProp &&
				refresherProp.type === 7 &&
				(refresherProp.exp?.content ?? '').trim() === 'false'
			const hasActiveRefresher = Boolean(refresherProp) && !refresherExplicitlyFalse
			if (hasActiveRefresher) return

			const bouncesProp = props.find(
				(p) => (p.type === 6 && p.name === 'bounces') || (p.type === 7 && p.name === 'bind' && p.arg?.content === 'bounces'),
			)
			let bouncesOk = false
			if (bouncesProp) {
				if (bouncesProp.type === 6) {
					// 静态属性 bounces="false" 才放行，裸写 bounces / bounces="true" 拦截
					bouncesOk = (bouncesProp.value?.content ?? '').trim() === 'false'
				} else if (bouncesProp.type === 7) {
					const expr = (bouncesProp.exp?.content ?? '').trim()
					bouncesOk = expr.length > 0 && expr !== 'true'
				}
			}
			if (!bouncesOk) {
				missingBouncesCount++
				fail(
					'PageScrollViewExplicitBounces',
					`${rel}:${node.loc?.start.line ?? 1}`,
					'非下拉刷新页面 <scroll-view> 未显式关闭 :bounces="false"（裸写 bounces / :bounces="true" 或缺省在 App 蒸汽端会触发 20%–35% 顶白橡皮筋回弹）',
					'在 <scroll-view> 标签上补充 :bounces="false"（若需下拉刷新请启用 :refresher-enabled="true"）',
				)
			}
		})
	}
}

// 38. [FormControlDoubleDisabledFade] 接入 useMsFormField 且整控样式/内联逻辑含 0.45 禁用透明度的控件（含配对 *-panel.uvue）必须以 formItemDisabled 守卫，防 0.45×0.45 二次淡化
let doubleDisabledFadeCount = 0
if (ruleActive('FormControlDoubleDisabledFade')) {
	const itemLevelOnlyRe = /__(?:option|option-row|row|item|action-wrap|nav|check|day|cell|step|tab|chip|dot)--(?:disabled|off)\b/
	const formDirSet = new Set()
	for (const f of uvueFiles) {
		if (fs.readFileSync(f, 'utf8').includes('useMsFormField')) {
			formDirSet.add(path.dirname(f))
		}
	}
	for (const f of uvueFiles) {
		const raw = fs.readFileSync(f, 'utf8')
		const rel = normalizePosix(path.relative(ROOT, f))
		const isFormMain = raw.includes('useMsFormField')
		const isFormPanel = !isFormMain && /-panel\.uvue$/.test(rel) && formDirSet.has(path.dirname(f))
		if (!isFormMain && !isFormPanel) continue
		const sfc = parseUvueSfc(raw, rel)
		const scriptContent = sfc.descriptor.scriptSetup?.content ?? sfc.descriptor.script?.content ?? ''
		const styleContent = (sfc.descriptor.styles ?? [])
			.map((s) => stripCssCommentsPreserveLines(s.content))
			.join('\n')
		const ruleRe = /([^{}]+)\{([^{}]*)\}/g
		let m
		let hasControlDisabledOpacity = false
		while ((m = ruleRe.exec(styleContent))) {
			const sel = m[1].trim()
			const body = m[2]
			if (!/opacity\s*:\s*(?:\$ms-opacity-disabled|0\.45\b)/.test(body)) continue
			if (itemLevelOnlyRe.test(sel)) continue
			hasControlDisabledOpacity = true
			break
		}
		const hasInlineDisabledOpacity =
			/setProperty\s*\(\s*['"]opacity['"]\s*,[^)]*(?:0\.45|restOpacity)/.test(scriptContent) ||
			/function\s+restOpacity\b[\s\S]{0,160}['"]0\.45['"]/.test(scriptContent)
		if (hasInlineDisabledOpacity) {
			const restFnMatch = scriptContent.match(/function\s+restOpacity\b[\s\S]{0,180}\}/)
			const restGuarded = restFnMatch ? restFnMatch[0].includes('formItemDisabled') : scriptContent.includes('formItemDisabled')
			if (!restGuarded) {
				doubleDisabledFadeCount++
				fail(
					'FormControlDoubleDisabledFade',
					`${rel}:1`,
					'组件脚本直接写入内联禁用透明度（opacity: 0.45），但未以 formItemDisabled 守卫（会覆盖 CSS 类守卫导致禁用 <ms-form-item> 内叠加为 0.45×0.45=0.20）',
					'在 restOpacity()/setProperty(\'opacity\', ...) 中守卫 !formField.formItemDisabled.value（参考 ms-sign-board.uvue）',
				)
				continue
			}
		}
		if (hasControlDisabledOpacity && !raw.includes('formItemDisabled')) {
			doubleDisabledFadeCount++
			fail(
				'FormControlDoubleDisabledFade',
				`${rel}:1`,
				'组件（或其内联子面板）接入表单域且样式含禁用透明度（$ms-opacity-disabled），但未消费 formItemDisabled 守卫（置于禁用 <ms-form-item> 内会叠加为 0.45×0.45=0.20 幽灵文字）',
				'将禁用透明类名拆分并守卫为 effectiveDisabled && !formField.formItemDisabled.value（子面板通过 formItemDisabled prop 透传）',
			)
		}
	}
}

// ============================================================================
// 39. [OffThemeChangeNumericId] 禁止向 offOsThemeChange / offAppThemeChange / offHostThemeChange 传入函数而非数值 ID
// ============================================================================
let offThemeWrongArgCount = 0
if (ruleActive('OffThemeChangeNumericId')) {
	const themeOffApis = new Set(['offOsThemeChange', 'offAppThemeChange', 'offHostThemeChange'])
	const tsAndUvueFiles = [...uvueFiles, ...walk(path.join(ROOT, 'uni_modules'), ['.ts'])]
	for (const f of tsAndUvueFiles) {
		const raw = fs.readFileSync(f, 'utf8')
		if (!/off(?:Os|App|Host)ThemeChange/.test(raw)) continue
		const rel = normalizePosix(path.relative(ROOT, f))
		let scriptCode = raw
		let lineOffset = 0
		if (f.endsWith('.uvue')) {
			const sfc = parseUvueSfc(raw, rel)
			const blk = sfc.descriptor.scriptSetup ?? sfc.descriptor.script
			if (!blk) continue
			scriptCode = blk.content
			lineOffset = (blk.loc?.start?.line ?? 1) - 1
		}
		const ast = parseTsAst(scriptCode, rel)
		if (!ast) continue
		// Collect identifiers known to hold functions (callbacks) vs numbers
		const fnIdents = new Set()
		walkBabelAst(ast, (node) => {
			if (node.type === 'FunctionDeclaration' && node.id?.name) fnIdents.add(node.id.name)
			if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier') {
				const init = node.init
				const typeAnn = node.id.typeAnnotation?.typeAnnotation
				if (init && (init.type === 'ArrowFunctionExpression' || init.type === 'FunctionExpression')) {
					fnIdents.add(node.id.name)
				}
				if (typeAnn && scriptCode.slice(typeAnn.start, typeAnn.end).includes('=>')) {
					fnIdents.add(node.id.name)
				}
			}
			if (
				node.type === 'AssignmentExpression' &&
				node.left?.type === 'Identifier' &&
				(node.right?.type === 'ArrowFunctionExpression' || node.right?.type === 'FunctionExpression')
			) {
				fnIdents.add(node.left.name)
			}
		})
		walkBabelAst(ast, (node) => {
			if (node.type !== 'CallExpression') return
			const callee = node.callee
			const propName =
				callee?.type === 'MemberExpression' && !callee.computed && callee.property?.type === 'Identifier'
					? callee.property.name
					: ''
			if (!themeOffApis.has(propName)) return
			const arg0 = node.arguments?.[0]
			if (!arg0) return
			const badArg =
				arg0.type === 'ArrowFunctionExpression' ||
				arg0.type === 'FunctionExpression' ||
				(arg0.type === 'Identifier' && fnIdents.has(arg0.name))
			if (badArg) {
				offThemeWrongArgCount++
				const line = lineOffset + (node.loc?.start?.line ?? 1)
				fail(
					'OffThemeChangeNumericId',
					`${rel}:${line}`,
					`调用 uni.${propName}() 传入了函数回调而非 on*ThemeChange 返回的数值 listenerId，在 Android 蒸汽真机将抛出 java.lang.ClassCastException: UTSCallback cannot be cast to Number`,
					`保存 const id = uni.on*ThemeChange(cb) 返回的 number ID，注销时仅传 number 类型的 id（参见 docs/api/theme-change.md）`,
				)
			}
		})
	}
}

// ============================================================================
// 40. [MotionStaticCascadeOrder] 禁止 --static / --no-motion / --reduced-motion 后被同前缀非零动效规则覆盖
// ============================================================================
let motionCascadeBadCount = 0
if (ruleActive('MotionStaticCascadeOrder')) {
	const staticModRe = /^(\.[a-z0-9_-]+?)--(static|no-motion|reduced-motion|still)$/
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const st of item.styles) {
			const clean = stripCssCommentsPreserveLines(st.content, false)
			const rules = []
			const ruleRe = /([^{}@;]+)\{([^{}]*)\}/g
			let m
			while ((m = ruleRe.exec(clean))) {
				const rawSel = m[1].trim()
				const body = m[2]
				const ln = st.offset + lineNumberAt(clean, m.index)
				for (const part of rawSel.split(',')) {
					const sel = part.trim()
					if (sel.startsWith('.')) rules.push({ sel, body, ln })
				}
			}
			for (let i = 0; i < rules.length; i++) {
				const r = rules[i]
				const sm = r.sel.match(staticModRe)
				if (!sm) continue
				const setsZeroMotion =
					/transition-duration\s*:\s*0(?:m?s)?\b/.test(r.body) ||
					/transition\s*:\s*none\b/.test(r.body) ||
					/animation\s*:\s*none\b/.test(r.body)
				if (!setsZeroMotion) continue
				const basePrefix = sm[1]
				for (let j = i + 1; j < rules.length; j++) {
					const later = rules[j]
					if (later.sel !== basePrefix && !later.sel.startsWith(basePrefix + '--')) continue
					if (staticModRe.test(later.sel)) continue
					const decls = later.body.split(';')
					let hasNonZeroDur = false
					for (const d of decls) {
						const col = d.indexOf(':')
						if (col < 0) continue
						const prop = d.slice(0, col).trim().toLowerCase()
						const val = d.slice(col + 1).trim().toLowerCase()
						if (prop === 'transition-duration' && !/^0(?:m?s)?$/.test(val)) {
							hasNonZeroDur = true
							break
						}
						if (prop === 'transition' && val !== 'none') {
							hasNonZeroDur = true
							break
						}
						if (
							(prop === 'animation' || prop === 'animation-duration' || prop === 'animation-name') &&
							val !== 'none' &&
							!/^0(?:m?s)?$/.test(val)
						) {
							hasNonZeroDur = true
							break
						}
					}
					if (hasNonZeroDur) {
						motionCascadeBadCount++
						fail(
							'MotionStaticCascadeOrder',
							`${item.rel}:${r.ln}`,
							`静止修饰类 "${r.sel}" 声明在同前缀动效类 "${later.sel}"（第 ${later.ln} 行）之前，同权重 CSS 层叠会覆盖 0ms/none 降级`,
							`将 "${r.sel}" 移至所有 "${basePrefix}--*" 动效样式规则之后，保证降级修饰类始终胜出`,
						)
						break
					}
				}
			}
		}
	}
}

// 辅助：判断 ifdef 条件栈在 MP-WEIXIN 上是否可达
function isMpWeixinReachable(stack) {
	if (!stack || stack.length === 0) return true
	for (const frame of stack) {
		const [kind, expr] = frame.split(':')
		const tokens = expr
			.split(/\|\||&&/)
			.map((s) => s.trim())
			.filter(Boolean)
		const mentionsMp = tokens.some((t) => t === 'MP' || t === 'MP-WEIXIN')
		if (kind === 'ifdef' && !mentionsMp) return false
		if (kind === 'ifndef' && mentionsMp) return false
	}
	return true
}

function isInsideExplicitMpWeixin(stack) {
	if (!stack || stack.length === 0) return false
	return stack.some((frame) => {
		if (!frame.startsWith('ifdef:')) return false
		const tokens = frame
			.slice('ifdef:'.length)
			.split(/\|\|/)
			.map((s) => s.trim())
		return tokens.some((t) => t === 'MP-WEIXIN' || t === 'MP')
	})
}

// ============================================================================
// 41. [MpEventMethodGuard] MP-WEIXIN 可达路径调用 preventDefault/stopPropagation 必须带 typeof 守卫
// ============================================================================
let mpEventGuardCount = 0
if (ruleActive('MpEventMethodGuard')) {
	const guardedMethods = new Set(['preventDefault', 'stopPropagation'])
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			if (!sc.code.includes('preventDefault') && !sc.code.includes('stopPropagation')) continue
			const stacks = buildIfdefLineStacks(sc.code)
			const lines = sc.code.split('\n')
			walkBabelAst(sc.ast, (node) => {
				if (node.type !== 'CallExpression' || node.optional) return
				const callee = node.callee
				if (callee?.type !== 'MemberExpression' || callee.computed || callee.optional) return
				const method = callee.property?.type === 'Identifier' ? callee.property.name : ''
				if (!guardedMethods.has(method)) return
				const relLine = node.loc?.start.line ?? 1
				const stack = stacks[relLine] ?? []
				if (!isMpWeixinReachable(stack)) return
				// 检查前 4 行上下文（含同行）是否存在 typeof ... == 'function' 守卫或 try 块包裹
				const ctxStart = Math.max(0, relLine - 5)
				const ctxSlice = lines.slice(ctxStart, relLine).join('\n')
				const hasTypeofGuard = new RegExp(`typeof\\s+[^;\\n]*\\.${method}\\s*==\\s*['"]function['"]`).test(ctxSlice)
				const hasOptionalCall = ctxSlice.includes(`.${method}?.(`)
				if (!hasTypeofGuard && !hasOptionalCall) {
					mpEventGuardCount++
					fail(
						'MpEventMethodGuard',
						`${item.rel}:${relLine + sc.offset}`,
						`MP-WEIXIN 可达路径直接调用 .${method}() 未做函数存在性守卫（小程序事件对象缺少该方法将触发 TypeError）`,
						`改为 if (evt != null && typeof evt.${method} == 'function') { evt.${method}() }，或用 // #ifdef WEB 隔离`,
					)
				}
			})
		}
	}
}

// ============================================================================
// 42. [MpGlobalThisAccess] #ifdef MP-WEIXIN / MP 内禁止裸读 globalThis.wx / globalThis.__wxConfig
// ============================================================================
let mpGlobalThisCount = 0
if (ruleActive('MpGlobalThisAccess')) {
	const mpGlobals = new Set(['wx', '__wxConfig'])
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			if (!sc.code.includes('globalThis')) continue
			const stacks = buildIfdefLineStacks(sc.code)
			const lines = sc.code.split('\n')
			walkBabelAst(sc.ast, (node) => {
				if (node.type !== 'MemberExpression' || node.computed) return
				const propName = node.property?.type === 'Identifier' ? node.property.name : ''
				if (!mpGlobals.has(propName)) return
				let obj = node.object
				while (obj && (obj.type === 'TSAsExpression' || obj.type === 'ParenthesizedExpression')) {
					obj = obj.expression
				}
				if (obj?.type !== 'Identifier' || obj.name !== 'globalThis') return
				const relLine = node.loc?.start.line ?? 1
				const stack = stacks[relLine] ?? []
				if (!isInsideExplicitMpWeixin(stack)) return
				const ctxStart = Math.max(0, relLine - 4)
				const ctxEnd = Math.min(lines.length, relLine + 2)
				const ctxSlice = lines.slice(ctxStart, ctxEnd).join('\n')
				const hasTypeof = new RegExp(`typeof\\s+${propName}\\s*!=\\s*['"]undefined['"]`).test(ctxSlice)
				if (!hasTypeof) {
					mpGlobalThisCount++
					fail(
						'MpGlobalThisAccess',
						`${item.rel}:${relLine + sc.offset}`,
						`在 #ifdef MP-WEIXIN 内直接读取 globalThis.${propName}（小程序沙箱下 ${propName} 为模块作用域变量，globalThis.${propName} 常为 undefined）`,
						`改为 typeof ${propName} != 'undefined' && ${propName} != null ? (${propName} as any) : (globalThis as any).${propName}`,
					)
				}
			})
		}
	}
}

// ============================================================================
// 43. [MpUsingComponentsSync] 跨目录非 easycom .uvue 导入须登记在 pages.json globalStyle.mp-weixin.usingComponents
// ============================================================================
let mpUsingMissingCount = 0
if (ruleActive('MpUsingComponentsSync')) {
	const pagesJsonPath = path.join(ROOT, 'pages.json')
	if (fs.existsSync(pagesJsonPath)) {
		let pagesObj = null
		try {
			pagesObj = JSON.parse(fs.readFileSync(pagesJsonPath, 'utf8'))
		} catch {}
		const globalUsing = pagesObj?.globalStyle?.['mp-weixin']?.usingComponents ?? {}
		const registeredPaths = new Set(
			Object.values(globalUsing).map((v) => normalizePosix(String(v).replace(/^\//, '').replace(/\.uvue$/, ''))),
		)
		const scanFiles = [...uvueFiles]
		const pagesDir = path.join(ROOT, 'pages')
		if (fs.existsSync(pagesDir)) walk(pagesDir, ['.uvue'], scanFiles)
		for (const f of scanFiles) {
			const raw = fs.readFileSync(f, 'utf8')
			if (!raw.includes('.uvue')) continue
			const rel = normalizePosix(path.relative(ROOT, f))
			const sfc = parseUvueSfc(raw, rel)
			const blk = sfc.descriptor.scriptSetup ?? sfc.descriptor.script
			if (!blk) continue
			const ast = parseTsAst(blk.content)
			if (!ast) continue
			const importerNorm = rel.replace(/\.uvue$/, '')
			const importerInGlobal = registeredPaths.has(importerNorm)
			const lineOffset = (blk.loc?.start.line ?? 1) - 1
			walkBabelAst(ast, (node) => {
				if (node.type !== 'ImportDeclaration') return
				const src = node.source?.value
				if (typeof src !== 'string' || !src.endsWith('.uvue')) return
				const targetAbs = src.startsWith('@/') ? path.join(ROOT, src.slice(2)) : path.resolve(path.dirname(f), src)
				const targetRel = normalizePosix(path.relative(ROOT, targetAbs))
				const targetNorm = targetRel.replace(/\.uvue$/, '')
				const sameDir = path.dirname(targetAbs) === path.dirname(f)
				const targetBase = path.basename(targetNorm)
				const parentDirName = path.basename(path.dirname(targetAbs))
				const isEasycom = targetBase.startsWith('ms-') && targetBase === parentDirName
				if (isEasycom) return
				if ((!sameDir || importerInGlobal) && !registeredPaths.has(targetNorm)) {
					mpUsingMissingCount++
					fail(
						'MpUsingComponentsSync',
						`${rel}:${lineOffset + (node.loc?.start.line ?? 1)}`,
						`静态导入非 easycom 子组件 "${targetRel}" 未在 pages.json globalStyle["mp-weixin"].usingComponents 登记（MP-Weixin 生产构建将丢弃该组件）`,
						`在 pages.json 的 globalStyle["mp-weixin"].usingComponents 中补充 "/${targetNorm}" 映射`,
					)
				}
			})
		}
	}
}

// ============================================================================
// 44. [TimerMapKeyParity] Map 多键后缀定时器必须被单键 clear 函数配对删除
// ============================================================================
let timerMapParityCount = 0
if (ruleActive('TimerMapKeyParity')) {
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			if (!sc.code.includes('new Map')) continue
			// 找出所有 Map 变量名
			const mapVars = new Set()
			walkBabelAst(sc.ast, (node) => {
				if (
					node.type === 'VariableDeclarator' &&
					node.id?.type === 'Identifier' &&
					node.init?.type === 'NewExpression' &&
					node.init.callee?.type === 'Identifier' &&
					node.init.callee.name === 'Map'
				) {
					mapVars.add(node.id.name)
				}
			})
			if (mapVars.size === 0) continue
			// 收集每个 Map 上 .set(x + '-suffix', ...) 的后缀集合与全文件 .delete(x + '-suffix') 集合
			const suffixedSets = new Map() // mapVar -> Map<suffix, line>
			const suffixedDeletes = new Map() // mapVar -> Set<suffix>
			const hasPlainDelete = new Set()
			walkBabelAst(sc.ast, (node) => {
				if (node.type !== 'CallExpression' || node.callee?.type !== 'MemberExpression') return
				const objName = node.callee.object?.type === 'Identifier' ? node.callee.object.name : ''
				const method = node.callee.property?.type === 'Identifier' ? node.callee.property.name : ''
				if (!mapVars.has(objName)) return
				const arg0 = node.arguments?.[0]
				if (!arg0) return
				let suffix = null
				if (arg0.type === 'BinaryExpression' && arg0.operator === '+' && arg0.right?.type === 'StringLiteral') {
					suffix = arg0.right.value
				}
				if (method === 'set' && suffix) {
					if (!suffixedSets.has(objName)) suffixedSets.set(objName, new Map())
					if (!suffixedSets.get(objName).has(suffix)) {
						suffixedSets.get(objName).set(suffix, (node.loc?.start.line ?? 1) + sc.offset)
					}
				} else if (method === 'delete') {
					if (suffix) {
						if (!suffixedDeletes.has(objName)) suffixedDeletes.set(objName, new Set())
						suffixedDeletes.get(objName).add(suffix)
					} else {
						hasPlainDelete.add(objName)
					}
				}
			})
			for (const [mVar, suffixMap] of suffixedSets.entries()) {
				if (!hasPlainDelete.has(mVar)) continue
				const delSet = suffixedDeletes.get(mVar) ?? new Set()
				for (const [suf, ln] of suffixMap.entries()) {
					if (!delSet.has(suf)) {
						timerMapParityCount++
						fail(
							'TimerMapKeyParity',
							`${item.rel}:${ln}`,
							`定时器容器 ${mVar}.set(key + "${suf}", ...) 使用了后缀键，但单键清理路径未配对 ${mVar}.delete(key + "${suf}")`,
							`在对应的单键 clear 函数中同时 clearTimeout 并 delete(key + "${suf}")`,
						)
					}
				}
			}
		}
	}
}

// ============================================================================
// 45. [AnimateFastPathCancel] 含 el.animate() 的函数在 reducedMotion / dur<=0 早退前须先取消既有动画句柄
// ============================================================================
let animateFastPathCount = 0
if (ruleActive('AnimateFastPathCancel')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			if (!sc.code.includes('.animate(')) continue
			walkBabelAst(sc.ast, (node) => {
				if (node.type !== 'FunctionDeclaration' && node.type !== 'ArrowFunctionExpression' && node.type !== 'FunctionExpression') {
					return
				}
				if (!node.body || node.body.type !== 'BlockStatement') return
				const bodySlice = sc.code.slice(node.body.start, node.body.end)
				if (!bodySlice.includes('.animate(')) return
				if (!bodySlice.includes('reducedMotion') && !/\bdur(?:Ms|ation)?\s*<=\s*0\b/.test(bodySlice)) return
				// 检查函数顶层语句序列：在遇到第一个 clear*/cancel* 调用或 .cancel() 之前，是否有 reducedMotion / durMs<=0 早退
				const stmts = node.body.body ?? []
				let sawCancelOrClear = false
				for (const st of stmts) {
					const stCode = sc.code.slice(st.start, st.end)
					if (st.type === 'IfStatement') {
						const testCode = sc.code.slice(st.test.start, st.test.end)
						const consCode = sc.code.slice(st.consequent.start, st.consequent.end)
						const isFastPath =
							(testCode.includes('reducedMotion') || /\bdur(?:Ms|ation)?\s*<=\s*0\b/.test(testCode)) &&
							/\breturn\b/.test(consCode)
						if (isFastPath && !sawCancelOrClear) {
							const cancelsInside = /\b(?:clear[A-Z]\w*|cancel[A-Z]\w*|stop[A-Z]\w*)\s*\(|\.\s*cancel\s*\(/.test(consCode)
							if (!cancelsInside) {
								animateFastPathCount++
								fail(
									'AnimateFastPathCancel',
									`${item.rel}:${(st.loc?.start.line ?? 1) + sc.offset}`,
									'动画函数在 reducedMotion / durMs<=0 早退分支未先取消可能仍在运行的既有 UniAnimation / 定时器句柄',
									'在早退分支前（或分支内）先调用对应的 clear*/cancel*/stop* 清理函数再 return',
								)
							}
						}
					}
					if (/\b(?:clear[A-Z]\w*|cancel[A-Z]\w*|stop[A-Z]\w*)\s*\(|\.\s*cancel\s*\(/.test(stCode)) {
						sawCancelOrClear = true
					}
				}
			})
		}
	}
}

// ============================================================================
// 46. [NoMpGlobalNextTick] 禁止 #ifdef MP-WEIXIN / MP 内直接调用全局 nextTick()
// ============================================================================
let mpNextTickCount = 0
if (ruleActive('NoMpGlobalNextTick')) {
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		if (item.rel === 'uni_modules/ms-ui/common/next-tick.ts') continue
		for (const sc of item.scripts) {
			if (!sc.code.includes('nextTick')) continue
			const stacks = buildIfdefLineStacks(sc.code)
			walkBabelAst(sc.ast, (node) => {
				if (node.type !== 'CallExpression' || node.callee?.type !== 'Identifier' || node.callee.name !== 'nextTick') {
					return
				}
				const relLine = node.loc?.start.line ?? 1
				const stack = stacks[relLine] ?? []
				if (isInsideExplicitMpWeixin(stack)) {
					mpNextTickCount++
					fail(
						'NoMpGlobalNextTick',
						`${item.rel}:${relLine + sc.offset}`,
						'在 #ifdef MP-WEIXIN 块内直接调用了全局 nextTick()（MP-Weixin 存在 pendingMPInstances 全局队列死锁风险）',
						"改用 import { msNextTick } from '../../common/next-tick' 并调用 msNextTick(() => ...)",
					)
				}
			})
		}
	}
}

// ============================================================================
// 47. [FlattenDynamicStyle] Vue Template AST 禁止 flatten 与动态 :style 共存
// ============================================================================
let flattenDynStyleCount = 0
if (ruleActive('FlattenDynamicStyle')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1 || !Array.isArray(node.props)) return
			const hasFlatten = node.props.some((p) => p.type === 6 && p.name === 'flatten')
			if (!hasFlatten) return
			const hasDynStyle = node.props.some(
				(p) => p.type === 7 && p.name === 'bind' && p.arg?.content === 'style',
			)
			if (hasDynStyle) {
				flattenDynStyleCount++
				fail(
					'FlattenDynamicStyle',
					`${item.rel}:${node.loc?.start.line ?? 1}`,
					`<${node.tag}> 同时包含 flatten 与动态 :style（原生蒸汽端拍平节点易跳过样式重绘）`,
					`移除该 <${node.tag}> 上的 flatten 属性`,
				)
			}
		})
	}
}

// ============================================================================
// 48. [NoReflowTransition] 禁止 transition(-property) 动画触发布局重排的几何属性
// ============================================================================
let reflowTransCount = 0
if (ruleActive('NoReflowTransition')) {
	const reflowProps = new Set([
		'width',
		'height',
		'min-width',
		'max-width',
		'min-height',
		'max-height',
		'top',
		'left',
		'right',
		'bottom',
		'margin',
		'margin-top',
		'margin-bottom',
		'margin-left',
		'margin-right',
		'padding',
		'padding-top',
		'padding-bottom',
		'padding-left',
		'padding-right',
		'font-size',
	])
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		for (const st of item.styles) {
			const clean = stripCssCommentsPreserveLines(st.content, false)
			const declRe = /(?:^|[;{\s])(transition(?:-property)?)\s*:\s*([^;{}]+)/g
			let m
			while ((m = declRe.exec(clean))) {
				const prop = m[1]
				const val = m[2].trim()
				if (val === 'none') continue
				const parts = val.split(',')
				for (const p of parts) {
					const firstTok = p.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
					if (reflowProps.has(firstTok)) {
						reflowTransCount++
						fail(
							'NoReflowTransition',
							`${item.rel}:${st.offset + lineNumberAt(clean, m.index)}`,
							`${prop} 对几何布局属性 "${firstTok}" 做过渡会触发主线程重排与丢帧`,
							'改为 GPU 合成属性（transform / opacity）或颜色类过渡，移除布局属性 transition',
						)
						break
					}
				}
			}
		}
	}
}

// ============================================================================
// 49. [DynamicStyleNullable] 禁止动态 :style 传入或返回 undefined / null
// ============================================================================
let styleNullableCount = 0
if (ruleActive('DynamicStyleNullable')) {
	const exprMayBeNullable = (node) => {
		if (!node || typeof node !== 'object') return false
		if (node.type === 'ParenthesizedExpression' || node.type === 'TSAsExpression' || node.type === 'TSTypeAssertion') {
			return exprMayBeNullable(node.expression)
		}
		if (node.type === 'TSNonNullExpression') return false
		if (node.type === 'NullLiteral') return true
		if (node.type === 'Identifier' && node.name === 'undefined') return true
		if (node.type === 'UnaryExpression' && node.operator === 'void') return true
		if (node.type === 'ConditionalExpression') {
			return exprMayBeNullable(node.consequent) || exprMayBeNullable(node.alternate)
		}
		if (node.type === 'LogicalExpression') {
			return exprMayBeNullable(node.right)
		}
		return false
	}

	const typeAnnHasNullable = (t) => {
		if (!t || typeof t !== 'object') return false
		if (t.type === 'TSTypeAnnotation') return typeAnnHasNullable(t.typeAnnotation)
		if (t.type === 'TSParenthesizedType') return typeAnnHasNullable(t.typeAnnotation)
		if (t.type === 'TSUndefinedKeyword' || t.type === 'TSNullKeyword') return true
		if (t.type === 'TSUnionType' && Array.isArray(t.types)) {
			return t.types.some((sub) => typeAnnHasNullable(sub))
		}
		return false
	}

	const fnBodyReturnsNullable = (fnNode) => {
		if (!fnNode) return false
		if (fnNode.returnType && typeAnnHasNullable(fnNode.returnType)) return true
		if (!fnNode.body) return false
		if (fnNode.body.type !== 'BlockStatement') return exprMayBeNullable(fnNode.body)
		let found = false
		const visitStmt = (n) => {
			if (!n || typeof n !== 'object' || found) return
			if (
				n !== fnNode.body &&
				(n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression')
			) {
				return
			}
			if (n.type === 'ReturnStatement') {
				if (!n.argument || exprMayBeNullable(n.argument)) {
					found = true
				}
				return
			}
			for (const k of Object.keys(n)) {
				if (k === 'loc' || k === 'start' || k === 'end' || k === 'leadingComments' || k === 'trailingComments') continue
				const v = n[k]
				if (Array.isArray(v)) {
					for (const el of v) visitStmt(el)
				} else if (v && typeof v === 'object' && v.type) {
					visitStmt(v)
				}
			}
		}
		visitStmt(fnNode.body)
		return found
	}

	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		const nullableBinders = new Set()
		for (const sc of item.scripts) {
			for (const stmt of sc.ast?.program?.body ?? []) {
				if (stmt.type === 'FunctionDeclaration' && stmt.id?.name && fnBodyReturnsNullable(stmt)) {
					nullableBinders.add(stmt.id.name)
				} else if (stmt.type === 'VariableDeclaration') {
					for (const decl of stmt.declarations ?? []) {
						if (decl.id?.type !== 'Identifier' || !decl.init) continue
						const name = decl.id.name
						if (decl.init.type === 'ArrowFunctionExpression' || decl.init.type === 'FunctionExpression') {
							if (fnBodyReturnsNullable(decl.init)) nullableBinders.add(name)
						} else if (
							decl.init.type === 'CallExpression' &&
							decl.init.callee?.type === 'Identifier' &&
							decl.init.callee.name === 'computed' &&
							decl.init.arguments?.[0] &&
							(decl.init.arguments[0].type === 'ArrowFunctionExpression' ||
								decl.init.arguments[0].type === 'FunctionExpression')
						) {
							if (fnBodyReturnsNullable(decl.init.arguments[0])) nullableBinders.add(name)
						}
					}
				}
			}
		}
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1 || !Array.isArray(node.props)) return
			for (const p of node.props) {
				if (p.type !== 7 || p.name !== 'bind' || p.arg?.content !== 'style' || !p.exp?.content) continue
				const rawExpr = p.exp.content.trim()
				if (!rawExpr) continue
				let exprAst = null
				try {
					const parsed = parseTsAst(`(${rawExpr})`)
					exprAst = parsed?.program?.body?.[0]?.expression ?? null
				} catch {
					exprAst = null
				}
				if (!exprAst) continue
				const line = p.loc?.start.line ?? node.loc?.start.line ?? 1
				if (exprMayBeNullable(exprAst)) {
					styleNullableCount++
					fail(
						'DynamicStyleNullable',
						`${item.rel}:${line}`,
						`<${node.tag}> 的动态 :style="${rawExpr}" 可能产出 undefined 或 null（Android 16 蒸汽 5.39 引擎会直接抛 TypeError）`,
						'保证 :style 始终返回可枚举对象；持久节点切换状态时显式恢复旧样式键，仅在无需恢复旧样式键时使用 {}',
					)
				} else if (
					(exprAst.type === 'Identifier' && nullableBinders.has(exprAst.name)) ||
					(exprAst.type === 'CallExpression' &&
						exprAst.callee?.type === 'Identifier' &&
						nullableBinders.has(exprAst.callee.name))
				) {
					const sym = exprAst.type === 'Identifier' ? exprAst.name : exprAst.callee.name
					styleNullableCount++
					fail(
						'DynamicStyleNullable',
						`${item.rel}:${line}`,
						`<${node.tag}> 的 :style 绑定 "${sym}" 返回类型或分支含 undefined/null（Android 16 蒸汽 5.39 引擎会直接抛 TypeError）`,
						'保证 :style 始终返回可枚举对象；持久节点切换状态时显式恢复旧样式键，仅在无需恢复旧样式键时使用 {}',
					)
				}
			}
		})
	}
}

// ============================================================================
// 50. [TouchCancelPair] 绑定 @touchstart 与 @touchend 回调的手势元素必配 @touchcancel
// ============================================================================
let touchCancelMissingCount = 0
if (ruleActive('TouchCancelPair')) {
	for (const f of uvueFiles) {
		const item = parsedCache.get(f)
		if (!item.template?.ast) continue
		walkTemplateAst(item.template.ast, (node) => {
			if (node.type !== 1 || !Array.isArray(node.props)) return
			let hasStart = false
			let hasEnd = false
			let hasCancel = false
			for (const p of node.props) {
				if (p.type !== 7 || p.name !== 'on') continue
				const evt = p.arg?.content
				const hasHandler = typeof p.exp?.content === 'string' && p.exp.content.trim().length > 0
				if (evt === 'touchstart' && hasHandler) hasStart = true
				else if (evt === 'touchend' && hasHandler) hasEnd = true
				else if (evt === 'touchcancel') hasCancel = true
			}
			if (hasStart && hasEnd && !hasCancel) {
				touchCancelMissingCount++
				fail(
					'TouchCancelPair',
					`${item.rel}:${node.loc?.start.line ?? 1}`,
					`<${node.tag}> 绑定了 @touchstart 与 @touchend 手势回调但缺少 @touchcancel（来电/侧滑/通知栏打断时易卡死或误提交）`,
					'为该元素补齐 @touchcancel 处理函数以干净复位手势状态且不误提交结果',
				)
			}
		})
	}
}

// ============================================================================
// 51. [StatefulRegExpReuse] 带 g/y 标志的复用 RegExp 调用 .test() 前必须重置 lastIndex = 0
// ============================================================================
let statefulRegExpCount = 0
if (ruleActive('StatefulRegExpReuse')) {
	for (const f of msCodeFiles) {
		const item = parsedCache.get(f)
		for (const sc of item.scripts) {
			const statefulVars = new Map()
			const resetVars = new Set()
			const testCalls = []
			walkBabelAst(sc.ast, (node) => {
				if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier' && node.init) {
					const init = node.init
					if (init.type === 'RegExpLiteral' && /[gy]/.test(init.flags ?? '')) {
						statefulVars.set(node.id.name, sc.offset + (node.loc?.start.line ?? 1))
					} else if (
						init.type === 'NewExpression' &&
						init.callee?.type === 'Identifier' &&
						init.callee.name === 'RegExp' &&
						init.arguments?.[1]?.type === 'StringLiteral' &&
						/[gy]/.test(init.arguments[1].value)
					) {
						statefulVars.set(node.id.name, sc.offset + (node.loc?.start.line ?? 1))
					}
				} else if (
					node.type === 'AssignmentExpression' &&
					node.left?.type === 'MemberExpression' &&
					!node.left.computed &&
					node.left.object?.type === 'Identifier' &&
					node.left.property?.type === 'Identifier' &&
					node.left.property.name === 'lastIndex' &&
					node.right?.type === 'NumericLiteral' &&
					node.right.value === 0
				) {
					resetVars.add(node.left.object.name)
				} else if (
					node.type === 'CallExpression' &&
					node.callee?.type === 'MemberExpression' &&
					!node.callee.computed &&
					node.callee.object?.type === 'Identifier' &&
					node.callee.property?.type === 'Identifier' &&
					node.callee.property.name === 'test'
				) {
					testCalls.push({ name: node.callee.object.name, line: sc.offset + (node.loc?.start.line ?? 1) })
				}
			})
			for (const call of testCalls) {
				if (statefulVars.has(call.name) && !resetVars.has(call.name)) {
					statefulRegExpCount++
					fail(
						'StatefulRegExpReuse',
						`${item.rel}:${call.line}`,
						`带 g/y 标志的 RegExp "${call.name}" 调用 .test() 前未重置 lastIndex = 0（连续调用会因游标推进交替误判）`,
						`移除无意义的 g/y 标志，或在每次 ${call.name}.test(...) 前显式置 ${call.name}.lastIndex = 0`,
					)
				}
			}
		}
	}
}

const platformRules = [
	'NullablePropDereference',
	'NativeStyleKeyReset',
	'ComplexNativeSlotFallback',
	'FlattenContextRedline',
	'WebOnlyA11yWatcher',
	'IfdefSyntaxAndPlatformGuard',
]
const enabled = new Set(platformRules.filter(id => ruleActive(id)))
const platformCounts = Object.fromEntries([...enabled].map(id => [id, 0]))
// A deferral is one occurrence of one exact site, never an allowance per component.
// Consuming the signature means even a second identical occurrence fails.
function loadBaseline(name) {
	const file = path.join(ROOT, 'scripts/baselines', name)
	const entries = enabled.size && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
	return { name, entries, count: 0 }
}
const android = loadBaseline('systemic-android.json')
const harmony = loadBaseline('systemic-harmony.json')
const deferrable = new Set(['ComplexNativeSlotFallback', 'WebOnlyA11yWatcher', 'NativeStyleKeyReset', 'FlattenContextRedline'])
if (enabled.size) {
	for (const item of parsedCache.values()) {
		auditPlatforms(item, enabled, (id, rel, line, reason, fix, evidence, target) => {
			const digest = createHash('sha256').update(evidence).digest('hex').slice(0, 20)
			// Shared findings belong to Android. Never borrow a signature from the other target.
			const baseline = target === 'APP-HARMONY' ? harmony : android
			const signatures = deferrable.has(id) ? baseline.entries[id]?.[rel] : null
			const index = signatures?.indexOf(digest) ?? -1
			if (index >= 0) {
				signatures.splice(index, 1)
				baseline.count++
				if (baseline === harmony) console.log('DEFERRED APP-HARMONY', id, rel + ':' + line, reason)
				return
			}
			platformCounts[id]++
			fail(id, rel + ':' + line, reason + ' [' + digest + ']', fix)
		})
	}
	// Keep removals permanent. A fixed site must also leave its own baseline.
	for (const { name, entries } of [android, harmony]) {
		for (const [id, files] of Object.entries(entries)) {
			if (!enabled.has(id)) continue
			for (const [rel, unused] of Object.entries(files)) {
				if (unused.length) fail(id, rel, '存在已失效的基线指纹 ' + unused.join(', '), '从 ' + name + ' 移除已修复条目')
			}
		}
	}
}
console.log('platform checks', platformCounts, 'deferred', android.count, 'harmonyDeferred', harmony.count)
console.log(
	`systemic-audit(AST): privacyBypass=${privacyBypassCount}, zIndexUsers=${zIndexUsers}, configUsers=${configUsers}, rawHaptic=${rawHapticCount}, sizeNoCfg=${sizeNoCfgCount}, formField=${formFieldOk}/${requiredFormComponents.length}, flattenBad=${flattenBadCount}, undefScss=${undefinedScssCount}, transparentBgTrans=${transparentBgTransCount}, uncapturedAnimate=${uncapturedAnimateCount}, undefTplBind=${undefinedTemplateBindingCount}, dynKey=${dynamicVForKeyCount}, unsafeAnim=${unsafeAnimatorCount}, borderShift=${borderShiftCount}, realComp=${realCompanyLeakCount}, sceneCF=${sceneViolationCount}, cellArrow=${cellArrowSmallCount}, crossMin=${crossAxisMinSizeCount}, appCss=${appCssBadCount}, vforVar=${singleLetterVForCount}, disScroll=${missingDisableScrollCount}, blkToast=${blockingToastDialogCount}, decSvg=${decorativeSvgCount}, noBounces=${missingBouncesCount}, dblFade=${doubleDisabledFadeCount}, offThemeArg=${offThemeWrongArgCount}, motionCascade=${motionCascadeBadCount}, mpEvt=${mpEventGuardCount}, mpGlobal=${mpGlobalThisCount}, mpUsing=${mpUsingMissingCount}, timerParity=${timerMapParityCount}, animFast=${animateFastPathCount}, mpNextTick=${mpNextTickCount}, flatStyle=${flattenDynStyleCount}, reflowTrans=${reflowTransCount}, styleNull=${styleNullableCount}, touchCancel=${touchCancelMissingCount}, statefulRe=${statefulRegExpCount}, i18nKeys=${zhCount}/${enCount}`,
)

if (failures.length > 0) {
	for (const f of failures) {
		console.error(`FAIL: [${f.ruleId}] ${f.loc} — 原因：${f.reason}`)
		console.error(`      修复：${f.fix}`)
	}
	process.exit(1)
}
// ZIndex and ConfigProvider share one section but are selectable independently.
const sections = new Set([...activeRules].map(id => id === 'ZIndex' ? 'ConfigProvider' : id))
console.log(`SYSTEMIC_AUDIT_PASS: ${sections.size} AST sections, ${activeRules.size} rules, ${android.count} deferred, ${harmony.count} Harmony deferred`)
