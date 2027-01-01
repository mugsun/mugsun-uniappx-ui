/**
 * 智能低端机感知与动态 FPS 自适应降级引擎（uni-app x 5.39 蒸汽模式，全端标准 TS）：
 * - 三档性能等级：'high' | 'balanced' | 'low'，支持 'auto' 自动评分或手动固定档位；
 * - 隐私合规铁律：consentGranted == false 时严禁调用 uni.getDeviceInfo() / wx.getDeviceBenchmarkInfo()，
 *   保持安全默认档位并挂载 onMsConsentGranted() 回调，授权后自动懒探针激活；
 * - 多端静态硬件评分：微信小程序（wx.getDeviceBenchmarkInfo / benchmarkLevel / memorySize）、
 *   Android（osAndroidAPILevel 与低端机型特征）、iOS（osVersion 与 iOS 26 液态玻璃能力）、
 *   HarmonyOS（osHarmonySDKAPIVersion）、Web（hardwareConcurrency / deviceMemory）；
 * - 动态帧率遥测：滑动窗口 + 迟滞状态机（过滤 >250ms 切后台长停顿，连续 3 窗持续掉帧才逐级降级，
 *   连续 6 窗高帧且冷却 >=8s 才逐级恢复且不越过硬件上限，杜绝抖动振荡与 rAF/定时器泄漏）。
 * cite: https://doc.dcloud.net.cn/uni-app-x/api/get-device-info.html · api/animation-frame.md
 */
// #ifdef MP-WEIXIN
declare const wx: Record<string, any> | undefined
// #endif

import { ref } from 'vue'
import { isMsConsentGranted, onMsConsentGranted } from './consent'

export type MsPerfTier = 'high' | 'balanced' | 'low'
export type MsPerfTierMode = 'auto' | MsPerfTier

export type MsPerfCapabilities = {
	tier: MsPerfTier
	/** 是否允许启用原生 <glass-effect-view> / backdrop-filter 毛玻璃 */
	allowGlass: boolean
	/** 是否允许重阴影（$ms-shadow-md / $ms-shadow-lg） */
	allowHeavyShadow: boolean
	/** 是否允许常驻循环装饰微动效（骨架扫光、插画悬浮、流光脉冲） */
	allowAmbientMotion: boolean
	/** 毛玻璃模糊半径上限（px；high=48, balanced=10, low=0） */
	blurCapPx: number
	/** 是否具备 iOS 26+ 原生液态玻璃能力且当前档位允许开启 */
	iosLiquidGlass: boolean
}

export type MsPerfHardwareProfile = {
	probed: boolean
	platform: string
	hardwareTier: MsPerfTier
	iosMajor: number
	androidApi: number
	harmonyApi: number
	benchmarkLevel: number
	modelLevel: number
	memoryMb: number
	cpuCores: number
	reason: string
}

export type MsPerfTierOptions = {
	mode?: MsPerfTierMode
	storageKey?: string
	autoFpsMonitor?: boolean
}

export type MsFpsMonitorOptions = {
	/** 滑动窗口采样帧数（默认 24） */
	windowSize?: number
	/** 每轮评估累计时长阈值（ms，默认 500） */
	evalIntervalMs?: number
	/** 可选最大监测时长（ms，<=0 表示持续直到手动 stop） */
	maxDurationMs?: number
	/** 触发降级判定的平均帧率阈值（默认 36 FPS） */
	downgradeFps?: number
	/** 触发降级判定的 P95 帧间隔阈值（ms，默认 34ms） */
	downgradeP95Ms?: number
	/** 连续多少个低帧窗口才执行一次降级（默认 3） */
	downgradeWindows?: number
	/** 触发恢复判定的平均帧率阈值（默认 52 FPS） */
	recoverFps?: number
	/** 触发恢复判定的 P95 帧间隔阈值（ms，默认 22ms） */
	recoverP95Ms?: number
	/** 连续多少个高帧窗口才执行一次恢复（默认 6） */
	recoverWindows?: number
	/** 降级后允许恢复的最短冷却时长（ms，默认 8000） */
	recoverCooldownMs?: number
}

const DEFAULT_PROFILE: MsPerfHardwareProfile = {
	probed: false,
	platform: 'unknown',
	hardwareTier: 'balanced',
	iosMajor: 0,
	androidApi: 0,
	harmonyApi: 0,
	benchmarkLevel: -1,
	modelLevel: 0,
	memoryMb: 0,
	cpuCores: 0,
	reason: 'pending-consent',
}

