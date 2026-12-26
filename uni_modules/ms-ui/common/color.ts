/**
 * 轻量颜色解析与格式化公共函数（供 brand / illustration-svg / chart / graph / text-cloud 共用）。
 */

export function parseMsHexRgb(text: string): number[] | null {
	if (typeof text != 'string') {
		return null
	}
	const value = text.trim()
	if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) {
		return null
	}
	let hex = value.substring(1)
	if (hex.length == 3) {
		hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2)
	}
	return [parseInt(hex.substring(0, 2), 16), parseInt(hex.substring(2, 4), 16), parseInt(hex.substring(4, 6), 16)]
}

/** 一律输出小写 #rrggbb：App 端同一变量亮暗两值需保持相同格式 */
export function rgbToMsHex(rgb: number[]): string {
	let out = '#'
	for (let i = 0; i < 3; i++) {
		const clamped = rgb[i] < 0 ? 0 : rgb[i] > 255 ? 255 : Math.round(rgb[i])
		const part = clamped.toString(16)
		out = out + (part.length == 1 ? '0' + part : part)
	}
	return out
}

/** 将 #rgb/#rrggbb 或 rgb()/rgba() 转为带指定透明度的 rgba(...) */
export function msColorWithAlpha(raw: string, alpha: number, fallbackRgb: string = '0, 110, 230'): string {
	const safeAlpha = typeof alpha == 'number' && Number.isFinite(alpha) ? (alpha < 0 ? 0 : alpha > 1 ? 1 : alpha) : 1
	if (typeof raw == 'string') {
		const rgb = parseMsHexRgb(raw)
		if (rgb != null) {
			return 'rgba(' + rgb[0].toString() + ', ' + rgb[1].toString() + ', ' + rgb[2].toString() + ', ' + safeAlpha.toString() + ')'
		}
		const m = raw.trim().match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
		if (m != null) {
			return 'rgba(' + m[1] + ', ' + m[2] + ', ' + m[3] + ', ' + safeAlpha.toString() + ')'
		}
	}
	return 'rgba(' + fallbackRgb + ', ' + safeAlpha.toString() + ')'
}
