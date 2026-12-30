/**
 * 品牌色：给一个颜色，算出它的浅底、禁用色和压在上面的文字色，返回一张变量表。
 *
 * 默认色板里这几个变量就是按同一套比例定的，所以换了品牌色以后，
 * 浅色标签、禁用的按钮、按钮上的字和默认色板是同一个调子，不会主色换了、浅底还是蓝的。
 *
 * 颜色在打包前就定了的，用 ../styles/theme-vars.scss 里的 ms-brand-light / ms-brand-dark，不用这个文件；
 * 运行时才知道颜色的（用户自选、按租户换肤）用这里的 msBrandVars()。
 * 两边的算法一样，同一个颜色算出来的值相同。
 *
 * 按需引入：没引入它的工程不会多打包任何代码。
 */

import { ref } from 'vue'
import { parseMsHexRgb, rgbToMsHex } from './color'

/** 四个语义色，只写要换的。颜色写 #rgb 或 #rrggbb，认不出的那一项不输出、沿用原来的颜色 */
export type MsBrandColors = {
	primary?: string
	danger?: string
	success?: string
	warning?: string
}

/* 浅底和禁用色是把品牌色按比例盖在卡片底色上。这两个底等于 --ms-color-bg 的亮暗两个值 */
const SURFACE_LIGHT: number[] = [255, 255, 255]
const SURFACE_DARK: number[] = [28, 28, 30]

const parseHex = parseMsHexRgb
const toHex = rgbToMsHex

/* 把颜色按 percent% 盖在底色上。先用整数算再四舍五入，恰好落在 .5 上时和 SCSS 的 mix() 取整方向一致 */
function blend(rgb: number[], surface: number[], percent: number): string {
	const out: number[] = []
	for (let i = 0; i < 3; i++) {
		out.push(Math.round((rgb[i] * percent + surface[i] * (100 - percent)) / 100))
	}
	return toHex(out)
}

function linear(channel: number): number {
	const v = channel / 255
	return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

/* 压在这个颜色上的字：primary/danger 按 WCAG AA Large/UI 组件 3.0:1 判定（令翠绿 #059669 等饱和主色保持清晰白字，亮银 #e4e4e7 / 亮黄等仍自动翻黑字）；success/warning 保持 >= 2.2:1 */
function textOn(rgb: number[], name: string = 'primary'): string {
	const light = 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2])
	const threshold = name == 'success' || name == 'warning' ? 2.2 : 3.0
	return 1.05 / (light + 0.05) >= threshold ? '#ffffff' : '#000000'
}

/* 暗色模式下供文字/图标/线框消费的品牌前景色：中低亮度品牌色（L < 0.32）按 68% 混白提亮，与 theme-vars.scss ms-brand-primary-text 算法完全一致 */
function primaryText(rgb: number[], dark: boolean): string {
	if (!dark) {
		return toHex(rgb)
	}
	const lum = 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2])
	return lum < 0.32 ? blend(rgb, SURFACE_LIGHT, 68) : toHex(rgb)
}

function addBrand(vars: Record<string, any>, name: string, color: string, dark: boolean): void {
	const rgb = parseHex(color)
	if (rgb == null) {
		return
	}
	const surface = dark ? SURFACE_DARK : SURFACE_LIGHT
	vars['--ms-color-' + name] = toHex(rgb!)
	vars['--ms-color-' + name + '-bg'] = blend(rgb!, surface, dark ? 16 : 8)
	if (name == 'primary') {
		vars['--ms-color-primary-text'] = primaryText(rgb!, dark)
		vars['--ms-color-primary-light'] = blend(rgb!, surface, dark ? 28 : 12)
	}
	vars['--ms-color-' + name + '-disabled'] = blend(rgb!, surface, dark ? 45 : 40)
	vars['--ms-color-on-' + name] = textOn(rgb!, name)
}

/**
 * 由品牌色算出一组主题变量，键是完整的变量名（--ms-color-primary 这样）。
 * 交给 ms-config-provider 的 themeVars，或者直接绑到页面根节点的 style 上。
 *
 * dark 传 true 时按暗色的比例算（盖在暗色卡片底上）。显示暗色时要传 true，否则浅底在暗色页面上会是一块亮斑。
 * 亮色和暗色可以各给一个颜色：暗色下通常要比亮色的亮一点。
 */
