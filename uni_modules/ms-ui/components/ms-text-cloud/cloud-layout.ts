/**
 * ms-text-cloud 纯 TS 确定性词云布局引擎（零 DOM/Canvas 依赖）。
 * 支持亮/暗双套高对比语义调色板、线性极差权重映射、1.22x 碰撞盒防重叠、
 * 测宽缓存、短词横竖混排与两段降字重试高密排布。
 */

export type CloudPalette = 'multi' | 'brand' | 'cool' | 'warm'
export type CloudRotate = 'none' | 'cross'

export type CloudWordInput = {
	text: string
	weight: number
	color: string
}

export type CloudPlacedWord = {
	x: number
	y: number
	w: number
	h: number
	cx: number
	cy: number
	text: string
	fontSize: number
	fontWeight: string
	color: string
	vertical: boolean
}

export type CloudLayoutOptions = {
	width: number
	height: number
	minFontSize: number
	maxFontSize: number
	gap: number
	palette: CloudPalette
	rotate: CloudRotate
	dark?: boolean
	brandPrimary?: string
}

type RgbColor = {
	r: number
	g: number
	b: number
}

const PALETTE_MULTI_LIGHT: RgbColor[] = [
	{ r: 37, g: 99, b: 235 } as RgbColor,
	{ r: 79, g: 70, b: 229 } as RgbColor,
	{ r: 13, g: 148, b: 136 } as RgbColor,
	{ r: 14, g: 116, b: 144 } as RgbColor,
	{ r: 217, g: 119, b: 6 } as RgbColor,
	{ r: 225, g: 29, b: 72 } as RgbColor,
] as RgbColor[]

const PALETTE_BRAND_LIGHT: RgbColor[] = [
	{ r: 29, g: 78, b: 216 } as RgbColor,
	{ r: 37, g: 99, b: 235 } as RgbColor,
	{ r: 59, g: 130, b: 246 } as RgbColor,
	{ r: 30, g: 64, b: 175 } as RgbColor,
	{ r: 96, g: 165, b: 250 } as RgbColor,
] as RgbColor[]

const PALETTE_COOL_LIGHT: RgbColor[] = [
	{ r: 2, g: 132, b: 199 } as RgbColor,
	{ r: 13, g: 148, b: 136 } as RgbColor,
	{ r: 37, g: 99, b: 235 } as RgbColor,
	{ r: 99, g: 102, b: 241 } as RgbColor,
	{ r: 8, g: 145, b: 178 } as RgbColor,
	{ r: 5, g: 150, b: 105 } as RgbColor,
] as RgbColor[]

const PALETTE_WARM_LIGHT: RgbColor[] = [
	{ r: 234, g: 88, b: 12 } as RgbColor,
	{ r: 225, g: 29, b: 72 } as RgbColor,
	{ r: 217, g: 119, b: 6 } as RgbColor,
	{ r: 190, g: 24, b: 93 } as RgbColor,
	{ r: 245, g: 158, b: 11 } as RgbColor,
	{ r: 180, g: 83, b: 9 } as RgbColor,
] as RgbColor[]

const PALETTE_MULTI_DARK: RgbColor[] = [
	{ r: 96, g: 165, b: 250 } as RgbColor,
	{ r: 129, g: 140, b: 248 } as RgbColor,
	{ r: 45, g: 212, b: 191 } as RgbColor,
	{ r: 56, g: 189, b: 248 } as RgbColor,
	{ r: 251, g: 191, b: 36 } as RgbColor,
	{ r: 251, g: 113, b: 133 } as RgbColor,
] as RgbColor[]

const PALETTE_BRAND_DARK: RgbColor[] = [
	{ r: 96, g: 180, b: 255 } as RgbColor,
	{ r: 64, g: 158, b: 255 } as RgbColor,
	{ r: 130, g: 200, b: 255 } as RgbColor,
	{ r: 56, g: 189, b: 248 } as RgbColor,
	{ r: 147, g: 197, b: 253 } as RgbColor,
] as RgbColor[]

const PALETTE_COOL_DARK: RgbColor[] = [
	{ r: 56, g: 189, b: 248 } as RgbColor,
	{ r: 45, g: 212, b: 191 } as RgbColor,
	{ r: 110, g: 168, b: 254 } as RgbColor,
	{ r: 165, g: 148, b: 255 } as RgbColor,
	{ r: 34, g: 211, b: 238 } as RgbColor,
	{ r: 52, g: 211, b: 153 } as RgbColor,
] as RgbColor[]

