/**
 * 原生微触觉反馈（基于 uni.vibrateShort）：
 * - Android / iOS / HarmonyOS（5.08+）与微信小程序（4.41+）走原生震动反馈；
 * - Web 端与不支持环境自动静默降级，不抛异常；
 * - 宿主可通过 setMsHapticEnabled(false) 一键全局关闭。
 */

export type MsHapticStyle = 'light' | 'medium' | 'heavy'

let hapticEnabled = true

export function setMsHapticEnabled(enabled: boolean): void {
	hapticEnabled = enabled
}

export function isMsHapticEnabled(): boolean {
	return hapticEnabled
}

export function msHaptic(style: MsHapticStyle = 'light'): void {
	if (!hapticEnabled) {
		return
	}
	// #ifndef WEB
	try {
		uni.vibrateShort({
			type: style,
		})
	} catch (e) {
		/* ignore unsupported hardware */
	}
	// #endif
}