/** 用户/全局配置的性能分级模式（只读：请通过 setMsPerfTier / setupMsPerfTier 修改） */
export const msPerfTierMode = ref<MsPerfTierMode>('auto')

/** 当前实时生效的性能档位（硬件评分与动态 FPS 迟滞共同决定） */
export const msPerfTier = ref<MsPerfTier>('balanced')

/** 静态硬件探测得出的基准档位 */
export const msHardwarePerfTier = ref<MsPerfTier>('balanced')

/** 当前档位对应的渲染能力开关快照 */
export const msPerfCapabilities = ref<MsPerfCapabilities>({
	tier: 'balanced',
	allowGlass: true,
	allowHeavyShadow: true,
	allowAmbientMotion: true,
	blurCapPx: 10,
	iosLiquidGlass: false,
})

/** 最近一次硬件探测画像 */
export const msPerfProfile = ref<MsPerfHardwareProfile>({ ...DEFAULT_PROFILE })

/** 实时采样帧率（0 表示未采样或平台无全局 rAF） */
export const msLiveFps = ref<number>(0)

/** 动态 FPS 监测是否运行中 */
export const msPerfFpsMonitoring = ref<boolean>(false)

/** 当前档位来源：hardware / fps / manual / pending-consent */
export const msPerfTierSource = ref<string>('pending-consent')

let perfStarted = false
let perfStorageKey = ''
let consentHookBound = false
let dynamicTier: MsPerfTier = 'balanced'

// 动态 FPS 遥测状态
let fpsRefCount = 0
let fpsRafId = -1
let fpsMaxTimer = -1
let fpsLastTs = 0
let fpsSamples: number[] = []
let fpsWindowElapsedMs = 0
let fpsBadStreak = 0
let fpsGoodStreak = 0
let fpsLastDowngradeAt = 0

let fpsCfgWindowSize = 24
let fpsCfgEvalIntervalMs = 500
let fpsCfgDowngradeFps = 36
let fpsCfgDowngradeP95Ms = 34
let fpsCfgDowngradeWindows = 3
let fpsCfgRecoverFps = 52
let fpsCfgRecoverP95Ms = 22
let fpsCfgRecoverWindows = 6
let fpsCfgRecoverCooldownMs = 8000

const MAX_VALID_FRAME_DT_MS = 250
const MIN_VALID_FRAME_DT_MS = 2
const MIN_EVAL_SAMPLES = 12

function tierRank(tier: MsPerfTier): number {
	if (tier == 'low') return 0
	if (tier == 'balanced') return 1
	return 2
}

function tierFromRank(rank: number): MsPerfTier {
	if (rank <= 0) return 'low'
	if (rank == 1) return 'balanced'
	return 'high'
}

function minTier(a: MsPerfTier, b: MsPerfTier): MsPerfTier {
	return tierRank(a) <= tierRank(b) ? a : b
}

function parseMajorVersion(raw: string): number {
	if (raw.length == 0) return 0
	const m = raw.match(/(\d+)/)
	if (m == null) return 0
	const n = parseInt(m[1], 10)
	return Number.isFinite(n) && n > 0 ? n : 0
}

function parsePositiveInt(raw: any): number {
	if (typeof raw == 'number') {
		return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0
	}
	if (typeof raw == 'string' && raw.length > 0) {
		const m = raw.match(/(\d+)/)
		if (m != null) {
			const n = parseInt(m[1], 10)
			if (Number.isFinite(n) && n > 0) return n
		}
	}
	return 0
}

function isLegacyLowEndAndroidModel(model: string): boolean {
	if (model.length == 0) return false
	const low = model.toLowerCase()
	if (low.indexOf('android go') >= 0) return true
	if (low.endsWith(' go') || low.indexOf(' go ') >= 0) return true
	return false
}

/** 根据档位计算能力矩阵 */
export function resolveMsPerfCapabilities(tier: MsPerfTier): MsPerfCapabilities {
	const iosGlass = msPerfProfile.value.iosMajor >= 26
	if (tier == 'low') {
		return {
			tier: 'low',
			allowGlass: false,
			allowHeavyShadow: false,
			allowAmbientMotion: false,
			blurCapPx: 0,
			iosLiquidGlass: false,
		}
	}
	if (tier == 'balanced') {
		return {
			tier: 'balanced',
			allowGlass: true,
			allowHeavyShadow: true,
			allowAmbientMotion: true,
			blurCapPx: 10,
			iosLiquidGlass: iosGlass,
		}
	}
	return {
		tier: 'high',
		allowGlass: true,
		allowHeavyShadow: true,
		allowAmbientMotion: true,
		blurCapPx: 48,
		iosLiquidGlass: iosGlass,
	}
}

