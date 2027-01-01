/**
 * 跨端安全的下一帧回调。
 * 微信小程序 uni-app x 5.39 中全局 nextTickMP 会等待全局 pendingMPInstances 的全部 setData 回调；
 * 页面跳转（reLaunch / redirectTo / navigateBack）或 v-if 销毁在途节点会导致旧实例永驻队列，
 * 使后续整站所有全局 nextTick() 永久挂起。
 * 在 MP-WEIXIN 上优先走组件实例 $nextTick 并配短超时保险（无实例时走短帧定时器），彻底免疫静默死锁；
 * 其余端直走原生 Vue nextTick，零额外开销。
 */
import { nextTick } from 'vue'

export function msNextTick(fn: () => void, instance?: any): void {
	// #ifdef MP-WEIXIN
	let fired = false
	let timer = -1
	const run = (): void => {
		if (fired) {
			return
		}
		fired = true
		if (timer != -1) {
			clearTimeout(timer)
			timer = -1
		}
		fn()
	}
	const proxy = instance != null ? (instance.proxy != null ? instance.proxy : instance) : null
	if (proxy != null && typeof proxy.$nextTick == 'function') {
		timer = setTimeout(run, 36) as unknown as number
		try {
			proxy.$nextTick(run)
		} catch (_e) {
			run()
		}
	} else {
		timer = setTimeout(run, 24) as unknown as number
	}
	// #endif
	// #ifndef MP-WEIXIN
	nextTick(fn)
	// #endif
}
