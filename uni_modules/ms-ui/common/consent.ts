/**
 * 隐私合规授权状态管理：
 * 默认为 true 保持 100% 向后兼容；业务在隐私政策弹窗同意前可通过
 * setupMsUI({ consentGranted: false }) 彻底阻断组件库内部对
 * uni.getDeviceInfo / uni.getAppBaseInfo 及系统主题监听的提前调用；
 * 同意后调用 grantMsConsent() 激活挂起的监听，撤回时调用 revokeMsConsent()。
 */
import { ref } from 'vue'

export const msConsentGranted = ref<boolean>(true)

type ConsentListener = () => void
const consentListeners: ConsentListener[] = []

/** 查询当前是否已获得隐私合规授权 */
export function isMsConsentGranted(): boolean {
	return msConsentGranted.value
}

/** 设置隐私合规授权状态；从 false 转为 true 时触发所有待激活回调 */
export function setMsConsentGranted(granted: boolean): void {
	const prev = msConsentGranted.value
	msConsentGranted.value = granted
	if (granted && !prev) {
		const copy = consentListeners.slice()
		for (let i = 0; i < copy.length; i++) {
			if (!msConsentGranted.value) break
			try {
				copy[i]()
			} catch (_e) {}
		}
	}
}

/** 业务在用户同意隐私政策后调用，一键解锁并懒激活组件库系统主题等能力 */
export function grantMsConsent(): void {
	setMsConsentGranted(true)
}

/** 同步复位 UI 授权，保留订阅供再次同意时激活。宿主自行清理持久授权和业务监听。 */
export function revokeMsConsent(): void {
	setMsConsentGranted(false)
}

/** 注册授权解锁监听，返回注销函数（组件卸载时务必调用） */
export function onMsConsentGranted(listener: ConsentListener): () => void {
	if (consentListeners.indexOf(listener) < 0) {
		consentListeners.push(listener)
	}
	return (): void => {
		const idx = consentListeners.indexOf(listener)
		if (idx >= 0) {
			consentListeners.splice(idx, 1)
		}
	}
}