function syncEffectiveTier(next: MsPerfTier, source: string): void {
	msPerfTier.value = next
	msPerfTierSource.value = source
	msPerfCapabilities.value = resolveMsPerfCapabilities(next)
}

function applyHardwareProfile(profile: MsPerfHardwareProfile): void {
	msPerfProfile.value = profile
	msHardwarePerfTier.value = profile.hardwareTier
	// 动态档位不得高于最新硬件基准；初次探测或硬件变化时同步重置动态档位
	if (!perfStarted || msPerfTierSource.value == 'pending-consent' || tierRank(dynamicTier) > tierRank(profile.hardwareTier)) {
		dynamicTier = profile.hardwareTier
	} else if (msPerfTierSource.value != 'fps') {
		dynamicTier = profile.hardwareTier
	}
	if (msPerfTierMode.value == 'auto') {
		const effective = minTier(profile.hardwareTier, dynamicTier)
		const src = effective != profile.hardwareTier ? 'fps' : 'hardware'
		syncEffectiveTier(effective, src)
	} else {
		syncEffectiveTier(msPerfTierMode.value as MsPerfTier, 'manual')
	}
}

function isValidPerfMode(v: any): boolean {
	return v == 'auto' || v == 'high' || v == 'balanced' || v == 'low'
}

function bindConsentHook(): void {
	if (consentHookBound) return
	consentHookBound = true
	onMsConsentGranted(() => {
		if (msPerfTierMode.value == 'auto') {
			refreshMsPerfTier()
		}
	})
}

