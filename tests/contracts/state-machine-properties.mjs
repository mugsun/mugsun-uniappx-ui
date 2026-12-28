#!/usr/bin/env node
/**
 * ms-ui 状态机并发/重试/超时反例与底层模块隐藏前提属性测试（零 mock 业务源码）：
 * 直接加载 uni_modules/ms-ui/common/*.ts 真实源码并在多端条件编译视图下运行反例断言，
 * 接入 scripts/verify-all.mjs 作为永久防回归门禁。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const REPO = process.cwd()

/** 简单精确处理 // #ifdef / // #ifndef / // #endif 以便按目标端测试真实源码 */
function preprocessIfdef(code, activePlatforms) {
	const lines = code.split('\n')
	const stack = []
	const out = []
	for (const line of lines) {
		const mOpen = line.match(/^\s*\/\/\s*#(ifdef|ifndef)\s+(.+?)\s*$/)
		if (mOpen) {
			const kind = mOpen[1]
			const tokens = mOpen[2].split(/\|\|/).map((s) => s.trim())
			const matched = tokens.some((t) => activePlatforms.has(t))
			const active = kind === 'ifdef' ? matched : !matched
			stack.push(active)
			out.push('// ' + line.trim())
			continue
		}
		if (/^\s*\/\/\s*#endif\b/.test(line)) {
			stack.pop()
			out.push('// ' + line.trim())
			continue
		}
		const keep = stack.every(Boolean)
		out.push(keep ? line : '')
	}
	return out.join('\n')
}

async function loadModulesForPlatform(platforms, files) {
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-sm-prop-'))
	const vueStub = `
export function ref(v) { return { value: v } }
export function computed(fn) { return { get value() { return fn() } } }
export function reactive(v) { return v }
export function inject(_k, d) { return d }
export function watch(src, cb, opts) { if (opts && opts.immediate) cb(typeof src === 'function' ? src() : src.value, undefined); return () => {} }
export function nextTick(fn) { if (fn) fn(); return Promise.resolve() }
export function getCurrentInstance() { return null }
export function onMounted(fn) { fn() }
export function onBeforeUnmount() {}
export function onUnmounted() {}
`
	fs.writeFileSync(path.join(tmp, 'vue-stub.mjs'), vueStub)
	const pset = new Set(platforms)
	for (const rel of files) {
		const base = path.basename(rel)
		let code = fs.readFileSync(path.resolve(REPO, rel), 'utf8')
		code = preprocessIfdef(code, pset)
		code = code.replace(/from 'vue'/g, "from './vue-stub.mjs'")
		code = code.replace(/from '\.\/([a-z0-9-]+)'/g, "from './$1.ts'")
		code = code.replace(/from '\.\.\/\.\.\/ms-ui\/common\/([a-z0-9-]+)'/g, "from './$1.ts'")
		fs.writeFileSync(path.join(tmp, base), code)
	}
	return {
		importMod: (name) => import(pathToFileURL(path.join(tmp, name)).href),
		cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }),
	}
}

function assert(cond, msg) {
	if (!cond) throw new Error(msg)
}

const COMMON_FILES = [
	'uni_modules/ms-ui/common/consent.ts',
	'uni_modules/ms-ui/common/haptic.ts',
	'uni_modules/ms-ui/common/i18n.ts',
	'uni_modules/ms-ui/common/motion.ts',
	'uni_modules/ms-ui/common/color.ts',
	'uni_modules/ms-ui/common/brand.ts',
	'uni_modules/ms-ui/common/config.ts',
	'uni_modules/ms-ui/common/perf-tier.ts',
	'uni_modules/ms-ui/common/theme.ts',
	'uni_modules/ms-ui/common/feedback.ts',
	'uni_modules/ms-ui/common/svg-src.ts',
	'uni_modules/ms-ui/common/back-stack.ts',
	'uni_modules/ms-ui/common/config-context.ts',
]

let passed = 0
let failed = 0
const failures = []

async function test(name, fn) {
	const origUni = globalThis.uni
	const origPages = globalThis.getCurrentPages
	const origWindow = globalThis.window
	const origDoc = globalThis.document
	const origMatchMedia = globalThis.matchMedia
	const origRAF = globalThis.requestAnimationFrame
	const origCAF = globalThis.cancelAnimationFrame
	try {
		await fn()
		passed++
		console.log(`PASS ${name}`)
	} catch (err) {
		failed++
		failures.push(`${name}: ${err.message}`)
		console.error(`FAIL ${name}: ${err.message}`)
	} finally {
		if (origUni === undefined) delete globalThis.uni
		else globalThis.uni = origUni
		if (origPages === undefined) delete globalThis.getCurrentPages
		else globalThis.getCurrentPages = origPages
		if (origWindow === undefined) delete globalThis.window
		else globalThis.window = origWindow
		if (origDoc === undefined) delete globalThis.document
		else globalThis.document = origDoc
		if (origMatchMedia === undefined) delete globalThis.matchMedia
		else globalThis.matchMedia = origMatchMedia
		if (origRAF === undefined) delete globalThis.requestAnimationFrame
		else globalThis.requestAnimationFrame = origRAF
		if (origCAF === undefined) delete globalThis.cancelAnimationFrame
		else globalThis.cancelAnimationFrame = origCAF
	}
}