const PALETTE_WARM_DARK: RgbColor[] = [
	{ r: 253, g: 164, b: 102 } as RgbColor,
	{ r: 252, g: 129, b: 129 } as RgbColor,
	{ r: 252, g: 211, b: 77 } as RgbColor,
	{ r: 255, g: 133, b: 162 } as RgbColor,
	{ r: 251, g: 146, b: 60 } as RgbColor,
	{ r: 246, g: 196, b: 92 } as RgbColor,
] as RgbColor[]

function parseHexColor(hex: string): RgbColor | null {
	const raw = hex.trim()
	if (raw.length == 0) return null
	const clean = raw.startsWith('#') ? raw.substring(1) : raw
	let full = clean
	if (clean.length == 3) {
		full = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
	}
	if (full.length < 6) return null
	const r = parseInt(full.substring(0, 2), 16)
	const g = parseInt(full.substring(2, 4), 16)
	const b = parseInt(full.substring(4, 6), 16)
	if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
	return { r, g, b } as RgbColor
}

function clampChannel(v: number): number {
	const n = Math.round(v)
	return n < 0 ? 0 : n > 255 ? 255 : n
}

function mixRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
	return {
		r: clampChannel(a.r + (b.r - a.r) * t),
		g: clampChannel(a.g + (b.g - a.g) * t),
		b: clampChannel(a.b + (b.b - a.b) * t),
	} as RgbColor
}

function buildBrandSwatches(brandHex: string, dark: boolean): RgbColor[] {
	const base = parseHexColor(brandHex)
	if (base == null) {
		return dark ? PALETTE_BRAND_DARK : PALETTE_BRAND_LIGHT
	}
	const anchor = dark
		? ({ r: 245, g: 245, b: 247 } as RgbColor)
		: ({ r: 17, g: 24, b: 39 } as RgbColor)
	const soft = dark
		? ({ r: 161, g: 161, b: 170 } as RgbColor)
		: ({ r: 100, g: 116, b: 139 } as RgbColor)
	return [
		base,
		mixRgb(base, anchor, 0.18),
		mixRgb(base, soft, 0.24),
		mixRgb(base, anchor, 0.32),
		mixRgb(base, soft, 0.12),
	] as RgbColor[]
}

function getPaletteSwatches(palette: CloudPalette, dark: boolean, brandPrimary: string = ''): RgbColor[] {
	if (palette == 'brand') {
		return buildBrandSwatches(brandPrimary, dark)
	}
	if (dark) {
		if (palette == 'cool') return PALETTE_COOL_DARK
		if (palette == 'warm') return PALETTE_WARM_DARK
		return PALETTE_MULTI_DARK
	}
	if (palette == 'cool') return PALETTE_COOL_LIGHT
	if (palette == 'warm') return PALETTE_WARM_LIGHT
	return PALETTE_MULTI_LIGHT
}

/** 按权重分层透明度与调色板索引轮换输出颜色；词条自带非空 color 优先 */
export function resolveWordColor(
	customColor: string,
	index: number,
	weightRatio: number,
	palette: CloudPalette,
	dark: boolean = false,
	brandPrimary: string = '',
): string {
	if (customColor.length > 0) {
		return customColor
	}
	const swatches = getPaletteSwatches(palette, dark, brandPrimary)
	const rgb = swatches[index % swatches.length]
	const clamped = weightRatio < 0 ? 0 : weightRatio > 1 ? 1 : weightRatio
	const alpha = Math.round((0.64 + 0.36 * clamped) * 100) / 100
	return (
		'rgba(' +
		rgb.r.toString() +
		', ' +
		rgb.g.toString() +
		', ' +
		rgb.b.toString() +
		', ' +
		alpha.toString() +
		')'
	)
}

/** 从原始列表提取有效词条并按权重降序稳定插入排序 */
export function prepareWords(list: Record<string, any>[]): CloudWordInput[] {
	const words: CloudWordInput[] = [] as CloudWordInput[]
	for (let i = 0; i < list.length; i++) {
		const row = list[i]
		if (row == null) continue
		const t = row['text']
		if (t == null) continue
		const text = typeof t == 'string' ? t : String(t)
		if (text.length == 0) continue
		const wv = row['weight']
		const rawW = wv == null ? 1 : Number(wv)
		const safeW = Number.isFinite(rawW) ? rawW : 1
		const cv = row['color']
		words.push({
			text: text,
			weight: safeW,
			color: cv == null ? '' : typeof cv == 'string' ? cv : String(cv),
		} as CloudWordInput)
	}
	for (let i = 1; i < words.length; i++) {
		const cur = words[i]
		let j = i - 1
		while (j >= 0 && words[j].weight < cur.weight) {
			words[j + 1] = words[j]
			j--
		}
		words[j + 1] = cur
	}
	return words
}

