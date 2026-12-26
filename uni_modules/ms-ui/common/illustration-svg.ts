/**
 * 全库 16 场景统一柔灰微渐变分层 SVG 1.1 插画引擎：
 * - 统一画风：无生硬黑灰描边、85% 丝滑冷灰/冷石墨双色盘微渐变体积 + 15% 实时品牌/语义焦点色 + 底部空气雾影 + 微斜空间层次；
 * - 严格五端 SVG 1.1 安全子集：全 `#rrggbb` + 独立 `stop-opacity`/`fill-opacity`/`stroke-opacity`，
 *   零 `rgba()`、零 `#aarrggbb`、零 `filter`、零 `clip-path`、零 `xlink:href`、零 SMIL `<animate>`；
 * - 每个场景输出 2~3 层独立 SVG 叠层，由外层蒸汽原生小写 `@keyframes` 驱动 60fps 部件级微动效。
 */

import { parseMsHexRgb, rgbToMsHex } from './color'

export type MsIllustrationName =
	| 'empty'
	| 'search'
	| 'network'
	| 'error'
	| 'message'
	| 'permission'
	| 'chart'
	| 'graph'
	| 'broken'
	| 'cropper'
	| 'camera'
	| 'privacy'
	| 'success'
	| 'warning'
	| 'result-error'
	| 'info'

export type MsIllustrationMotion = 'none' | 'float' | 'scan' | 'drift' | 'rise' | 'pop' | 'halo'

export type MsIllustrationLayer = {
	svg: string
	motion: MsIllustrationMotion
}

type Palette = {
	idPrefix: string
	shadowHex: string
	shadowOp: string
	haloHex: string
	haloOp: string
	backA: string
	backB: string
	midA: string
	midB: string
	frontA: string
	frontB: string
	paperA: string
	paperB: string
	lipA: string
	lipB: string
	lineHex: string
	lineOp: string
	lineSoftHex: string
	lineSoftOp: string
	rimHex: string
	rimOp: string
	dotHex: string
	dotOp: string
	accentA: string
	accentB: string
	accentSoftHex: string
	accentSoftOp: string
	accentInk: string
	okA: string
	okB: string
	okHaloHex: string
	okHaloOp: string
	warnA: string
	warnB: string
	warnHaloHex: string
	warnHaloOp: string
	errA: string
	errB: string
	errHaloHex: string
	errHaloOp: string
	infoA: string
	infoB: string
	infoHaloHex: string
	infoHaloOp: string
}

function mixHex(hex: string, targetR: number, targetG: number, targetB: number, ratio: number): string {
	const rgb = parseMsHexRgb(hex)
	if (rgb == null) {
		return '#3d92f2'
	}
	return rgbToMsHex([
		rgb[0] + (targetR - rgb[0]) * ratio,
		rgb[1] + (targetG - rgb[1]) * ratio,
		rgb[2] + (targetB - rgb[2]) * ratio,
	])
}

function relLuma(rgb: number[]): number {
	return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255
}