// 1. feedback.ts: async openDialogPage.fail after msHideLoading MUST NOT resurrect blocking loading overlay
await test('[feedback] async openDialogPage.fail after msHideLoading does not resurrect blocking overlay', async () => {
	let capturedFail = null
	let showLoadingCalls = 0
	let hostShowToastCalls = 0
	globalThis.uni = {
		openDialogPage(opts) {
			capturedFail = opts.fail
			return { _fake: true }
		},
		closeDialogPage() {},
		showLoading() {
			showLoadingCalls++
		},
		hideLoading() {},
		showToast() {},
		hideToast() {},
	}
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		fb.registerMsFeedbackHost({
			showToast() {
				hostShowToastCalls++
			},
			hideToast() {},
			showModal: () => Promise.resolve(false),
			showActionSheet: () => Promise.resolve(-1),
		})
		fb.msLoading('Saving')
		fb.msHideLoading()
		assert(typeof capturedFail === 'function', 'expected openDialogPage fail callback')
		capturedFail()
		assert(showLoadingCalls === 0, `resurrected uni.showLoading (${showLoadingCalls})`)
		assert(hostShowToastCalls === 0, `resurrected host.showToast (${hostShowToastCalls})`)
	} finally {
		env.cleanup()
	}
})

// 2. feedback.ts: null/malformed inputs, query-string dialogPageUrl, host rejection safety
await test('[feedback] null/malformed inputs, query-string dialogPageUrl & host rejection safety', async () => {
	let openedUrl = ''
	let lastSheetList = null
	globalThis.uni = {
		openDialogPage(opts) {
			openedUrl = opts.url
			return null
		},
		closeDialogPage() {},
		showToast() {},
		hideToast() {},
		showLoading() {},
		hideLoading() {},
		showModal(o) {
			o.success({ confirm: false })
		},
		showActionSheet(o) {
			lastSheetList = o.itemList
			o.fail()
		},
	}
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		fb.configureMsFeedback(null)
		fb.configureMsFeedback({ dialogPageUrl: '/pages/fd?from=1' })
		fb.msToast(null)
		assert(!openedUrl.includes('?from=1?id='), `corrupted query url: ${openedUrl}`)
		assert(openedUrl.includes('?from=1&id='), `expected &id= in url: ${openedUrl}`)
		fb.msLoading(null)
		assert((await fb.msModal(null)) === false, 'msModal(null) should resolve false')
		assert((await fb.msActionSheet({ actions: null })) === -1, 'msActionSheet(null actions) should resolve -1')
		// > 6 items native fallback should cap or safely resolve without crashing
		const eight = Array.from({ length: 8 }, (_, i) => ({ label: 'Item ' + i }))
		await fb.msActionSheet({ actions: eight })
		assert(lastSheetList != null && lastSheetList.length <= 6, `native showActionSheet itemList length ${lastSheetList?.length} > 6`)
		// host rejection must not hang Promise
		fb.configureMsFeedback({ useDialogPage: false })
		fb.registerMsFeedbackHost({
			showToast() {},
			hideToast() {},
			showModal: () => Promise.reject(new Error('boom')),
			showActionSheet: () => Promise.reject(new Error('boom')),
		})
		assert((await fb.msModal('hi')) === false, 'rejected host.showModal must settle false')
		assert((await fb.msActionSheet({ actions: [{ label: 'A' }] })) === -1, 'rejected host.showActionSheet must settle -1')
	} finally {
		env.cleanup()
	}
})

// 3. perf-tier.ts: concurrent FPS monitor maxDurationMs + stale stopA() MUST NOT kill B or C
await test('[perf-tier] maxDurationMs expiry & stale stop handle must not kill concurrent monitors', async () => {
	let rafId = 0
	const rafMap = new Map()
	globalThis.requestAnimationFrame = (cb) => {
		const id = ++rafId
		rafMap.set(id, cb)
		return id
	}
	globalThis.cancelAnimationFrame = (id) => {
		rafMap.delete(id)
	}
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const pt = await env.importMod('perf-tier.ts')
		const stopA = pt.startMsFpsMonitor({ maxDurationMs: 25 })
		const stopB = pt.startMsFpsMonitor()
		await new Promise((r) => setTimeout(r, 60))
		assert(pt.msPerfFpsMonitoring.value === true, 'Monitor B was killed when Monitor A maxDurationMs expired')
		stopB()
		assert(pt.msPerfFpsMonitoring.value === false, 'Monitor should stop after B stops')
		const stopC = pt.startMsFpsMonitor()
		assert(pt.msPerfFpsMonitoring.value === true, 'Monitor C should be active')
		stopA() // stale handle from expired A
		assert(pt.msPerfFpsMonitoring.value === true, 'Stale stopA() killed active Monitor C')
		stopC()
	} finally {
		env.cleanup()
	}
})

