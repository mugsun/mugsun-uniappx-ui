/**
 * 主题运行时：给用户「跟随系统 / 亮色 / 暗色」三个选项，记住选择，并把结果给到每个页面。
 *
 * 组件库的暗色开关是页面根节点上的 ms-theme-dark 类（见 ../styles/theme.scss）。每个页面各有各的根节点，
 * 所以「现在是不是暗色」放在这个模块里，页面用 msThemeClass() 拼根节点的类名。
 *
 * 按需引入，不用安装：没引入它的工程不会多打包任何代码。
 *
 * 「系统现在是不是暗色」各端问的对象不同：App 问操作系统，网页问浏览器，微信小程序问微信。
 * 微信小程序要在 manifest.json 的 mp-weixin 节点里开 darkmode，微信才会把主题告诉小程序。
 */
import { nextTick, ref } from 'vue'
import { msActiveThemeMode, setMsActiveAppearance, setMsActivePrimary, type MsThemeMode } from './brand'
import { isMsConsentGranted, onMsConsentGranted } from './consent'
import { msT } from './i18n'
import { isMsReducedMotion, msReducedMotion } from './motion'
import { getMsPerfTier, msPerfTier } from './perf-tier'

/** auto 跟随系统，light 固定亮色，dark 固定暗色 */
export type { MsThemeMode }

/** 品牌气质预设：default 默认系统蓝，obsidian 极简黑曜石，wechat 微信生态绿，indigo 现代靛蓝 */
export type MsBrandPreset = 'default' | 'obsidian' | 'wechat' | 'indigo'

/** 字号缩放档位：normal 标准，lg 适老化大字模式 */
export type MsFontScale = 'normal' | 'lg'

export type MsThemeOptions = {
	/** 记住用户选择用的存储键。传空字符串表示不记，每次启动都从 defaultMode 开始 */
	storageKey?: string
	/** 记住品牌预设用的存储键。传空字符串表示不记 */
	presetStorageKey?: string
	/** 记住大字模式用的存储键。传空字符串表示不记 */
	scaleStorageKey?: string
	/** 用户还没选过时用哪个模式 */
	defaultMode?: MsThemeMode
	/** 默认品牌气质预设 */
	defaultPreset?: MsBrandPreset
	/** 默认字号档位 */
	defaultScale?: MsFontScale
	/** 亮色时原生导航栏的底色，和 pages.json（或 theme.json）里的值保持一致 */
	navBgLight?: string
	/** 暗色时原生导航栏的底色 */
	navBgDark?: string
}

let storageKey = 'ms-theme-mode'
let presetStorageKey = 'ms-brand-preset'
let scaleStorageKey = 'ms-font-scale'
let defaultMode: MsThemeMode = 'auto'
let defaultPreset: MsBrandPreset = 'default'
let defaultScale: MsFontScale = 'normal'
/* 导航栏底色默认取页面底色（--ms-color-bg-page）亮暗两套的值，导航栏和页面连成一片 */
let navBgLight = '#f5f5f7'
let navBgDark = '#000000'

let started = false
let systemThemeWatched = false
let systemThemeNeedsRead = true
let consentHookBound = false

/** 用户选的模式。只读：要改用 setMsTheme() */
export const msThemeMode = msActiveThemeMode

/** 现在实际显示的是不是暗色（模式是 auto 时等于系统的亮暗）。只读 */
export const msThemeDark = ref<boolean>(false)

/** 当前生效的品牌气质预设（持久化并跨所有页面同步）。只读：要改用 setMsBrandPreset() */
export const msBrandPreset = ref<MsBrandPreset>('default')

/** 当前字号缩放档位（normal / lg 适老化大字）。只读：要改用 setMsFontScale() */
export const msFontScale = ref<MsFontScale>('normal')

/**
 * 系统（网页是浏览器，小程序是微信）现在是不是暗色，和用户选了哪个模式无关。只读。
 * 首次切入 auto 模式时懒读一次并挂监听，显式固定 light/dark 时不提前读取设备主题
 */
