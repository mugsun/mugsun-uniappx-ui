/**
 * 响应窗口尺寸与折叠屏 / 平板 / 横屏自适应（严守蒸汽红线，不使用禁用的宽屏 @media）。
 *
 * - Web 与微信小程序通过 uni.onWindowResize 实时监听并在卸载时解绑；
 * - App（Android / iOS / HarmonyOS）通过 uni.getWindowInfo() 读初始尺寸，
 *   在页面 setup 中使用 onResize(useMsWindowResizeSync()) 同步全部组件。
 */
import { computed, onUnmounted, ref } from 'vue'
// #ifdef APP
import { refreshMsSafeArea } from './safe-area'
// #endif

export type MsWindowMetrics = {
	width: number
	height: number
}

function validSize(value: number): boolean {
	return Number.isFinite(value) && value > 0
}

function readWindowMetrics(): MsWindowMetrics {
	try {
		const info = uni.getWindowInfo()
		const w = validSize(info.windowWidth) ? info.windowWidth : 390
		const h = validSize(info.windowHeight) ? info.windowHeight : 844
		return { width: w, height: h }
	} catch (e) {
		return { width: 390, height: 844 }
	}
}

const initMetrics = readWindowMetrics()

/** 全局共享窗口宽/高，任一页面调用 refreshMsWindowSize() 后全体组件同步响应 */
export const msWindowWidth = ref<number>(initMetrics.width)
export const msWindowHeight = ref<number>(initMetrics.height)

/** 手动刷新窗口尺寸（App 端可在页面 onResize 生命周期中调用） */
export function refreshMsWindowSize(nextWidth: number = 0, nextHeight: number = 0): void {
	if (validSize(nextWidth) && validSize(nextHeight)) {
		msWindowWidth.value = nextWidth
		msWindowHeight.value = nextHeight
		return
	}
	const m = readWindowMetrics()
	msWindowWidth.value = m.width
	msWindowHeight.value = m.height
}

type WindowResizeEvent = { size?: { windowWidth: number; windowHeight: number } | null }

function syncWindowResize(event?: WindowResizeEvent | null): void {
	const size = event?.size
	if (size != null) refreshMsWindowSize(Number(size.windowWidth), Number(size.windowHeight))
	else refreshMsWindowSize()
	// #ifdef APP
	refreshMsSafeArea()
	// #endif
}

/**
 * App 页面 setup 调用 onResize(useMsWindowResizeSync())。先刷新一次，再返回页面回调。
 * 由页面生命周期管理回调，不注册全局监听。缺少有效尺寸时重新读取 getWindowInfo。
 */
export function useMsWindowResizeSync(): (event?: WindowResizeEvent | null) => void {
	refreshMsWindowSize()
	return syncWindowResize
}

export function useWindowSize() {
	refreshMsWindowSize()
	// #ifdef WEB || MP
	// 每个使用者持有独立监听标识，卸载时只解绑自己的回调。
	const onResize = (event: WindowResizeEvent): void => syncWindowResize(event)

	let listening = false
	try {
		uni.onWindowResize(onResize)
		listening = true
	} catch (e) {
		/* ignore */
	}

	// #ifdef WEB
	const onWebResize = (): void => {
		if (typeof window != 'undefined' && window.innerWidth > 0 && window.innerHeight > 0) {
			refreshMsWindowSize(window.innerWidth, window.innerHeight)
		} else {
			refreshMsWindowSize()
		}
	}
	let webListening = false
	if (typeof window != 'undefined' && typeof window.addEventListener == 'function') {
		window.addEventListener('resize', onWebResize)
		webListening = true
	}
	// #endif

	onUnmounted(() => {
		if (listening) {
			try {
				uni.offWindowResize(onResize)
			} catch (e) {
				/* ignore */
			}
		}
		// #ifdef WEB
		if (webListening && typeof window != 'undefined' && typeof window.removeEventListener == 'function') {
			window.removeEventListener('resize', onWebResize)
			webListening = false
		}
		// #endif
	})
	// #endif

	const width = msWindowWidth
	const height = msWindowHeight

	/** 320~360 窄屏手机 */
	const isCompact = computed((): boolean => width.value <= 360)
	/** 折叠屏展开态 / 横屏 / 平板（>=600px） */
	const isWide = computed((): boolean => width.value >= 600)
	/** 平板及以上（>=768px） */
	const isTablet = computed((): boolean => width.value >= 768)
	/** 横屏状态 */
	const isLandscape = computed((): boolean => width.value > height.value)
	/** 模态弹窗自适应最大宽度：宽屏居中限宽，不拉成 900px 长条 */
	const modalMaxWidth = computed((): string => {
		return isWide.value ? '440px' : '84%'
	})
	/** 底部弹层 / 动作面板宽屏限宽居中 */
	const sheetMaxWidth = computed((): string => {
		return isWide.value ? '520px' : '100%'
	})
	/** 内容区宽屏舒适阅读宽度 */
	const contentMaxWidth = computed((): string => {
		if (width.value >= 900) {
			return '760px'
		}
		if (width.value >= 600) {
			return '580px'
		}
		return '100%'
	})
	/** 宫格 / 瀑布流推荐列数 */
	const gridColumns = computed((): number => {
		if (width.value >= 900) {
			return 4
		}
		if (width.value >= 600) {
			return 3
		}
		return 2
	})

	return {
		width,
		height,
		isCompact,
		isWide,
		isTablet,
		isLandscape,
		modalMaxWidth,
		sheetMaxWidth,
		contentMaxWidth,
		gridColumns,
		refresh: refreshMsWindowSize,
	}
}
