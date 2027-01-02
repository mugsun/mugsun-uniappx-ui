/**
 * 全局与局部配置上下文（ms-config-provider 消费端 + zIndex 自动递增栈）：
 * - 组件按需调用 useMsConfig() 即可自动继承外层 <ms-config-provider> 的 size / haptic / locale / zIndexBase / isDark；
 * - 未包 <ms-config-provider> 时自动回退到 setupMsUI() 全局运行时配置；
 * - 弹层类组件调用 useMsZIndex() 后，每次打开自动按全局/局部 zIndexBase 递增分配层级，避免弹层叠弹层互相遮挡。
 */
import { computed, inject, ref, watch, type ComputedRef } from 'vue'
import { msActiveDark, msActiveFontScaleLg } from './brand'
import { getMsConfig, getMsNextZIndex } from './config'
import { isMsHapticEnabled, msHaptic, type MsHapticStyle } from './haptic'
import { msLocale, msT, msTDefault, msTF } from './i18n'
import { isMsReducedMotion, msReducedMotion } from './motion'
import {
	getMsPerfTier,
	msPerfMotionDuration,
	msPerfTier,
	resolveMsPerfCapabilities,
	type MsPerfTier,
} from './perf-tier'

export type MsConfigContext = {
	theme: 'inherit' | 'light' | 'dark'
	isDark: boolean
	fontScale?: 'normal' | 'lg'
	size: string
	haptic: boolean
	locale: string
	zIndexBase: number
	reducedMotion?: boolean
	perfTier?: MsPerfTier
}

export type MsConfigConsumer = {
	hasProvider: boolean
	isDark: ComputedRef<boolean>
	fontScale: ComputedRef<'normal' | 'lg'>
	size: ComputedRef<string>
	haptic: ComputedRef<boolean>
	locale: ComputedRef<string>
	zIndexBase: ComputedRef<number>
	reducedMotion: ComputedRef<boolean>
	perfTier: ComputedRef<MsPerfTier>
	allowGlass: ComputedRef<boolean>
	allowHeavyShadow: ComputedRef<boolean>
	allowAmbientMotion: ComputedRef<boolean>
	blurCapPx: ComputedRef<number>
	motionDuration: (normalMs: number, reducedMs?: number) => number
	t: (key: string, fallback?: string) => string
	tf: (key: string, params: Record<string, string | number>, fallback?: string) => string
	tDefault: (value: string, defaultZh: string, key: string) => string
	triggerHaptic: (style?: MsHapticStyle, localEnabled?: boolean) => void
	resolveSize: <T extends string>(propSize: T | undefined, fallback: T, allowed?: string[]) => T
}