// 4. perf-tier.ts: consent lazy probe, invalid mode, NaN/Infinity guards, non-WeChat memorySize
await test('[perf-tier] consent lazy probe, invalid mode rejection, NaN/Infinity & platform classification', async () => {
	let deviceInfoCalls = 0
	globalThis.uni = {
		getDeviceInfo() {
			deviceInfoCalls++
			return { platform: 'android', deviceModel: 'Pixel 8', osVersion: '14', memorySize: 8192 }
		},
		getStorageSync() {
			return ''
		},
		setStorageSync() {},
	}
	const env = await loadModulesForPlatform(['APP'], COMMON_FILES)
	try {
		const consent = await env.importMod('consent.ts')
		const pt = await env.importMod('perf-tier.ts')
		consent.setMsConsentGranted(false)
		// Calling refreshMsPerfTier before setupMsPerfTier should still run probe once consent is granted
		pt.refreshMsPerfTier()
		assert(deviceInfoCalls === 0, 'must not read getDeviceInfo before consent')
		consent.grantMsConsent()
		assert(deviceInfoCalls === 1, `expected probe after grantMsConsent, got ${deviceInfoCalls}`)

		// Invalid mode must not corrupt state
		pt.setMsPerfTier('ultra')
		assert(
			pt.msPerfTierMode.value === 'auto' ||
				pt.msPerfTierMode.value === 'high' ||
				pt.msPerfTierMode.value === 'balanced' ||
				pt.msPerfTierMode.value === 'low',
			`corrupted msPerfTierMode: ${pt.msPerfTierMode.value}`,
		)

		// NaN/Infinity motionDuration guards
		const dNan = pt.msPerfMotionDuration(NaN, 'low', false)
		assert(Number.isFinite(dNan) && dNan >= 0, `msPerfMotionDuration(NaN) returned ${dNan}`)
		const dNeg = pt.msPerfMotionDuration(200, 'high', true, -50)
		assert(Number.isFinite(dNeg) && dNeg >= 0, `msPerfMotionDuration negative reduced returned ${dNeg}`)
		const dInf = pt.msPerfMotionDuration(Infinity, 'high', false)
		assert(Number.isFinite(dInf), `msPerfMotionDuration(Infinity) returned ${dInf}`)

		// Platform classification must not hijack Android/benchmarkLevel:NaN as mp-weixin
		const nanBench = pt.scoreDeviceInfoObject({ benchmarkLevel: NaN })
		assert(nanBench === null || nanBench.platform !== 'mp-weixin', `NaN benchmarkLevel misclassified as mp-weixin`)
		const androidMem = pt.scoreDeviceInfoObject({ platform: 'android', system: 'Android 14', memorySize: 8192 })
		assert(androidMem.platform === 'app-android', `Android with memorySize misclassified as ${androidMem.platform}`)

		// Infinite timestamp must not permanently freeze FPS recovery
		pt.setMsPerfTier('auto')
		pt.reportMsFrameSample(50, Infinity)
		const stateAfterInf = pt.reportMsFrameSample(16, 10000)
		assert(Number.isFinite(stateAfterInf.fps), 'FPS sample after Infinity timestamp must stay finite')
	} finally {
		env.cleanup()
	}
})

// 5. theme.ts: SSR / Node (no uni, no matchMedia, no getCurrentPages) + invalid mode/preset/baseClass
await test('[theme] SSR/Node safety without uni/matchMedia & invalid mode/preset/base guards', async () => {
	delete globalThis.uni
	delete globalThis.getCurrentPages
	delete globalThis.matchMedia
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const theme = await env.importMod('theme.ts')
		const cls0 = theme.msThemeClass(null)
		assert(!cls0.startsWith(' '), `msThemeClass(null) produced leading space: "${cls0}"`)
		theme.setMsTheme('DARK')
		assert(theme.msThemeMode.value === 'auto' || theme.msThemeMode.value === 'light' || theme.msThemeMode.value === 'dark', 'invalid theme mode accepted')
		theme.setMsBrandPreset('custom')
		assert(theme.msBrandPreset.value === 'default', `invalid brand preset accepted: ${theme.msBrandPreset.value}`)
		theme.setMsFontScale('xl')
		assert(theme.msFontScale.value === 'normal', `invalid font scale accepted: ${theme.msFontScale.value}`)
		theme.syncMsNavBar()
	} finally {
		env.cleanup()
	}
})

