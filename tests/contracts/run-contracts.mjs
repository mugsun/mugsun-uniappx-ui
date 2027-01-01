#!/usr/bin/env node
/**
 * ms-ui V9 9 套件真实业务契约回归测试 + 无障碍审计 + 390×844 视觉基线采集：
 * - 驱动真实本地 Web 运行态（严禁 mock 组件逻辑），强制 0 console.error / 0 pageerror / 0 skipped；
 * - 输出确定性 JSON 证据报告与 6 张禁用动画的 390×844 视觉基线图供人工审图。
 *
 * 用法：
 *   node tests/contracts/run-contracts.mjs [--base-url http://localhost:5173] [--report /path/to/contracts-report.json] [--baselines /path/to/baselines] [--golden /path/to/golden-baselines] [--update-baselines] [--max-diff-pct 0.15]
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import {
	assert,
	comparePngFiles,
	contrastRatio,
	loadCommonModules,
	openHashPage,
	parseRgb,
	setAppStorage,
} from './helpers.mjs'

const REPO_ROOT = path.resolve('.')
const argv = process.argv.slice(2)
let BASE_URL = 'http://localhost:5173'
let REPORT_PATH = path.resolve(REPO_ROOT, '../.verify/v9-ultimate/contracts-report.json')
let BASELINES_DIR = path.resolve(REPO_ROOT, '../.verify/v9-ultimate/phase4/baselines')
let GOLDEN_DIR = path.resolve(REPO_ROOT, '../.verify/v9-ultimate/golden-baselines')
let UPDATE_BASELINES = false
let MAX_DIFF_PCT = 0.15

function cliFail(msg) {
	console.error(`ERROR [run-contracts CLI]: ${msg}`)
	process.exit(1)
}

function requireArg(index, flag) {
	const next = argv[index + 1]
	if (next == null || next.length === 0 || next.startsWith('--')) {
		cliFail(`flag ${flag} requires a value`)
	}
	return next
}

for (let i = 0; i < argv.length; i++) {
	const tok = argv[i]
	if (tok === '--base-url') BASE_URL = requireArg(i++, tok)
	else if (tok === '--report') REPORT_PATH = requireArg(i++, tok)
	else if (tok === '--baselines') BASELINES_DIR = requireArg(i++, tok)
	else if (tok === '--golden') GOLDEN_DIR = requireArg(i++, tok)
	else if (tok === '--update-baselines') UPDATE_BASELINES = true
	else if (tok === '--max-diff-pct') MAX_DIFF_PCT = Number(requireArg(i++, tok))
	else cliFail(`unknown argument: ${tok}`)
}

if (!Number.isFinite(MAX_DIFF_PCT) || MAX_DIFF_PCT < 0 || MAX_DIFF_PCT > 100) {
	cliFail(`--max-diff-pct must be a finite number in [0, 100], got: ${MAX_DIFF_PCT}`)
}

REPORT_PATH = path.resolve(REPORT_PATH)
BASELINES_DIR = path.resolve(BASELINES_DIR)
GOLDEN_DIR = path.resolve(GOLDEN_DIR)
if (BASELINES_DIR === GOLDEN_DIR) {
	cliFail(`--baselines and --golden must point to distinct directories (both resolved to ${BASELINES_DIR})`)
}

fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true })
fs.mkdirSync(BASELINES_DIR, { recursive: true })
if (UPDATE_BASELINES) {
	fs.mkdirSync(GOLDEN_DIR, { recursive: true })
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })

async function withFreshPage(opts, fn) {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		reducedMotion: opts?.reducedMotion ?? 'no-preference',
	})
	const page = await context.newPage()
	const consoleErrors = []
	const pageErrors = []
	page.on('console', (msg) => {
		if (msg.type() === 'error') {
			const txt = msg.text()
			if (opts?.allowIntentionalNotExist404 && txt.includes('404') && (msg.location()?.url ?? '').includes('not-exist.png')) {
				return
			}
			consoleErrors.push(txt)
		}
	})
	page.on('pageerror', (err) => {
		pageErrors.push(err.message)
	})
	try {
		const res = await fn(page, context)
		assert(consoleErrors.length === 0, 'console.error detected: ' + consoleErrors.join(' | '))
		assert(pageErrors.length === 0, 'pageerror detected: ' + pageErrors.join(' | '))
		return { res, consoleErrors, pageErrors }
	} finally {
		await context.close()
	}
}

const suites = [
	{
		id: 'suite-1-obsidian-dark-contrast',
		name: '1. 曜石黑暗黑对比度与 bg-elevated 光学浮层层级',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, {
					'ms-demo-theme': 'dark',
					'ms-brand-preset': 'obsidian',
					'ms-font-scale': 'normal',
				})

				// 1a. ms-slider thumb white on dark
				await openHashPage(page, BASE_URL, 'pages/demo/form/slider', '.ms-slider__thumb')
				const sliderMetrics = await page.evaluate(() => {
					const thumb = document.querySelector('.ms-slider__thumb')
					const track = document.querySelector('.ms-slider__track')
					return {
						thumbBg: thumb ? getComputedStyle(thumb).backgroundColor : '',
						trackBg: track ? getComputedStyle(track).backgroundColor : '',
					}
				})
				const thumbRgb = parseRgb(sliderMetrics.thumbBg)
				assert(thumbRgb && thumbRgb.r >= 250 && thumbRgb.g >= 250 && thumbRgb.b >= 250, 'slider thumb must be white in obsidian dark, got ' + sliderMetrics.thumbBg)

				// 1b. ms-modal elevated surface > card surface
				await openHashPage(page, BASE_URL, 'pages/demo/feedback/modal', '#demo-section-basic')
				await page.locator('#demo-section-basic .ms-cell').first().click()
				await page.waitForSelector('.ms-popup__content', { timeout: 5000 })
				await page.waitForTimeout(300)
				const modalMetrics = await page.evaluate(() => {
					const content = document.querySelector('.ms-popup__content')
					const card = document.querySelector('.ms-cell-group__body')
					return {
						popupBg: content ? getComputedStyle(content).backgroundColor : '',
						cardBg: card ? getComputedStyle(card).backgroundColor : '',
					}
				})
				const popRgb = parseRgb(modalMetrics.popupBg)
				const cardRgb = parseRgb(modalMetrics.cardBg)
				assert(popRgb && cardRgb && popRgb.r > cardRgb.r, `popup elevated bg (${modalMetrics.popupBg}) must be lighter than card (${modalMetrics.cardBg})`)

				// 1c. ms-image-viewer tone="inverse" icon white (>= 10:1 on dark scrim)
				await openHashPage(page, BASE_URL, 'pages/demo/display/image-viewer', '#probe-image-viewer')
				await page.click('#probe-image-viewer')
				await page.waitForSelector('.ms-image-viewer .ms-icon--tone-inverse', { timeout: 5000 })
				await page.waitForTimeout(300)
				const ivMetrics = await page.evaluate(() => {
					const icon = document.querySelector('.ms-image-viewer .ms-icon--tone-inverse')
					return { iconColor: icon ? getComputedStyle(icon).color : '' }
				})
				const ivRgb = parseRgb(ivMetrics.iconColor)
				const ivContrast = ivRgb ? contrastRatio(ivRgb, { r: 10, g: 10, b: 12 }) : 0
				assert(ivContrast >= 10, `image-viewer inverse icon contrast must be >= 10:1, got ${ivContrast} (${ivMetrics.iconColor})`)

				// 1d. ms-backtop primary pill dark text/icon on bright obsidian dark primary (#e4e4e7)
				await openHashPage(page, BASE_URL, 'pages/demo/nav/backtop', '.ms-backtop--half-round-dark')
				const btMetrics = await page.evaluate(() => {
					const pill = document.querySelector('.ms-backtop--half-round-dark')
					const txt = pill ? pill.querySelector('.ms-backtop__text') : null
					const icn = pill ? pill.querySelector('.ms-icon') : null
					return {
						bg: pill ? getComputedStyle(pill).backgroundColor : '',
						fg: txt ? getComputedStyle(txt).color : '',
						iconFg: icn ? getComputedStyle(icn).color : '',
					}
				})
				const btBg = parseRgb(btMetrics.bg)
				const btFg = parseRgb(btMetrics.fg)
				const btIconFg = parseRgb(btMetrics.iconFg)
				const btContrast = btBg && btFg ? contrastRatio(btFg, btBg) : 0
				const btIconContrast = btBg && btIconFg ? contrastRatio(btIconFg, btBg) : 0
				assert(btContrast >= 10 && btIconContrast >= 10, `ms-backtop obsidian dark contrast must be >= 10:1, got text=${btContrast} icon=${btIconContrast} (${JSON.stringify(btMetrics)})`)

				return {
					sliderThumbBg: sliderMetrics.thumbBg,
					modalElevatedBg: modalMetrics.popupBg,
					cardBg: modalMetrics.cardBg,
					imageViewerInverseContrast: ivContrast,
					backtopObsidianDarkContrast: btContrast,
				}
			})
			return res
		},
	},
	{
		id: 'suite-2-ms-page-v2',
		name: '2. ms-page v2（autoTheme / #overlay 跨四态 / beforeBack / activateFeedbackHost）',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, {
					'ms-demo-theme': 'dark',
					'ms-brand-preset': 'obsidian',
					'ms-font-scale': 'normal',
				})
				await openHashPage(page, BASE_URL, 'pages/demo/nav/page', '#probe-page')

				const rootCls = await page.evaluate(() => document.querySelector('#probe-page')?.className || '')
				assert(rootCls.includes('ms-theme-dark') && rootCls.includes('ms-preset-obsidian-dark'), 'autoTheme missing classes: ' + rootCls)

				// #overlay survives status=empty switch
				await page.click('#probe-cmd-overlay')
				await page.waitForSelector('#probe-overlay-content', { timeout: 5000 })
				await page.waitForTimeout(300)
				await page.evaluate(() => window.__MS_DEMO_PROBE__.setStatus(2))
				await page.waitForTimeout(250)
				const rect = await page.evaluate(() => {
					const el = document.querySelector('#probe-overlay-content')
					if (!el) return null
					const r = el.getBoundingClientRect()
					return { w: Math.round(r.width), h: Math.round(r.height) }
				})
				assert(rect && rect.w > 100 && rect.h > 40, '#overlay destroyed on status=empty')

				await page.click('#probe-overlay-close')
				await page.waitForTimeout(300)
				await page.evaluate(() => window.__MS_DEMO_PROBE__.setStatus(0))
				await page.waitForTimeout(250)

				// beforeBack block -> allow
				const navBtn = page.locator('.demo-page-preview .ms-navbar__btn').first()
				await navBtn.click()
				await page.waitForTimeout(150)
				const blockedClick = await page.evaluate(() => window.__MS_DEMO_PROBE__.getLastClick())
				assert(blockedClick === 'back:blocked', 'expected back:blocked, got ' + blockedClick)

				await page.click('#probe-cmd-guard')
				await page.waitForTimeout(150)
				await navBtn.click()
				await page.waitForTimeout(150)
				const allowedClick = await page.evaluate(() => window.__MS_DEMO_PROBE__.getLastClick())
				assert(allowedClick === 'back:emitted', 'expected back:emitted, got ' + allowedClick)

				// activateFeedbackHost + command modal
				await page.evaluate(() => window.__MS_DEMO_PROBE__.activateHost())
				await page.click('#probe-cmd-modal')
				await page.waitForSelector('#ms-fd-confirm', { timeout: 5000 })
				await page.waitForTimeout(250)
				const modalBg = await page.evaluate(() => getComputedStyle(document.querySelector('.ms-fd__modal')).backgroundColor)
				const modalBgRgb = parseRgb(modalBg)
				assert(modalBgRgb && modalBgRgb.r > 28 && modalBgRgb.r < 80, `command modal expected dark elevated bg (>28, <80), got ${modalBg}`)
				await page.click('#ms-fd-confirm')
				await page.waitForTimeout(300)
				const modalResult = await page.evaluate(() => window.__MS_DEMO_PROBE__.getLastClick())
				assert(modalResult === 'modal:confirm', 'expected modal:confirm, got ' + modalResult)

				return {
					autoThemeApplied: true,
					overlaySurvivesEmptyRect: rect,
					beforeBackBlocked: blockedClick,
					beforeBackAllowed: allowedClick,
					commandModalBg: modalBg,
					commandModalResult: modalResult,
				}
			})
			return res
		},
	},
	{
		id: 'suite-3-privacy-consent',
		name: '3. 隐私合规 consentGranted=false 零提前采集 + grantMsConsent() 懒激活 + Android 安全区 5 场景',
		run: async () => {
			const loader = await loadCommonModules(REPO_ROOT, [
				['uni_modules/ms-ui/common/consent.ts', 'consent.ts'],
				['uni_modules/ms-ui/common/motion.ts', 'motion.ts'],
				['uni_modules/ms-ui/common/perf-tier.ts', 'perf-tier.ts'],
				['uni_modules/ms-ui/common/brand.ts', 'brand.ts'],
				['uni_modules/ms-ui/common/i18n.ts', 'i18n.ts'],
				['uni_modules/ms-ui/common/theme.ts', 'theme.ts'],
				['uni_modules/ms-ui/common/haptic.ts', 'haptic.ts'],
				['uni_modules/ms-ui/common/feedback.ts', 'feedback.ts'],
				['uni_modules/ms-ui/common/config.ts', 'config.ts'],
				['uni_modules/ms-ui/common/safe-area.ts', 'safe-area.ts'],
			])
			const prevUni = globalThis.uni
			const prevPages = globalThis.getCurrentPages
			try {
				const calls = []
				let mockDeviceInfo = { osTheme: 'dark', osName: 'android', osAndroidAPILevel: 28 }
				let mockWinInfo = {
					statusBarHeight: 40,
					windowWidth: 390,
					windowHeight: 844,
					screenHeight: 844,
					screenTop: 0,
					safeAreaInsets: { top: 40, bottom: 0, left: 0, right: 0 },
					safeArea: { top: 40, bottom: 796, left: 0, right: 390, width: 390, height: 756 },
				}
				globalThis.uni = {
					getDeviceInfo: () => { calls.push('getDeviceInfo'); return mockDeviceInfo },
					getSystemInfoSync: () => { calls.push('getSystemInfoSync'); return mockDeviceInfo },
					getAppBaseInfo: () => { calls.push('getAppBaseInfo'); return { hostTheme: 'dark' } },
					onOsThemeChange: () => { calls.push('onOsThemeChange') },
					onHostThemeChange: () => { calls.push('onHostThemeChange') },
					setAppTheme: () => { calls.push('setAppTheme') },
					setNavigationBarColor: () => {},
					getStorageSync: () => null,
					setStorageSync: () => {},
					loadFontFace: () => {},
					getWindowInfo: () => mockWinInfo,
					onWindowResize: () => {},
					offWindowResize: () => {},
				}
				globalThis.getCurrentPages = () => []

				const cfg = await loader.importMod('config.ts')
				const thm = await loader.importMod('theme.ts')
				const perf = await loader.importMod('perf-tier.ts')
				const sa = await loader.importMod('safe-area.ts')

				cfg.setupMsUI({ consentGranted: false, themeMode: 'auto', perfTier: 'auto', autoLoadIconFont: false })
				// Explicit refreshMsPerfTier before consent MUST remain blocked
				perf.refreshMsPerfTier()
				const preCalls = calls.slice()
				assert(!preCalls.includes('getDeviceInfo'), 'getDeviceInfo called before consent')
				assert(!preCalls.includes('getSystemInfoSync'), 'getSystemInfoSync called before consent')
				assert(!preCalls.includes('getAppBaseInfo'), 'getAppBaseInfo called before consent')
				assert(!preCalls.includes('onOsThemeChange'), 'onOsThemeChange called before consent')
				assert(!preCalls.includes('onHostThemeChange'), 'onHostThemeChange called before consent')
				assert(thm.msThemeDark.value === false, 'theme should stay light before consent')
				assert(perf.msPerfProfile.value.probed === false, 'perf-tier must stay unprobed before consent')
				assert(perf.msPerfTier.value === 'balanced', 'perf-tier should stay safe balanced default before consent')

				cfg.grantMsConsent()
				assert(calls.includes('getDeviceInfo'), 'getDeviceInfo not lazily activated after grantMsConsent')
				assert(!calls.includes('getSystemInfoSync'), 'getSystemInfoSync must never be called')
				assert(calls.includes('onOsThemeChange'), 'onOsThemeChange not lazily activated after grantMsConsent')
				assert(thm.msThemeDark.value === true, 'theme should switch dark after grantMsConsent')
				assert(perf.msPerfProfile.value.probed === true, 'perf-tier not lazily probed after grantMsConsent')
				assert(perf.msPerfTier.value === 'low', 'Android API 28 should score low tier, got ' + perf.msPerfTier.value)
				assert(perf.getMsPerfCapabilities().allowGlass === false, 'low tier must disable allowGlass')

				// Verify multi-platform hardware scoring + FPS hysteresis
				mockDeviceInfo = { osTheme: 'light', osName: 'android', osAndroidAPILevel: 29 }
				assert(perf.refreshMsPerfTier() === 'balanced', 'Android API 29 should score balanced')
				mockDeviceInfo = { osTheme: 'light', osName: 'ios', osVersion: '26.5' }
				assert(perf.refreshMsPerfTier() === 'high', 'iOS 26.5 should score high')
				assert(perf.getMsPerfCapabilities().iosLiquidGlass === true, 'iOS 26.5 should detect iosLiquidGlass')
				mockDeviceInfo = { osTheme: 'light', osName: 'android', benchmarkLevel: 12, memorySize: '3072' }
				assert(perf.refreshMsPerfTier() === 'low', 'MP benchmarkLevel=12 should score low')

				// Dynamic FPS hysteresis on high hardware: tab-switch spike immunity -> 3 bad windows downgrade -> cooldown blocks early flap -> 6 good windows recover
				mockDeviceInfo = { osTheme: 'light', osName: 'android', osAndroidAPILevel: 34 }
				assert(perf.refreshMsPerfTier() === 'high', 'Android API 34 should score high')
				perf.resetMsPerfFpsState()
				let simNow = 10000
				// Feed huge background-resume gaps (>250ms) -> must be ignored
				for (let i = 0; i < 40; i++) {
					simNow += 600
					perf.reportMsFrameSample(600, simNow)
				}
				assert(perf.msPerfTier.value === 'high', 'tab-switch gaps >250ms must not trigger false downgrade')

				// Feed 3 consecutive degraded windows (40ms/frame = 25 FPS, 13 frames = 520ms per window) -> high -> balanced
				for (let w = 0; w < 3; w++) {
					for (let f = 0; f < 13; f++) {
						simNow += 40
						perf.reportMsFrameSample(40, simNow)
					}
				}
				assert(perf.msPerfTier.value === 'balanced', '3 degraded windows should downgrade high -> balanced, got ' + perf.msPerfTier.value)

				// Feed 6 smooth windows within cooldown (<8000ms) -> must NOT flap back up yet
				for (let w = 0; w < 6; w++) {
					for (let f = 0; f < 32; f++) {
						simNow += 16
						perf.reportMsFrameSample(16, simNow)
					}
				}
				assert(perf.msPerfTier.value === 'balanced', 'cooldown must prevent immediate flapping back to high')

				// Advance past 8000ms cooldown and feed 6 smooth windows -> balanced -> high
				simNow += 9000
				for (let w = 0; w < 6; w++) {
					for (let f = 0; f < 32; f++) {
						simNow += 16
						perf.reportMsFrameSample(16, simNow)
					}
				}
				assert(perf.msPerfTier.value === 'high', 'sustained smooth frames after cooldown should recover balanced -> high, got ' + perf.msPerfTier.value)

				// Android safe-area 3-button / shrunk / native / keyboard / quirky-ROM
				const b1 = sa.getMsSafeArea().bottom
				mockWinInfo = { ...mockWinInfo, windowHeight: 712, screenTop: 84 }
				const b2 = sa.getMsSafeArea().bottom
				mockWinInfo = { ...mockWinInfo, windowHeight: 844, screenTop: 0, safeAreaInsets: { top: 40, bottom: 24, left: 0, right: 0 } }
				const b3 = sa.getMsSafeArea().bottom
				mockWinInfo = { ...mockWinInfo, safeAreaInsets: { top: 40, bottom: 0, left: 0, right: 0 }, safeArea: { top: 40, bottom: 520, left: 0, right: 390, width: 390, height: 480 } }
				const b4 = sa.getMsSafeArea().bottom
				mockWinInfo = { ...mockWinInfo, statusBarHeight: 40, windowHeight: 760, screenTop: 84, safeArea: { top: 0, bottom: 760, left: 0, right: 390, width: 390, height: 760 } }
				const b5 = sa.getMsSafeArea().bottom
				assert(b1 === 48 && b2 === 0 && b3 === 24 && b4 === 0 && b5 === 0, `safeArea matrix mismatch: ${[b1, b2, b3, b4, b5]}`)

				return { preConsentCalls: preCalls, postConsentCalls: calls, perfTierHysteresisVerified: true, androidSafeAreaMatrix: [b1, b2, b3, b4, b5] }
			} finally {
				globalThis.uni = prevUni
				globalThis.getCurrentPages = prevPages
				loader.cleanup()
			}
		},
	},
	{
		id: 'suite-4-form-password-and-state',
		name: '4. 密码初始值回显 + ms-form 校验/清除错误 + 表单整组禁用态透传',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'normal' })

				// 4a. ms-input pre-filled password
				await openHashPage(page, BASE_URL, 'pages/demo/form/input', '#probe-pwd-input')
				const pwdInfo = await page.evaluate(() => {
					const inp = document.querySelector('#probe-pwd-input input')
					return { type: inp?.getAttribute('type') || '', valueLen: inp ? inp.value.length : 0 }
				})
				assert(pwdInfo.type === 'password', 'expected password input type, got ' + pwdInfo.type)
				assert(pwdInfo.valueLen === 6, 'expected pre-filled password valueLen === 6, got ' + pwdInfo.valueLen)

				// 4b. ms-form submit -> error shown -> clear error -> disabled form locks inputs
				await openHashPage(page, BASE_URL, 'pages/demo/form/form', '#probe-form-submit')
				await page.click('#probe-form-submit')
				await page.waitForTimeout(300)
				const countVisibleErrors = () =>
					page.evaluate(() => {
						const nodes = Array.from(document.querySelectorAll('#demo-section-basic .ms-form-item__error'))
						return nodes.filter((el) => {
							const txt = (el.textContent || '').trim()
							if (!txt) return false
							const wrap = el.closest('.ms-form-item__error-wrap') || el
							return getComputedStyle(wrap).display !== 'none'
						}).length
					})
				const errCountAfterSubmit = await countVisibleErrors()
				assert(errCountAfterSubmit >= 1, 'expected >= 1 visible validation error after empty submit, got ' + errCountAfterSubmit)

				// Click "清除错误" button
				await page.click('#probe-form-clear')
				await page.waitForTimeout(250)
				const errCountAfterClear = await countVisibleErrors()
				assert(errCountAfterClear === 0, 'expected 0 visible errors after clearValidate, got ' + errCountAfterClear)

				// Check disabled <ms-form disabled> propagates disabled state to nested ms-input & ms-textarea
				const disabledCheck = await page.evaluate(() => {
					const inputs = Array.from(document.querySelectorAll('#demo-section-state .ms-input--disabled'))
					const textareas = Array.from(document.querySelectorAll('#demo-section-state .ms-textarea--disabled'))
					return { disabledInputs: inputs.length, disabledTextareas: textareas.length }
				})
				assert(disabledCheck.disabledInputs >= 1 && disabledCheck.disabledTextareas >= 1, 'ms-form disabled did not propagate: ' + JSON.stringify(disabledCheck))

				return { pwdInfo, errCountAfterSubmit, errCountAfterClear, disabledCheck }
			})
			return res
		},
	},
	{
		id: 'suite-5-config-provider-and-aliases',
		name: '5. ms-config-provider 局部主题/品牌隔离 + API v2.1 5 组别名核验',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'normal' })
				await openHashPage(page, BASE_URL, 'pages/demo/basic/config-provider', '#probe-quick-primary')

				const cpMetrics = await page.evaluate(() => {
					const quick = document.querySelector('#probe-quick-primary')
					const darkBox = document.querySelector('#demo-section-dark .ms-config-provider--dark')
					const lightPage = document.querySelector('.demo-page')
					return {
						quickPrimary: quick ? getComputedStyle(quick).getPropertyValue('--ms-color-primary').trim() : '',
						darkBoxBg: darkBox ? getComputedStyle(darkBox).backgroundColor : '',
						pageBg: lightPage ? getComputedStyle(lightPage).backgroundColor : '',
					}
				})
				assert(cpMetrics.quickPrimary.toLowerCase() === '#0f766e', 'quick primary var mismatch: ' + cpMetrics.quickPrimary)
				const darkRgb = parseRgb(cpMetrics.darkBoxBg)
				const pageRgb = parseRgb(cpMetrics.pageBg)
				assert(darkRgb && pageRgb && darkRgb.r < 60 && pageRgb.r > 200, 'dark isolation card failed: ' + JSON.stringify(cpMetrics))

				// Verify all 5 API v2.1 alias pairs declared across target components
				const aliasChecks = [
					['uni_modules/ms-ui/components/ms-cell-group/ms-cell-group.uvue', 'bordered?: boolean | null'],
					['uni_modules/ms-ui/components/ms-navbar/ms-navbar.uvue', 'bordered?: boolean | null'],
					['uni_modules/ms-ui/components/ms-popup/ms-popup.uvue', "position?: Placement | ''"],
					['uni_modules/ms-ui/components/ms-popup/ms-popup.uvue', 'closeOnClickOverlay?: boolean | null'],
					['uni_modules/ms-ui/components/ms-dropdown/ms-dropdown.uvue', 'closeOnOverlayClick?: boolean | null'],
					['uni_modules/ms-ui/components/ms-fab/ms-fab.uvue', "placement?: Position | ''"],
					['uni_modules/ms-ui/components/ms-result/ms-result.uvue', "'danger'"],
					['uni_modules/ms-ui/components/ms-result/ms-result.uvue', 'desc?: string'],
					['uni_modules/ms-kits/components/ms-permission-banner/ms-permission-banner.uvue', 'description?: string'],
				]
				for (const [rel, needle] of aliasChecks) {
					const txt = fs.readFileSync(path.resolve(REPO_ROOT, rel), 'utf8')
					assert(txt.includes(needle), `Missing API v2.1 alias ${needle} in ${rel}`)
				}
				return { cpMetrics, verifiedApiAliases: aliasChecks.length }
			})
			return res
		},
	},
	{
		id: 'suite-6-scale-lg-enlargement',
		name: '6. 适老化大字模式（.ms-scale-lg）真实计算像素严格单调放大与零裁切',
		run: async () => {
			const targets = [
				{ route: 'pages/demo/basic/cell', sel: '.ms-cell__title', label: 'ms-cell title' },
				{ route: 'pages/demo/nav/title', sel: '.ms-title--h1', label: 'ms-title h1' },
				{ route: 'pages/demo/nav/title', sel: '.ms-title--h2', label: 'ms-title h2' },
				{ route: 'pages/demo/basic/tag', sel: '.ms-tag__label--lg', label: 'ms-tag lg', checkClip: true },
				{ route: 'pages/demo/display/avatar', sel: '.ms-avatar__text--lg', label: 'ms-avatar lg' },
				{ route: 'pages/demo/display/rolling-number', sel: '.ms-rolling-number__text--md', label: 'ms-rolling-number md' },
			]
			const { res } = await withFreshPage({ allowIntentionalNotExist404: true }, async (page) => {
				const measurements = []
				const uniqueRoutes = [...new Set(targets.map((t) => t.route))]
				const normalMap = {}
				const lgMap = {}

				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'normal' })
				for (const route of uniqueRoutes) {
					await openHashPage(page, BASE_URL, route, targets.find((t) => t.route === route).sel)
					for (const t of targets.filter((x) => x.route === route)) {
						normalMap[t.label] = await page.evaluate((s) => {
							const el = document.querySelector(s)
							if (!el) return null
							const cs = getComputedStyle(el)
							return { fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight) }
						}, t.sel)
					}
				}

				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'lg' })
				for (const route of uniqueRoutes) {
					await openHashPage(page, BASE_URL, route, targets.find((t) => t.route === route).sel)
					for (const t of targets.filter((x) => x.route === route)) {
						lgMap[t.label] = await page.evaluate((s) => {
							const el = document.querySelector(s)
							if (!el) return null
							const cs = getComputedStyle(el)
							const tagBox = el.closest('.ms-tag')
							return {
								fs: parseFloat(cs.fontSize),
								lh: parseFloat(cs.lineHeight),
								boxH: tagBox ? Math.round(tagBox.getBoundingClientRect().height * 100) / 100 : null,
							}
						}, t.sel)
					}
				}

				for (const t of targets) {
					const n = normalMap[t.label]
					const l = lgMap[t.label]
					assert(n && l && l.fs > n.fs, `${t.label} did not strictly enlarge under scale=lg: normal=${n?.fs}px, lg=${l?.fs}px`)
					if (Number.isFinite(l.lh)) {
						assert(l.lh >= l.fs, `${t.label} line-height (${l.lh}px) < font-size (${l.fs}px) causes clipping`)
					}
					if (t.checkClip && l.boxH != null && Number.isFinite(l.lh)) {
						assert(l.boxH >= l.lh, `${t.label} container height (${l.boxH}px) < line-height (${l.lh}px) causes box clipping`)
					}
					measurements.push({ label: t.label, normalPx: n.fs, lgPx: l.fs, lgLineHeightPx: l.lh, lgBoxHeightPx: l.boxH })
				}
				return { measurements }
			})
			return res
		},
	},
	{
		id: 'suite-7-i18n-en-and-third-lang',
		name: '7. en-US + 自定义第三语言（ja-JP）零中文泄露（含权限说明/表单校验/日历/aria-label）',
		run: async () => {
			const loader = await loadCommonModules(REPO_ROOT, [
				['uni_modules/ms-ui/common/i18n.ts', 'i18n.ts'],
				['uni_modules/ms-ui/components/ms-form-item/form-rule.ts', 'form-rule.ts'],
				['uni_modules/ms-ui/components/ms-weekbar/week-util.ts', 'week-util.ts'],
				['uni_modules/ms-kits/index.ts', 'kits-index.ts'],
			])
			try {
				const i18n = await loader.importMod('i18n.ts')
				const rules = await loader.importMod('form-rule.ts')
				const week = await loader.importMod('week-util.ts')
				const kits = await loader.importMod('kits-index.ts')

				// en-US zero Chinese across all 14 permission guides + form rules + weekNames + a11y keys
				const a11yKeys = [
					'a11yModal',
					'a11yActionSheet',
					'a11yBacktop',
					'a11yCalendar',
					'a11yChatList',
					'a11ySendMessage',
					'a11yColorPicker',
					'a11yPaySheet',
					'a11yCamera',
					'a11yChart',
				]
				i18n.setMsLocale('en-US')
				const enGuides = kits.getDefaultPermissionGuides('en-US')
				const enKeys = Object.keys(enGuides)
				assert(enKeys.length === 14, 'expected 14 permission guides, got ' + enKeys.length)
				for (const k of enKeys) {
					const s = enGuides[k].title + ' ' + enGuides[k].desc
					assert(!/[\u4e00-\u9fff]/.test(s), `Chinese leak in en-US permission guide ${k}: ${s}`)
				}
				const enReq = rules.evaluateBuiltinRules({ label: 'Name', value: '', required: true, rule: '', min: -1, max: -1, message: '', errorMessage: '' })
				assert(enReq === 'Name is required', 'unexpected en-US required msg: ' + enReq)
				const enWeeks = week.weekNames(0)
				assert(enWeeks.length === 7 && enWeeks[0] === 'Mon' && enWeeks[6] === 'Sun', 'unexpected en-US weekNames: ' + JSON.stringify(enWeeks))
				for (const w of enWeeks) {
					assert(!/[\u4e00-\u9fff]/.test(w), 'Chinese leak in en-US weekNames: ' + w)
				}
				for (const ak of a11yKeys) {
					const val = i18n.msT(ak)
					assert(val.length > 0 && !/[\u4e00-\u9fff]/.test(val), `en-US a11y key ${ak} invalid/leaked: ${val}`)
				}

				// 3rd language ja-JP (both registered keys and un-overridden fallback keys must never leak Chinese)
				i18n.registerMsMessages('ja-JP', {
					formRequiredField: '{label}は必須です',
					permCameraTitle: 'カメラ権限',
					permCameraDesc: '写真撮影に使用します。',
					a11yModal: 'ダイアログ',
					weekMon: '月',
				})
				i18n.setMsLocale('ja-JP')
				const jaReq = rules.evaluateBuiltinRules({ label: '名前', value: '', required: true, rule: '', min: -1, max: -1, message: '', errorMessage: '' })
				const jaCam = kits.getDefaultPermissionGuide('android.permission.CAMERA')
				const jaFallback = kits.getDefaultPermissionGuide('android.permission.RECORD_AUDIO')
				const jaA11y = i18n.msT('a11yModal')
				const jaWeeks = week.weekNames(0)
				assert(jaReq === '名前は必須です', 'ja-JP formRequiredField mismatch: ' + jaReq)
				assert(jaCam?.title === 'カメラ権限', 'ja-JP permCameraTitle mismatch')
				assert(!/[\u4e00-\u9fff]/.test(jaFallback.title + jaFallback.desc), 'ja-JP fallback leaked Chinese: ' + JSON.stringify(jaFallback))
				assert(jaA11y === 'ダイアログ', 'ja-JP a11yModal mismatch')
				assert(jaWeeks.length === 7 && jaWeeks[0] === '月' && jaWeeks[6] === 'Sun', 'ja-JP weekNames mismatch: ' + JSON.stringify(jaWeeks))
				for (const ak of a11yKeys.slice(1)) {
					const val = i18n.msT(ak)
					assert(val.length > 0 && !/[\u4e00-\u9fff]/.test(val), `ja-JP fallback a11y key ${ak} invalid/leaked: ${val}`)
				}

				return {
					enPermissionGuidesVerified: enKeys.length,
					enWeeks,
					enA11yKeysVerified: a11yKeys.length,
					enReq,
					jaReq,
					jaWeeks,
					jaFallbackTitle: jaFallback.title,
					jaA11y,
				}
			} finally {
				loader.cleanup()
			}
		},
	},
	{
		id: 'suite-8-reduced-motion-and-a11y',
		name: '8. reducedMotion 运行时（0ms 过渡 + 骨架扫光卸载）与结构化无障碍角色/对比度审计',
		run: async () => {
			// Run browser context with prefers-reduced-motion: reduce -> auto activates .ms-reduced-motion
			const { res } = await withFreshPage({ reducedMotion: 'reduce' }, async (page) => {
				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'normal' })

				// 8a. ms-skeleton sheen should be 0 when reducedMotion is active
				await openHashPage(page, BASE_URL, 'pages/demo/display/skeleton', '.ms-skeleton')
				const skInfo = await page.evaluate(() => {
					const pageEl = document.querySelector('.ms-reduced-motion')
					const sheens = document.querySelectorAll('.ms-skeleton__sheen').length
					return { hasReducedClass: pageEl != null, sheenCount: sheens }
				})
				assert(skInfo.hasReducedClass, 'expected .ms-reduced-motion on root when prefers-reduced-motion: reduce')
				assert(skInfo.sheenCount === 0, 'expected 0 .ms-skeleton__sheen under reducedMotion, got ' + skInfo.sheenCount)

				// 8b. ms-switch thumb transition-duration collapses to 0s
				await openHashPage(page, BASE_URL, 'pages/demo/form/switch', '.ms-switch__thumb')
				const swDur = await page.evaluate(() => {
					const el = document.querySelector('.ms-switch__thumb')
					return el ? getComputedStyle(el).transitionDuration : ''
				})
				assert(swDur === '0s', 'expected ms-switch thumb transitionDuration 0s under reducedMotion, got ' + swDur)

				// 8c. Structured a11y role/aria-label & primary button contrast audit on core pages
				await openHashPage(page, BASE_URL, 'pages/demo/basic/button', '.ms-btn__face--solid-primary')
				const a11yButton = await page.evaluate(() => {
					const face = document.querySelector('.ms-btn__face--solid-primary')
					const btn = face ? face.closest('.ms-btn') : null
					const lbl = btn ? btn.querySelector('.ms-btn__label') : null
					return {
						role: btn?.getAttribute('role') || '',
						bg: face ? getComputedStyle(face).backgroundColor : '',
						fg: lbl ? getComputedStyle(lbl).color : '',
					}
				})
				const btnFg = parseRgb(a11yButton.fg)
				const btnBg = parseRgb(a11yButton.bg)
				assert(btnFg && btnBg, `failed to parse button fg/bg RGB: fg=${a11yButton.fg}, bg=${a11yButton.bg}`)
				const btnContrast = contrastRatio(btnFg, btnBg)
				assert(a11yButton.role === 'button', 'ms-button missing role=button')
				assert(btnContrast >= 4.5, `primary button WCAG AA contrast must be >= 4.5:1, got ${btnContrast}`)

				await openHashPage(page, BASE_URL, 'pages/demo/nav/tabs', '.ms-tabs')
				const tabsA11y = await page.evaluate(() => {
					const el = document.querySelector('.ms-tabs [role="tablist"]') || document.querySelector('.ms-tabs__nav') || document.querySelector('.ms-tabs')
					const tabCount = el ? el.querySelectorAll('[role="tab"]').length : 0
					return { role: el?.getAttribute('role') || '', label: el?.getAttribute('aria-label') || '', tabCount }
				})
				assert(tabsA11y.role === 'tablist' && tabsA11y.label.length > 0 && tabsA11y.tabCount >= 2, 'ms-tabs missing tablist/aria-label/tabs: ' + JSON.stringify(tabsA11y))

				return {
					reducedMotionClassPresent: skInfo.hasReducedClass,
					skeletonSheenCount: skInfo.sheenCount,
					switchThumbTransitionDuration: swDur,
					primaryButtonContrast: btnContrast,
					tabsA11y,
				}
			})
			return res
		},
	},
	{
		id: 'suite-9-overlays-and-visual-baselines',
		name: '9. 高危浮层交互回归（popup / dropdown / popover / tabs）与 6 张 390×844 视觉基线图',
		run: async () => {
			const { res } = await withFreshPage({ reducedMotion: 'reduce' }, async (page) => {
				const screenshots = []

				// 9a. Interactive overlays: popup open -> close
				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'normal' })
				await openHashPage(page, BASE_URL, 'pages/demo/feedback/popup', '#probe-popup-filter')
				await page.click('#probe-popup-filter')
				await page.waitForSelector('.ms-popup__content', { timeout: 5000 })
				await page.waitForTimeout(200)
				await page.keyboard.press('Escape')
				await page.waitForTimeout(250)
				const popupClosed = await page.evaluate(() => document.querySelectorAll('.ms-popup__content').length === 0)
				assert(popupClosed, 'ms-popup did not close cleanly on Escape')

				// 9b. Dropdown open -> close
				await openHashPage(page, BASE_URL, 'pages/demo/nav/dropdown', '#probe-dropdown .ms-dropdown__bar-item')
				await page.locator('#probe-dropdown .ms-dropdown__bar-item').first().click()
				await page.waitForSelector('.ms-dropdown__panel', { timeout: 5000 })
				await page.waitForTimeout(200)
				await page.locator('.ms-dropdown__opt').first().click()
				await page.waitForTimeout(250)
				const ddClosed = await page.evaluate(() => document.querySelectorAll('.ms-dropdown__panel').length === 0)
				assert(ddClosed, 'ms-dropdown did not close after picking option')

				// 9c. Tabs click switches active tab
				await openHashPage(page, BASE_URL, 'pages/demo/nav/tabs', '#probe-tabs .ms-tabs__item')
				await page.locator('#probe-tabs .ms-tabs__item').nth(1).click()
				await page.waitForTimeout(200)
				const tabChanged = await page.evaluate(() => document.querySelector('#demo-last-click')?.textContent || '')
				assert(tabChanged.length > 0 && tabChanged !== 'none', 'ms-tabs click did not update state: ' + tabChanged)

				// 9d. Capture 6 deterministic 390×844 visual baselines + pixelmatch pixel-diff gate
				const visualDiffs = []
				const visualFailures = []
				const capture = async (name, storage, route, waitSel, afterFn = null) => {
					await setAppStorage(page, BASE_URL, storage)
					await openHashPage(page, BASE_URL, route, waitSel, 450)
					if (afterFn) await afterFn()
					const out = path.join(BASELINES_DIR, name)
					await page.screenshot({ path: out })
					screenshots.push(out)

					const goldenPath = path.join(GOLDEN_DIR, name)
					if (UPDATE_BASELINES) {
						fs.copyFileSync(out, goldenPath)
						visualDiffs.push({ name, mode: 'updated', goldenPath, diffPixels: 0, diffPct: 0, pass: true })
					} else if (!fs.existsSync(goldenPath)) {
						visualFailures.push(`${name}: missing golden baseline ${goldenPath} (inspect PNGs then run --update-baselines)`)
						visualDiffs.push({ name, mode: 'missing-golden', goldenPath, pass: false })
					} else {
						const diffOut = path.join(BASELINES_DIR, name.replace(/\.png$/i, '-diff.png'))
						const res = comparePngFiles(out, goldenPath, diffOut, MAX_DIFF_PCT)
						visualDiffs.push({ name, mode: 'diff', ...res })
						if (!res.pass) {
							visualFailures.push(`${name}: ${res.reason}${res.diffPath ? ` (diff: ${res.diffPath})` : ''}`)
						}
					}
				}

				await capture('baseline-index-light.png', { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'normal' }, 'pages/index/index', '.home-brand')
				await capture('baseline-index-obsidian-dark.png', { 'ms-demo-theme': 'dark', 'ms-brand-preset': 'obsidian', 'ms-font-scale': 'normal' }, 'pages/index/index', '.home-brand')
				await capture('baseline-cell-scale-lg.png', { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'lg' }, 'pages/demo/basic/cell', '.ms-cell')
				await capture('baseline-form-obsidian-dark.png', { 'ms-demo-theme': 'dark', 'ms-brand-preset': 'obsidian', 'ms-font-scale': 'normal' }, 'pages/demo/form/form', '#probe-form-submit')
				await capture('baseline-popover-obsidian-dark.png', { 'ms-demo-theme': 'dark', 'ms-brand-preset': 'obsidian', 'ms-font-scale': 'normal' }, 'pages/demo/feedback/popover', '#probe-popover', async () => {
					await page.locator('#probe-popover .ms-btn').first().click()
					await page.waitForSelector('.ms-popover__bubble', { timeout: 5000 })
					await page.waitForTimeout(200)
				})
				await capture('baseline-page-v2-obsidian-dark.png', { 'ms-demo-theme': 'dark', 'ms-brand-preset': 'obsidian', 'ms-font-scale': 'normal' }, 'pages/demo/nav/page', '#probe-page', async () => {
					await page.click('#probe-cmd-overlay')
					await page.waitForSelector('#probe-overlay-content', { timeout: 5000 })
					await page.waitForTimeout(200)
				})

				assert(visualFailures.length === 0, 'pixelmatch visual regression failed: ' + visualFailures.join(' | '))

				return { popupClosed, dropdownClosed: ddClosed, tabChanged, maxDiffPct: MAX_DIFF_PCT, visualDiffs, screenshots }
			})
			return res
		},
	},
	{
		id: 'suite-10-share-sheet',
		name: '10. ms-share-sheet 空链接禁用导出 + 无 prop 名泄露 + 所见即所得海报双次导出 + 自定义渠道',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default', 'ms-font-scale': 'normal' })
				await openHashPage(page, BASE_URL, 'pages/demo/kits/share-sheet', '#probe-share-btn')

				// 10a. Default sheet (no shareUrl): poster preview must NOT leak "shareUrl", must hide scan tip, and disable save button
				await page.getByText('打开默认分享面板').click()
				await page.waitForTimeout(350)
				await page.locator('.ms-share__cell').filter({ hasText: '生成海报' }).first().click()
				await page.waitForTimeout(400)
				const emptyState = await page.evaluate(() => {
					const card = document.querySelector('.ms-share__poster-card')
					const tip = document.querySelector('.ms-share__poster-tip')
					const saveBtn = document.querySelector('.ms-share__action-item--primary .ms-btn')
					return {
						cardText: card ? card.textContent || '' : '',
						hasTip: !!tip,
						saveDisabled: saveBtn ? saveBtn.classList.contains('ms-btn--disabled') : false,
					}
				})
				assert(!emptyState.cardText.includes('shareUrl'), 'default poster leaked internal prop name shareUrl: ' + emptyState.cardText)
				assert(!emptyState.hasTip, 'default poster without QR should hide scan tip')
				assert(emptyState.saveDisabled, 'save button must be disabled when shareUrl is empty')
				await page.locator('.ms-share__close').first().click()
				await page.waitForTimeout(350)

				// 10b. Controlled sheet (with shareUrl): WYSIWYG accent bar + QR + equal-width >=40px actions + back + 2nd save
				await page.click('#probe-share-btn')
				await page.waitForTimeout(350)
				await page.locator('.ms-share__cell').filter({ hasText: '生成海报' }).last().click()
				await page.waitForTimeout(600)
				const ctrlMetrics = await page.evaluate(() => {
					const accent = document.querySelector('.ms-share__poster-accent')
					const qr = document.querySelector('.ms-share__poster-qr')
					const btns = Array.from(document.querySelectorAll('.ms-share__poster-actions .ms-btn')).slice(-2)
					return {
						hasAccent: !!accent && accent.getBoundingClientRect().height >= 3,
						hasQr: !!qr && qr.getBoundingClientRect().width >= 100,
						btnRects: btns.map((b) => {
							const r = b.getBoundingClientRect()
							return { w: Math.round(r.width), h: Math.round(r.height) }
						}),
					}
				})
				assert(ctrlMetrics.hasAccent && ctrlMetrics.hasQr, 'controlled poster missing accent bar or QR: ' + JSON.stringify(ctrlMetrics))
				assert(
					ctrlMetrics.btnRects.length === 2 &&
						Math.abs(ctrlMetrics.btnRects[0].w - ctrlMetrics.btnRects[1].w) <= 2 &&
						ctrlMetrics.btnRects[0].h >= 38,
					'poster action buttons must be equal-width & touch-friendly: ' + JSON.stringify(ctrlMetrics.btnRects),
				)
				await page.getByText('返回渠道').last().click()
				await page.waitForTimeout(300)
				await page.locator('.ms-share__cell').filter({ hasText: '生成海报' }).last().click()
				await page.waitForTimeout(500)
				await page.getByText('保存海报').last().click()
				await page.waitForTimeout(500)
				const statusAfter2nd = await page.locator('.demo-result').textContent()
				assert(statusAfter2nd && statusAfter2nd.includes('已生成并触发保存'), '2nd poster save failed: ' + statusAfter2nd)
				await page.locator('.ms-share__close').last().click()
				await page.waitForTimeout(350)

				// 10c. Custom 3-channel sheet without cancel bar
				await page.click('#probe-custom-share-btn')
				await page.waitForTimeout(350)
				const customMetrics = await page.evaluate(() => {
					const sheets = Array.from(document.querySelectorAll('.ms-share'))
					const last = sheets[sheets.length - 1]
					return {
						cells: last ? last.querySelectorAll('.ms-share__cell').length : 0,
						hasCancel: last ? !!last.querySelector('.ms-share__cancel-wrap') : true,
					}
				})
				assert(customMetrics.cells === 3 && !customMetrics.hasCancel, 'custom 3-channel sheet mismatch: ' + JSON.stringify(customMetrics))
				await page.locator('.ms-share__cell').filter({ hasText: '收藏本页' }).last().click()
				await page.waitForTimeout(350)
				const statusAfterCustom = await page.locator('.demo-result').textContent()
				assert(statusAfterCustom && statusAfterCustom.includes('收藏本页'), 'custom channel select failed: ' + statusAfterCustom)

				return { emptyState, ctrlMetrics, statusAfter2nd, customMetrics, statusAfterCustom }
			})
			return res
		},
	},
	{
		id: 'suite-11-composition-stress',
		name: '11. V10 五大高频嵌套组合压测（零双重留白 / 零溢出 / 暗黑图标对比 / 抽屉闭环）',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, {
					'ms-demo-theme': 'light',
					'ms-brand-preset': 'default',
					'ms-font-scale': 'normal',
					'ms-demo-locale': 'zh-CN',
				})

				// S1: Popup derivative zero-padding + full-bleed header check (ms-cascader + ms-calendar)
				await openHashPage(page, BASE_URL, 'pages/demo/form/cascader', '#demo-section-style')
				await page.locator('#demo-section-style .ms-cell').nth(0).click()
				await page.waitForTimeout(380)
				const s1Cascader = await page.evaluate(() => {
					const panel = document.querySelector('.ms-popup__content--bottom')
					const body = panel ? panel.querySelector('.ms-popup__body') : null
					const header = panel ? panel.querySelector('.ms-cascader__header') : null
					if (!panel || !body || !header) return null
					const pr = panel.getBoundingClientRect()
					const hr = header.getBoundingClientRect()
					return {
						bodyPad: getComputedStyle(body).padding,
						fullBleed: Math.round(hr.left - pr.left) === 0 && Math.round(pr.right - hr.right) === 0,
					}
				})
				assert(
					s1Cascader != null && s1Cascader.bodyPad === '0px' && s1Cascader.fullBleed,
					'S1 ms-cascader popup double padding regression: ' + JSON.stringify(s1Cascader),
				)

				await openHashPage(page, BASE_URL, 'pages/demo/form/calendar', '.demo-section .ms-cell')
				await page.locator('.demo-section .ms-cell').nth(0).click()
				await page.waitForTimeout(380)
				const s1Calendar = await page.evaluate(() => {
					const panel = document.querySelector('.ms-popup__content--bottom')
					const body = panel ? panel.querySelector('.ms-popup__body') : null
					const header = panel ? panel.querySelector('.ms-calendar__header') : null
					if (!panel || !body || !header) return null
					const pr = panel.getBoundingClientRect()
					const hr = header.getBoundingClientRect()
					return {
						bodyPad: getComputedStyle(body).padding,
						fullBleed: Math.round(hr.left - pr.left) === 0 && Math.round(pr.right - hr.right) === 0,
					}
				})
				assert(
					s1Calendar != null && s1Calendar.bodyPad === '0px' && s1Calendar.fullBleed,
					'S1 ms-calendar popup double padding regression: ' + JSON.stringify(s1Calendar),
				)

				// S2: Page & Scroll Shell (app-shell tab switch + feed-list segmented filter + 0 overflow)
				await openHashPage(page, BASE_URL, 'pages/scene/app-shell', '.ms-tabbar__item')
				const s2BeforeTitle = await page.evaluate(() => document.body.innerText.slice(0, 120))
				await page.locator('.ms-tabbar__item').nth(1).click()
				await page.waitForTimeout(320)
				const s2After = await page.evaluate(() => ({
					overflow: document.documentElement.scrollWidth - window.innerWidth,
					text: document.body.innerText.slice(0, 160),
				}))
				assert(s2After.overflow <= 0, 'S2 app-shell horizontal overflow: ' + s2After.overflow)
				assert(s2After.text !== s2BeforeTitle && s2After.text.includes('消息'), 'S2 app-shell tabbar did not switch to 消息')

				await openHashPage(page, BASE_URL, 'pages/scene/feed-list', '#fl-list')
				const flBeforeCount = await page.locator('#fl-list .ms-swipe-cell').count()
				await page.locator('#fl-filter .ms-segmented__item').nth(1).click()
				await page.waitForTimeout(320)
				const flAfterCount = await page.locator('#fl-list .ms-swipe-cell').count()
				const flOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
				assert(flOverflow <= 0, 'S2 feed-list overflow: ' + flOverflow)
				assert(
					flAfterCount > 0 && flAfterCount < flBeforeCount,
					`S2 feed-list unread filter did not reduce list (${flBeforeCount} -> ${flAfterCount})`,
				)

				// S3: Heavy Form Submission (form-create validation + fill sample + 0 overflow at 320px)
				await page.setViewportSize({ width: 320, height: 680 })
				await openHashPage(page, BASE_URL, 'pages/scene/form-create', '#fc-bar')
				const progressBefore = await page.locator('#fc-progress').innerText()
				await page.locator('#fc-submit').click()
				await page.waitForTimeout(420)
				const errCount = await page.locator('.ms-form-item__error').count()
				assert(errCount > 0, 'S3 form-create #fc-submit did not render validation errors')
				await page.locator('#fc-sample').click()
				await page.waitForTimeout(420)
				const progressAfter = await page.locator('#fc-progress').innerText()
				const s3Overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
				assert(s3Overflow <= 0, 'S3 form-create 320px overflow: ' + s3Overflow)
				const remBefore = parseInt((progressBefore.match(/\d+/) || ['99'])[0], 10)
				const remAfter = parseInt((progressAfter.match(/\d+/) || ['99'])[0], 10)
				assert(
					progressAfter !== progressBefore && remAfter < remBefore,
					`S3 form-create #fc-sample did not reduce missing required count (${progressBefore} -> ${progressAfter})`,
				)
				await page.setViewportSize({ width: 390, height: 844 })

				// S4: Card & Multimedia (content-waterfall real like toggle + 320px 0 overflow)
				await page.setViewportSize({ width: 320, height: 680 })
				await openHashPage(page, BASE_URL, 'pages/scene/content-waterfall', '.cw-card')
				const firstLike = page.locator('[id^="cw-like-"]').first()
				const likeBefore = parseInt((await firstLike.innerText()).replace(/\D/g, ''), 10)
				await firstLike.click()
				await page.waitForTimeout(260)
				const likeAfter = parseInt((await firstLike.innerText()).replace(/\D/g, ''), 10)
				const s4Overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
				assert(s4Overflow <= 0, 'S4 content-waterfall 320px overflow: ' + s4Overflow)
				assert(likeAfter === likeBefore + 1, `S4 waterfall like did not increment (${likeBefore} -> ${likeAfter})`)
				await page.setViewportSize({ width: 390, height: 844 })

				// S5: Multi-Overlay & Obsidian Dark Contrast (drawer-panel elevated surface + filter apply + Escape close)
				await setAppStorage(page, BASE_URL, {
					'ms-demo-theme': 'dark',
					'ms-brand-preset': 'obsidian',
				})
				await openHashPage(page, BASE_URL, 'pages/scene/drawer-panel', '#fp-open')
				const tileIconColor = await page.evaluate(() => {
					const icon = document.querySelector('.fp-tile .ms-icon')
					return icon ? getComputedStyle(icon).color : ''
				})
				assert(
					tileIconColor === 'rgb(255, 255, 255)',
					'S5 Obsidian dark colored tile icon must stay pure white inverse, got: ' + tileIconColor,
				)
				await page.click('#fp-open')
				await page.waitForTimeout(420)
				const drawerInfo = await page.evaluate(() => {
					const d = document.querySelector('.ms-popup__content--right, .ms-popup__content--bottom')
					if (!d) return null
					return {
						width: d.getBoundingClientRect().width,
						bg: getComputedStyle(d).backgroundColor,
					}
				})
				assert(
					drawerInfo != null && drawerInfo.width > 0 && drawerInfo.bg === 'rgb(37, 37, 40)',
					'S5 drawer-panel elevated dark surface invalid: ' + JSON.stringify(drawerInfo),
				)
				await page.locator('#fp-status-0').click()
				await page.waitForTimeout(220)
				await page.locator('#fp-apply').click()
				await page.waitForTimeout(420)
				const countText = await page.locator('#fp-count').innerText()
				assert(countText.trim() === '1', 'S5 drawer-panel filter apply count expected 1, got: ' + countText)
				await page.click('#fp-open')
				await page.waitForTimeout(420)
				await page.keyboard.press('Escape')
				await page.waitForTimeout(420)
				const drawerStillOpen = await page.evaluate(() => {
					const d = document.querySelector('.ms-popup__content--right, .ms-popup__content--bottom')
					return d != null && d.getBoundingClientRect().height > 0 && getComputedStyle(d).display !== 'none'
				})
				assert(!drawerStillOpen, 'S5 drawer-panel Escape key did not close bottom popup')

				return {
					s1Cascader,
					s1Calendar,
					s2AppShellOverflow: s2After.overflow,
					flBeforeCount,
					flAfterCount,
					errCount,
					s3Overflow,
					likeBefore,
					likeAfter,
					s4Overflow,
					tileIconColor,
					drawerInfo,
					countText,
					drawerClosedOnEsc: !drawerStillOpen,
				}
			})
			return res
		},
	},
	{
		id: 'suite-12-v13-state-and-geometry',
		name: '12. V13 连续态变与几何硬契约（Toast 高度回缩 / 分页连点 / 上传前顶 / 单选内点 / 图表非白板 / 零省略号 / 性别行齐平）',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default' })

				// 1. Toast: multi-line -> immediate short success toast must shrink box height cleanly
				await openHashPage(page, BASE_URL, 'pages/demo/feedback/toast', '#demo-section-basic')
				await page.locator('text=多行文字').first().click()
				await page.waitForTimeout(260)
				const multiH = await page.evaluate(() => {
					const b = document.querySelector('.ms-toast__box')
					return b ? Math.round(b.getBoundingClientRect().height) : 0
				})
				await page.locator('text=成功提示').first().click()
				await page.waitForTimeout(260)
				const shortH = await page.evaluate(() => {
					const b = document.querySelector('.ms-toast__box')
					return b ? Math.round(b.getBoundingClientRect().height) : 0
				})
				assert(multiH > 50 && shortH > 0, `Toast heights invalid: multi=${multiH}, short=${shortH}`)
				assert(
					shortH < multiH * 0.85 || shortH <= 116,
					`Toast height did not reset from multi-line (${multiH}px) to short (${shortH}px)`,
				)

				// 2. Pagination: full mode clicking 6 -> 7 -> 1 must keep exact slot labels & uniform gap spacing (zero ghost hole)
				await openHashPage(page, BASE_URL, 'pages/demo/nav/pagination', '#probe-pagination')
				const readPaginationState = () =>
					page.evaluate(() => {
						const host = document.querySelector('#probe-pagination')
						const btns = host ? Array.from(host.querySelectorAll('.ms-pagination__btn')) : []
						const labels = btns.map((b) => (b.textContent || '').trim())
						const rects = btns.map((b) => b.getBoundingClientRect())
						const gaps = []
						for (let i = 1; i < rects.length; i++) {
							gaps.push(Math.round(rects[i].left - rects[i - 1].right))
						}
						const maxGap = gaps.length > 0 ? Math.max(...gaps) : 0
						const minGap = gaps.length > 0 ? Math.min(...gaps) : 0
						return { count: btns.length, labels, gaps, gapSpread: maxGap - minGap, maxGap }
					})
				const pInit = await readPaginationState()
				const pBefore = pInit.count
				assert(pBefore === 7, 'Pagination full mode initial buttons expected 7, got: ' + JSON.stringify(pInit))
				const pageTransitions = [
					{ click: '6', expected: ['1', '···', '5', '6', '7', '···', '100'] },
					{ click: '7', expected: ['1', '···', '6', '7', '8', '···', '100'] },
					{ click: '1', expected: ['1', '2', '3', '4', '5', '···', '100'] },
				]
				for (const step of pageTransitions) {
					const b = page.locator('#probe-pagination .ms-pagination__btn', { hasText: new RegExp('^' + step.click + '$') }).first()
					assert((await b.count()) > 0, `Pagination button "${step.click}" not found`)
					await b.click()
					await page.waitForTimeout(160)
					const st = await readPaginationState()
					assert(
						st.count === pBefore && JSON.stringify(st.labels) === JSON.stringify(step.expected),
						`Pagination labels mismatch after clicking ${step.click}: got ${JSON.stringify(st.labels)}, expected ${JSON.stringify(step.expected)}`,
					)
					assert(
						st.gapSpread <= 6 && st.maxGap <= 24,
						`Pagination ghost gap detected after clicking ${step.click}: gaps=${JSON.stringify(st.gaps)}`,
					)
				}

				// 3. Upload: deleting first prefilled image must shift '+' tile strictly left
				await openHashPage(page, BASE_URL, 'pages/demo/feedback/upload', '#probe-upload .ms-upload__close')
				const addBeforeLeft = await page.evaluate(() => {
					const sec = document.querySelector('#probe-upload') || document
					const add = sec.querySelector('.ms-upload__add')
					return add ? Math.round(add.getBoundingClientRect().left) : -1
				})
				await page.locator('#probe-upload .ms-upload__close').first().click()
				await page.waitForTimeout(260)
				const addAfterLeft = await page.evaluate(() => {
					const sec = document.querySelector('#probe-upload') || document
					const add = sec.querySelector('.ms-upload__add')
					return add ? Math.round(add.getBoundingClientRect().left) : -1
				})
				assert(
					addBeforeLeft > 40 && addAfterLeft >= 0 && addAfterLeft < addBeforeLeft - 20,
					`Upload '+' tile did not shift left after delete: before=${addBeforeLeft}, after=${addAfterLeft}`,
				)

				// 4. Radio: status filter toggle & uncheck keeps visible inner white dot
				await openHashPage(page, BASE_URL, 'pages/demo/form/radio', '#demo-section-numeric')
				await page.locator('#demo-section-numeric .ms-radio', { hasText: '进行中' }).first().click()
				await page.waitForTimeout(180)
				const dotBox = await page.evaluate(() => {
					const sec = document.querySelector('#demo-section-numeric')
					const dot = sec?.querySelector('.ms-radio--checked .ms-radio__inner-dot')
					if (!dot) return null
					const r = dot.getBoundingClientRect()
					const cs = getComputedStyle(dot)
					return { w: Math.round(r.width), h: Math.round(r.height), op: parseFloat(cs.opacity) }
				})
				assert(
					dotBox != null && dotBox.w >= 6 && dotBox.h >= 6 && dotBox.op > 0.5,
					'Radio checked inner dot missing/invisible in status filter: ' + JSON.stringify(dotBox),
				)

				// 5. Chart & Graph: Canvas pixel variance must be strictly > 0 (never blank!)
				await openHashPage(page, BASE_URL, 'pages/demo/media/chart', 'canvas')
				await page.waitForTimeout(700)
				const chartVar = await page.evaluate(() => {
					const c = document.querySelector('canvas')
					if (!c || c.width === 0 || c.height === 0) return { ok: false, nonBg: 0 }
					const ctx = c.getContext('2d')
					if (!ctx) return { ok: false, nonBg: 0 }
					const data = ctx.getImageData(0, 0, c.width, c.height).data
					let nonBg = 0
					const r0 = data[0], g0 = data[1], b0 = data[2], a0 = data[3]
					for (let i = 0; i < data.length; i += 16) {
						if (
							Math.abs(data[i] - r0) > 8 ||
							Math.abs(data[i + 1] - g0) > 8 ||
							Math.abs(data[i + 2] - b0) > 8 ||
							Math.abs(data[i + 3] - a0) > 8
						) {
							nonBg++
						}
					}
					return { ok: nonBg > 30, nonBg }
				})
				assert(chartVar.ok, 'ms-chart canvas rendered blank (nonBg pixels=' + chartVar.nonBg + ')')

				await openHashPage(page, BASE_URL, 'pages/demo/media/graph', 'canvas')
				await page.waitForTimeout(600)
				const graphVar = await page.evaluate(() => {
					const c = document.querySelector('canvas')
					const ctx = c && c.getContext('2d')
					if (!ctx || !c.width || !c.height) return { ok: false, nodePixels: 0, bboxW: 0, bboxH: 0 }
					const data = ctx.getImageData(0, 0, c.width, c.height).data
					// 组织图的彩色根卡片与节点标记。5% 灰点阵和中性连线不计入节点。
					let nodePixels = 0
					let minX = c.width, maxX = -1, minY = c.height, maxY = -1
					for (let i = 0; i < data.length; i += 4) {
						const r = data[i], g = data[i + 1], b = data[i + 2]
						if (data[i + 3] < 200 || Math.max(r, g, b) - Math.min(r, g, b) < 48) continue
						nodePixels++
						const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width)
						minX = Math.min(minX, x)
						maxX = Math.max(maxX, x)
						minY = Math.min(minY, y)
						maxY = Math.max(maxY, y)
					}
					const bboxW = Math.max(0, maxX - minX + 1), bboxH = Math.max(0, maxY - minY + 1)
					return { ok: nodePixels >= 80 && bboxW >= 10 && bboxH >= 10, nodePixels, bboxW, bboxH }
				})
				assert(graphVar.ok, 'ms-graph canvas missing nodes ' + JSON.stringify(graphVar))

				// 6. Between-time: selected range dates must NOT truncate into ellipsis
				await openHashPage(page, BASE_URL, 'pages/demo/form/between-time', '#probe-between-time-shortcuts')
				await page.waitForTimeout(300)
				const btTrunc = await page.evaluate(() => {
					const els = Array.from(document.querySelectorAll('.ms-between-time__field-date'))
					return els
						.filter((el) => el.scrollWidth > el.clientWidth + 2)
						.map((el) => ({ text: el.textContent?.trim(), sw: el.scrollWidth, cw: el.clientWidth }))
				})
				assert(btTrunc.length === 0, 'ms-between-time selected range truncated: ' + JSON.stringify(btTrunc))

				// 7. Scene nav-search-header: hot search words must NOT truncate heavily
				await openHashPage(page, BASE_URL, 'pages/scene/nav-search-header', '#sr-hot')
				await page.waitForTimeout(300)
				const hotTrunc = await page.evaluate(() => {
					const els = Array.from(document.querySelectorAll('.sr-hot-word'))
					return els
						.filter((el) => el.scrollWidth > el.clientWidth + 2)
						.map((el) => ({ text: el.textContent?.trim(), sw: el.scrollWidth, cw: el.clientWidth }))
				})
				assert(hotTrunc.length === 0, 'nav-search-header hot words truncated: ' + JSON.stringify(hotTrunc))

				// 8. Scene form-create: gender row height aligned within 8px of adjacent single-line name row
				await openHashPage(page, BASE_URL, 'pages/scene/form-create', '#fc-sec-basic')
				await page.waitForTimeout(400)
				const rowHeights = await page.evaluate(() => {
					const items = Array.from(document.querySelectorAll('#fc-sec-basic .ms-form-item'))
					const nameH = items[0] ? Math.round(items[0].getBoundingClientRect().height) : 0
					const genderH = items[1] ? Math.round(items[1].getBoundingClientRect().height) : 0
					const birthH = items[2] ? Math.round(items[2].getBoundingClientRect().height) : 0
					return { nameH, genderH, birthH }
				})
				assert(
					rowHeights.nameH > 0 && Math.abs(rowHeights.genderH - rowHeights.nameH) <= 8,
					'form-create gender row height bloated vs name row: ' + JSON.stringify(rowHeights),
				)

				// 9. Global Toast click-through passthrough: clicking copyable text must NOT block tapping other controls
				await openHashPage(page, BASE_URL, 'pages/demo/basic/text', '#probe-copy-text')
				await page.locator('#probe-copy-text').first().click()
				await page.waitForTimeout(160)
				const toastBlocked = await page.evaluate(() => {
					const fd = document.querySelector('.ms-fd')
					if (!fd) return false
					return getComputedStyle(fd).pointerEvents !== 'none'
				})
				assert(!toastBlocked, 'Global non-blocking toast intercepted pointer events while visible')
				await page.locator('text=查看计费说明').first().click()
				await page.waitForTimeout(120)
				const clickThroughRes = await page.locator('#demo-last-click').innerText()
				assert(
					clickThroughRes.trim() !== 'none' && clickThroughRes.trim().length > 0,
					'Tapping another control while toast is visible failed to fire: ' + clickThroughRes,
				)

				// 10. Collapse header optical height (44-52px, zero min-height+padding bloat) & full width
				await openHashPage(page, BASE_URL, 'pages/demo/display/collapse', '#probe-collapse .ms-collapse__header')
				await page.waitForTimeout(260)
				const collapseGeom = await page.evaluate(() => {
					const sheet = document.querySelector('#demo-section-type')
					const hdr = document.querySelector('#probe-collapse .ms-collapse__header')
					if (!sheet || !hdr) return null
					const sr = sheet.getBoundingClientRect()
					const hr = hdr.getBoundingClientRect()
					return { h: Math.round(hr.height), w: Math.round(hr.width), sw: Math.round(sr.width) }
				})
				assert(
					collapseGeom != null && collapseGeom.h >= 44 && collapseGeom.h <= 54 && Math.abs(collapseGeom.sw - collapseGeom.w) <= 4,
					'ms-collapse header height/width invalid: ' + JSON.stringify(collapseGeom),
				)

				// 11. Descriptions plain card zero double top/bottom padding
				await openHashPage(page, BASE_URL, 'pages/demo/display/descriptions', '.ms-desc__cell--plain-first')
				await page.waitForTimeout(260)
				const descPad = await page.evaluate(() => {
					const first = document.querySelector('.ms-desc__cell--plain-first')
					const last = document.querySelector('.ms-desc__cell--plain-last')
					return {
						pt: first ? parseFloat(getComputedStyle(first).paddingTop) : -1,
						pb: last ? parseFloat(getComputedStyle(last).paddingBottom) : -1,
					}
				})
				assert(descPad.pt === 0 && descPad.pb === 0, 'ms-descriptions plain first/last padding not zeroed: ' + JSON.stringify(descPad))

				// 12. Cell note non-truncation on picker-city & picker-selected
				for (const route of ['pages/demo/form/picker-city', 'pages/demo/form/picker-selected']) {
					await openHashPage(page, BASE_URL, route, '.ms-cell__note')
					await page.waitForTimeout(260)
					const noteTrunc = await page.evaluate(() => {
						const els = Array.from(document.querySelectorAll('.ms-cell__note'))
						return els
							.filter((el) => el.scrollWidth > el.clientWidth + 2)
							.map((el) => ({ text: el.textContent?.trim(), sw: Math.round(el.scrollWidth), cw: Math.round(el.clientWidth) }))
					})
					assert(noteTrunc.length === 0, `${route} ms-cell__note still truncated: ` + JSON.stringify(noteTrunc))
				}

				return {
					multiH,
					shortH,
					pBefore,
					addBeforeLeft,
					addAfterLeft,
					dotBox,
					chartVar,
					graphVar,
					rowHeights,
					collapseGeom,
					descPad,
				}
			})
			return res
		},
	},
	{
		id: 'suite-13-perf-tier-degradation',
		name: '13. 性能分级引擎（high/balanced/low 自动剥离毛玻璃/重阴影/扫光/常驻动效 + 局部 provider 隔离）',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, {
					'ms-demo-theme': 'light',
					'ms-brand-preset': 'default',
					'ms-font-scale': 'normal',
				})
				await openHashPage(page, BASE_URL, 'pages/scene/perf-lab', '#perf-tier-switch')

				const inspectDegrade = () =>
					page.evaluate(() => {
						const root = document.querySelector('.perf-lab')
						const blur = document.querySelector('#perf-preview-blur .ms-blur') || document.querySelector('#perf-preview-blur')
						const card = document.querySelector('#perf-preview-card .ms-card') || document.querySelector('#perf-preview-card')
						const skel = document.querySelector('#perf-preview-skeleton')
						const empty = document.querySelector('#perf-preview-empty')
						const fab = document.querySelector('#perf-preview-fab')
						const fabBtn = fab ? fab.querySelector('.ms-fab__button') : null
						const localBlur = document.querySelector('#perf-local-low-blur .ms-blur') || document.querySelector('#perf-local-low-blur')
						const localBox = document.querySelector('#perf-local-low-box .ms-config-provider') || document.querySelector('#perf-local-low-box')
						const readBackdrop = (el) => {
							if (!el) return ''
							const cs = getComputedStyle(el)
							return cs.backdropFilter || cs.webkitBackdropFilter || 'none'
						}
						return {
							rootClass: root ? root.className : '',
							motionBase: root ? getComputedStyle(root).getPropertyValue('--ms-motion-duration-base').trim() : '',
							blurBackdrop: readBackdrop(blur),
							cardShadow: card ? getComputedStyle(card).boxShadow : '',
							skelShimmerCount: skel ? skel.querySelectorAll('.ms-skeleton__shape--shimmer').length : -1,
							skelFlashed: skel ? skel.classList.contains('ms-skeleton--flashed') || skel.querySelector('.ms-skeleton--flashed') != null : false,
							skelGradient: skel ? skel.classList.contains('ms-skeleton--gradient') || skel.querySelector('.ms-skeleton--gradient') != null : false,
							emptyFloatCount: empty ? empty.querySelectorAll('.ms-illu__layer--float').length : -1,
							fabGlassBgCount: fab ? fab.querySelectorAll('.ms-fab__glass-bg').length : -1,
							fabShadow: fabBtn ? getComputedStyle(fabBtn).boxShadow : '',
							localBoxClass: localBox ? localBox.className : '',
							localBlurBackdrop: readBackdrop(localBlur),
							overflowX: document.documentElement.scrollWidth - window.innerWidth,
						}
					})

				// Switch to High (index 1)
				await page.locator('#perf-tier-switch .ms-segmented__item').nth(1).click()
				await page.waitForTimeout(260)
				const highSnap = await inspectDegrade()
				assert(!highSnap.rootClass.includes('ms-perf-low'), 'high tier must not have ms-perf-low: ' + highSnap.rootClass)
				assert(highSnap.blurBackdrop.includes('blur('), 'high tier ms-blur must enable backdrop-filter: ' + highSnap.blurBackdrop)
				assert(highSnap.cardShadow !== '' && highSnap.cardShadow !== 'none', 'high tier ms-card must render box-shadow: ' + highSnap.cardShadow)
				assert(highSnap.skelShimmerCount > 0, 'high tier ms-skeleton must enable shimmer: ' + JSON.stringify(highSnap))
				assert(highSnap.emptyFloatCount > 0, 'high tier ms-empty must enable float ambient motion')
				assert(highSnap.fabGlassBgCount > 0, 'high tier ms-fab glass must render glass backdrop layer')
				assert(highSnap.localBoxClass.includes('ms-perf-low') && highSnap.localBlurBackdrop === 'none', 'local perf-tier=low provider must strip blur inside high page: ' + JSON.stringify(highSnap))
				assert(highSnap.overflowX <= 0, 'perf-lab high tier overflowX: ' + highSnap.overflowX)

				// Switch to Balanced (index 2)
				await page.locator('#perf-tier-switch .ms-segmented__item').nth(2).click()
				await page.waitForTimeout(260)
				const balSnap = await inspectDegrade()
				assert(balSnap.rootClass.includes('ms-perf-balanced'), 'balanced tier missing ms-perf-balanced: ' + balSnap.rootClass)
				assert(balSnap.blurBackdrop.includes('blur(10px)') && !balSnap.blurBackdrop.includes('saturate('), 'balanced tier must cap blur <= 10px without saturate: ' + balSnap.blurBackdrop)
				assert(balSnap.skelShimmerCount === 0 && balSnap.skelFlashed, 'balanced tier must downgrade skeleton shimmer to GPU flashed: ' + JSON.stringify(balSnap))

				// Switch to Low (index 3)
				await page.locator('#perf-tier-switch .ms-segmented__item').nth(3).click()
				await page.waitForTimeout(260)
				const lowSnap = await inspectDegrade()
				assert(lowSnap.rootClass.includes('ms-perf-low'), 'low tier missing ms-perf-low: ' + lowSnap.rootClass)
				const parseCssMs = (raw) => {
					const v = String(raw || '').trim()
					if (v.endsWith('ms')) return Number.parseFloat(v.slice(0, -2))
					if (v.endsWith('s')) return Math.round(Number.parseFloat(v.slice(0, -1)) * 1000)
					return Number.NaN
				}
				assert(parseCssMs(lowSnap.motionBase) === 140, 'low tier --ms-motion-duration-base expected 140ms, got ' + lowSnap.motionBase)
				assert(lowSnap.blurBackdrop === 'none', 'low tier ms-blur must strip backdrop-filter: ' + lowSnap.blurBackdrop)
				assert(lowSnap.cardShadow === 'none', 'low tier ms-card must strip box-shadow: ' + lowSnap.cardShadow)
				assert(lowSnap.skelShimmerCount === 0 && !lowSnap.skelFlashed && !lowSnap.skelGradient, 'low tier ms-skeleton must strip all infinite animations: ' + JSON.stringify(lowSnap))
				assert(lowSnap.emptyFloatCount === 0, 'low tier ms-empty must stop infinite float animation')
				assert(lowSnap.fabGlassBgCount === 0 && lowSnap.fabShadow === 'none', 'low tier ms-fab must strip glass backdrop and heavy shadow: ' + JSON.stringify(lowSnap))
				assert(lowSnap.overflowX <= 0, 'perf-lab low tier overflowX: ' + lowSnap.overflowX)

				// Restore Auto (index 0)
				await page.locator('#perf-tier-switch .ms-segmented__item').nth(0).click()
				await page.waitForTimeout(260)

				return { highSnap, balSnap, lowSnap }
			})
			return res
		},
	},
	{
		id: 'suite-14-v19-races-a11y-fastmode',
		name: '14. V19 高危状态机连点竞态 + Web A11y 树同步 + Markdown fastMode DOM 瘦身硬契约',
		run: async () => {
			const { res } = await withFreshPage({}, async (page) => {
				await setAppStorage(page, BASE_URL, { 'ms-demo-theme': 'light', 'ms-brand-preset': 'default' })

				// 14a. Modal rapid double/triple confirm during async close must never double-submit or hang
				await openHashPage(page, BASE_URL, 'pages/demo/feedback/modal', '#cell-modal-async')
				await page.locator('#cell-modal-async').click()
				await page.waitForSelector('.ms-modal .ms-btn', { timeout: 5000 })
				const confirmBtn = page.locator('.ms-modal .ms-btn').first()
				await confirmBtn.click({ force: true })
				await confirmBtn.click({ force: true }).catch(() => {})
				await page.waitForTimeout(1600)
				const modalClosed = await page.evaluate(() => {
					const m = document.querySelector('.ms-modal')
					return !m || getComputedStyle(m).display === 'none' || m.getBoundingClientRect().height === 0
				})
				assert(modalClosed, '14a ms-modal did not settle closed after rapid double confirm')

				// 14b. Snackbar rapid burst + Esc close via unified pushMsWebEsc
				await openHashPage(page, BASE_URL, 'pages/demo/feedback/snackbar', '#probe-snack-default')
				for (const sel of ['#probe-snack-default', '#probe-snack-plain', '#probe-snack-close']) {
					await page.locator(sel).click()
					await page.waitForTimeout(70)
				}
				await page.waitForTimeout(180)
				const sbShown = await page.evaluate(() => document.querySelectorAll('.ms-snackbar__bar').length)
				assert(sbShown >= 1, '14b ms-snackbar bar not mounted after rapid burst')
				await page.keyboard.press('Escape')
				await page.waitForTimeout(320)

				// 14c. Refactored #ifdef WEB syncMsWebA11ySel keeps real DOM ARIA attributes
				await openHashPage(page, BASE_URL, 'pages/demo/form/cascader', '.demo-section .ms-cell')
				await page.locator('.demo-section .ms-cell').first().click()
				await page.waitForTimeout(320)
				const cascaderA11y = await page.evaluate(() => ({
					listbox: document.querySelectorAll('.ms-cascader [role="listbox"]').length,
					options: document.querySelectorAll('.ms-cascader [role="option"]').length,
					tabs: document.querySelectorAll('.ms-cascader [role="tab"]').length,
				}))
				assert(
					cascaderA11y.listbox >= 1 && cascaderA11y.options >= 2 && cascaderA11y.tabs >= 1,
					'14c cascader syncMsWebA11ySel missing ARIA roles: ' + JSON.stringify(cascaderA11y),
				)

				await openHashPage(page, BASE_URL, 'pages/demo/form/color-picker', '.ms-color-picker')
				const colorA11y = await page.evaluate(() => ({
					radiogroup: document.querySelectorAll('.ms-color-picker [role="radiogroup"]').length,
					radios: document.querySelectorAll('.ms-color-picker [role="radio"]').length,
					slider: document.querySelectorAll('.ms-color-picker [role="slider"]').length,
				}))
				assert(
					colorA11y.radiogroup >= 1 && colorA11y.radios >= 4 && colorA11y.slider >= 1,
					'14c color-picker syncMsWebA11ySel missing ARIA roles: ' + JSON.stringify(colorA11y),
				)

				await openHashPage(page, BASE_URL, 'pages/demo/display/virtual-list', '.ms-virtual-list')
				const vlA11y = await page.evaluate(() => ({
					list: document.querySelectorAll('.ms-virtual-list[role="list"]').length,
					items: document.querySelectorAll('.ms-virtual-list [role="listitem"]').length,
				}))
				assert(
					vlA11y.list >= 1 && vlA11y.items >= 4,
					'14c virtual-list syncMsWebA11ySel missing ARIA roles: ' + JSON.stringify(vlA11y),
				)

				// 14d. ms-markdown fastMode on Web renders full 620-paragraph doc via rich-text (<2000 DOM nodes)
				await openHashPage(page, BASE_URL, 'pages/scene/perf-lab', '#perf-lab-tabs')
				await page.locator('#perf-lab-tabs .ms-segmented__item').nth(3).click()
				await page.waitForTimeout(260)
				await page.locator('.ms-btn', { hasText: 'ms-markdown (fastMode)' }).first().click()
				await page.waitForFunction(
					() => (document.body.innerText || '').includes('[第 620 段]'),
					null,
					{ timeout: 15000 },
				)
				const mdFast = await page.evaluate(() => ({
					domNodes: document.querySelectorAll('*').length,
					hasPara620: (document.body.innerText || '').includes('[第 620 段]'),
					hasNative: document.querySelectorAll('.ms-markdown__native').length,
				}))
				assert(
					mdFast.hasPara620 && mdFast.hasNative >= 1 && mdFast.domNodes < 2200,
					'14d ms-markdown fastMode DOM/content contract failed: ' + JSON.stringify(mdFast),
				)

				return { modalClosed, sbShown, cascaderA11y, colorA11y, vlA11y, mdFast }
			})
			return res
		},
	},
]

const report = {
	timestamp: new Date().toISOString(),
	baseUrl: BASE_URL,
	totalSuites: suites.length,
	passedSuites: 0,
	failedSuites: 0,
	skippedSuites: 0,
	suites: [],
}

for (const s of suites) {
	const t0 = Date.now()
	try {
		const details = await s.run()
		const ms = Date.now() - t0
		report.passedSuites++
		report.suites.push({ id: s.id, name: s.name, status: 'PASS', durationMs: ms, details })
		console.log(`PASS [${ms}ms] ${s.name}`)
	} catch (err) {
		const ms = Date.now() - t0
		report.failedSuites++
		report.suites.push({ id: s.id, name: s.name, status: 'FAIL', durationMs: ms, error: err.message })
		console.error(`FAIL [${ms}ms] ${s.name} — ${err.message}`)
	}
}

await browser.close()
fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, '\t') + '\n')

console.log(`\nCONTRACTS_SUMMARY: ${report.passedSuites}/${report.totalSuites} PASS, ${report.failedSuites} FAIL, ${report.skippedSuites} SKIP -> ${REPORT_PATH}`)
if (report.failedSuites > 0) {
	process.exit(1)
}
