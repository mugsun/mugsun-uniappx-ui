/**
 * 权限用途浮层跨实例互斥协调器：同页挂载多个 ms-permission-banner（例如自动监听实例与受控/手动实例）时，
 * 打开新浮层自动收起旧浮层，避免顶部多条用途说明互相叠压遮挡。
 */
let activeBannerId = ''
let activeBannerDismiss: (() => void) | null = null

export function registerActiveBanner(id: string, dismiss: () => void): void {
	if (activeBannerId.length > 0 && activeBannerId != id && activeBannerDismiss != null) {
		const prevDismiss = activeBannerDismiss
		activeBannerId = ''
		activeBannerDismiss = null
		try {
			prevDismiss()
		} catch (_e) {}
	}
	activeBannerId = id
	activeBannerDismiss = dismiss
}

export function unregisterActiveBanner(id: string): void {
	if (activeBannerId == id) {
		activeBannerId = ''
		activeBannerDismiss = null
	}
}