export function scoreDeviceInfoObject(info: Record<string, any> | null): MsPerfHardwareProfile | null {
	if (info == null) return null
	const osName = typeof info['osName'] == 'string' ? (info['osName'] as string).toLowerCase() : ''
	const platform = typeof info['platform'] == 'string' ? (info['platform'] as string).toLowerCase() : ''
	const osVersion = typeof info['osVersion'] == 'string' ? (info['osVersion'] as string) : ''
	const systemStr = typeof info['system'] == 'string' ? (info['system'] as string) : ''
	const model = typeof info['deviceModel'] == 'string' ? (info['deviceModel'] as string) : ''
	const androidApi = parsePositiveInt(info['osAndroidAPILevel'])
	const harmonyApi = parsePositiveInt(info['osHarmonySDKAPIVersion'])
	const rawBench =
		typeof info['benchmarkLevel'] == 'number' && Number.isFinite(info['benchmarkLevel'] as number)
			? (info['benchmarkLevel'] as number)
			: -1
	const memoryMb = parsePositiveInt(info['memorySize'])
	const hasExplicitNativeOs =
		harmonyApi > 0 ||
		androidApi > 0 ||
		osName == 'harmonyos' ||
		platform == 'harmonyos' ||
		osName == 'android' ||
		platform == 'android' ||
		osName == 'ios' ||
		platform == 'ios'

	// 微信小程序：benchmarkLevel + memorySize（未携带显式原生 App OS 标识或存在有效 benchmarkLevel 时）
	if (rawBench != -1 || (memoryMb > 0 && !hasExplicitNativeOs)) {
		let tier: MsPerfTier = 'high'
		let reason = 'mp-default'
		if (rawBench == -2 || rawBench == 0 || (rawBench > 0 && rawBench <= 15)) {
			tier = 'low'
			reason = 'mp-benchmark-low'
		} else if (rawBench >= 16 && rawBench <= 28) {
			tier = 'balanced'
			reason = 'mp-benchmark-balanced'
		} else if (rawBench >= 29) {
			tier = 'high'
			reason = 'mp-benchmark-high'
		}
		if (memoryMb > 0 && memoryMb <= 3072) {
			tier = minTier(tier, 'low')
			reason = 'mp-memory-low'
		} else if (memoryMb > 0 && memoryMb <= 4096) {
			tier = minTier(tier, 'balanced')
			if (reason == 'mp-default') reason = 'mp-memory-balanced'
		}
		return {
			probed: true,
			platform: 'mp-weixin',
			hardwareTier: tier,
			iosMajor: osName == 'ios' || platform == 'ios' ? parseMajorVersion(osVersion.length > 0 ? osVersion : systemStr) : 0,
			androidApi,
			harmonyApi,
			benchmarkLevel: rawBench,
			modelLevel: 0,
			memoryMb,
			cpuCores: 0,
			reason,
		}
	}

	// HarmonyOS
	if (harmonyApi > 0 || osName == 'harmonyos' || platform == 'harmonyos') {
		const tier: MsPerfTier = harmonyApi > 0 && harmonyApi < 12 ? 'balanced' : 'high'
		return {
			probed: true,
			platform: 'app-harmony',
			hardwareTier: tier,
			iosMajor: 0,
			androidApi: 0,
			harmonyApi,
			benchmarkLevel: -1,
			modelLevel: 0,
			memoryMb: 0,
			cpuCores: 0,
			reason: harmonyApi > 0 ? 'harmony-api-' + harmonyApi.toString() : 'harmony-default',
		}
	}

	// Android
	if (androidApi > 0 || osName == 'android' || platform == 'android') {
		let effApi = androidApi
		if (effApi == 0) {
			const verMajor = parseMajorVersion(osVersion.length > 0 ? osVersion : systemStr)
			if (verMajor > 0) {
				if (verMajor <= 9) effApi = 28
				else if (verMajor == 10) effApi = 29
				else if (verMajor == 11) effApi = 30
				else effApi = 31
			}
		}
		let tier: MsPerfTier = 'high'
		let reason = 'android-api-high'
		if (effApi > 0 && effApi <= 28) {
			tier = 'low'
			reason = 'android-api-legacy'
		} else if (effApi >= 29 && effApi <= 30) {
			// Android 10–11 缺少 Android 12 RenderEffect 硬件模糊管线，默认均衡档
			tier = 'balanced'
			reason = 'android-pre-rendereffect'
		}
		if (isLegacyLowEndAndroidModel(model)) {
			tier = 'low'
			reason = 'android-go-model'
		}
		return {
			probed: true,
			platform: 'app-android',
			hardwareTier: tier,
			iosMajor: 0,
			androidApi: effApi,
			harmonyApi: 0,
			benchmarkLevel: -1,
			modelLevel: 0,
			memoryMb: 0,
			cpuCores: 0,
			reason,
		}
	}

	// iOS
	if (osName == 'ios' || platform == 'ios') {
		const iosMajor = parseMajorVersion(osVersion.length > 0 ? osVersion : systemStr)
		let tier: MsPerfTier = 'high'
		let reason = iosMajor >= 26 ? 'ios-liquid-glass' : 'ios-modern'
		if (iosMajor > 0 && iosMajor < 16) {
			tier = 'low'
			reason = 'ios-legacy'
		} else if (iosMajor >= 16 && iosMajor <= 17) {
			tier = 'balanced'
			reason = 'ios-mid'
		}
		return {
			probed: true,
			platform: 'app-ios',
			hardwareTier: tier,
			iosMajor,
			androidApi: 0,
			harmonyApi: 0,
			benchmarkLevel: -1,
			modelLevel: 0,
			memoryMb: 0,
			cpuCores: 0,
			reason,
		}
	}

	return null
}

function probeWebProfile(): MsPerfHardwareProfile {
	let cores = 0
	let memGb = 0
	let ua = ''
	try {
		const nav = (globalThis as any).navigator
		if (nav != null) {
			if (typeof nav.hardwareConcurrency == 'number' && nav.hardwareConcurrency > 0) {
				cores = Math.round(nav.hardwareConcurrency)
			}
			if (typeof nav.deviceMemory == 'number' && nav.deviceMemory > 0) {
				memGb = nav.deviceMemory
			}
			if (typeof nav.userAgent == 'string') {
				ua = nav.userAgent.toLowerCase()
			}
		}
	} catch (_e) {}

	let tier: MsPerfTier = 'high'
	let reason = 'web-high'
	if ((memGb > 0 && memGb <= 2) || (cores > 0 && cores <= 2)) {
		tier = 'low'
		reason = 'web-low-spec'
	} else if (ua.indexOf('android 8') >= 0 || ua.indexOf('android 9') >= 0) {
		tier = 'low'
		reason = 'web-legacy-android'
	} else if ((memGb > 0 && memGb <= 4) || (cores > 0 && cores <= 4)) {
		tier = 'balanced'
		reason = 'web-mid-spec'
	}
	return {
		probed: true,
		platform: 'web',
		hardwareTier: tier,
		iosMajor: 0,
		androidApi: 0,
		harmonyApi: 0,
		benchmarkLevel: -1,
		modelLevel: 0,
		memoryMb: memGb > 0 ? Math.round(memGb * 1024) : 0,
		cpuCores: cores,
		reason,
	}
}

