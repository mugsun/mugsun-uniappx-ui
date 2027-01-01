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
type ConsentEntry = { listener: ConsentListener }
const consentListeners: ConsentEntry[] = []
const revokeListeners: ConsentEntry[] = []
let revoking = false
let pendingGrant = false
let consentSeq = 0

/** 查询当前是否已获得隐私合规授权 */
export function isMsConsentGranted(): boolean {
	return msConsentGranted.value
}

/** 仅在状态改变时同步通知。撤回时所有清理回调都必须执行。 */
export function setMsConsentGranted(granted: boolean): void {
	if (granted == msConsentGranted.value) return
	const seq = ++consentSeq
	if (revoking) {
		// 状态立即可见，重新授权的副作用待本轮清理全部完成后再执行。
		pendingGrant = granted
		msConsentGranted.value = granted
		return
	}
	if (granted) {
		msConsentGranted.value = true
		if (seq == consentSeq && msConsentGranted.value) notifyConsent(true)
		return
	}
	revoking = true
	try {
		msConsentGranted.value = false
		notifyConsent(false)
	} finally {
		revoking = false
	}
	if (pendingGrant) {
		pendingGrant = false
		if (msConsentGranted.value) notifyConsent(true)
	}
}

function notifyConsent(granted: boolean): void {
	const seq = consentSeq
	const copy = (granted ? consentListeners : revokeListeners).slice()
	for (let i = 0; i < copy.length; i++) {
		if (granted && (seq != consentSeq || !msConsentGranted.value)) break
		try {
			copy[i].listener()
		} catch (_e) {}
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

function subscribe(entries: ConsentEntry[], listener: ConsentListener): () => void {
	const entry = { listener }
	entries.push(entry)
	return (): void => {
		const idx = entries.indexOf(entry)
		if (idx >= 0) entries.splice(idx, 1)
	}
}

export function onMsConsentGranted(listener: ConsentListener): () => void {
	return subscribe(consentListeners, listener)
}

export function onMsConsentRevoked(listener: ConsentListener): () => void {
	return subscribe(revokeListeners, listener)
}