function buildPalette(name: string, isDark: boolean, primaryHex: string): Palette {
	const parsed = parseMsHexRgb(primaryHex)
	const cleanPrimary = parsed != null ? primaryHex.trim().toLowerCase() : (isDark ? '#409cff' : '#006ee6')
	const rgb = parsed != null ? parsed : parseMsHexRgb(cleanPrimary)!
	const luma = relLuma(rgb)

	// 兼容曜石黑/近白主色：确保高光色与徽章内字符对比清晰
	let accentA = mixHex(cleanPrimary, 255, 255, 255, isDark ? 0.18 : 0.24)
	let accentB = cleanPrimary
	let accentInk = '#ffffff'
	if (isDark && luma > 0.78) {
		accentA = '#f3f5f8'
		accentB = '#cfd6e2'
		accentInk = '#16181d'
	} else if (!isDark && luma < 0.16) {
		accentA = '#3f4654'
		accentB = '#181c24'
		accentInk = '#ffffff'
	}

	const tag = name.replace(/[^a-z0-9]/gi, '').substring(0, 4) + (isDark ? 'd' : 'l')

	if (isDark) {
		return {
			idPrefix: tag,
			shadowHex: '#000000',
			shadowOp: '0.46',
			haloHex: '#ffffff',
			haloOp: '0.045',
			backA: '#333640',
			backB: '#25272f',
			midA: '#434754',
			midB: '#2f323c',
			frontA: '#545968',
			frontB: '#3a3e4a',
			paperA: '#424654',
			paperB: '#2e313b',
			lipA: '#4d5262',
			lipB: '#353945',
			lineHex: '#ffffff',
			lineOp: '0.20',
			lineSoftHex: '#ffffff',
			lineSoftOp: '0.11',
			rimHex: '#ffffff',
			rimOp: '0.15',
			dotHex: '#ffffff',
			dotOp: '0.12',
			accentA,
			accentB,
			accentSoftHex: cleanPrimary,
			accentSoftOp: '0.22',
			accentInk,
			okA: '#4ade80',
			okB: '#16a34a',
			okHaloHex: '#30d158',
			okHaloOp: '0.18',
			warnA: '#fbbf24',
			warnB: '#d97706',
			warnHaloHex: '#ff9f0a',
			warnHaloOp: '0.18',
			errA: '#fb7185',
			errB: '#e11d48',
			errHaloHex: '#ff453a',
			errHaloOp: '0.18',
			infoA: accentA,
			infoB: accentB,
			infoHaloHex: cleanPrimary,
			infoHaloOp: '0.20',
		}
	}

	return {
		idPrefix: tag,
		shadowHex: '#94a3b8',
		shadowOp: '0.22',
		haloHex: '#e2e8f0',
		haloOp: '0.56',
		backA: '#e4ebf4',
		backB: '#cdd7e6',
		midA: '#edf2f8',
		midB: '#d5dfed',
		frontA: '#f7f9fc',
		frontB: '#e2e9f3',
		paperA: '#ffffff',
		paperB: '#f0f5fb',
		lipA: '#eef3f9',
		lipB: '#d1dce9',
		lineHex: '#c3cfe0',
		lineOp: '1',
		lineSoftHex: '#dae3ef',
		lineSoftOp: '1',
		rimHex: '#ffffff',
		rimOp: '0.88',
		dotHex: '#d5dfec',
		dotOp: '1',
		accentA,
		accentB,
		accentSoftHex: cleanPrimary,
		accentSoftOp: '0.12',
		accentInk,
		okA: '#34d399',
		okB: '#0e8836',
		okHaloHex: '#10b981',
		okHaloOp: '0.14',
		warnA: '#fbbf24',
		warnB: '#d97706',
		warnHaloHex: '#f59e0b',
		warnHaloOp: '0.15',
		errA: '#f87171',
		errB: '#df262a',
		errHaloHex: '#df262a',
		errHaloOp: '0.13',
		infoA: accentA,
		infoB: accentB,
		infoHaloHex: cleanPrimary,
		infoHaloOp: '0.13',
	}
}

function wrapSvg(defs: string, body: string): string {
	return (
		'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="144" viewBox="0 0 160 144">' +
		(defs.length > 0 ? '<defs>' + defs + '</defs>' : '') +
		body +
		'</svg>'
	)
}

function lg(id: string, a: string, b: string, diag: boolean = false): string {
	return (
		'<linearGradient id="' +
		id +
		'" ' +
		(diag ? 'x1="0" y1="0" x2="1" y2="1"' : 'x1="0" y1="0" x2="0" y2="1"') +
		'><stop offset="0%" stop-color="' +
		a +
		'"/><stop offset="100%" stop-color="' +
		b +
		'"/></linearGradient>'
	)
}

function shadowDef(id: string, c: Palette): string {
	return (
		'<radialGradient id="' +
		id +
		'" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="' +
		c.shadowHex +
		'" stop-opacity="' +
		c.shadowOp +
		'"/><stop offset="100%" stop-color="' +
		c.shadowHex +
		'" stop-opacity="0"/></radialGradient>'
	)
}

function stageBase(shId: string, c: Palette, rx: number = 54, haloR: number = 46): string {
	return (
		'<ellipse cx="80.13" cy="124.07" rx="' +
		rx.toString() +
		'" ry="9.96" fill="url(#' +
		shId +
		')"/><circle cx="79.91" cy="68.12" r="' +
		haloR.toString() +
		'"' +
		fo(c.haloHex, c.haloOp) +
		'/>'
	)
}

function fo(hex: string, op: string): string {
	return ' fill="' + hex + '" fill-opacity="' + op + '"'
}

function so(hex: string, op: string, sw: string, extra: string = ''): string {
	return ' fill="none" stroke="' + hex + '" stroke-opacity="' + op + '" stroke-width="' + sw + '"' + extra
}

function fu(id: string): string {
	return ' fill="url(#' + id + ')"'
}