// 6. brand.ts: null/non-string/non-hex/NaN/CSS-injection safety
await test('[brand] null, non-hex, NaN alpha, and placeholder CSS injection guards', async () => {
	const env = await loadModulesForPlatform(['APP'], COMMON_FILES)
	try {
		const brand = await env.importMod('brand.ts')
		const v1 = brand.msBrandVars(null)
		assert(Object.keys(v1).length === 0, 'msBrandVars(null) should return {}')
		const v2 = brand.msBrandVars({ primary: 123 })
		assert(Object.keys(v2).length === 0, 'msBrandVars({primary:123}) should return {}')
		brand.setMsActivePrimary('rgb(255,0,0)', null)
		assert(/^#[0-9a-fA-F]{6}$/.test(brand.msPrimaryHex(false)), `non-hex leaked into msPrimaryHex: ${brand.msPrimaryHex(false)}`)
		const rgbaNan = brand.msPrimaryRgba(NaN)
		assert(!rgbaNan.includes('NaN'), `msPrimaryRgba(NaN) leaked NaN: ${rgbaNan}`)
		const rgbaNeg = brand.msPrimaryRgba(-5)
		assert(rgbaNeg.includes(', 0)'), `msPrimaryRgba(-5) not clamped: ${rgbaNeg}`)
		const ph = brand.msPlaceholderStyle(NaN, 'left; color: red', NaN)
		assert(!ph.includes('NaN') && !ph.includes('color: red'), `msPlaceholderStyle leaked NaN/CSS: ${ph}`)
	} finally {
		env.cleanup()
	}
})

// 7. svg-src.ts: lone UTF-16 surrogate, null markup, missing uni.env, subscriber throw isolation
await test('[svg-src] lone surrogate, null markup, Harmony missing uni.env & subscriber throw isolation', async () => {
	const envWeb = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const svg = await envWeb.importMod('svg-src.ts')
		assert(svg.encodeMsSvgDataUri(null) === '', 'null markup should return empty string')
		const out = svg.encodeMsSvgDataUri('<svg><text>\uD83D</text></svg>')
		assert(out.startsWith('data:image/svg+xml,'), `lone surrogate failed: ${out}`)
	} finally {
		envWeb.cleanup()
	}
	const envHm = await loadModulesForPlatform(['APP-HARMONY'], COMMON_FILES)
	try {
		delete globalThis.uni
		const svg = await envHm.importMod('svg-src.ts')
		let gotFail = false
		let gotOk = ''
		svg.writeHarmonySvgFile(
			'<svg><rect/></svg>',
			(p) => {
				gotOk = p
			},
			() => {
				gotFail = true
			},
		)
		assert(gotOk.length > 0 || gotFail, 'writeHarmonySvgFile must settle when uni is missing')
		// Subscriber throw isolation
		let writeCb = null
		globalThis.uni = {
			env: { CACHE_PATH: '/tmp/hm-cache' },
			getFileSystemManager() {
				return {
					writeFile(o) {
						writeCb = o.success
					},
				}
			},
		}
		let sub2Called = false
		svg.writeHarmonySvgFile(
			'<svg id="iso"/>',
			() => {
				throw new Error('sub1 crash')
			},
			() => {},
		)
		svg.writeHarmonySvgFile(
			'<svg id="iso"/>',
			() => {
				sub2Called = true
			},
			() => {},
		)
		assert(typeof writeCb === 'function', 'expected writeFile.success')
		writeCb()
		assert(sub2Called, 'subscriber 1 throwing prevented subscriber 2 from receiving onOk')
	} finally {
		envHm.cleanup()
	}
})

// 8. back-stack.ts: empty getCurrentPages isolation + webEscStack page isolation & IME guard
await test('[back-stack] empty getCurrentPages isolation & webEscStack page/IME/defaultPrevented guards', async () => {
	const listeners = new Map()
	globalThis.window = {
		addEventListener(ev, fn) {
			listeners.set(ev, fn)
		},
		removeEventListener(ev) {
			listeners.delete(ev)
		},
	}
	const pageA = { route: 'pages/a' }
	const pageB = { route: 'pages/b' }
	const pageARedirect = { route: 'pages/a' }
	let activePages = [pageA]
	globalThis.getCurrentPages = () => activePages
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const bs = await env.importMod('back-stack.ts')
		let closedA = 0
		bs.pushMsBackHandler('p-a', () => closedA++, true)
		// When getCurrentPages() is temporarily empty during transition, Page A handler MUST NOT fire
		activePages = []
		assert(bs.handleMsBackPress() === false, 'empty getCurrentPages must not fire page-scoped handler')
		assert(closedA === 0, 'page-scoped handler fired while getCurrentPages was empty')
		// After redirectTo same route (new page instance), old Page A handler MUST NOT collide
		activePages = [pageARedirect]
		assert(bs.handleMsBackPress() === false, 'redirectTo same-route new instance collided with old Page A handler')

		// webEscStack page isolation + IME composing + defaultPrevented
		activePages = [pageA]
		let escA = 0
		bs.pushMsWebEsc('esc-a', () => escA++)
		const keyHandler = listeners.get('keydown')
		assert(typeof keyHandler === 'function', 'expected window keydown listener')
		// IME composing must be ignored
		keyHandler({ key: 'Escape', isComposing: true, defaultPrevented: false, preventDefault() {} })
		assert(escA === 0, 'IME composing Escape must not close popup')
		// Already prevented must be ignored
		keyHandler({ key: 'Escape', isComposing: false, defaultPrevented: true, preventDefault() {} })
		assert(escA === 0, 'defaultPrevented Escape must not close popup')
		// Navigating to Page B: Page A popup must NOT intercept Page B Escape
		activePages = [pageA, pageB]
		keyHandler({ key: 'Escape', isComposing: false, defaultPrevented: false, preventDefault() {} })
		assert(escA === 0, 'Page A popup intercepted Escape on Page B')
		// Returning to same Page A instance: closes and calls preventDefault()
		activePages = [pageA]
		let prevented = false
		keyHandler({
			key: 'Escape',
			isComposing: false,
			defaultPrevented: false,
			preventDefault() {
				prevented = true
			},
		})
		assert(escA === 1 && prevented, 'Page A Escape should close Page A popup and call preventDefault()')

		// Duplicate handler id replaces prior entry and unmanaged handler auto-pops on handleMsBackPress
		let closedDup = 0
		const countBefore = bs.getMsBackStackCount(true)
		bs.pushMsBackHandler('confirm-sheet', () => {
			closedDup++
		})
		bs.pushMsBackHandler('confirm-sheet', () => {
			closedDup++
		})
		assert(bs.getMsBackStackCount(true) === countBefore + 1, 'duplicate back handler id should replace prior entry')
		assert(bs.handleMsBackPress() === true && closedDup === 1, 'unmanaged back handler should fire once and auto-pop')
		assert(bs.getMsBackStackCount(true) === countBefore, 'unmanaged back handler should be removed after firing')
	} finally {
		env.cleanup()
	}
})