export const msSystemDark = ref<boolean>(false)

function isValidThemeMode(v: any): boolean {
	return v == 'auto' || v == 'light' || v == 'dark'
}

function isValidBrandPreset(v: any): boolean {
	return v == 'default' || v == 'obsidian' || v == 'wechat' || v == 'indigo'
}

function isValidFontScale(v: any): boolean {
	return v == 'normal' || v == 'lg'
}

function safeGetStorageSync(key: string): any {
	if (key.length == 0) return null
	try {
		if (typeof uni != 'undefined' && typeof uni.getStorageSync == 'function') {
			return uni.getStorageSync(key)
		}
	} catch (_e) {}
	return null
}

function safeSetStorageSync(key: string, val: string): void {
	if (key.length == 0) return
	try {
		if (typeof uni != 'undefined' && typeof uni.setStorageSync == 'function') {
			uni.setStorageSync(key, val)
		}
	} catch (_e) {}
}

// #ifdef WEB
let hasHostTheme = false
// #endif

function readSystemDark(): boolean {
	let dark = false
	// #ifdef APP
	try {
		if (typeof uni != 'undefined' && typeof uni.getDeviceInfo == 'function') {
			const dev = uni.getDeviceInfo({ filter: ['osTheme'] })
			dark = dev != null && dev.osTheme == 'dark'
		}
	} catch (_e) {}
	// #endif
	// #ifdef WEB || MP
	let host: string | null = null
	try {
		if (typeof uni != 'undefined' && typeof uni.getAppBaseInfo == 'function') {
			const info = uni.getAppBaseInfo()
			if (info != null && info.hostTheme != null) {
				host = info.hostTheme
			}
		}
	} catch (_e) {}
	if (host != null) {
		dark = host == 'dark'
	}
	// #endif
	// #ifdef WEB
	// manifest.json 的 web 节点没开 darkmode 时框架不返回宿主主题，这时直接问浏览器
	hasHostTheme = host == 'light' || host == 'dark'
	if (!hasHostTheme && typeof (globalThis as any).matchMedia == 'function') {
		try {
			const query = (globalThis as any).matchMedia('(prefers-color-scheme: dark)')
			dark = query != null && query.matches == true
		} catch (_e) {}
	}
	// #endif
	return dark
}

function readSavedMode(): MsThemeMode {
	const saved = safeGetStorageSync(storageKey)
	if (saved == null) {
		return defaultMode
	}
	const text = `${saved}`
	return isValidThemeMode(text) ? (text as MsThemeMode) : defaultMode
}

function readSavedPreset(): MsBrandPreset {
	const saved = safeGetStorageSync(presetStorageKey)
	if (saved == null) {
		return defaultPreset
	}
	const text = `${saved}`
	return isValidBrandPreset(text) ? (text as MsBrandPreset) : defaultPreset
}

function readSavedScale(): MsFontScale {
	const saved = safeGetStorageSync(scaleStorageKey)
	if (saved == null) {
		return defaultScale
	}
	const text = `${saved}`
	return isValidFontScale(text) ? (text as MsFontScale) : defaultScale
}

function syncPresetPrimary(preset: MsBrandPreset): void {
	if (preset == 'obsidian') {
		setMsActivePrimary('#18181b', '#e4e4e7')
	} else if (preset == 'wechat') {
		setMsActivePrimary('#04823f', '#04823f')
	} else if (preset == 'indigo') {
		setMsActivePrimary('#5050d0', '#5b5bd6')
	} else {
		setMsActivePrimary('#006ee6', '#0a74e6')
	}
}