function rimRect(x: string, y: string, w: string, h: string, rx: string, c: Palette): string {
	return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '"' + so(c.rimHex, c.rimOp, '1.2') + '/>'
}

function lineBar(x: string, y: string, w: string, h: string, rx: string, hex: string, op: string): string {
	return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '"' + fo(hex, op) + '/>'
}

function shieldBaseSvg(p: string, c: Palette, withAccentDot: boolean): string {
	return wrapSvg(
		shadowDef(p + 's', c) + lg(p + 'b', c.backA, c.backB) + lg(p + 'p', c.paperA, c.paperB) + lg(p + 'm', c.midA, c.midB, true),
		stageBase(p + 's', c, 46, 46) +
			'<circle cx="34.12" cy="52.08" r="4"' +
			fo(c.dotHex, c.dotOp) +
			'/>' +
			(withAccentDot ? '<circle cx="126" cy="42" r="4.5"' + fo(c.accentSoftHex, c.accentSoftOp) + '/>' : '') +
			'<path d="M84 26 L120 40 V70 C120 96 104 114 84 123 C64 114 48 96 48 70 V40 Z"' +
			fu(p + 'b') +
			'/>' +
			'<path d="M78 24 L115 38 V68 C115 94 99 112 78 121 C57 112 41 94 41 68 V38 Z"' +
			fu(p + 'p') +
			'/>' +
			'<path d="M78 25 L114 38.6 V68 C114 93.4 98.4 111 78 119.8 C57.6 111 42 93.4 42 68 V38.6 Z"' +
			so(c.rimHex, c.rimOp, '1.3') +
			'/>' +
			'<path d="M78 34 L105 44.5 V67 C105 86.5 93.5 100.5 78 108 C62.5 100.5 51 86.5 51 67 V44.5 Z"' +
			fu(p + 'm') +
			'/>',
	)
}

function tiltedCardDefs(p: string, c: Palette): string {
	return shadowDef(p + 's', c) + lg(p + 'b', c.backA, c.backB) + lg(p + 'p', c.paperA, c.paperB) + lg(p + 'm', c.midA, c.midB, true)
}

function tiltedCardFrame(p: string, c: Palette, y1: string, h1: string, rot: string, y2: string, h2: string): string {
	return (
		stageBase(p + 's', c) +
		'<rect x="30" y="' +
		y1 +
		'" width="96" height="' +
		h1 +
		'" rx="14" transform="' +
		rot +
		'"' +
		fu(p + 'b') +
		'/>' +
		'<rect x="34" y="' +
		y2 +
		'" width="94" height="' +
		h2 +
		'" rx="14"' +
		fu(p + 'p') +
		'/>' +
		rimRect('34.6', (parseFloat(y2) + 0.6).toString(), '92.8', (parseFloat(h2) - 1.2).toFixed(1), '13.4', c)
	)
}

function makeEmpty(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const backSvg = wrapSvg(
		shadowDef(p + 's', c) + lg(p + 'b', c.backA, c.backB) + lg(p + 'm', c.midA, c.midB, true),
		stageBase(p + 's', c) +
			'<circle cx="30" cy="48" r="4"' +
			fo(c.dotHex, c.dotOp) +
			'/>' +
			'<rect x="122" y="34" width="8" height="8" rx="3" transform="rotate(20 126 38)"' +
			fo(c.accentSoftHex, c.accentSoftOp) +
			'/>' +
			'<path d="M36 66 C36 60 41 55 47 55 H113 C119 55 124 60 124 66 V108 C124 114 119 119 113 119 H47 C41 119 36 114 36 108 Z"' +
			fu(p + 'b') +
			'/>' +
			'<rect x="52" y="34" width="58" height="60" rx="10" transform="rotate(6 81 64)"' +
			fu(p + 'm') +
			'/>',
	)
	const paperSvg = wrapSvg(
		lg(p + 'p', c.paperA, c.paperB) + lg(p + 'a', c.accentA, c.accentB, true),
		'<g transform="rotate(-4 77 60)">' +
			'<rect x="46" y="28" width="62" height="66" rx="10"' +
			fu(p + 'p') +
			'/>' +
			rimRect('46.6', '28.6', '60.8', '64.8', '9.4', c) +
			lineBar('57', '42', '24', '5', '2.5', c.lineHex, c.lineOp) +
			lineBar('57', '53', '38', '4.5', '2.25', c.lineSoftHex, c.lineSoftOp) +
			lineBar('57', '63', '28', '4.5', '2.25', c.lineSoftHex, c.lineSoftOp) +
			'<rect x="86" y="40" width="12" height="7" rx="3.5"' +
			fu(p + 'a') +
			'/></g>',
	)
	const lipSvg = wrapSvg(
		lg(p + 'l', c.lipA, c.lipB),
		'<path d="M32 76 H59 C63 76 66 86 73 86 H87 C94 86 97 76 101 76 H128 V105 C128 113 122 119 114 119 H46 C38 119 32 113 32 105 Z"' +
			fu(p + 'l') +
			'/>' +
			'<path d="M33 77 H59 C63 77 66 87 73 87 H87 C94 87 97 77 101 77 H127"' +
			so(c.rimHex, c.rimOp, '1.4', ' stroke-linecap="round"') +
			'/>',
	)
	return [
		{ svg: backSvg, motion: 'none' },
		{ svg: paperSvg, motion: 'float' },
		{ svg: lipSvg, motion: 'none' },
	]
}

