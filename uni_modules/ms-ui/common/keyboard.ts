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

	onMounted(() => {
		// #ifdef APP
		listenerId = uni.onKeyboardHeightChange(onChange)
		// #endif
		// #ifdef MP
		uni.onKeyboardHeightChange(onChange)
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
	})

	return {
		height,
		visible,
		hide: hideMsKeyboard,
	}
}
