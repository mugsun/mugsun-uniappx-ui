/**
 * 颜色换算纯函数：hex (#rgb / #rgba / #rrggbb / #rrggbbaa) ↔ rgb(a) ↔ hsl(a)。
 * 支持标准化 RGBA 键比较（色板匹配不依赖字符串写法）与保留色相。
 */

function hexDigit(ch: string): number {
	if (ch == '0') return 0
	if (ch == '1') return 1
	if (ch == '2') return 2
	if (ch == '3') return 3
	if (ch == '4') return 4
	if (ch == '5') return 5
	if (ch == '6') return 6
	if (ch == '7') return 7
	if (ch == '8') return 8
	if (ch == '9') return 9
	if (ch == 'a' || ch == 'A') return 10
	if (ch == 'b' || ch == 'B') return 11
	if (ch == 'c' || ch == 'C') return 12
	if (ch == 'd' || ch == 'D') return 13
	if (ch == 'e' || ch == 'E') return 14
	if (ch == 'f' || ch == 'F') return 15
	return -1
}

function clamp(value: number, min: number, max: number): number {
	if (value < min) return min
	if (value > max) return max
	return value
}

function two(value: number): string {
	const n = Math.round(clamp(value, 0, 255))
	const table = '0123456789abcdef'
	const hi = Math.floor(n / 16)
	const lo = n - hi * 16
	return table.substring(hi, hi + 1) + table.substring(lo, lo + 1)
}

/** `#rgb` / `#rgba` / `#rrggbb` / `#rrggbbaa` → `[r, g, b]`，非法值回落黑色 */
export function hexToRgb(hex: string): number[] {
	let body = typeof hex == 'string' ? hex.trim() : ''
	if (body.startsWith('#')) {
		body = body.substring(1, body.length)
	}
	if (body.length == 3 || body.length == 4) {
		const r = hexDigit(body.substring(0, 1))
		const g = hexDigit(body.substring(1, 2))
		const b = hexDigit(body.substring(2, 3))
		if (r < 0 || g < 0 || b < 0) return [0, 0, 0] as number[]
		return [r * 17, g * 17, b * 17] as number[]
	}
	if (body.length >= 6) {
		const r1 = hexDigit(body.substring(0, 1))
		const r2 = hexDigit(body.substring(1, 2))
		const g1 = hexDigit(body.substring(2, 3))
		const g2 = hexDigit(body.substring(3, 4))
		const b1 = hexDigit(body.substring(4, 5))
		const b2 = hexDigit(body.substring(5, 6))
		if (r1 < 0 || r2 < 0 || g1 < 0 || g2 < 0 || b1 < 0 || b2 < 0) return [0, 0, 0] as number[]
		return [r1 * 16 + r2, g1 * 16 + g2, b1 * 16 + b2] as number[]
	}
	return [0, 0, 0] as number[]
}

export function rgbToHex(r: number, g: number, b: number): string {
	return '#' + two(r) + two(g) + two(b)
}

export function rgbaToHex8(r: number, g: number, b: number, alphaPct: number): string {
	const aByte = Math.round((clamp(alphaPct, 0, 100) / 100) * 255)
	return '#' + two(r) + two(g) + two(b) + two(aByte)
}

/** `[h(0~360), s(0~100), l(0~100)]`；可传入 preserveHue，在灰度/纯黑白时保留原色相不跳回红 0° */
export function rgbToHsl(r: number, g: number, b: number, preserveHue?: number): number[] {
	const rn = clamp(r, 0, 255) / 255
	const gn = clamp(g, 0, 255) / 255
	const bn = clamp(b, 0, 255) / 255
	const max = Math.max(rn, Math.max(gn, bn))
	const min = Math.min(rn, Math.min(gn, bn))
	const delta = max - min
	const l = (max + min) / 2
	let h = preserveHue != null ? preserveHue : 0.0
	let s = 0.0
	if (delta > 0.0001) {
		s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min)
		if (max == rn) {
			h = (gn - bn) / delta
			if (gn < bn) h = h + 6
		} else if (max == gn) {
			h = (bn - rn) / delta + 2
		} else {
			h = (rn - gn) / delta + 4
		}
		h = h * 60
	}
	return [Math.round(((h % 360) + 360) % 360), Math.round(s * 100), Math.round(l * 100)] as number[]
}

function hueToChannel(p: number, q: number, tRaw: number): number {
	let t = tRaw
	if (t < 0) t = t + 1
	if (t > 1) t = t - 1
	if (t < 1.0 / 6.0) return p + (q - p) * 6 * t
	if (t < 1.0 / 2.0) return q
	if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6
	return p
}

/** `h(0~360), s(0~100), l(0~100)` → `[r, g, b]` */
export function hslToRgb(h: number, s: number, l: number): number[] {
	const hn = (((h % 360) + 360) % 360) / 360
	const sn = clamp(s, 0, 100) / 100
	const ln = clamp(l, 0, 100) / 100
	if (sn == 0) {
		const gray = Math.round(ln * 255)
		return [gray, gray, gray] as number[]
	}
	const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn
	const p = 2 * ln - q
	const r = hueToChannel(p, q, hn + 1.0 / 3.0)
	const g = hueToChannel(p, q, hn)
	const b = hueToChannel(p, q, hn - 1.0 / 3.0)
	return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)] as number[]
}