function makeSearch(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const bgSvg = wrapSvg(
		shadowDef(p + 's', c) + lg(p + 'b', c.backA, c.backB) + lg(p + 'p', c.paperA, c.paperB),
		stageBase(p + 's', c) +
			'<circle cx="126" cy="40" r="4.5"' +
			fo(c.accentSoftHex, c.accentSoftOp) +
			'/>' +
			'<circle cx="32" cy="94" r="3.5"' +
			fo(c.dotHex, c.dotOp) +
			'/>' +
			'<rect x="34" y="34" width="76" height="60" rx="12" transform="rotate(-7 72 64)"' +
			fu(p + 'b') +
			'/>' +
			'<rect x="38" y="42" width="78" height="62" rx="12"' +
			fu(p + 'p') +
			'/>' +
			rimRect('38.6', '42.6', '76.8', '60.8', '11.4', c) +
			lineBar('50', '56', '28', '5.5', '2.75', c.lineHex, c.lineOp) +
			lineBar('50', '68', '44', '4.5', '2.25', c.lineSoftHex, c.lineSoftOp) +
			lineBar('50', '79', '24', '4.5', '2.25', c.lineSoftHex, c.lineSoftOp),
	)
	const lensSvg = wrapSvg(
		lg(p + 'l', c.lipA, c.lipB) + lg(p + 'q', c.paperA, c.paperB) + lg(p + 'a', c.accentA, c.accentB, true),
		'<path d="M110 90 L128 108" stroke="url(#' +
			p +
			'l)" stroke-width="11" stroke-linecap="round"/>' +
			'<path d="M110 90 L128 108" stroke="url(#' +
			p +
			'a)" stroke-width="6" stroke-linecap="round"/>' +
			'<circle cx="92" cy="72" r="26"' +
			fu(p + 'l') +
			'/>' +
			'<circle cx="92" cy="72" r="20"' +
			fu(p + 'q') +
			'/>' +
			'<circle cx="92" cy="72" r="15.5"' +
			fo(c.accentSoftHex, c.accentSoftOp) +
			'/>' +
			'<path d="M83 65 C86 61 92 59 97 61"' +
			so(c.rimHex, c.rimOp, '2.4', ' stroke-linecap="round"') +
			'/>' +
			'<circle cx="92" cy="72" r="4.5"' +
			fu(p + 'a') +
			'/>',
	)
	return [
		{ svg: bgSvg, motion: 'none' },
		{ svg: lensSvg, motion: 'scan' },
	]
}

