/**
 * 安全区与胶囊尺寸工具：抹平 App 状态栏、iPhone 底部黑条、横屏左右刘海、
 * 微信小程序右上角胶囊与 Web 差异。采用全局共享响应式 store + 引用计数窗口尺寸监听，
 * 多实例挂载不重复注册、全端支持旋转/分屏/折叠屏动态刷新。
 */
// #ifdef MP-WEIXIN
declare const __wxConfig: Record<string, any> | undefined
// #endif

import { getCurrentInstance, onMounted, onUnmounted, ref } from 'vue'
import { msNextTick } from './next-tick'

export type MsSafeAreaMetrics = {
	/** 顶部安全区高度（px，含状态栏） */
	top: number
	/** 底部安全区高度（px，iPhone 底部黑条等） */
	bottom: number
	/** 左侧安全区宽度（px，横屏刘海/灵动岛） */
	left: number
	/** 右侧安全区宽度（px，横屏刘海/灵动岛） */
	right: number
	/** 顶部状态栏高度（px） */
	statusBarHeight: number
	/** 建议自定义导航栏内容行高度（px） */
	navBarHeight: number
	/** 顶部总高度（px） */
	headerHeight: number
	/** 微信小程序右侧胶囊预留宽（px），其他端为 0 */
	capsuleRightWidth: number
	/** 自定义高度顶栏相对顶部的安全避让偏移（自动对齐微信小程序右上角胶囊中线，px） */
	capsuleTopForBar: number
	/** 屏幕视口宽度（px） */
	windowWidth: number
	/** 屏幕视口高度（px） */
	windowHeight: number
}

export function getMsSafeArea(): MsSafeAreaMetrics {
	let info: any = null
	try {
		info = uni.getWindowInfo()
	} catch (_e) {
		info = null
	}
	const statusBar = info != null && info.statusBarHeight != null && info.statusBarHeight > 0 ? info.statusBarHeight : 0
	const insets = info != null ? info.safeAreaInsets : null
	let top = statusBar
	if (insets != null && insets.top > top) {
		top = insets.top
	}
	let bottom = insets != null && insets.bottom > 0 ? insets.bottom : 0
	const left = insets != null && insets.left > 0 ? insets.left : 0
	const right = insets != null && insets.right > 0 ? insets.right : 0
	const winW = info != null && info.windowWidth > 0 ? info.windowWidth : 390
	const winH = info != null && info.windowHeight > 0 ? info.windowHeight : 844

	// #ifdef APP-ANDROID
	// Android 三键/手势全面屏导航栏在部分机型上 safeAreaInsets.bottom 返回 0，
	// 依据官方 getWindowInfo 规范（safeArea.bottom 为屏幕坐标系安全区底边）补测真实底部避让高度
	if (bottom <= 0 && info != null) {
		const sa = info.safeArea
		const saBottom = sa != null && typeof sa.bottom == 'number' ? sa.bottom : 0
		const screenH = typeof info.screenHeight == 'number' ? info.screenHeight : 0
		const screenTop = typeof info.screenTop == 'number' && info.screenTop > 0 ? info.screenTop : 0
		const winBottom = screenTop + winH
		let fallback = 0
		if (saBottom > 0) {
			// 护栏：排除少数 ROM 在原生导航栏页把 safeArea 按窗口坐标返回（sa.top==0 && sa.bottom==winH）导致的误算
			const isScreenCoord = saBottom > winH || screenTop == 0 || (typeof sa.top == 'number' && sa.top >= statusBar)
			if (isScreenCoord && winBottom > saBottom) {
				fallback = Math.round(winBottom - saBottom)
			} else if (screenH > saBottom && Math.abs(winH - screenH) < 4) {
				fallback = Math.round(screenH - saBottom)
			}
		}
		if (fallback > 0 && fallback <= 96) {
			bottom = fallback
		}
	}
	// #endif

	let navBarHeight = 44
	let headerHeight = top + navBarHeight
	let capsuleRightWidth = 0
	let capsuleTopForBar = statusBar

	// #ifdef MP
	try {
		const capsule = uni.getMenuButtonBoundingClientRect()
		if (capsule != null && capsule.height > 0 && capsule.left > 0) {
			// 基于 statusBar 计算胶囊上下等距；capsule.bottom 已从屏幕顶端 y=0 起算，严禁再叠加 top + navBarHeight 双重计算
			const gap = capsule.top - statusBar > 0 ? capsule.top - statusBar : 6
			navBarHeight = capsule.height + gap * 2
			const capsuleHeader = capsule.bottom + gap
			const minNotchHeader = top + capsule.height + gap
			headerHeight = capsuleHeader >= minNotchHeader ? capsuleHeader : minNotchHeader
			capsuleRightWidth = winW - capsule.left + 8
			const aligned = capsule.top + capsule.height / 2 - 22
			capsuleTopForBar = aligned > 0 ? aligned : 0
		}
	} catch (_e) {}
	// #endif

	return {
		top,
		bottom,
		left,
		right,
		statusBarHeight: statusBar,
		navBarHeight,
		headerHeight,
		capsuleRightWidth,
		capsuleTopForBar,
		windowWidth: winW,
		windowHeight: winH,
	} as MsSafeAreaMetrics
}