export function msBrandVars(colors: MsBrandColors | null, dark: boolean = false): Record<string, any> {
	const vars: Record<string, any> = {}
	if (colors == null) {
		return vars
	}
	if (colors.primary != null) {
		addBrand(vars, 'primary', colors.primary!, dark)
	}
	if (colors.danger != null) {
		addBrand(vars, 'danger', colors.danger!, dark)
	}
	if (colors.success != null) {
		addBrand(vars, 'success', colors.success!, dark)
	}
	if (colors.warning != null) {
		addBrand(vars, 'warning', colors.warning!, dark)
	}
	return vars
}

/** 运行时当前生效品牌主色与外观态（供 Canvas / Webview / placeholder-style 等非 CSS 变量通道读取，组件无需引入 theme.ts） */
export const msPrimaryLight = ref<string>('#006ee6')
export const msPrimaryDark = ref<string>('#0a74e6')
export type MsThemeMode = 'auto' | 'light' | 'dark'
/** 与 theme.ts 的 msThemeMode 共享状态，供顶层容器区分固定亮色和系统亮色。 */
export const msActiveThemeMode = ref<MsThemeMode>('auto')
export const msActiveDark = ref<boolean>(false)
export const msActiveFontScaleLg = ref<boolean>(false)

export function setMsActivePrimary(lightHex: string, darkHex: string): void {
	const lightRgb = parseHex(lightHex)
	if (lightRgb != null) {
		msPrimaryLight.value = toHex(lightRgb)
	}
	const darkRgb = parseHex(darkHex)
	if (darkRgb != null) {
		msPrimaryDark.value = toHex(darkRgb)
	}
}

export function setMsActiveAppearance(dark: boolean, largeFont: boolean): void {
	msActiveDark.value = dark == true
	msActiveFontScaleLg.value = largeFont == true
}

/** 供原生 input/textarea 的 placeholder-style 动态跟随亮暗主题与适老化大字模式 */
export function msPlaceholderStyle(
	baseFontPx: number = 16,
	align: string = '',
	lineHeightPx: number = 0,
	darkOverride: boolean | null = null,
): string {
	const safeBase = typeof baseFontPx == 'number' && Number.isFinite(baseFontPx) && baseFontPx > 0 ? baseFontPx : 16
	const safeLh = typeof lineHeightPx == 'number' && Number.isFinite(lineHeightPx) && lineHeightPx > 0 ? lineHeightPx : 0
	const safeAlign = align == 'left' || align == 'center' || align == 'right' ? align : ''
	// #ifdef WEB
	const fontVar =
		safeBase <= 13
			? 'var(--ms-font-sm, 12px)'
			: safeBase <= 15
				? 'var(--ms-font-md, 14px)'
				: 'var(--ms-font-lg, 16px)'
	let webOut = 'color: var(--ms-color-placeholder, #b8bcc4); font-size: ' + fontVar + ';'
	if (safeLh > 0) {
		webOut = webOut + ' line-height: 1.5;'
	}
	if (safeAlign.length > 0) {
		webOut = webOut + ' text-align: ' + safeAlign + ';'
	}
	return webOut
	// #endif
	// #ifndef WEB
	const isDark = darkOverride != null ? darkOverride! : msActiveDark.value
	const color = isDark ? '#636366' : '#b8bcc4'
	const fontPx = msActiveFontScaleLg.value ? safeBase + 2 : safeBase
	let out = 'color: ' + color + '; font-size: ' + fontPx.toString() + 'px;'
	if (safeLh > 0) {
		const lh = msActiveFontScaleLg.value ? safeLh + 2 : safeLh
		out = out + ' line-height: ' + lh.toString() + 'px;'
	}
	if (safeAlign.length > 0) {
		out = out + ' text-align: ' + safeAlign + ';'
	}
	return out
	// #endif
}

export function msPrimaryHex(dark: boolean = false): string {
	return dark ? msPrimaryDark.value : msPrimaryLight.value
}

export function msPrimaryRgba(alpha: number, dark: boolean = false): string {
	const safeAlpha = typeof alpha == 'number' && Number.isFinite(alpha) ? (alpha < 0 ? 0 : alpha > 1 ? 1 : alpha) : 1
	const rgb = parseHex(msPrimaryHex(dark))
	if (rgb == null) {
		return 'rgba(0, 110, 230, ' + safeAlpha.toString() + ')'
	}
	return 'rgba(' + rgb[0].toString() + ', ' + rgb[1].toString() + ', ' + rgb[2].toString() + ', ' + safeAlpha.toString() + ')'
}