/**
 * 主动执行一次隐私合规硬件探针评分（授权前调用直接跳过并挂起，绝不越权采集设备信息）。
 */
export function refreshMsPerfTier(): MsPerfTier {
	perfStarted = true
	if (!isMsConsentGranted()) {
		bindConsentHook()
		if (msPerfTierMode.value == 'auto') {
			syncEffectiveTier('balanced', 'pending-consent')
		}
		return msPerfTier.value
	}

	let profile: MsPerfHardwareProfile | null = null

	// #ifdef APP || MP
	try {
		if (typeof uni != 'undefined' && typeof uni.getDeviceInfo == 'function') {
			const info = uni.getDeviceInfo() as Record<string, any>
			if (info != null) {
				profile = scoreDeviceInfoObject(info)
			}
		}
	} catch (_e) {}
	// #endif

	// #ifdef WEB
	if (profile == null) {
		profile = probeWebProfile()
	}
	// #endif

	if (profile == null) {
		profile = {
			...DEFAULT_PROFILE,
			probed: true,
			platform: 'unknown',
			hardwareTier: 'high',
			reason: 'fallback-high',
		}
	}
	applyHardwareProfile(profile)

	// #ifdef MP-WEIXIN
	try {
		const wxObj = typeof wx != 'undefined' && wx != null ? (wx as any) : (globalThis as any).wx
		if (wxObj != null && typeof wxObj.getDeviceBenchmarkInfo == 'function') {
			wxObj.getDeviceBenchmarkInfo({
				success: (res: any) => {
					if (res == null || !isMsConsentGranted()) return
					const mLevel = parsePositiveInt(res.modelLevel)
					const bLevel = typeof res.benchmarkLevel == 'number' ? (res.benchmarkLevel as number) : -1
					let nextTier: MsPerfTier | null = null
					let reason = 'wx-benchmark-info'
					if (mLevel == 3) {
						nextTier = 'low'
						reason = 'wx-model-level-low'
					} else if (mLevel == 2) {
						nextTier = 'balanced'
						reason = 'wx-model-level-mid'
					} else if (mLevel == 1) {
						nextTier = 'high'
						reason = 'wx-model-level-high'
					} else if (bLevel == -2 || bLevel == 0 || (bLevel > 0 && bLevel <= 15)) {
						nextTier = 'low'
						reason = 'wx-bench-low'
					} else if (bLevel >= 16 && bLevel <= 28) {
						nextTier = 'balanced'
						reason = 'wx-bench-mid'
					} else if (bLevel >= 29) {
						nextTier = 'high'
						reason = 'wx-bench-high'
					}
					if (nextTier != null) {
						const cur = msPerfProfile.value
						let capped = nextTier
						if (cur.memoryMb > 0 && cur.memoryMb <= 3072) {
							capped = minTier(capped, 'low')
						} else if (cur.memoryMb > 0 && cur.memoryMb <= 4096) {
							capped = minTier(capped, 'balanced')
						}
						applyHardwareProfile({
							...cur,
							probed: true,
							platform: 'mp-weixin',
							hardwareTier: capped,
							benchmarkLevel: bLevel != -1 ? bLevel : cur.benchmarkLevel,
							modelLevel: mLevel,
							reason,
						})
					}
				},
			})
		}
	} catch (_e) {}
	// #endif

	return msPerfTier.value
}

function readSavedMode(): MsPerfTierMode | null {
	if (perfStorageKey.length == 0) return null
	try {
		if (typeof uni != 'undefined' && typeof uni.getStorageSync == 'function') {
			const raw = uni.getStorageSync(perfStorageKey)
			if (raw == 'auto' || raw == 'high' || raw == 'balanced' || raw == 'low') {
				return raw as MsPerfTierMode
			}
		}
	} catch (_e) {}
	return null
}

function applyPerfMode(mode: MsPerfTierMode): void {
	const safeMode: MsPerfTierMode = isValidPerfMode(mode) ? mode : 'auto'
	msPerfTierMode.value = safeMode
	if (safeMode == 'high' || safeMode == 'balanced' || safeMode == 'low') {
		syncEffectiveTier(safeMode, 'manual')
		return
	}
	if (!isMsConsentGranted()) {
		bindConsentHook()
		syncEffectiveTier('balanced', 'pending-consent')
		return
	}
	if (!msPerfProfile.value.probed) {
		refreshMsPerfTier()
		return
	}
	const effective = minTier(msHardwarePerfTier.value, dynamicTier)
	syncEffectiveTier(effective, effective != msHardwarePerfTier.value ? 'fps' : 'hardware')
}