// 9. config-context.ts & i18n.ts: local zIndexBase must not pollute global zIndexCursor; NaN/Infinity/null guards
await test('[config-context & i18n] scoped zIndex isolation, finite integer zIndex & null i18n params', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const cfg = await env.importMod('config.ts')
		const ctx = await env.importMod('config-context.ts')
		const i18n = await env.importMod('i18n.ts')

		const beforeGlobal = cfg.getMsNextZIndex()
		// Requesting a high scoped base (50000) must NOT ratchet subsequent default global allocations to 50000+
		const scoped = cfg.getMsNextZIndex(50000)
		assert(scoped >= 50000, `scoped zIndex expected >= 50000, got ${scoped}`)
		const afterGlobal = cfg.getMsNextZIndex()
		assert(afterGlobal < 10000, `scoped zIndexBase=50000 polluted global cursor to ${afterGlobal}`)

		// useMsZIndex finite integer clamping
		const zInf = ctx.useMsZIndex(
			() => Infinity,
			() => true,
			NaN,
		)
		assert(Number.isInteger(zInf.value) && Number.isFinite(zInf.value), `non-finite/non-int zIndex: ${zInf.value}`)
		const zFloat = ctx.useMsZIndex(
			() => 123.7,
			() => true,
			0,
		)
		assert(Number.isInteger(zFloat.value), `float zIndex leaked: ${zFloat.value}`)

		// msTF(key, null) must not throw
		const txt = i18n.msTF('ok', null, 'OK')
		assert(typeof txt === 'string' && txt.length > 0, 'msTF(null params) failed')
	} finally {
		env.cleanup()
	}
})

// 10. ms-chart zero-dependency out-of-the-box contract (blank HBuilderX projects without npm i echarts must never fail Rollup)
await test('[ms-chart] zero bare npm imports across all uni_modules .uvue & optional Web engine registry', async () => {
	const uniDir = path.resolve(REPO, 'uni_modules')
	const bareHits = []
	function walk(dir) {
		for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, ent.name)
			if (ent.isDirectory()) {
				walk(full)
			} else if (ent.name.endsWith('.uvue')) {
				const src = fs.readFileSync(full, 'utf8')
				const re = /^\s*import\s+[\s\S]*?\s+from\s+['"]([^./@][^'"]*)['"]/gm
				let m
				while ((m = re.exec(src)) !== null) {
					if (m[1] !== 'vue') {
						bareHits.push(`${path.relative(REPO, full)} -> ${m[1]}`)
					}
				}
			}
		}
	}
	walk(uniDir)
	assert(bareHits.length === 0, `bare npm imports in .uvue break blank HBuilderX projects: ${bareHits.join(', ')}`)

	const env = await loadModulesForPlatform(['WEB'], ['uni_modules/ms-chart/common/engine-registry.ts'])
	try {
		globalThis.window = {}
		const reg = await env.importMod('engine-registry.ts')
		assert(reg.getMsChartEngine() === null, 'default chart engine must be null when echarts is absent')
		const globalStub = { init: () => null }
		globalThis.window.echarts = globalStub
		assert(reg.getMsChartEngine() === globalStub, 'must auto-detect window.echarts fallback on Web')
		const explicitStub = { init: () => ({ id: 'explicit' }) }
		reg.registerMsChartEngine(explicitStub)
		assert(reg.getMsChartEngine() === explicitStub, 'explicit registerMsChartEngine must take precedence')
		reg.registerMsChartEngine(null)
		delete globalThis.window.echarts
		assert(reg.getMsChartEngine() === null, 'unregistering chart engine must restore null fallback')
	} finally {
		env.cleanup()
	}
})

// 11. ms-feedback-host must not create a z-index:auto fixed stacking context that traps modals under ms-navbar
await test('[ms-feedback-host] host root avoids position:fixed without z-index stacking trap', async () => {
	const src = fs.readFileSync(
		path.resolve(REPO, 'uni_modules/ms-ui/components/ms-feedback-host/ms-feedback-host.uvue'),
		'utf8',
	)
	const block = src.match(/\.ms-feedback-host\s*\{([^}]*)\}/)
	assert(block != null, '.ms-feedback-host CSS block not found')
	const css = block[1]
	const isFixed = /position\s*:\s*fixed\b/.test(css)
	const hasZ = /z-index\s*:/.test(css)
	assert(!(isFixed && !hasZ), '.ms-feedback-host must not use position:fixed without z-index (traps modals under ms-navbar)')
})