function makeNetwork(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const frontCloudD = 'M38 104 H114 C124 104 131 96.5 131 87 C131 78.5 124.5 71.5 116 70.5 C113 54.5 99 42.5 82 42.5 C67.5 42.5 55 51 50 63.5 C38.5 64.5 30 73.5 30 85 C30 95.5 34 104 38 104 Z'
	const cloudSvg = wrapSvg(
		shadowDef(p + 's', c) + lg(p + 'b', c.backA, c.backB) + lg(p + 'p', c.paperA, c.paperB),
		stageBase(p + 's', c) +
			'<circle cx="34" cy="48" r="4"' +
			fo(c.dotHex, c.dotOp) +
			'/>' +
			'<circle cx="126" cy="44" r="3.5"' +
			fo(c.accentSoftHex, c.accentSoftOp) +
			'/>' +
			'<path d="M46 98 H118 C127 98 134 91 134 82 C134 74 128 67 120 66 C117 50 103 38 86 38 C72 38 59 46 54 59 C43 60 35 69 35 80 C35 90 40 98 46 98 Z"' +
			fu(p + 'b') +
			'/>' +
			'<path d="' +
			frontCloudD +
			'"' +
			fu(p + 'p') +
			'/>' +
			'<path d="' +
			frontCloudD +
			'"' +
			so(c.rimHex, c.rimOp, '1.2') +
			'/>' +
			'<path d="M62 76 C72 67 88 67 98 76"' +
			so(c.lineHex, c.lineOp, '4.5', ' stroke-linecap="round"') +
			'/>' +
			'<path d="M70 85 C75.5 80 84.5 80 90 85"' +
			so(c.lineHex, c.lineOp, '4.5', ' stroke-linecap="round"') +
			'/>' +
			'<circle cx="80" cy="93" r="3.8"' +
			fo(c.lineHex, c.lineOp) +
			'/>',
	)
	const badgeSvg = wrapSvg(
		lg(p + 'a', c.accentA, c.accentB, true),
		'<circle cx="109" cy="92" r="15"' +
			fu(p + 'a') +
			'/>' +
			'<path d="M104 87 L114 97 M114 87 L104 97" stroke="' +
			c.accentInk +
			'" stroke-width="2.6" stroke-linecap="round"/>',
	)
	return [
		{ svg: cloudSvg, motion: 'drift' },
		{ svg: badgeSvg, motion: 'pop' },
	]
}

function makeError(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const bgSvg = wrapSvg(
		shadowDef(p + 's', c) + lg(p + 'b', c.backA, c.backB) + lg(p + 'p', c.paperA, c.paperB),
		stageBase(p + 's', c) +
			'<circle cx="32" cy="46" r="4"' +
			fo(c.dotHex, c.dotOp) +
			'/>' +
			'<rect x="44" y="28" width="72" height="84" rx="13" transform="rotate(-5 80 70)"' +
			fu(p + 'b') +
			'/>' +
			'<rect x="46" y="30" width="72" height="84" rx="13"' +
			fu(p + 'p') +
			'/>' +
			rimRect('46.6', '30.6', '70.8', '82.8', '12.4', c) +
			lineBar('59', '48', '32', '5.5', '2.75', c.lineHex, c.lineOp) +
			lineBar('59', '61', '46', '4.5', '2.25', c.lineSoftHex, c.lineSoftOp) +
			lineBar('59', '73', '34', '4.5', '2.25', c.lineSoftHex, c.lineSoftOp) +
			lineBar('59', '85', '22', '4.5', '2.25', c.lineSoftHex, c.lineSoftOp),
	)
	const badgeSvg = wrapSvg(
		lg(p + 'e', c.errA, c.errB, true),
		'<circle cx="110" cy="96" r="16"' +
			fu(p + 'e') +
			'/>' +
			'<line x1="110" y1="88" x2="110" y2="97.5" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>' +
			'<circle cx="110" cy="103.5" r="2" fill="#ffffff"/>',
	)
	return [
		{ svg: bgSvg, motion: 'drift' },
		{ svg: badgeSvg, motion: 'pop' },
	]
}

function makeMessage(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const backSvg = wrapSvg(
		shadowDef(p + 's', c) + lg(p + 'b', c.backA, c.backB),
		stageBase(p + 's', c) +
			'<circle cx="128" cy="40" r="4"' +
			fo(c.accentSoftHex, c.accentSoftOp) +
			'/>' +
			'<path d="M58 46 H120 C126 46 131 51 131 57 V87 C131 93 126 98 120 98 H108 L112 109 L96 98 H58 C52 98 47 93 47 87 V57 C47 51 52 46 58 46 Z"' +
			fu(p + 'b') +
			'/>',
	)
	const frontSvg = wrapSvg(
		lg(p + 'p', c.paperA, c.paperB) + lg(p + 'a', c.accentA, c.accentB, true),
		'<path d="M40 34 H102 C108.5 34 114 39.5 114 46 V78 C114 84.5 108.5 90 102 90 H64 L48 102 L52 90 H40 C33.5 90 28 84.5 28 78 V46 C28 39.5 33.5 34 40 34 Z"' +
			fu(p + 'p') +
			'/>' +
			'<path d="M40 34.6 H102 C108.2 34.6 113.4 39.8 113.4 46 V78 C113.4 84.2 108.2 89.4 102 89.4 H63.8 L49 100.6 L52.7 89.4 H40 C33.8 89.4 28.6 84.2 28.6 78 V46 C28.6 39.8 33.8 34.6 40 34.6 Z"' +
			so(c.rimHex, c.rimOp, '1.2') +
			'/>' +
			'<circle cx="55" cy="62" r="4.5"' +
			fo(c.lineHex, c.lineOp) +
			'/>' +
			'<circle cx="71" cy="62" r="4.5"' +
			fo(c.lineHex, c.lineOp) +
			'/>' +
			'<circle cx="87" cy="62" r="4.5"' +
			fu(p + 'a') +
			'/>',
	)
	return [
		{ svg: backSvg, motion: 'none' },
		{ svg: frontSvg, motion: 'float' },
	]
}