/** 初始化性能分级引擎（通常由 setupMsUI 自动调用） */
export function setupMsPerfTier(options: MsPerfTierOptions | null = null): void {
	perfStarted = true
	if (options != null && options.storageKey != null) {
		perfStorageKey = options.storageKey!
	}
	const saved = readSavedMode()
	const optMode = options != null && isValidPerfMode(options.mode) ? options.mode! : 'auto'
	const targetMode: MsPerfTierMode = saved != null ? saved : optMode
	applyPerfMode(targetMode)
	if (options != null && options.autoFpsMonitor == true) {
		startMsFpsMonitor()
	}
}

/** 运行时切换性能档位模式（'auto' / 'high' / 'balanced' / 'low'） */
export function setMsPerfTier(mode: MsPerfTierMode): void {
	if (!isValidPerfMode(mode)) {
		return
	}
	perfStarted = true
	if (mode == 'auto') {
		resetMsPerfFpsState()
	}
	applyPerfMode(mode)
	if (perfStorageKey.length > 0) {
		try {
			if (typeof uni != 'undefined' && typeof uni.setStorageSync == 'function') {
				uni.setStorageSync(perfStorageKey, mode)
			}
		} catch (_e) {}
	}
}

/** 懒初始化并读取当前生效性能档位 */
export function getMsPerfTier(): MsPerfTier {
	if (!perfStarted) {
		perfStarted = true
		applyPerfMode(msPerfTierMode.value)
	}
	return msPerfTier.value
}

/** 获取当前性能能力矩阵快照 */
export function getMsPerfCapabilities(): MsPerfCapabilities {
	getMsPerfTier()
	return msPerfCapabilities.value
}

/** 根据性能档位与减弱动效折算 JS 动画时长（ms） */
export function msPerfMotionDuration(
	normalMs: number,
	tier: MsPerfTier,
	reducedMotion: boolean,
	reducedMs: number = 0,
): number {
	const safeReduced = Number.isFinite(reducedMs) && reducedMs > 0 ? Math.round(reducedMs) : 0
	if (reducedMotion) {
		return safeReduced
	}
	if (!Number.isFinite(normalMs) || normalMs <= 0) {
		return 0
	}
	const clampedNormal = normalMs > 60000 ? 60000 : normalMs
	if (tier == 'low') {
		const scaled = Math.round(clampedNormal * 0.65)
		if (scaled < 80) return clampedNormal < 80 ? clampedNormal : 80
		return scaled > 180 ? 180 : scaled
	}
	return clampedNormal
}

/** 重置动态 FPS 滑动窗口与降级滞回状态 */
export function resetMsPerfFpsState(): void {
	fpsSamples = []
	fpsWindowElapsedMs = 0
	fpsBadStreak = 0
	fpsGoodStreak = 0
	fpsLastDowngradeAt = 0
	fpsLastTs = 0
	dynamicTier = msHardwarePerfTier.value
	if (perfStarted && msPerfTierMode.value == 'auto' && msPerfProfile.value.probed) {
		syncEffectiveTier(msHardwarePerfTier.value, 'hardware')
	}
}