// 12. ms-tag supports variant="soft" alias and safely normalizes unknown variants via resolvedVariant
await test('[ms-tag] variant="soft" alias & safe fallback via resolvedVariant', async () => {
	const src = fs.readFileSync(
		path.resolve(REPO, 'uni_modules/ms-ui/components/ms-tag/ms-tag.uvue'),
		'utf8',
	)
	assert(/'soft'/.test(src), 'ms-tag Variant type must accept soft alias')
	assert(/const\s+resolvedVariant\s*=/.test(src), 'ms-tag must normalize variant via resolvedVariant')
	assert(!/'ms-tag__body--'\s*\+\s*props\.variant/.test(src), 'ms-tag bodyClass must use resolvedVariant, not raw props.variant')
	assert(!/props\.variant\s*\+\s*'-'\s*\+\s*t/.test(src), 'ms-tag labelClass must use resolvedVariant, not raw props.variant')
})

// 13. All 12 READMEs (root zh/en + 10 uni_modules plugins) vue code snippets must only use real component props/emits from web-types.json
await test('[README-AST] all 12 README vue snippets match real component props & emits in web-types.json', async () => {
	const wt = JSON.parse(fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/web-types.json'), 'utf8'))
	const list = wt.contributions.html['vue-components'] || wt.contributions.html.elements || []
	const compMap = new Map()
	for (const c of list) {
		const rawProps = (c.props || c.attributes || []).map((p) => p.name)
		const propsSet = new Set(rawProps)
		for (const p of [...propsSet]) propsSet.add(p.replace(/([A-Z])/g, '-$1').toLowerCase())
		const rawEmits = ((c.js && c.js.events) || c.events || []).map((e) => e.name)
		compMap.set(c.name, { props: propsSet, emits: new Set(rawEmits) })
	}
	const files = [
		'README.md',
		'README.en.md',
		'uni_modules/ms-ui/README.md',
		...fs
			.readdirSync(path.resolve(REPO, 'uni_modules'))
			.filter((d) => d.startsWith('ms-') && d !== 'ms-ui')
			.map((d) => `uni_modules/${d}/readme.md`),
	]
	const mismatches = []
	for (const rel of files) {
		const full = path.resolve(REPO, rel)
		if (!fs.existsSync(full)) continue
		const txt = fs.readFileSync(full, 'utf8')
		for (const blkM of txt.matchAll(/```vue[\s\S]*?```/g)) {
			for (const tagM of blkM[0].matchAll(/<(ms-[a-z0-9-]+)([\s\S]*?)(?:\/>|>)/g)) {
				const tag = tagM[1]
				const info = compMap.get(tag)
				if (!info) {
					mismatches.push(`${rel}: unknown <${tag}>`)
					continue
				}
				const clean = tagM[2].replace(/"[^"]*"/g, '""').replace(/'[^']*'/g, "''")
				for (const aM of clean.matchAll(/(?:^|\s)(v-model(?::([a-zA-Z0-9-]+))?|[:@]([a-zA-Z0-9-]+)|([a-zA-Z][a-zA-Z0-9-]*)(?=\s*=|\s|$))/g)) {
					const attr = aM[1]
					if (attr.startsWith('v-model')) {
						const arg = aM[2] || 'modelValue'
						if (!info.props.has(arg)) mismatches.push(`${rel}: <${tag} ${attr}>`)
						continue
					}
					if (attr.startsWith('@')) {
						const ev = aM[3]
						if (!info.emits.has(ev)) mismatches.push(`${rel}: <${tag} @${ev}>`)
						continue
					}
					const prop = aM[3] || aM[4]
					if (!prop || ['class', 'style', 'id', 'ref', 'key', 'v-if', 'v-else', 'v-show'].includes(prop)) continue
					if (!info.props.has(prop)) mismatches.push(`${rel}: <${tag} ${prop}>`)
				}
			}
		}
	}
	assert(mismatches.length === 0, `README snippet prop/event mismatches: ${mismatches.join('; ')}`)
})

// 14. Version consistency & consumer-friendly aliases (ms-markdown, ms-china-input, ms-ui-doctor, MS_KITS_VERSION)
await test('[consumer-ergonomics] MS_KITS_VERSION sync, ms-markdown/ms-china-input aliases & doctor disableScroll', async () => {
	const kitsPkg = JSON.parse(fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-kits/package.json'), 'utf8'))
	const kitsIdx = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-kits/index.ts'), 'utf8')
	const verM = kitsIdx.match(/export\s+const\s+MS_KITS_VERSION\s*=\s*['"]([^'"]+)['"]/)
	assert(verM && verM[1] === kitsPkg.version, `MS_KITS_VERSION (${verM ? verM[1] : 'missing'}) != ms-kits/package.json (${kitsPkg.version})`)

	const mdSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-markdown/components/ms-markdown/ms-markdown.uvue'), 'utf8')
	assert(/content\?:\s*string/.test(mdSrc) && /source\?:\s*string/.test(mdSrc), 'ms-markdown must support content & source aliases')
	assert(/const\s+effectiveValue\s*=/.test(mdSrc), 'ms-markdown must resolve value via effectiveValue')

	const ciSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue'), 'utf8')
	assert(/type\?:\s*''\s*\|\s*Mode/.test(ciSrc) && /const\s+effectiveMode\s*=/.test(ciSrc), 'ms-china-input must support type alias via effectiveMode')

	const docSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'), 'utf8')
	assert(/"disableScroll"\s*:\s*true/.test(docSrc), 'ms-ui-doctor must include "disableScroll": true for ms-feedback-dialog')
})

// 15. ms-chart zero-dep Canvas 2D renderer executes & renders comparison bar, stacked bar, comparison line, and generic :option
await test('[ms-chart-canvas2d] paintMpCanvasChart renders compare bars, stacked bars, compare lines & generic option', async () => {
	const env = await loadModulesForPlatform(['WEB'], [
		'uni_modules/ms-ui/common/color.ts',
		'uni_modules/ms-chart/common/chart-options.ts',
		'uni_modules/ms-chart/common/mp-canvas-chart.ts',
	])
	try {
		const mod = await env.importMod('mp-canvas-chart.ts')
	const createMockCtx = () => {
		const ops = []
		const ctx = {
			fillStyle: '',
			strokeStyle: '',
			lineWidth: 1,
			font: '',
			textAlign: 'left',
			textBaseline: 'alphabetic',
			setLineDash() {},
			createLinearGradient() {
				const stops = []
				return {
					stops,
					addColorStop(o, c) {
						stops.push([o, c])
					},
				}
			},
			measureText(t) {
				return { width: String(t).length * 7 }
			},
			beginPath() {},
			closePath() {},
			moveTo() {},
			lineTo() {},
			arc() {},
			arcTo() {},
			save() {},
			restore() {},
			quadraticCurveTo() {},
			bezierCurveTo() {},
			fill() {
				ops.push({ op: 'fill', fillStyle: ctx.fillStyle })
			},
			stroke() {
				ops.push({ op: 'stroke', strokeStyle: ctx.strokeStyle })
			},
			fillRect(x, y, w, h) {
				ops.push({ op: 'fillRect', fillStyle: ctx.fillStyle, x, y, w, h })
			},
			fillText() {},
		}
		return { ctx, ops }
	}
	const tokens = {
		palette: ['#006ee6', '#10b981', '#f59e0b'],
		surfaceBg: '#ffffff',
		textPrimary: '#111827',
		textSecondary: '#4b5563',
		textMuted: '#9ca3af',
		axisLine: '#e5e7eb',
		gridLine: '#f3f4f6',
		largeScale: false,
	}
	const base = {
		cw: 320,
		ch: 220,
		option: null,
		list: [
			{ label: 'Q1', value: 100 },
			{ label: 'Q2', value: 160 },
		],
		compareList: [
			{ label: 'Q1', value: 80 },
			{ label: 'Q2', value: 120 },
		],
		stack: false,
		smooth: false,
		showGrid: true,
		showLabel: false,
		showLegend: false,
		showSeries0: true,
		showSeries1: true,
		seriesName: 'A',
		compareName: 'B',
		totalLabel: 'Total',
		tokens,
	}

	// Non-stacked comparison bar must draw BOTH c0 and c1 bars (2 points * 2 series = 4 fills)
	const barMock = createMockCtx()
	mod.paintMpCanvasChart({ ...base, ctx: barMock.ctx, type: 'bar', stack: false })
	const barFills = barMock.ops.filter((o) => o.op === 'fill')
	assert(barFills.length === 4, `expected 4 comparison bar fills (2 series x 2 items), got ${barFills.length}`)
	const barColors = new Set(barFills.map((o) => o.fillStyle?.stops?.[0]?.[1]))
	assert(barColors.has('#006ee6') && barColors.has('#10b981'), `comparison bars must use both c0 and c1, got ${[...barColors]}`)

	// Stacked bar must NOT call fillRect before fillStyle is set to c0 (only 1 fillRect per stacked base + 1 background rect)
	const stackMock = createMockCtx()
	mod.paintMpCanvasChart({ ...base, ctx: stackMock.ctx, type: 'bar', stack: true })
	const baseRects = stackMock.ops.filter((o) => o.op === 'fillRect' && o.fillStyle === '#006ee6')
	assert(baseRects.length === 2, `expected exactly 2 stacked base fillRects in c0, got ${baseRects.length}`)
	const wrongBgRects = stackMock.ops.filter((o) => o.op === 'fillRect' && o.fillStyle !== '#ffffff' && o.fillStyle !== '#006ee6')
	assert(wrongBgRects.length === 0, `unexpected fillRect with stale fillStyle: ${JSON.stringify(wrongBgRects)}`)

	// Comparison line must stroke BOTH c0 and c1 series
	const lineMock = createMockCtx()
	mod.paintMpCanvasChart({ ...base, ctx: lineMock.ctx, type: 'line', stack: false })
	const strokeCols = new Set(lineMock.ops.filter((o) => o.op === 'stroke').map((o) => o.strokeStyle))
	assert(strokeCols.has('#006ee6') && strokeCols.has('#10b981'), `comparison line must stroke both c0 and c1, got ${[...strokeCols]}`)

	// Generic :option (bar) must translate and draw without returning blank
	const optMock = createMockCtx()
	const optHit = mod.paintMpCanvasChart({
		...base,
		ctx: optMock.ctx,
		type: 'line',
		list: [],
		compareList: [],
		option: {
			xAxis: { data: ['Mon', 'Tue'] },
			series: [{ type: 'bar', data: [42, 88] }],
		},
	})
	assert(optHit.hitIndex.length === 2, `generic :option bar must render 2 hit regions, got ${optHit.hitIndex.length}`)
	} finally {
		env.cleanup()
	}
})

// 16. i18n completeness: every msConfig.t / msT key referenced across uni_modules exists in BOTH zhMessages and enMessages
await test('[i18n-completeness] all referenced i18n keys exist in both zhMessages & enMessages with full parity', async () => {
	const i18nSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/common/i18n.ts'), 'utf8')
	const zhBlock = i18nSrc.slice(i18nSrc.indexOf('const zhMessages'), i18nSrc.indexOf('const enMessages'))
	const enBlock = i18nSrc.slice(i18nSrc.indexOf('const enMessages'), i18nSrc.indexOf('const customMessages'))
	const extractKeys = (blk) => {
		const s = new Set()
		for (const m of blk.matchAll(/\[\s*'([^']+)'\s*,/g)) s.add(m[1])
		return s
	}
	const zhKeys = extractKeys(zhBlock)
	const enKeys = extractKeys(enBlock)
	const missingZh = [...enKeys].filter((k) => !zhKeys.has(k))
	const missingEn = [...zhKeys].filter((k) => !enKeys.has(k))
	assert(missingZh.length === 0, `zhMessages missing keys present in enMessages: ${missingZh.join(', ')}`)
	assert(missingEn.length === 0, `enMessages missing keys present in zhMessages: ${missingEn.join(', ')}`)

	const walk = (dir, out = []) => {
		for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, e.name)
			if (e.isDirectory()) walk(full, out)
			else if (e.name.endsWith('.uvue') || e.name.endsWith('.ts')) out.push(full)
		}
		return out
	}
	const undefKeys = []
	for (const f of walk(path.resolve(REPO, 'uni_modules'))) {
		const txt = fs.readFileSync(f, 'utf8')
		for (const m of txt.matchAll(/(?:msConfig\.t|msT|msTF)\(\s*'([a-zA-Z0-9_.-]+)'/g)) {
			const k = m[1]
			if (!zhKeys.has(k) || !enKeys.has(k)) undefKeys.push(`${path.relative(REPO, f)}:${k}`)
		}
	}
	assert(undefKeys.length === 0, `undefined i18n keys referenced in uni_modules: ${undefKeys.join(', ')}`)
})

// 17. DCloud badge XSS sanitizer guard: no shields.io URL in uni_modules READMEs may include style=
await test('[dcloud-badge-sanitizer] zero style= params in uni_modules README shields.io URLs', async () => {
	const bad = []
	for (const d of fs.readdirSync(path.resolve(REPO, 'uni_modules')).filter((x) => x.startsWith('ms-'))) {
		for (const fn of ['README.md', 'readme.md']) {
			const fp = path.resolve(REPO, 'uni_modules', d, fn)
			if (!fs.existsSync(fp)) continue
			const txt = fs.readFileSync(fp, 'utf8')
			for (const m of txt.matchAll(/https:\/\/img\.shields\.io\/[^\s)"']+/g)) {
				if (/[?&]style=/.test(m[0])) bad.push(`${d}/${fn}: ${m[0]}`)
			}
		}
	}
	assert(bad.length === 0, `DCloud XSS sanitizer breaks shields.io URLs with style=: ${bad.join('; ')}`)
})

// 18. ms-ui-doctor self-check passes with 0 ERROR / 0 WARN and TS types are wired
await test('[doctor-and-ts-wiring] ms-ui-doctor passes cleanly on repo and TS global component types are wired', async () => {
	const { execFileSync } = await import('node:child_process')
	const out = execFileSync(process.execPath, [path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'), REPO, '--json'], {
		encoding: 'utf8',
	})
	const report = JSON.parse(out)
	const bad = (report.results || []).filter((r) => r.level === 'ERROR' || r.level === 'WARN')
	assert(bad.length === 0, `ms-ui-doctor reported issues on repo: ${JSON.stringify(bad)}`)
	const idx = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/index.ts'), 'utf8')
	assert(idx.includes('/// <reference path="./types/components.d.ts" />'), 'ms-ui/index.ts must reference ./types/components.d.ts')
	for (const pkg of ['ms-chart', 'ms-kits']) {
		const pj = JSON.parse(fs.readFileSync(path.resolve(REPO, 'uni_modules', pkg, 'package.json'), 'utf8'))
		assert(pj.types === './index.ts', `${pkg}/package.json must declare "types": "./index.ts"`)
	}
	const snippetsOut = execFileSync(
		process.execPath,
		[path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'), REPO, '--print-snippets'],
		{ encoding: 'utf8' },
	)
	for (const token of ['ms-feedback-dialog', 'ms-tabs-nav', 'theme.json', '<ms-page']) {
		assert(snippetsOut.includes(token), `ms-ui-doctor --print-snippets missing ${token}`)
	}
})

console.log(`\nSTATE_MACHINE_PROPERTIES: ${passed}/${passed + failed} passed`)
if (failed > 0) {
	process.exit(1)
}