function makePermission(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const lockSvg = wrapSvg(
		lg(p + 'a', c.accentA, c.accentB, true),
		'<path d="M69 66 V59 C69 54 73 50 78 50 C83 50 87 54 87 59 V66" fill="none" stroke="url(#' +
			p +
			'a)" stroke-width="4.2" stroke-linecap="round"/>' +
			'<rect x="63" y="64" width="30" height="23" rx="6"' +
			fu(p + 'a') +
			'/>' +
			'<circle cx="78" cy="74" r="2.8" fill="' +
			c.accentInk +
			'"/>' +
			'<line x1="78" y1="76" x2="78" y2="81" stroke="' +
			c.accentInk +
			'" stroke-width="2.4" stroke-linecap="round"/>',
	)
	return [
		{ svg: shieldBaseSvg(p, c, false), motion: 'none' },
		{ svg: lockSvg, motion: 'pop' },
	]
}

function makePrivacy(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const sealSvg = wrapSvg(
		lg(p + 'a', c.accentA, c.accentB, true),
		'<circle cx="78" cy="70" r="17"' +
			fu(p + 'a') +
			'/>' +
			'<path d="M71 70.3 L75.8 75 L85.5 65.2" fill="none" stroke="' +
			c.accentInk +
			'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
	)
	return [
		{ svg: shieldBaseSvg(p, c, true), motion: 'none' },
		{ svg: sealSvg, motion: 'pop' },
	]
}

function makeChart(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const cardSvg = wrapSvg(
		tiltedCardDefs(p, c),
		tiltedCardFrame(p, c, '36', '74', 'rotate(-3 78 73)', '38', '72') +
			'<line x1="46" y1="95" x2="116" y2="95" stroke="' +
			c.lineSoftHex +
			'" stroke-opacity="' +
			c.lineSoftOp +
			'" stroke-width="2" stroke-linecap="round"/>' +
			'<rect x="50" y="75" width="12" height="20" rx="4"' +
			fu(p + 'm') +
			'/>' +
			'<rect x="68" y="61" width="12" height="34" rx="4"' +
			fu(p + 'm') +
			'/>' +
			'<rect x="86" y="69" width="12" height="26" rx="4"' +
			fu(p + 'm') +
			'/>' +
			'<path d="M56 68 L74 54 L92 62 L110 45"' +
			so(c.lineHex, c.lineOp, '2.2', ' stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 4"') +
			'/>',
	)
	const accentBarSvg = wrapSvg(
		lg(p + 'a', c.accentA, c.accentB, true),
		'<rect x="104" y="51" width="12" height="44" rx="4"' +
			fu(p + 'a') +
			'/>' +
			'<circle cx="110" cy="45" r="4"' +
			fu(p + 'a') +
			'/>',
	)
	return [
		{ svg: cardSvg, motion: 'none' },
		{ svg: accentBarSvg, motion: 'rise' },
	]
}

