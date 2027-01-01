/**
 * ms-ui 统一全局配置入口（setupMsUI）：
 * 在 App.uvue 的 onLaunch 里一行调用即可完成主题、品牌预设、适老化大字、国际化、触觉、
 * 首页回退路径、弹层 z-index 基准、命令式反馈与内置图标字体的零摩擦初始化。
 * 即使宿主完全不调用 setupMsUI()，各模块也具备自愈默认行为。
 */
import {
	grantMsConsent,
	revokeMsConsent,
	isMsConsentGranted,
	msConsentGranted,
	setMsConsentGranted,
} from './consent'
import { configureMsDiagnostics, emitMsDiagnostic, type MsDiagnosticConfig } from './diagnostics'
import { configureMsFeedback } from './feedback'
import { setMsHapticEnabled } from './haptic'
import { setMsLocale, type MsLocale } from './i18n'
import {
	isMsReducedMotion,
	msMotionDuration,
	msReducedMotion,
	msReducedMotionMode,
	setMsReducedMotion,
	setupMsReducedMotion,
	type MsReducedMotionMode,
} from './motion'
import {
	getMsPerfCapabilities,
	getMsPerfTier,
	msHardwarePerfTier,
	msLiveFps,
	msPerfCapabilities,
	msPerfFpsMonitoring,
	msPerfMotionDuration,
	msPerfProfile,
	msPerfTier,
	msPerfTierMode,
	msPerfTierSource,
	refreshMsPerfTier,
	reportMsFrameSample,
	resetMsPerfFpsState,
	resolveMsPerfCapabilities,
	setMsPerfTier,
	setupMsPerfTier,
	startMsFpsMonitor,
	stopMsFpsMonitor,
	type MsFpsMonitorOptions,
	type MsPerfCapabilities,
	type MsPerfHardwareProfile,
	type MsPerfTier,
	type MsPerfTierMode,
	type MsPerfTierOptions,
} from './perf-tier'
import {
	setupMsTheme,
	type MsBrandPreset,
	type MsFontScale,
	type MsThemeMode,
} from './theme'

export type MsUIConfigOptions = {
	/** 默认亮暗模式（auto / light / dark） */
	themeMode?: MsThemeMode
	/** 主题持久化存储键（传空串不持久化） */
	themeStorageKey?: string
	/** 品牌气质预设（default / obsidian / wechat / indigo） */
	preset?: MsBrandPreset
	/** 品牌预设持久化存储键 */
	presetStorageKey?: string
	/** 字号缩放档位（normal / lg 适老化大字） */
	scale?: MsFontScale
	/** 字号缩放持久化存储键 */
	scaleStorageKey?: string
	/** 亮色原生导航栏底色 */
	navBgLight?: string
	/** 暗色原生导航栏底色 */
	navBgDark?: string
	/** 界面语言（zh-CN / en-US） */
	locale?: MsLocale
	/** 是否启用微触觉反馈（默认 true） */
	haptic?: boolean
	/** 导航栏/页面找不到上一页时兜底跳转的首页路径（默认 /pages/index/index） */
	homeUrl?: string
	/** 弹层基准 z-index（默认 1000） */
	zIndexBase?: number
	/** 全局命令式反馈 dialogPage 路由路径 */
	dialogPageUrl?: string
	/** 是否在 App/Web 优先启用 uni.openDialogPage 顶层弹窗 */
	useDialogPage?: boolean
	/** 是否自动加载内置 ms-icons 字体（默认 true） */
	autoLoadIconFont?: boolean
	/** 隐私合规授权状态（默认 true 保持向后兼容；隐私弹窗同意前传 false 可彻底阻断设备信息读取，同意后调 grantMsConsent() 懒激活） */
	consentGranted?: boolean
	/** 仅按需启用内存诊断，受隐私授权约束。 */
	diagnostics?: MsDiagnosticConfig
	/** 减弱动态效果模式：'auto'（Web 跟随系统 prefers-reduced-motion）/ true / false */
	reducedMotion?: MsReducedMotionMode
	/** 性能分级模式：'auto'（硬件评分+可选动态帧率降级）/ 'high' / 'balanced' / 'low' */
	perfTier?: MsPerfTierMode
	/** 性能分级持久化存储键（留空不持久化） */
	perfTierStorageKey?: string
	/** 是否在启动后开启轻量级动态 FPS 监测（默认 false） */
	perfAutoFpsMonitor?: boolean
}

export type MsRuntimeConfig = {
	homeUrl: string
	zIndexBase: number
}

const runtimeConfig: MsRuntimeConfig = {
	homeUrl: '/pages/index/index',
	zIndexBase: 1000,
}

const MAX_SAFE_Z_INDEX = 2147483000
let zIndexCursor = 1000
let iconFontRequested = false

/** 读取当前全局运行时配置 */
export function getMsConfig(): MsRuntimeConfig {
	return runtimeConfig
}

/** 局部基准只提高下限，所有自动分配的弹层共享同一游标。 */
export function getMsNextZIndex(minBase: number = 0): number {
	const safeMin = typeof minBase == 'number' && Number.isFinite(minBase) ? Math.min(MAX_SAFE_Z_INDEX - 100, Math.max(0, Math.round(minBase))) : 0
	const floor = Math.max(zIndexCursor, runtimeConfig.zIndexBase, safeMin)
	zIndexCursor = floor >= MAX_SAFE_Z_INDEX ? MAX_SAFE_Z_INDEX : floor + 1
	return zIndexCursor
}