/** 仅在固定层的视口与状态栏重叠时返回顶部避让高度（px）。 */
export function readMsViewportTopInset(): number {
	try {
		const info = uni.getWindowInfo()
		if (info == null) {
			return 0
		}
		const sb = info.statusBarHeight != null && info.statusBarHeight > 0 ? Math.round(info.statusBarHeight) : 0
		const insetTop =
			info.safeAreaInsets != null && info.safeAreaInsets.top > 0 ? Math.round(info.safeAreaInsets.top) : 0
		// #ifdef APP
		// 只比较屏幕坐标。底部 TabBar 和键盘都会缩短窗口，但不会改变顶部原点。
		const origin = info.screenTop
		const safeY = info.safeArea?.top
		if (typeof origin == 'number' && Number.isFinite(origin) && origin >= 0) {
			if (typeof safeY == 'number' && Number.isFinite(safeY) && safeY > 0) {
				return Math.max(0, Math.round(safeY - origin))
			}
			if (origin > 0 && origin >= Math.max(sb, insetTop)) {
				return 0
			}
		}
		if (info.windowTop > 0) return 0
		return info.safeAreaInsets?.top != null ? insetTop : sb
		// #endif
		// #ifdef WEB
		return info.windowTop > 0 ? 0 : insetTop
		// #endif
		// #ifdef MP-WEIXIN
		if (isMpNativeNavPage()) {
			return 0
		}
		return insetTop > 0 ? insetTop : sb
		// #endif
	} catch (_e) {}
	return 0
}

/** 全局共享响应式安全区指标，多处挂载 ms-safe-area 共享同一份状态与窗口监听 */
export const msSafeAreaMetrics = ref<MsSafeAreaMetrics>(getMsSafeArea())

// #ifdef WEB || MP
let resizeRefCount = 0
let resizeBound = false

function onGlobalWindowResize(): void {
	refreshMsSafeArea()
}
// #endif

export function refreshMsSafeArea(): void {
	msSafeAreaMetrics.value = getMsSafeArea()
}

/**
 * 判断当前微信小程序页面是否使用原生导航栏（非 navigationStyle: "custom"）。
 * 原生导航栏页的 WebView 视口从导航栏底缘起算，fixed 顶/侧叠层与悬浮横幅无需再叠加 statusBarHeight。
 * 通过 __wxConfig + getCurrentPages() 确定性读取页面配置，真机与开发者工具模拟器结果完全一致。
 */
export function isMpNativeNavPage(): boolean {
	// #ifdef MP-WEIXIN
	try {
		const cfg = typeof __wxConfig != 'undefined' && __wxConfig != null ? (__wxConfig as any) : (globalThis as any).__wxConfig
		if (cfg != null) {
			const pages = getCurrentPages()
			const cur = pages != null && pages.length > 0 ? (pages[pages.length - 1] as any) : null
			const route = cur != null && typeof cur.route == 'string' ? (cur.route as string) : ''
			const pageMap = cfg.page
			let navStyle = ''
			if (pageMap != null && route.length > 0) {
				const entry = pageMap[route + '.html'] ?? pageMap[route]
				if (entry != null && entry.window != null && typeof entry.window.navigationStyle == 'string') {
					navStyle = entry.window.navigationStyle as string
				}
			}
			if (navStyle.length == 0 && cfg.global != null && cfg.global.window != null && typeof cfg.global.window.navigationStyle == 'string') {
				navStyle = cfg.global.window.navigationStyle as string
			}
			return navStyle != 'custom'
		}
	} catch (_e) {}
	try {
		const info = uni.getWindowInfo()
		if (info != null) {
			const screenTop = typeof (info as any).screenTop == 'number' ? Number((info as any).screenTop) : 0
			const screenH = typeof info.screenHeight == 'number' ? info.screenHeight : 0
			const winH = typeof info.windowHeight == 'number' ? info.windowHeight : 0
			if (screenTop > 0 || (screenH > 0 && winH > 0 && screenH - winH >= 40)) {
				return true
			}
		}
	} catch (_e) {}
	// #endif
	return false
}

// #ifdef WEB || MP
function retainResizeListener(): void {
	resizeRefCount = resizeRefCount + 1
	if (!resizeBound) {
		try {
			uni.onWindowResize(onGlobalWindowResize)
			resizeBound = true
		} catch (_e) {}
	}
}

function releaseResizeListener(): void {
	resizeRefCount = resizeRefCount > 0 ? resizeRefCount - 1 : 0
	if (resizeRefCount == 0 && resizeBound) {
		try {
			uni.offWindowResize(onGlobalWindowResize)
		} catch (_e) {}
		resizeBound = false
	}
}

// #endif

/** Web 与小程序共享监听，App 由页面 onResize 同步。 */
export function useSafeArea() {
	refreshMsSafeArea()
	const instance = getCurrentInstance()
	if (instance != null) {
		onMounted(() => {
			msNextTick(() => {
				refreshMsSafeArea()
			}, instance)
		})
		// #ifdef WEB || MP
		retainResizeListener()
		onUnmounted(() => {
			releaseResizeListener()
		})
		// #endif
	}
	return {
		metrics: msSafeAreaMetrics,
		refresh: refreshMsSafeArea,
	}
}