function normalizeRatio(weight: number, minWeight: number, maxWeight: number): number {
	const span = maxWeight - minWeight
	if (span <= 0) {
		return 0.5
	}
	const r = (weight - minWeight) / span
	if (r < 0) return 0
	if (r > 1) return 1
	return r
}

function mapFontSize(ratio: number, minFs: number, maxFs: number): number {
	const lo = minFs > 0 ? minFs : 12
	const hi = maxFs > lo ? maxFs : lo
	return Math.round(ratio * (hi - lo) + lo)
}

function hitsAny(x: number, y: number, w: number, h: number, gap: number, placed: CloudPlacedWord[]): boolean {
	for (let i = 0; i < placed.length; i++) {
		const b = placed[i]
		const miss =
			x + w + gap < b.x ||
			x > b.x + b.w + gap ||
			y + h + gap < b.y ||
			y > b.y + b.h + gap
		if (!miss) {
			return true
		}
	}
	return false
}

function trySpiralPlace(
	text: string,
	fs: number,
	textW: number,
	color: string,
	orientations: boolean[],
	cw: number,
	ch: number,
	gap: number,
	placed: CloudPlacedWord[],
): CloudPlacedWord | null {
	const EDGE_PAD_X = 12
	const EDGE_PAD_Y = 10
	const centerX = cw / 2
	const centerY = ch / 2
	const ellipse = ch / cw
	const angleStep = 0.48
	const shorter = cw < ch ? cw : ch
	let radiusStep = shorter / 72
	if (radiusStep < 4) {
		radiusStep = 4
	}
	const maxRadius = Math.sqrt(cw * cw + ch * ch) * 0.56
	const maxTry = 600
	// 1.22x 线高碰撞盒避免紧密排布时上下笔画咬合
	const lineH = Math.ceil(fs * 1.22)
	const padW = textW + 2

	for (let k = 0; k < maxTry; k++) {
		const radius = 2 + (k * radiusStep) / (2 * Math.PI)
		if (radius > maxRadius) {
			break
		}
		const angle = k * angleStep
		const baseCx = centerX + Math.cos(angle) * radius
		const baseCy = centerY + Math.sin(angle) * radius * ellipse

		for (let oi = 0; oi < orientations.length; oi++) {
			const vertical = orientations[oi]
			const boxW = vertical ? lineH : padW
			const boxH = vertical ? padW : lineH
			const x = baseCx - boxW / 2
			const y = baseCy - boxH / 2
			if (x < EDGE_PAD_X || y < EDGE_PAD_Y || x + boxW > cw - EDGE_PAD_X || y + boxH > ch - EDGE_PAD_Y) {
				continue
			}
			if (!hitsAny(x, y, boxW, boxH, gap, placed)) {
				return {
					x: x,
					y: y,
					w: boxW,
					h: boxH,
					cx: x + boxW / 2,
					cy: y + boxH / 2,
					text: text,
					fontSize: fs,
					fontWeight: '500',
					color: color,
					vertical: vertical,
				} as CloudPlacedWord
			}
		}
	}
	return null
}

function tryScanPlace(
	text: string,
	fs: number,
	textW: number,
	color: string,
	orientations: boolean[],
	cw: number,
	ch: number,
	gap: number,
	placed: CloudPlacedWord[],
): CloudPlacedWord | null {
	const EDGE_PAD_X = 12
	const EDGE_PAD_Y = 10
	const lineH = Math.ceil(fs * 1.22)
	const padW = textW + 2
	for (let oi = 0; oi < orientations.length; oi++) {
		const vertical = orientations[oi]
		const boxW = vertical ? lineH : padW
		const boxH = vertical ? padW : lineH
		if (boxW > cw - EDGE_PAD_X * 2 || boxH > ch - EDGE_PAD_Y * 2) {
			continue
		}
		let cx = EDGE_PAD_X
		let cy = EDGE_PAD_Y
		let stepX = boxW * 0.25
		if (stepX < 4) {
			stepX = 4
		}
		const stepY = Math.max(4, Math.floor(boxH * 0.5))
		while (cy + boxH <= ch - EDGE_PAD_Y) {
			if (cx + boxW > cw - EDGE_PAD_X) {
				cx = EDGE_PAD_X
				cy = cy + stepY + gap
				continue
			}
			if (!hitsAny(cx, cy, boxW, boxH, gap, placed)) {
				return {
					x: cx,
					y: cy,
					w: boxW,
					h: boxH,
					cx: cx + boxW / 2,
					cy: cy + boxH / 2,
					text: text,
					fontSize: fs,
					fontWeight: '500',
					color: color,
					vertical: vertical,
				} as CloudPlacedWord
			}
			cx = cx + stepX
		}
	}
	return null
}