function makeGraph(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const cardSvg = wrapSvg(
		tiltedCardDefs(p, c),
		tiltedCardFrame(p, c, '36', '74', 'rotate(-3 78 73)', '38', '72') +
			'<line x1="81" y1="62" x2="56" y2="88" stroke="' +
			c.lineHex +
			'" stroke-opacity="' +
			c.lineOp +
			'" stroke-width="2.4" stroke-linecap="round"/>' +
			'<line x1="81" y1="62" x2="106" y2="88" stroke="' +
			c.lineHex +
			'" stroke-opacity="' +
			c.lineOp +
			'" stroke-width="2.4" stroke-linecap="round"/>' +
			'<line x1="56" y1="88" x2="106" y2="88" stroke="' +
			c.lineSoftHex +
			'" stroke-opacity="' +
			c.lineSoftOp +
			'" stroke-width="2" stroke-dasharray="3 4"/>' +
			'<circle cx="56" cy="88" r="10"' +
			fu(p + 'm') +
			'/>' +
			'<circle cx="106" cy="88" r="10"' +
			fu(p + 'm') +
			'/>',
	)
	const hubSvg = wrapSvg(
		lg(p + 'a', c.accentA, c.accentB, true),
		'<circle cx="81" cy="60" r="16"' +
			fo(c.accentSoftHex, c.accentSoftOp) +
			'/>' +
			'<circle cx="81" cy="60" r="11"' +
			fu(p + 'a') +
			'/>' +
			'<circle cx="81" cy="60" r="4" fill="' +
			c.accentInk +
			'"/>',
	)
	return [
		{ svg: cardSvg, motion: 'none' },
		{ svg: hubSvg, motion: 'pop' },
	]
}

function makeBroken(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const frameSvg = wrapSvg(
		tiltedCardDefs(p, c),
		tiltedCardFrame(p, c, '38', '72', 'rotate(-4 78 74)', '40', '70') +
			'<rect x="43" y="49" width="76" height="52" rx="8"' +
			fu(p + 'm') +
			'/>' +
			'<path d="M43 96 L65 70 L81 86 L94 74 L119 96 V97 C119 99 117 101 115 101 H47 C45 101 43 99 43 97 Z"' +
			fu(p + 'b') +
			'/>' +
			'<circle cx="62" cy="63" r="6"' +
			fu(p + 'p') +
			'/>',
	)
	const badgeSvg = wrapSvg(
		lg(p + 'a', c.accentA, c.accentB, true),
		'<circle cx="116" cy="96" r="15"' +
			fu(p + 'a') +
			'/>' +
			'<path d="M118 88 L112 96 H117 L114 104" fill="none" stroke="' +
			c.accentInk +
			'" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
	)
	return [
		{ svg: frameSvg, motion: 'none' },
		{ svg: badgeSvg, motion: 'pop' },
	]
}

function makeCropper(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const canvasSvg = wrapSvg(
		tiltedCardDefs(p, c),
		stageBase(p + 's', c) +
			'<rect x="34" y="34" width="92" height="76" rx="14"' +
			fu(p + 'b') +
			'/>' +
			'<rect x="40" y="40" width="80" height="64" rx="10"' +
			fu(p + 'p') +
			'/>' +
			'<rect x="48" y="48" width="64" height="48" rx="6"' +
			fu(p + 'm') +
			'/>' +
			'<path d="M50 94 L70 72 L84 85 L94 75 L110 94 Z"' +
			fu(p + 'b') +
			'/>' +
			'<circle cx="66" cy="61" r="5"' +
			fu(p + 'p') +
			'/>',
	)
	const strokeA = '" fill="none" stroke="url(#' + p + 'a)" stroke-width="3.6" stroke-linecap="round"/>'
	const cornersSvg = wrapSvg(
		lg(p + 'a', c.accentA, c.accentB, true),
		'<path d="M44 58 V46 C44 44.5 45.5 43 47 43 H59' +
			strokeA +
			'<path d="M116 58 V46 C116 44.5 114.5 43 113 43 H101' +
			strokeA +
			'<path d="M44 86 V98 C44 99.5 45.5 101 47 101 H59' +
			strokeA +
			'<path d="M116 86 V98 C116 99.5 114.5 101 113 101 H101' +
			strokeA,
	)
	return [
		{ svg: canvasSvg, motion: 'none' },
		{ svg: cornersSvg, motion: 'pop' },
	]
}

function makeCamera(c: Palette): MsIllustrationLayer[] {
	const p = c.idPrefix
	const bodySvg = wrapSvg(
		tiltedCardDefs(p, c),
		stageBase(p + 's', c) +
			'<rect x="30" y="42" width="100" height="68" rx="16" transform="rotate(-3 80 76)"' +
			fu(p + 'b') +
			'/>' +
			'<path d="M62 38 C64 33 68 31 73 31 H87 C92 31 96 33 98 38 L102 44 H58 Z"' +
			fu(p + 'm') +
			'/>' +
			'<rect x="32" y="44" width="96" height="66" rx="16"' +
			fu(p + 'p') +
			'/>' +
			rimRect('32.6', '44.6', '94.8', '64.8', '15.4', c) +
			'<circle cx="111" cy="56" r="3.5"' +
			fo(c.lineHex, c.lineOp) +
			'/>',
	)
	const lensSvg = wrapSvg(
		lg(p + 'l', c.lipA, c.lipB) + lg(p + 'a', c.accentA, c.accentB, true),
		'<circle cx="80" cy="77" r="22"' +
			fu(p + 'l') +
			'/>' +
			'<circle cx="80" cy="77" r="15"' +
			fo(c.accentSoftHex, c.accentSoftOp) +
			'/>' +
			'<circle cx="80" cy="77" r="9.5"' +
			fu(p + 'a') +
			'/>' +
			'<circle cx="76" cy="73" r="2.6" fill="' +
			c.accentInk +
			'" fill-opacity="0.85"/>',
	)
	return [
		{ svg: bodySvg, motion: 'none' },
		{ svg: lensSvg, motion: 'pop' },
	]
}