function evaluateFpsWindow(nowMs: number): void {
	const count = fpsSamples.length
	if (count < MIN_EVAL_SAMPLES) return
	let sum = 0
	for (let i = 0; i < count; i++) {
		sum = sum + fpsSamples[i]
	}
	const avgDt = sum / count
	if (!(avgDt > 0)) return
	const avgFps = Math.round(1000 / avgDt)
	msLiveFps.value = avgFps

	const sorted = fpsSamples.slice().sort((a: number, b: number): number => a - b)
	const p95Idx = Math.min(count - 1, Math.floor((count - 1) * 0.95))
	const p95Dt = sorted[p95Idx]

	if (msPerfTierMode.value != 'auto') {
		return
	}

	const degraded = avgFps < fpsCfgDowngradeFps || p95Dt > fpsCfgDowngradeP95Ms
	const smooth = avgFps >= fpsCfgRecoverFps && p95Dt <= fpsCfgRecoverP95Ms

	if (degraded) {
		fpsBadStreak = fpsBadStreak + 1
		fpsGoodStreak = 0
		if (fpsBadStreak >= fpsCfgDowngradeWindows) {
			fpsBadStreak = 0
			const curRank = tierRank(msPerfTier.value)
			if (curRank > 0) {
				dynamicTier = tierFromRank(curRank - 1)
				fpsLastDowngradeAt = nowMs
				syncEffectiveTier(dynamicTier, 'fps')
			}
		}
		return
	}

	if (smooth) {
		fpsBadStreak = 0
		fpsGoodStreak = fpsGoodStreak + 1
		const hwRank = tierRank(msHardwarePerfTier.value)
		const curRank = tierRank(msPerfTier.value)
		if (
			curRank < hwRank &&
			fpsGoodStreak >= fpsCfgRecoverWindows &&
			nowMs - fpsLastDowngradeAt >= fpsCfgRecoverCooldownMs
		) {
			fpsGoodStreak = 0
			dynamicTier = tierFromRank(Math.min(hwRank, curRank + 1))
			const src = dynamicTier == msHardwarePerfTier.value ? 'hardware' : 'fps'
			syncEffectiveTier(dynamicTier, src)
		}
		return
	}

	// 处于迟滞死区（36–52 FPS）：双向计数清零，杜绝临界抖动
	fpsBadStreak = 0
	fpsGoodStreak = 0
}

/**
 * 上报单帧间隔样本（ms）：
 * - 自动过滤 <=2ms 重复帧与 >250ms 切后台/切标签停顿，避免误判降级；
 * - 微信小程序无全局 rAF 时，业务亦可按需上报关键滚动/动画帧耗时参与自适应降级。
 */
export function reportMsFrameSample(deltaMs: number, nowMs: number = 0): { fps: number; tier: MsPerfTier } {
	if (!Number.isFinite(deltaMs) || deltaMs <= MIN_VALID_FRAME_DT_MS || deltaMs > MAX_VALID_FRAME_DT_MS) {
		return { fps: msLiveFps.value, tier: msPerfTier.value }
	}
	fpsSamples.push(deltaMs)
	while (fpsSamples.length > fpsCfgWindowSize) {
		fpsSamples.shift()
	}
	fpsWindowElapsedMs = fpsWindowElapsedMs + deltaMs
	if (fpsSamples.length >= MIN_EVAL_SAMPLES && fpsWindowElapsedMs >= fpsCfgEvalIntervalMs) {
		fpsWindowElapsedMs = 0
		const ts = Number.isFinite(nowMs) && nowMs > 0 ? nowMs : Date.now()
		if (ts < fpsLastDowngradeAt) {
			fpsLastDowngradeAt = ts
		}
		evaluateFpsWindow(ts)
	}
	return { fps: msLiveFps.value, tier: msPerfTier.value }
}

let fpsSessionEpoch = 0
const fpsHandleTimers = new Set<number>()

function clearFpsTimers(): void {
	if (fpsMaxTimer != -1) {
		clearTimeout(fpsMaxTimer)
		fpsMaxTimer = -1
	}
	fpsHandleTimers.forEach((tid) => {
		clearTimeout(tid)
	})
	fpsHandleTimers.clear()
	// #ifndef MP
	if (fpsRafId != -1 && typeof cancelAnimationFrame == 'function') {
		try {
			cancelAnimationFrame(fpsRafId)
		} catch (_e) {}
	}
	fpsRafId = -1
	// #endif
}

// #ifndef MP
function onFpsRafTick(timestamp: number): void {
	if (!msPerfFpsMonitoring.value) {
		fpsRafId = -1
		return
	}
	const now = Number.isFinite(timestamp) && timestamp > 0 ? timestamp : Date.now()
	if (fpsLastTs > 0) {
		const dt = now - fpsLastTs
		reportMsFrameSample(dt, now)
	}
	fpsLastTs = now
	if (msPerfFpsMonitoring.value && typeof requestAnimationFrame == 'function') {
		fpsRafId = requestAnimationFrame(onFpsRafTick)
	} else {
		fpsRafId = -1
	}
}
// #endif

/**
 * 启动轻量级动态 FPS 监测（引用计数，支持多页面/场景共享，返回幂等停止函数）。
 * MP-Weixin 无全局 requestAnimationFrame 时安全静默返回，绝不用 setInterval 伪造帧率。
 */