function buildFontCandidates(baseFs: number, minFs: number): number[] {
	const lo = minFs > 0 ? minFs : 12
	const list: number[] = [baseFs]
	const stage1 = Math.max(lo, Math.floor(baseFs * 0.78))
	if (stage1 < baseFs) {
		list.push(stage1)
	}
	const stage2 = Math.max(9, Math.floor(lo * 0.8))
	if (stage2 < list[list.length - 1]) {
		list.push(stage2)
	}
	return list
}

function buildOrientations(rotate: CloudRotate, index: number, textLen: number): boolean[] {
	if (rotate != 'cross' || index == 0 || textLen == 0 || textLen > 4) {
		return [false]
	}
	return index % 2 == 1 ? [true, false] : [false, true]
}

/** 计算确定性词云布局（不依赖随机数） */
export function computeCloudLayout(
	list: Record<string, any>[],
	options: CloudLayoutOptions,
	measureWidth: (text: string, fontSize: number) => number,
): CloudPlacedWord[] {
	const placed: CloudPlacedWord[] = [] as CloudPlacedWord[]
	const words = prepareWords(list)
	if (words.length == 0 || options.width <= 0 || options.height <= 0) {
		return placed
	}
	let minWeight = words[0].weight
	let maxWeight = words[0].weight
	for (let i = 1; i < words.length; i++) {
		const w = words[i].weight
		if (w < minWeight) minWeight = w
		if (w > maxWeight) maxWeight = w
	}

	const gap = options.gap >= 0 ? options.gap : 2
	const isDark = options.dark == true
	const brandPrimary = options.brandPrimary != null ? options.brandPrimary : ''
	const widthCache = new Map<string, number>()

	const measureCached = (text: string, fs: number): number => {
		const key = text + '@' + fs.toString()
		const hit = widthCache.get(key)
		if (hit != null) {
			return hit
		}
		const measured = measureWidth(text, fs)
		widthCache.set(key, measured)
		return measured
	}

	for (let i = 0; i < words.length; i++) {
		const item = words[i]
		const ratio = normalizeRatio(item.weight, minWeight, maxWeight)
		const color = resolveWordColor(item.color, i, ratio, options.palette, isDark, brandPrimary)
		const baseFs = mapFontSize(ratio, options.minFontSize, options.maxFontSize)
		const candidates = buildFontCandidates(baseFs, options.minFontSize)
		const orientations = buildOrientations(options.rotate, i, item.text.length)

		let node: CloudPlacedWord | null = null
		for (let ci = 0; ci < candidates.length; ci++) {
			const fs = candidates[ci]
			const textW = measureCached(item.text, fs)
			if (textW <= 0) {
				continue
			}
			node = trySpiralPlace(
				item.text,
				fs,
				textW,
				color,
				orientations,
				options.width,
				options.height,
				gap,
				placed,
			)
			if (node == null) {
				node = tryScanPlace(
					item.text,
					fs,
					textW,
					color,
					orientations,
					options.width,
					options.height,
					gap,
					placed,
				)
			}
			if (node != null) {
				break
			}
		}
		if (node != null) {
			node.fontWeight = ratio >= 0.72 ? '700' : ratio >= 0.36 ? '600' : '400'
			placed.push(node)
		}
	}

	// 光学居中：依据真实包围盒整体平移至画布视觉中心，消除单侧偏移留白
	if (placed.length > 0) {
		let minX = placed[0].x
		let minY = placed[0].y
		let maxX = placed[0].x + placed[0].w
		let maxY = placed[0].y + placed[0].h
		for (let i = 1; i < placed.length; i++) {
			const p = placed[i]
			if (p.x < minX) minX = p.x
			if (p.y < minY) minY = p.y
			if (p.x + p.w > maxX) maxX = p.x + p.w
			if (p.y + p.h > maxY) maxY = p.y + p.h
		}
		const shiftX = (options.width - (maxX - minX)) / 2 - minX
		const shiftY = (options.height - (maxY - minY)) / 2 - minY
		for (let i = 0; i < placed.length; i++) {
			placed[i].x = placed[i].x + shiftX
			placed[i].y = placed[i].y + shiftY
			placed[i].cx = placed[i].cx + shiftX
			placed[i].cy = placed[i].cy + shiftY
		}
	}

	return placed
}