function ensureSystemThemeWatch(): void {
	if (!consentHookBound) {
		consentHookBound = true
		onMsConsentGranted(() => {
			// 撤回期间可能错过变化。固定模式只标记缓存过期，切回 auto 时再读。
			systemThemeNeedsRead = true
			if (started && msThemeMode.value == 'auto') {
				applyMode('auto')
				syncMsNavBar()
			}
		})
	}
	if (!isMsConsentGranted()) return
	if (systemThemeNeedsRead) {
		msSystemDark.value = readSystemDark()
		systemThemeNeedsRead = false
	}
	if (systemThemeWatched) return
	// #ifdef APP
	try {
		if (typeof uni != 'undefined' && typeof uni.onOsThemeChange == 'function') {
			uni.onOsThemeChange((res: { osTheme?: string }) => {
				onSystemChange(res != null && res.osTheme == 'dark')
			})
			systemThemeWatched = true
		}
	} catch (_e) {}
	// #endif
	// #ifdef WEB || MP
	let hostThemeBound = false
	try {
		if (typeof uni != 'undefined' && typeof uni.onHostThemeChange == 'function') {
			uni.onHostThemeChange((res: { hostTheme?: string }) => {
				onSystemChange(res != null && res.hostTheme == 'dark')
			})
			hostThemeBound = true
			systemThemeWatched = true
		}
	} catch (_e) {}
	// #endif
	// #ifdef WEB
	if ((!hostThemeBound || !hasHostTheme) && typeof (globalThis as any).matchMedia == 'function') {
		try {
			const mq = (globalThis as any).matchMedia('(prefers-color-scheme: dark)')
			if (mq != null && typeof mq.addEventListener == 'function') {
				mq.addEventListener('change', (ev: any) => {
					onSystemChange(ev != null && ev.matches == true)
				})
				systemThemeWatched = true
			}
		} catch (_e) {}
	}
	// #endif
}

function syncWebDocumentSurface(dark: boolean): void {
	// #ifdef WEB
	if (typeof document != 'undefined') {
		const bg = dark ? navBgDark : navBgLight
		const root = document.documentElement
		if (root != null) {
			root.style.backgroundColor = bg
			root.style.colorScheme = dark ? 'dark' : 'light'
			if (root.classList != null) {
				if (dark) {
					root.classList.add('ms-boot-dark')
					root.classList.remove('ms-boot-light')
				} else {
					root.classList.add('ms-boot-light')
					root.classList.remove('ms-boot-dark')
				}
			}
		}
		if (document.body != null) {
			document.body.style.backgroundColor = bg
		}
	}
	// #endif
}

function applyMode(mode: MsThemeMode): void {
	// 仅在跟随系统（auto）时懒读取设备主题并挂载监听，避免宿主固定 light/dark 规避隐私合规前提前调用 uni.getDeviceInfo
	if (mode == 'auto') {
		ensureSystemThemeWatch()
	}
	msThemeMode.value = mode
	msThemeDark.value = mode == 'auto' ? msSystemDark.value : mode == 'dark'
	setMsActiveAppearance(msThemeDark.value, msFontScale.value == 'lg')
	syncWebDocumentSurface(msThemeDark.value)
	// #ifdef APP
	// 框架自带的界面（操作菜单、弹窗）和 pages.json 里引用了 theme.json 的导航栏跟着应用主题走：
	// 新页面一创建就是对的颜色，转场时不会先亮后暗
	try {
		if (typeof uni != 'undefined' && typeof uni.setAppTheme == 'function') {
			uni.setAppTheme({ theme: mode })
		}
	} catch (_e) {}
	// #endif
}

function onSystemChange(dark: boolean): void {
	if (!isMsConsentGranted()) return
	if (msSystemDark.value == dark) return
	msSystemDark.value = dark
	if (msThemeMode.value == 'auto') {
		msThemeDark.value = dark
	}
	setMsActiveAppearance(msThemeDark.value, msFontScale.value == 'lg')
	syncWebDocumentSurface(msThemeDark.value)
	// 引用了 theme.json 的导航栏会被宿主按系统的亮暗重画；用户固定了亮或暗时要按实际显示的再画回来
	syncMsNavBar()
}