export function startMsFpsMonitor(options: MsFpsMonitorOptions | null = null): () => void {
	getMsPerfTier()
	if (options != null) {
		if (options.windowSize != null && Number.isFinite(options.windowSize!) && options.windowSize! >= 12 && options.windowSize! <= 600) {
			fpsCfgWindowSize = Math.round(options.windowSize!)
		}
		if (options.evalIntervalMs != null && Number.isFinite(options.evalIntervalMs!) && options.evalIntervalMs! >= 100 && options.evalIntervalMs! <= 60000) {
			fpsCfgEvalIntervalMs = Math.round(options.evalIntervalMs!)
		}
		if (options.downgradeFps != null && Number.isFinite(options.downgradeFps!) && options.downgradeFps! > 0 && options.downgradeFps! < 120) {
			fpsCfgDowngradeFps = options.downgradeFps!
		}
		if (options.downgradeP95Ms != null && Number.isFinite(options.downgradeP95Ms!) && options.downgradeP95Ms! > 0 && options.downgradeP95Ms! <= 250) {
			fpsCfgDowngradeP95Ms = options.downgradeP95Ms!
		}
		if (options.downgradeWindows != null && Number.isFinite(options.downgradeWindows!) && options.downgradeWindows! >= 1) {
			fpsCfgDowngradeWindows = Math.round(options.downgradeWindows!)
		}
		if (options.recoverFps != null && Number.isFinite(options.recoverFps!) && options.recoverFps! > 0 && options.recoverFps! <= 120) {
			fpsCfgRecoverFps = options.recoverFps!
		}
		if (options.recoverP95Ms != null && Number.isFinite(options.recoverP95Ms!) && options.recoverP95Ms! > 0 && options.recoverP95Ms! <= 250) {
			fpsCfgRecoverP95Ms = options.recoverP95Ms!
		}
		if (options.recoverWindows != null && Number.isFinite(options.recoverWindows!) && options.recoverWindows! >= 1) {
			fpsCfgRecoverWindows = Math.round(options.recoverWindows!)
		}
		if (options.recoverCooldownMs != null && Number.isFinite(options.recoverCooldownMs!) && options.recoverCooldownMs! >= 0) {
			fpsCfgRecoverCooldownMs = Math.round(options.recoverCooldownMs!)
		}
		// 保证恢复阈值严格高于降级阈值，防止振荡
		if (fpsCfgRecoverFps <= fpsCfgDowngradeFps) {
			fpsCfgRecoverFps = fpsCfgDowngradeFps + 4
		}
	}

	let hasRaf = false
	// #ifndef MP
	hasRaf = typeof requestAnimationFrame == 'function'
	// #endif
	if (!hasRaf) {
		return (): void => {}
	}

	if (fpsRefCount == 0) {
		fpsSessionEpoch = fpsSessionEpoch + 1
	}
	const myEpoch = fpsSessionEpoch
	fpsRefCount = fpsRefCount + 1
	let released = false
	let myTimer = -1

	const release = (): void => {
		if (released) return
		released = true
		if (myTimer != -1) {
			clearTimeout(myTimer)
			fpsHandleTimers.delete(myTimer)
			myTimer = -1
		}
		if (myEpoch != fpsSessionEpoch) return
		stopMsFpsMonitor(false)
	}

	if (!msPerfFpsMonitoring.value) {
		// #ifndef MP
		msPerfFpsMonitoring.value = true
		fpsLastTs = 0
		fpsRafId = requestAnimationFrame(onFpsRafTick)
		// #endif
	}

	if (options != null && options.maxDurationMs != null && Number.isFinite(options.maxDurationMs!) && options.maxDurationMs! > 0) {
		myTimer = setTimeout(() => {
			fpsHandleTimers.delete(myTimer)
			myTimer = -1
			release()
		}, Math.round(options.maxDurationMs!)) as unknown as number
		fpsHandleTimers.add(myTimer)
	}

	return release
}

/** 停止动态 FPS 监测（force=true 忽略引用计数立即停止并释放全部 rAF 与定时器） */
export function stopMsFpsMonitor(force: boolean = false): void {
	if (force) {
		fpsRefCount = 0
		fpsSessionEpoch = fpsSessionEpoch + 1
	} else if (fpsRefCount > 0) {
		fpsRefCount = fpsRefCount - 1
	}
	if (fpsRefCount == 0) {
		msPerfFpsMonitoring.value = false
		fpsLastTs = 0
		fpsSamples = []
		fpsWindowElapsedMs = 0
		fpsBadStreak = 0
		fpsGoodStreak = 0
		clearFpsTimers()
	}
}