export function useMsConfig(): MsConfigConsumer {
	const injected = inject<ComputedRef<MsConfigContext> | null>('msConfig', null)

	const fontScale = computed((): 'normal' | 'lg' => {
		const local = injected != null ? injected.value.fontScale : null
		return local ?? (msActiveFontScaleLg.value ? 'lg' : 'normal')
	})
	const isDark = computed((): boolean => {
		// Provider 已解析继承链和宿主主题，画布等消费端也要跟随其再授权刷新。
		return injected != null ? injected.value.isDark : msActiveDark.value
	})

	const size = computed((): string => {
		return injected != null ? injected.value.size : ''
	})

	const haptic = computed((): boolean => {
		if (!isMsHapticEnabled()) {
			return false
		}
		return injected != null ? injected.value.haptic : true
	})

	const locale = computed((): string => {
		if (injected != null && injected.value.locale.length > 0) {
			return injected.value.locale
		}
		return msLocale.value
	})

	const zIndexBase = computed((): number => {
		if (injected != null && injected.value.zIndexBase > 0) {
			return injected.value.zIndexBase
		}
		return getMsConfig().zIndexBase
	})

	const reducedMotion = computed((): boolean => {
		if (injected != null && injected.value.reducedMotion != null) {
			return injected.value.reducedMotion!
		}
		return isMsReducedMotion() && msReducedMotion.value
	})

	const perfTier = computed((): MsPerfTier => {
		if (injected != null && injected.value.perfTier != null) {
			return injected.value.perfTier!
		}
		getMsPerfTier()
		return msPerfTier.value
	})

	const allowGlass = computed((): boolean => {
		return resolveMsPerfCapabilities(perfTier.value).allowGlass
	})

	const allowHeavyShadow = computed((): boolean => {
		return resolveMsPerfCapabilities(perfTier.value).allowHeavyShadow
	})

	const allowAmbientMotion = computed((): boolean => {
		if (reducedMotion.value) {
			return false
		}
		return resolveMsPerfCapabilities(perfTier.value).allowAmbientMotion
	})

	const blurCapPx = computed((): number => {
		return resolveMsPerfCapabilities(perfTier.value).blurCapPx
	})

	function motionDuration(normalMs: number, reducedMs: number = 0): number {
		return msPerfMotionDuration(normalMs, perfTier.value, reducedMotion.value, reducedMs)
	}

	function t(key: string, fallback: string = ''): string {
		const override = injected != null ? injected.value.locale : ''
		return msT(key, fallback, override)
	}

	function tf(key: string, params: Record<string, string | number>, fallback: string = ''): string {
		const override = injected != null ? injected.value.locale : ''
		return msTF(key, params, fallback, override)
	}

	function tDefault(value: string, defaultZh: string, key: string): string {
		const override = injected != null ? injected.value.locale : ''
		return msTDefault(value, defaultZh, key, override)
	}

	function triggerHaptic(style: MsHapticStyle = 'light', localEnabled: boolean = true): void {
		if (!localEnabled || !haptic.value) {
			return
		}
		msHaptic(style)
	}

	function resolveSize<T extends string>(propSize: T | undefined, fallback: T, allowed?: string[]): T {
		if (propSize != null && propSize.length > 0) {
			return propSize
		}
		const provided = size.value
		if (provided.length > 0 && (allowed == null || allowed.indexOf(provided) >= 0)) {
			return provided as T
		}
		return fallback
	}

	return {
		hasProvider: injected != null,
		isDark,
		fontScale,
		size,
		haptic,
		locale,
		zIndexBase,
		reducedMotion,
		perfTier,
		allowGlass,
		allowHeavyShadow,
		allowAmbientMotion,
		blurCapPx,
		motionDuration,
		t,
		tf,
		tDefault,
		triggerHaptic,
		resolveSize,
	}
}

/**
 * 弹层动态层级分配器：
 * - 若调用方显式传了正数 zIndex（> 0），原样尊重；
 * - 自动分配时以局部 zIndexBase 为下限，从共享游标取号，再叠加调用方偏移。
 */
function normalizeZIndex(raw: number | null | undefined): number {
	if (raw == null || typeof raw != 'number' || !Number.isFinite(raw) || raw <= 0) {
		return 0
	}
	const rounded = Math.round(raw)
	return rounded > 2147483000 ? 2147483000 : rounded
}

export function useMsZIndex(
	propZIndex: () => number | null | undefined,
	isActive: () => boolean,
	offset: number = 0,
): ComputedRef<number> {
	const cfg = useMsConfig()
	const allocated = ref<number>(0)
	const safeOffset = typeof offset == 'number' && Number.isFinite(offset) ? Math.round(offset) : 0

	function allocate(): void {
		const raw = normalizeZIndex(propZIndex())
		if (raw > 0) {
			return
		}
		allocated.value = getMsNextZIndex(cfg.zIndexBase.value) + safeOffset
	}

	if (isActive()) {
		allocate()
	}

	watch(
		(): boolean => isActive(),
		(next: boolean, prev: boolean) => {
			if (next && !prev) {
				allocate()
			}
		},
	)

	watch(
		(): number => normalizeZIndex(propZIndex()),
		(next: number, prev: number) => {
			if (next == 0 && prev > 0 && isActive() && allocated.value <= 0) {
				allocate()
			}
		},
	)

	return computed((): number => {
		const raw = normalizeZIndex(propZIndex())
		if (raw > 0) {
			return raw
		}
		if (allocated.value > 0) {
			return allocated.value
		}
		return cfg.zIndexBase.value + safeOffset
	})
}