function makeResultBadge(
	c: Palette,
	kind: 'success' | 'warning' | 'result-error' | 'info',
): MsIllustrationLayer[] {
	const p = c.idPrefix
	let gA = c.infoA
	let gB = c.infoB
	let haloHex = c.infoHaloHex
	let haloOp = c.infoHaloOp
	let glyph =
		'<circle cx="80" cy="57" r="3.2" fill="' +
		c.accentInk +
		'"/><line x1="80" y1="67" x2="80" y2="84" stroke="' +
		c.accentInk +
		'" stroke-width="5" stroke-linecap="round"/>'

	if (kind == 'success') {
		gA = c.okA
		gB = c.okB
		haloHex = c.okHaloHex
		haloOp = c.okHaloOp
		glyph = '<path d="M67 70.5 L76 79.5 L94 61.5" fill="none" stroke="#ffffff" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>'
	} else if (kind == 'warning') {
		gA = c.warnA
		gB = c.warnB
		haloHex = c.warnHaloHex
		haloOp = c.warnHaloOp
		glyph = '<line x1="80" y1="56" x2="80" y2="73" stroke="#ffffff" stroke-width="4.8" stroke-linecap="round"/><circle cx="80" cy="83" r="3.1" fill="#ffffff"/>'
	} else if (kind == 'result-error') {
		gA = c.errA
		gB = c.errB
		haloHex = c.errHaloHex
		haloOp = c.errHaloOp
		glyph = '<path d="M69 59 L91 81 M91 59 L69 81" stroke="#ffffff" stroke-width="4.8" stroke-linecap="round"/>'
	}

	const haloSvg = wrapSvg(
		shadowDef(p + 's', c),
		'<ellipse cx="80" cy="124" rx="40" ry="8"' +
			fu(p + 's') +
			'/>' +
			'<circle cx="80" cy="70" r="48"' +
			fo(haloHex, haloOp) +
			'/>',
	)
	const discSvg = wrapSvg(
		lg(p + 'p', c.paperA, c.paperB) + lg(p + 'g', gA, gB, true),
		'<circle cx="80" cy="70" r="38"' +
			fu(p + 'p') +
			'/>' +
			'<circle cx="80" cy="70" r="37.3"' +
			so(c.rimHex, c.rimOp, '1.2') +
			'/>' +
			'<circle cx="80" cy="70" r="31"' +
			fu(p + 'g') +
			'/>' +
			glyph,
	)
	return [
		{ svg: haloSvg, motion: 'halo' },
		{ svg: discSvg, motion: 'pop' },
	]
}

/** 按场景名、亮暗态与当前品牌主色生成 2~3 层五端安全 SVG 1.1 叠层 */
export function buildMsIllustrationLayers(
	name: MsIllustrationName,
	isDark: boolean,
	primaryHex: string,
): MsIllustrationLayer[] {
	const c = buildPalette(name, isDark, primaryHex)
	if (name == 'search') return makeSearch(c)
	if (name == 'network') return makeNetwork(c)
	if (name == 'error') return makeError(c)
	if (name == 'message') return makeMessage(c)
	if (name == 'permission') return makePermission(c)
	if (name == 'privacy') return makePrivacy(c)
	if (name == 'chart') return makeChart(c)
	if (name == 'graph') return makeGraph(c)
	if (name == 'broken') return makeBroken(c)
	if (name == 'cropper') return makeCropper(c)
	if (name == 'camera') return makeCamera(c)
	if (name == 'success' || name == 'warning' || name == 'result-error' || name == 'info') {
		return makeResultBadge(c, name)
	}
	return makeEmpty(c)
}