/**
 * 幂等加载内置 ms-icons 字体（App 读随包 ttf，Web 读随包 woff2；MP-WEIXIN 走 CSS @font-face）。
 * setupMsUI() 与 <ms-icon> 均会自动调用，确保零配置永不缺字。
 */
export function ensureMsIconFontLoaded(): void {
	if (iconFontRequested) {
		return
	}
	iconFontRequested = true
	// #ifdef APP || WEB
	let fontSrc = "url('/uni_modules/ms-ui/static/web/fonts/ms-icons.woff2?v=2')"
	// #ifdef APP
	fontSrc = "url('/uni_modules/ms-ui/static/app/fonts/ms-icons.ttf')"
	// #endif
	const onFailure = (): void => {
		iconFontRequested = false
		emitMsDiagnostic({ code: 'font-load-fail', level: 'warn', component: 'ms-icon', detail: { phase: 'setup' } })
	}
	try {
		uni.loadFontFace({
			global: true,
			family: 'ms-icons',
			source: fontSrc,
			fail: onFailure,
		})
	} catch (e) {
		onFailure()
	}
	// #endif
}

/** 一行完成 ms-ui 全局零摩擦初始化 */
export function setupMsUI(options: MsUIConfigOptions | null = null): void {
	const autoFont = options == null || options.autoLoadIconFont != false
	if (options != null) {
		if (options.consentGranted != null) {
			setMsConsentGranted(options.consentGranted!)
		}
		if (options.diagnostics != null) {
			configureMsDiagnostics(options.diagnostics!)
		}
		if (options.reducedMotion != null) {
			setupMsReducedMotion(options.reducedMotion!)
		} else {
			setupMsReducedMotion('auto')
		}
		setupMsPerfTier({
			mode: options.perfTier != null ? options.perfTier! : 'auto',
			storageKey: options.perfTierStorageKey,
			autoFpsMonitor: options.perfAutoFpsMonitor,
		})
		setupMsTheme({
			storageKey: options.themeStorageKey,
			presetStorageKey: options.presetStorageKey,
			scaleStorageKey: options.scaleStorageKey,
			defaultMode: options.themeMode,
			defaultPreset: options.preset,
			defaultScale: options.scale,
			navBgLight: options.navBgLight,
			navBgDark: options.navBgDark,
		})
		if (options.locale != null) {
			setMsLocale(options.locale!)
		}
		if (options.haptic != null) {
			setMsHapticEnabled(options.haptic!)
		}
		if (options.homeUrl != null && options.homeUrl!.length > 0) {
			runtimeConfig.homeUrl = options.homeUrl!
		}
		if (options.zIndexBase != null && Number.isFinite(options.zIndexBase) && options.zIndexBase > 0) {
			runtimeConfig.zIndexBase = Math.min(MAX_SAFE_Z_INDEX, Math.max(1, Math.round(options.zIndexBase)))
			zIndexCursor = Math.max(zIndexCursor, runtimeConfig.zIndexBase)
		}
		if (options.dialogPageUrl != null || options.useDialogPage != null) {
			configureMsFeedback({
				dialogPageUrl: options.dialogPageUrl,
				useDialogPage: options.useDialogPage,
			})
		}
	} else {
		setupMsReducedMotion('auto')
		setupMsPerfTier({ mode: 'auto' })
		setupMsTheme()
	}
	if (autoFont) {
		ensureMsIconFontLoaded()
	}
}

/**
 * 统一返回上一页：页面栈有上一页时直接 navigateBack，直达页（分享链接/冷启动）自动回退到配置的 homeUrl。
 */
export function msNavigateBack(fallbackUrl: string = ''): void {
	if (getCurrentPages().length > 1) {
		uni.navigateBack({})
		return
	}
	const target = fallbackUrl.length > 0 ? fallbackUrl : runtimeConfig.homeUrl
	uni.reLaunch({ url: target })
}

export { grantMsConsent, revokeMsConsent, isMsConsentGranted, msConsentGranted, setMsConsentGranted }
export {
	isMsReducedMotion,
	msMotionDuration,
	msReducedMotion,
	msReducedMotionMode,
	setMsReducedMotion,
	setupMsReducedMotion,
	type MsReducedMotionMode,
}
export {
	getMsPerfCapabilities,
	getMsPerfTier,
	msHardwarePerfTier,
	msLiveFps,
	msPerfCapabilities,
	msPerfFpsMonitoring,
	msPerfMotionDuration,
	msPerfProfile,
	msPerfTier,
	msPerfTierMode,
	msPerfTierSource,
	refreshMsPerfTier,
	reportMsFrameSample,
	resetMsPerfFpsState,
	resolveMsPerfCapabilities,
	setMsPerfTier,
	setupMsPerfTier,
	startMsFpsMonitor,
	stopMsFpsMonitor,
	type MsFpsMonitorOptions,
	type MsPerfCapabilities,
	type MsPerfHardwareProfile,
	type MsPerfTier,
	type MsPerfTierMode,
	type MsPerfTierOptions,
}
