/**
 * 微信小程序隐私授权回调 LIFO 栈桥接：
 * wx.onNeedPrivacyAuthorization 无对应的 off 方法；
 * 通过模块级 LIFO 处理器栈保证多页跳转（Page A -> Page B -> 返回 A）后仍由栈顶活动弹窗承接，
 * 栈为空时立即回复 disagree 避免微信隐私 API 永久挂起。
 */
export type MpPrivacyResolve = (payload: Record<string, any>) => void
export type MpPrivacyHandler = (resolve: MpPrivacyResolve) => void

const handlerStack: MpPrivacyHandler[] = []
let boundOnce = false

export function registerMpPrivacyHandler(handler: MpPrivacyHandler): () => void {
	handlerStack.push(handler)
	// #ifdef MP-WEIXIN
	if (!boundOnce && typeof wx != 'undefined' && typeof (wx as any).onNeedPrivacyAuthorization == 'function') {
		boundOnce = true
		try {
			;(wx as any).onNeedPrivacyAuthorization((resolve: MpPrivacyResolve) => {
				if (handlerStack.length > 0) {
					handlerStack[handlerStack.length - 1](resolve)
				} else {
					try {
						resolve({ event: 'disagree' })
					} catch (_e) {
						/* ignore */
					}
				}
			})
		} catch (_e) {
			boundOnce = false
		}
	}
	// #endif
	return () => {
		const idx = handlerStack.lastIndexOf(handler)
		if (idx >= 0) {
			handlerStack.splice(idx, 1)
		}
	}
}
