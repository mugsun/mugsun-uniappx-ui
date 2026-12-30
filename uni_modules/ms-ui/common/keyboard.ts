/**
 * 软键盘避让组合函数：统一监听四端键盘高度变化并在卸载时自动清理。
 * 适用于聊天输入底栏、弹层内输入框等需要手动抬起底部区域的场景。
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'

export function hideMsKeyboard(): void {
	uni.hideKeyboard()
}

export function useKeyboard() {
	const height = ref<number>(0)
	const visible = ref<boolean>(false)

	const onChange = (res: OnKeyboardHeightChangeCallbackResult): void => {
		const next = res.height > 0 ? res.height : 0
		height.value = next
		visible.value = next > 0
	}

	let listenerId = -1
	// #ifdef WEB
	let webVvBound = false
	let webWinBound = false
	const onWebViewportResize = (): void => {
		if (typeof window == 'undefined') {
			return
		}
		const vv = window.visualViewport
		if (vv == null) {
			return
		}
		// 仅计算实时布局视口与视觉视口的差值：
		// - Android Chrome 软键盘弹出时 window.innerHeight 会随 visualViewport.height 同步收缩，差值为 0，避免双重裁切与底部空白；
		// - iOS Safari 软键盘弹出时 window.innerHeight 不变而 visualViewport.height 收缩，精确上报键盘高度并在收起时立即归 0。
		const delta = Math.max(0, Math.round(window.innerHeight - vv.height))
		// 过滤 Safari / Chrome 地址栏显隐（约 40–80px）的轻微抖动，仅软键盘弹出（>= 100px）时上报
		const next = delta >= 100 ? delta : 0
		height.value = next
		visible.value = next > 0
	}
	// #endif

	onMounted(() => {
		// #ifdef APP
		listenerId = uni.onKeyboardHeightChange(onChange)
		// #endif
		// #ifdef MP
		uni.onKeyboardHeightChange(onChange)
		// #endif
		// #ifdef WEB
		if (typeof window != 'undefined' && window.visualViewport != null) {
			window.visualViewport.addEventListener('resize', onWebViewportResize)
			webVvBound = true
			if (typeof window.addEventListener == 'function') {
				window.addEventListener('resize', onWebViewportResize)
				webWinBound = true
			}
		}
		// #endif
	})

	onBeforeUnmount(() => {
		// #ifdef APP
		if (listenerId >= 0) {
			uni.offKeyboardHeightChange(listenerId)
			listenerId = -1
		}
		// #endif
		// #ifdef MP
		uni.offKeyboardHeightChange(onChange)
		// #endif
		// #ifdef WEB
		if (webVvBound && typeof window != 'undefined' && window.visualViewport != null) {
			window.visualViewport.removeEventListener('resize', onWebViewportResize)
			webVvBound = false
		}
		if (webWinBound && typeof window != 'undefined' && typeof window.removeEventListener == 'function') {
			window.removeEventListener('resize', onWebViewportResize)
			webWinBound = false
		}
		// #endif
	})

	return {
		height,
		visible,
		hide: hideMsKeyboard,
	}
}
