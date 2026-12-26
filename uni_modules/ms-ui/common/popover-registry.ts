/**
 * 气泡提示互斥注册表（popover-registry）：
 * - 当新的 ms-popover 打开时，自动关闭其它可点外关闭的已展开气泡，杜绝双气泡同时悬浮叠压；
 * - 零全局状态污染，仅保存当前活跃气泡句柄并在关闭或卸载时立即清理。
 */

type PopoverEntry = {
	id: string
	close: () => void
	canAutoClose: () => boolean
}

const activePopovers: PopoverEntry[] = []

export function registerMsPopoverOpen(id: string, close: () => void, canAutoClose: () => boolean): void {
	// 先关闭其它允许外部关闭的已展开气泡，避免多个气泡同时悬浮叠压
	const toClose: PopoverEntry[] = []
	for (let i = 0; i < activePopovers.length; i++) {
		const item = activePopovers[i]
		if (item.id != id && item.canAutoClose()) {
			toClose.push(item)
		}
	}
	for (let i = 0; i < toClose.length; i++) {
		toClose[i].close()
	}
	unregisterMsPopoverOpen(id)
	activePopovers.push({
		id,
		close,
		canAutoClose,
	})
}

export function unregisterMsPopoverOpen(id: string): void {
	for (let i = activePopovers.length - 1; i >= 0; i--) {
		if (activePopovers[i].id == id) {
			activePopovers.splice(i, 1)
		}
	}
}