/** 判断输入是否为有效颜色串，供 Hex/RGB 手输框校验 */
export function isValidColorString(input: string): boolean {
	const raw = typeof input == 'string' ? input.trim() : ''
	if (raw.length == 0) return false
	if (raw.startsWith('#')) {
		const body = raw.substring(1, raw.length)
		if (body.length != 3 && body.length != 4 && body.length != 6 && body.length != 8) return false
		for (let i = 0; i < body.length; i++) {
			if (hexDigit(body.substring(i, i + 1)) < 0) return false
		}
		return true
	}
	const lower = raw.toLowerCase()
	if (lower.startsWith('rgb(') || lower.startsWith('rgba(') || lower.startsWith('hsl(') || lower.startsWith('hsla(')) {
		const start = raw.indexOf('(')
		const end = raw.indexOf(')')
		if (start >= 0 && end > start) {
			const parts = raw.substring(start + 1, end).split(',')
			if (parts.length >= 3) {
				return !isNaN(parseFloat(parts[0])) && !isNaN(parseFloat(parts[1])) && !isNaN(parseFloat(parts[2]))
			}
		}
	}
	return false
}

/**
 * 解析外部传入色值 → `[r, g, b, a*100]`。
 * 支持 `#rgb` / `#rgba` / `#rrggbb` / `#rrggbbaa` / `rgb(...)` / `rgba(...)` / `hsl(...)` / `hsla(...)`。
 */
export function parseColor(input: string): number[] {
	const raw = typeof input == 'string' ? input.trim() : ''
	if (raw.length == 0) return [0, 0, 0, 100] as number[]
	if (raw.startsWith('#')) {
		const body = raw.substring(1, raw.length)
		const rgb = hexToRgb(raw)
		let alphaPct = 100
		if (body.length == 4) {
			const aNib = hexDigit(body.substring(3, 4))
			if (aNib >= 0) alphaPct = Math.round(((aNib * 17) / 255) * 100)
		} else if (body.length == 8) {
			const a1 = hexDigit(body.substring(6, 7))
			const a2 = hexDigit(body.substring(7, 8))
			if (a1 >= 0 && a2 >= 0) {
				alphaPct = Math.round(((a1 * 16 + a2) / 255) * 100)
			}
		}
		return [rgb[0], rgb[1], rgb[2], alphaPct] as number[]
	}
	const lower = raw.toLowerCase()
	if (lower.startsWith('rgb')) {
		const start = raw.indexOf('(')
		const end = raw.indexOf(')')
		if (start >= 0 && end > start) {
			const parts = raw.substring(start + 1, end).split(',')
			if (parts.length >= 3) {
				const r = parseFloat(parts[0].trim())
				const g = parseFloat(parts[1].trim())
				const b = parseFloat(parts[2].trim())
				const a = parts.length >= 4 ? parseFloat(parts[3].trim()) : 1.0
				return [
					isNaN(r) ? 0 : Math.round(clamp(r, 0, 255)),
					isNaN(g) ? 0 : Math.round(clamp(g, 0, 255)),
					isNaN(b) ? 0 : Math.round(clamp(b, 0, 255)),
					isNaN(a) ? 100 : Math.round(clamp(a, 0, 1) * 100),
				] as number[]
			}
		}
	}
	if (lower.startsWith('hsl')) {
		const start = raw.indexOf('(')
		const end = raw.indexOf(')')
		if (start >= 0 && end > start) {
			const parts = raw.substring(start + 1, end).split(',')
			if (parts.length >= 3) {
				const h = parseFloat(parts[0].trim())
				const s = parseFloat(parts[1].trim())
				const l = parseFloat(parts[2].trim())
				const a = parts.length >= 4 ? parseFloat(parts[3].trim()) : 1.0
				const rgb = hslToRgb(isNaN(h) ? 0 : h, isNaN(s) ? 0 : s, isNaN(l) ? 0 : l)
				return [rgb[0], rgb[1], rgb[2], isNaN(a) ? 100 : Math.round(clamp(a, 0, 1) * 100)] as number[]
			}
		}
	}
	return [0, 0, 0, 100] as number[]
}

/** 将任意格式颜色归一化为 `r,g,b,a` 键，用于色板选中态精准匹配 */
export function colorRgbaKey(input: string, includeAlpha: boolean = true): string {
	const p = parseColor(input)
	return p[0].toString() + ',' + p[1].toString() + ',' + p[2].toString() + ',' + (includeAlpha ? p[3].toString() : '100')
}

/** 按 format 组装输出串；支持 hex / hex8 / rgb / hsl；hsl 支持保留灰度色相 */
export function formatColor(
	format: string,
	r: number,
	g: number,
	b: number,
	alpha: number,
	preserveHue?: number,
): string {
	const withAlpha = alpha < 100
	if (format == 'hsl') {
		const hsl = rgbToHsl(r, g, b, preserveHue)
		if (withAlpha) {
			return 'hsla(' + hsl[0].toString() + ',' + hsl[1].toString() + '%,' + hsl[2].toString() + '%,' + (alpha / 100).toString() + ')'
		}
		return 'hsl(' + hsl[0].toString() + ',' + hsl[1].toString() + '%,' + hsl[2].toString() + '%)'
	}
	if (format == 'rgb') {
		if (withAlpha) {
			return 'rgba(' + r.toString() + ',' + g.toString() + ',' + b.toString() + ',' + (alpha / 100).toString() + ')'
		}
		return 'rgb(' + r.toString() + ',' + g.toString() + ',' + b.toString() + ')'
	}
	if (format == 'hex8') {
		return rgbaToHex8(r, g, b, alpha)
	}
	if (withAlpha) {
		return rgbaToHex8(r, g, b, alpha)
	}
	return rgbToHex(r, g, b)
}
