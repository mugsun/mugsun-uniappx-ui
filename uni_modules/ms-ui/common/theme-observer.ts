/**
 * 跨端主题变化观察器（不引入 theme.ts，供 Canvas / 容器类组件共享，避免重复维护四套监听与数值 ID 清理）：
 * - Web：监听祖先链 class（及可选 style）变更 + prefers-color-scheme 变化；
 * - App：监听 uni.onOsThemeChange / onAppThemeChange 并严格按返回的 number listenerId 注销；
 * - MP：监听 uni.onHostThemeChange（数值 ID）或降级 uni.onThemeChange。
 */
import type { Ref } from 'vue'
import { isMsConsentGranted, onMsConsentGranted } from './consent'

export type MsThemeObserveOptions = {
	observeStyle?: boolean
	skipSelf?: boolean
}

export function attachMsThemeObserver(
	rootRef: Ref<any>,
	onChange: (payload?: any) => void,
	opts?: MsThemeObserveOptions,
): () => void {
	let stopped = false
	// 本地 class / style 始终可观察。系统监听推迟至首次授权，撤回时静默，重新授权后补一次刷新。
	let systemAttached = false
	const fireSystem = (payload?: any): void => {
		if (!stopped && isMsConsentGranted()) onChange(payload)
	}

	// #ifdef WEB
	let webObs: MutationObserver | null = null
	let webMediaQuery: MediaQueryList | null = null
	let webMediaHandler: ((ev: any) => void) | null = null
	try {
		if (typeof MutationObserver != 'undefined') {
			const rawEl = rootRef.value as any
			const domEl: HTMLElement | null =
				rawEl != null && rawEl.$el != null
					? (rawEl.$el as HTMLElement)
					: typeof HTMLElement != 'undefined' && rawEl instanceof HTMLElement
						? rawEl
						: null
			const attrs = opts != null && opts.observeStyle == true ? ['class', 'style'] : ['class']
			webObs = new MutationObserver(() => {
				if (!stopped) onChange(null)
			})
			let cur: HTMLElement | null = opts != null && opts.skipSelf == true ? (domEl != null ? domEl.parentElement : null) : domEl
			let hops = 0
			while (cur != null && hops < 24) {
				webObs.observe(cur, { attributes: true, attributeFilter: attrs })
				cur = cur.parentElement
				hops = hops + 1
			}
			if (typeof document != 'undefined' && document.documentElement != null) {
				webObs.observe(document.documentElement, { attributes: true, attributeFilter: attrs })
			}
		}
	} catch (_e) {}
	// #endif
	// #ifdef APP
	let appOsThemeId: number | null = null
	let appThemeId: number | null = null
	// #endif
	// #ifdef MP
	let mpHostThemeId: number | null = null
	let mpThemeCb: ((res: any) => void) | null = null
	// #endif

	function attachSystem(): void {
		if (stopped || systemAttached || !isMsConsentGranted()) return
		systemAttached = true
		// #ifdef WEB
		try {
			if (typeof window != 'undefined' && typeof window.matchMedia == 'function') {
				webMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
				webMediaHandler = (ev: any) => fireSystem(ev)
				if (webMediaQuery != null && typeof webMediaQuery.addEventListener == 'function') {
					webMediaQuery.addEventListener('change', webMediaHandler)
				}
			}
		} catch (_e) {}
		// #endif

		// #ifdef APP
		try {
			if (typeof uni != 'undefined') {
				if (typeof uni.onOsThemeChange == 'function') {
					const osId = uni.onOsThemeChange((res: any) => fireSystem(res))
					appOsThemeId = typeof osId == 'number' ? osId : null
				}
				if (typeof (uni as any).onAppThemeChange == 'function') {
					const appId = (uni as any).onAppThemeChange((res: any) => fireSystem(res))
					appThemeId = typeof appId == 'number' ? appId : null
				}
			}
		} catch (_e) {}
		// #endif

		// #ifdef MP
		try {
			if (typeof uni != 'undefined') {
				mpThemeCb = (res: any) => fireSystem(res)
				if (typeof (uni as any).onHostThemeChange == 'function') {
					const hostId = (uni as any).onHostThemeChange(mpThemeCb)
					mpHostThemeId = typeof hostId == 'number' ? hostId : null
				} else if (typeof uni.onThemeChange == 'function') {
					uni.onThemeChange(mpThemeCb)
				}
			}
		} catch (_e) {}
		// #endif
	}

	attachSystem()
	const unsubscribeConsent = onMsConsentGranted(() => {
		attachSystem()
		fireSystem()
	})

	return (): void => {
		if (stopped) {
			return
		}
		stopped = true
		unsubscribeConsent()
		// #ifdef WEB
		if (webObs != null) {
			try {
				webObs.disconnect()
			} catch (_e) {}
			webObs = null
		}
		if (webMediaQuery != null && webMediaHandler != null) {
			try {
				webMediaQuery.removeEventListener('change', webMediaHandler)
			} catch (_e) {}
			webMediaHandler = null
			webMediaQuery = null
		}
		// #endif
		// #ifdef APP
		if (appOsThemeId != null) {
			try {
				if (typeof uni != 'undefined' && typeof uni.offOsThemeChange == 'function') {
					uni.offOsThemeChange(appOsThemeId)
				}
			} catch (_e) {}
			appOsThemeId = null
		}
		if (appThemeId != null) {
			try {
				if (typeof uni != 'undefined' && typeof (uni as any).offAppThemeChange == 'function') {
					;(uni as any).offAppThemeChange(appThemeId)
				}
			} catch (_e) {}
			appThemeId = null
		}
		// #endif
		// #ifdef MP
		if (mpHostThemeId != null) {
			try {
				if (typeof uni != 'undefined' && typeof (uni as any).offHostThemeChange == 'function') {
					;(uni as any).offHostThemeChange(mpHostThemeId)
				}
			} catch (_e) {}
			mpHostThemeId = null
		} else if (mpThemeCb != null) {
			try {
				if (typeof uni != 'undefined' && typeof uni.offThemeChange == 'function') {
					uni.offThemeChange(mpThemeCb)
				}
			} catch (_e) {}
		}
		mpThemeCb = null
		// #endif
	}
}