function start(): void {
	if (started) {
		return
	}
	started = true
	// #ifdef WEB
	if (typeof (globalThis as any).addEventListener == 'function') {
		;(globalThis as any).addEventListener('hashchange', () => {
			syncMsNavBar()
		})
		;(globalThis as any).addEventListener('popstate', () => {
			syncMsNavBar()
		})
	}
	// #endif
	applyMode(readSavedMode())
	msBrandPreset.value = readSavedPreset()
	syncPresetPrimary(msBrandPreset.value)
	msFontScale.value = readSavedScale()
	setMsActiveAppearance(msThemeDark.value, msFontScale.value == 'lg')
}

/**
 * 改默认配置，并立刻读出用户上次的选择。在 App.uvue 的 onLaunch 里调一次。
 * 不调也能用（第一次用到时按默认配置启动）；调了的好处是赶在第一个页面创建之前定好亮暗，启动时导航栏不闪。
 */
export function setupMsTheme(options: MsThemeOptions | null = null): void {
	if (options != null) {
		if (options.storageKey != null) {
			storageKey = options.storageKey!
		}
		if (options.presetStorageKey != null) {
			presetStorageKey = options.presetStorageKey!
		}
		if (options.scaleStorageKey != null) {
			scaleStorageKey = options.scaleStorageKey!
		}
		if (options.defaultMode != null) {
			defaultMode = options.defaultMode!
		}
		if (options.defaultPreset != null) {
			defaultPreset = options.defaultPreset!
		}
		if (options.defaultScale != null) {
			defaultScale = options.defaultScale!
		}
		if (options.navBgLight != null) {
			navBgLight = options.navBgLight!
		}
		if (options.navBgDark != null) {
			navBgDark = options.navBgDark!
		}
	}
	if (started) {
		// 已经启动过（有页面先用到了）：按新配置重读一次选择
		applyMode(readSavedMode())
		msBrandPreset.value = readSavedPreset()
		syncPresetPrimary(msBrandPreset.value)
		msFontScale.value = readSavedScale()
		setMsActiveAppearance(msThemeDark.value, msFontScale.value == 'lg')
		return
	}
	start()
}

/** 切换品牌气质预设并持久化，所有使用 msThemeClass() 的页面即时同步 */
export function setMsBrandPreset(preset: MsBrandPreset): void {
	if (!isValidBrandPreset(preset)) {
		return
	}
	start()
	msBrandPreset.value = preset
	syncPresetPrimary(preset)
	safeSetStorageSync(presetStorageKey, preset)
}

const PRESET_ORDER: MsBrandPreset[] = ['default', 'obsidian', 'wechat', 'indigo']

/** 在 4 套品牌气质预设间循环切换，返回切换后的预设名 */
export function toggleMsBrandPreset(): MsBrandPreset {
	start()
	const idx = PRESET_ORDER.indexOf(msBrandPreset.value)
	const next = PRESET_ORDER[(idx + 1) % PRESET_ORDER.length]
	setMsBrandPreset(next)
	return next
}

/** 品牌预设的展示标签（支持中英双语） */
export function msBrandPresetLabel(preset: MsBrandPreset): string {
	if (preset == 'obsidian') {
		return msT('presetObsidian', '黑曜石')
	}
	if (preset == 'wechat') {
		return msT('presetWechat', '微信绿')
	}
	if (preset == 'indigo') {
		return msT('presetIndigo', '科技靛蓝')
	}
	return msT('presetDefault', '默认系统蓝')
}

/** 切换字号档位（normal 标准 / lg 适老化大字）并持久化 */
export function setMsFontScale(scale: MsFontScale): void {
	if (!isValidFontScale(scale)) {
		return
	}
	start()
	msFontScale.value = scale
	setMsActiveAppearance(msThemeDark.value, scale == 'lg')
	safeSetStorageSync(scaleStorageKey, scale)
}

/** 切换适老化大字开关，返回切换后的档位 */
export function toggleMsFontScale(): MsFontScale {
	start()
	const next: MsFontScale = msFontScale.value == 'lg' ? 'normal' : 'lg'
	setMsFontScale(next)
	return next
}

/** 切换模式并记住。所有用了 msThemeClass() 的页面一起变 */
export function setMsTheme(mode: MsThemeMode): void {
	if (!isValidThemeMode(mode)) {
		return
	}
	start()
	applyMode(mode)
	safeSetStorageSync(storageKey, mode)
	syncMsNavBar()
}

