/**
 * 减弱动态效果（Reduced Motion）纯 JS 运行时：
 * - 遵守蒸汽模式红线：绝不在 CSS 中使用非授权 @media (prefers-reduced-motion)；
 * - 支持三种模式：'auto'（Web 端自动监听 matchMedia('(prefers-reduced-motion: reduce)')，App/小程序默认关闭）、
 *   true（强制开启减弱动效）、false（强制关闭）；
 * - 配合 msThemeClass() 下发 .ms-reduced-motion 类与 useMsConfig().reducedMotion，
 *   让 CSS 过渡时长变量与 JS 驱动动画（ms-popup / ms-transition / ms-animation / ms-skeleton / ms-rolling-number）全端实时响应。
 */
import { ref } from 'vue'

export type MsReducedMotionMode = 'auto' | boolean

/** 用户/全局配置的减弱动效模式 */
export const msReducedMotionMode = ref<MsReducedMotionMode>('auto')

/** 当前是否生效减弱动效（只读：请通过 setMsReducedMotion / setupMsUI 修改） */
export const msReducedMotion = ref<boolean>(false)

let motionStarted = false
// #ifdef WEB
let webMotionQueryBound = false
let webSystemReduced = false
// #endif

function readSystemReducedMotion(): boolean {
	// #ifdef WEB
	try {
		if (typeof (globalThis as any).matchMedia == 'function') {
			const mq = (globalThis as any).matchMedia('(prefers-reduced-motion: reduce)')
			webSystemReduced = mq != null && mq.matches == true
			return webSystemReduced
		}
	} catch (_e) {}
	// #endif
	return false
}

function ensureSystemMotionWatch(): void {
	// #ifdef WEB
	if (webMotionQueryBound) {
		return
	}
	webMotionQueryBound = true
	webSystemReduced = readSystemReducedMotion()
	try {
		if (typeof (globalThis as any).matchMedia == 'function') {
			const mq = (globalThis as any).matchMedia('(prefers-reduced-motion: reduce)')
			if (mq != null && typeof mq.addEventListener == 'function') {
				mq.addEventListener('change', (ev: any) => {
					webSystemReduced = ev != null && ev.matches == true
					if (msReducedMotionMode.value == 'auto') {
						msReducedMotion.value = webSystemReduced
					}
				})
			}
		}
	} catch (_e) {}
	// #endif
}

function applyMotionMode(mode: MsReducedMotionMode): void {
	msReducedMotionMode.value = mode
	if (mode == true) {
		msReducedMotion.value = true
		return
	}
	if (mode == false) {
		msReducedMotion.value = false
		return
	}
	ensureSystemMotionWatch()
	msReducedMotion.value = readSystemReducedMotion()
}

/** 初始化减弱动效运行时（幂等，通常由 setupMsUI 自动调用） */
export function setupMsReducedMotion(mode: MsReducedMotionMode = 'auto'): void {
	motionStarted = true
	applyMotionMode(mode)
}

/** 运行时动态切换减弱动效模式（'auto' / true / false） */
export function setMsReducedMotion(mode: MsReducedMotionMode): void {
	motionStarted = true
	applyMotionMode(mode)
}

/** 读取当前减弱动效生效状态 */
export function isMsReducedMotion(): boolean {
	if (!motionStarted) {
		motionStarted = true
		applyMotionMode(msReducedMotionMode.value)
	}
	return msReducedMotion.value
}

/** 按当前减弱动效状态折算 JS 动画时长（ms） */
export function msMotionDuration(normalMs: number, reducedMs: number = 0): number {
	return isMsReducedMotion() ? reducedMs : normalMs
}