/** 在亮色和暗色之间切：按现在实际显示的取反，切完就不再跟随系统，要恢复跟随用 setMsTheme('auto') */
export function toggleMsTheme(): void {
	start()
	setMsTheme(msThemeDark.value ? 'light' : 'dark')
}

/**
 * 页面根节点的类名：自动组合暗色（ms-theme-dark）、品牌预设（ms-preset-*）与适老化大字（ms-scale-lg）。
 * 放在 computed 里用，切换明暗、品牌色或字号档位时全部页面自动同步更新。
 */
export function msThemeClass(base: string = ''): string {
	start()
	const parts: string[] = []
	const safeBase = typeof base == 'string' ? base.trim() : ''
	if (safeBase != '') {
		parts.push(safeBase)
	}
	const dark = msThemeDark.value
	if (dark) {
		parts.push('ms-theme-dark')
	}
	const preset = msBrandPreset.value
	if (preset != 'default') {
		parts.push(dark ? 'ms-preset-' + preset + '-dark' : 'ms-preset-' + preset)
	}
	if (msFontScale.value == 'lg') {
		parts.push('ms-scale-lg')
	}
	getMsPerfTier()
	const activePerfTier = msPerfTier.value
	if (activePerfTier == 'low') {
		parts.push('ms-perf-low')
	} else if (activePerfTier == 'balanced') {
		parts.push('ms-perf-balanced')
	}
	if (isMsReducedMotion() && msReducedMotion.value) {
		parts.push('ms-reduced-motion')
	}
	return parts.join(' ')
}

/**
 * 让原生导航栏和状态栏文字跟上当前的亮暗。在每个页面的 onPageShow 里调：
 * 在别的页面切了主题再返回时 onPageShow 会再跑一次，onReady 不会。
 *
 * Web 和微信小程序没有「应用主题」这个开关，导航栏的初始颜色只跟系统走：
 * 用户固定的亮暗和系统相反时，要等这个函数执行完，导航栏才换成用户选的那一种。
 */
function applyNavBar(): void {
	const dark = msThemeDark.value
	const fg = dark ? '#ffffff' : '#000000'
	const bg = dark ? navBgDark : navBgLight
	try {
		if (
			typeof getCurrentPages == 'function' &&
			getCurrentPages().length > 0 &&
			typeof uni != 'undefined' &&
			typeof uni.setNavigationBarColor == 'function'
		) {
			uni.setNavigationBarColor({
				frontColor: fg,
				backgroundColor: bg,
				fail: () => {},
			})
		}
	} catch (_e) {}
	// #ifdef WEB
	syncWebDocumentSurface(dark)
	// Web SPA 命中缓存页时，getCurrentPages() 尾部可能仍指向其他页导致
	// uni.setNavigationBarColor 未刷新当前可见的 uni-page-head；同步更新顶栏底色、字色与返回箭头描边
	if (typeof document != 'undefined') {
		const heads = document.querySelectorAll('uni-page-head .uni-page-head')
		for (let i = 0; i < heads.length; i++) {
			const head = heads[i] as HTMLElement
			head.style.backgroundColor = bg
			head.style.color = fg
			const paths = head.querySelectorAll('.uni-page-head-btn svg path')
			for (let j = 0; j < paths.length; j++) {
				paths[j].setAttribute('stroke', fg)
			}
		}
	}
	// #endif
}

export function syncMsNavBar(): void {
	start()
	applyNavBar()
	// #ifdef WEB
	// Web SPA 从自定义顶栏页切入或重返 KeepAlive 缓存页时，onPageShow 同步阶段
	// 路由当前页与 uni-page-head 可能尚未完成激活，下一拍补刷一次确保顶栏颜色与主题严格一致
	nextTick(() => {
		applyNavBar()
		if (typeof requestAnimationFrame != 'undefined') {
			requestAnimationFrame(() => {
				applyNavBar()
			})
		}
	})
	// #endif
}
