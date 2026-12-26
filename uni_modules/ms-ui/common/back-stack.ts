/**
 * 全局弹层返回栈（按当前页面栈隔离，专治 Android / HarmonyOS 物理或侧滑返回键直接退出页面而非关闭顶层弹窗）：
 * - 弹层组件打开时通过 useMsBackStack(isOpen, onClose) 自动记录所属页面并入栈，关闭或卸载时自动出栈；
 * - A 页打开的弹层不会在跳转至 B 页后被 B 页的返回键误消费；
 * - 若弹层定义了 beforeClose 拦截返回 false，弹层保持打开，栈项不被误删，下次按返回键仍继续拦截；
 * - 页面在 onBackPress(() => handleMsBackPress()) 中一行接入，即可按 LIFO 顺序逐层关闭当前页最顶层弹层。
 */
import { onBeforeUnmount, onMounted, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'

type BackEntry = {
	id: string
	pageKey: string
	close: () => void
	/** true 表示由 useMsBackStack 响应式托管，仅在 isOpen 变为 false 或卸载时自动出栈 */
	managed: boolean
}

const backStack: BackEntry[] = []
let backSeq = 1226

const pageInstanceIds = new WeakMap<object, number>()
let pageInstanceSeq = 26

function currentPageKey(): string {
	try {
		if (typeof getCurrentPages != 'function') {
			return ''
		}
		const pages = getCurrentPages()
		if (pages != null && pages.length > 0) {
			const top = pages[pages.length - 1] as any
			const route = top != null && top.route != null ? top.route.toString() : ''
			let instTag = ''
			if (top != null && typeof top == 'object') {
				let pid = pageInstanceIds.get(top)
				if (pid == null) {
					pageInstanceSeq = pageInstanceSeq + 1
					pid = pageInstanceSeq
					pageInstanceIds.set(top, pid)
				}
				instTag = '#' + pid.toString()
			}
			return pages.length.toString() + ':' + route + instTag
		}
	} catch (_e) {}
	return ''
}

function pageKeyMatches(entryKey: string, activeKey: string): boolean {
	if (entryKey.length == 0) {
		return true
	}
	if (activeKey.length == 0) {
		return false
	}
	return entryKey == activeKey
}

export function pushMsBackHandler(id: string, close: () => void, managed: boolean = false, pageKey?: string): void {
	if (typeof id != 'string' || id.length == 0) {
		return
	}
	removeMsBackHandler(id)
	const resolvedKey = pageKey != null ? pageKey : currentPageKey()
	backStack.push({ id, pageKey: resolvedKey, close, managed })
}

export function removeMsBackHandler(id: string): void {
	for (let i = backStack.length - 1; i >= 0; i--) {
		if (backStack[i].id == id) {
			backStack.splice(i, 1)
		}
	}
}

export function getMsBackStackCount(currentPageOnly: boolean = false): number {
	if (!currentPageOnly) {
		return backStack.length
	}
	const activeKey = currentPageKey()
	let count = 0
	for (let i = 0; i < backStack.length; i++) {
		if (pageKeyMatches(backStack[i].pageKey, activeKey)) {
			count = count + 1
		}
	}
	return count
}

/**
 * 在页面的 onBackPress 中调用：`onBackPress(() => handleMsBackPress())`
 * 返回 true 表示已拦截并触发当前页最顶层弹层关闭，返回 false 则交回系统执行默认返回。
 */
export function handleMsBackPress(): boolean {
	if (backStack.length == 0) {
		return false
	}
	const activeKey = currentPageKey()
	let targetIdx = -1
	for (let i = backStack.length - 1; i >= 0; i--) {
		if (pageKeyMatches(backStack[i].pageKey, activeKey)) {
			targetIdx = i
			break
		}
	}
	if (targetIdx < 0) {
		return false
	}
	const top = backStack[targetIdx]
	let vetoed = false
	try {
		const res: any = top.close()
		if (res == false) {
			vetoed = true
		}
	} catch (_e) {}
	if (!top.managed && !vetoed) {
		removeMsBackHandler(top.id)
	}
	return true
}

/**
 * 供弹层组件使用的声明式返回栈挂钩：按组件所属页面隔离，打开自动入栈、关闭/卸载自动清理。
 */
export function useMsBackStack(
	isOpen: Ref<boolean> | ComputedRef<boolean>,
	onClose: () => void,
): void {
	backSeq = backSeq + 1
	const entryId = 'ms-back-' + backSeq.toString()
	let ownerPageKey = currentPageKey()

	onMounted(() => {
		const mountedKey = currentPageKey()
		if (mountedKey.length > 0 && mountedKey != ownerPageKey) {
			ownerPageKey = mountedKey
			if (isOpen.value) {
				pushMsBackHandler(entryId, onClose, true, ownerPageKey)
			}
		}
	})

	watch(
		(): boolean => isOpen.value,
		(open: boolean) => {
			if (open) {
				const pk = ownerPageKey.length > 0 ? ownerPageKey : currentPageKey()
				pushMsBackHandler(entryId, onClose, true, pk)
			} else {
				removeMsBackHandler(entryId)
			}
		},
		{ immediate: true },
	)

	onBeforeUnmount(() => {
		removeMsBackHandler(entryId)
	})
}

type WebEscEntry = {
	id: string
	pageKey: string
	close: () => void
}

const webEscStack: WebEscEntry[] = []
let webEscBound = false

// #ifdef WEB
function onSharedWebEsc(e: KeyboardEvent): void {
	if (e == null || e.key != 'Escape' || (e as any).isComposing == true || e.defaultPrevented == true || webEscStack.length == 0) {
		return
	}
	const activeKey = currentPageKey()
	let target: WebEscEntry | null = null
	for (let i = webEscStack.length - 1; i >= 0; i--) {
		if (pageKeyMatches(webEscStack[i].pageKey, activeKey)) {
			target = webEscStack[i]
			break
		}
	}
	if (target == null) {
		return
	}
	if (typeof e.preventDefault == 'function') {
		e.preventDefault()
	}
	try {
		target.close()
	} catch (_e) {}
}
// #endif

/**
 * Web 端全局 LIFO Escape 键关闭栈：按页面栈隔离，多个弹层/气泡嵌套打开时，
 * 按 Esc 严格只关闭当前页最顶层一个，避免父子弹层或后台缓存页误响应。
 */
export function pushMsWebEsc(id: string, close: () => void, pageKey?: string): void {
	if (typeof id != 'string' || id.length == 0) {
		return
	}
	removeMsWebEsc(id)
	const resolvedKey = pageKey != null ? pageKey : currentPageKey()
	webEscStack.push({ id, pageKey: resolvedKey, close })
	// #ifdef WEB
	if (!webEscBound && typeof window != 'undefined') {
		window.addEventListener('keydown', onSharedWebEsc)
		webEscBound = true
	}
	// #endif
}

export function removeMsWebEsc(id: string): void {
	for (let i = webEscStack.length - 1; i >= 0; i--) {
		if (webEscStack[i].id == id) {
			webEscStack.splice(i, 1)
		}
	}
	// #ifdef WEB
	if (webEscBound && webEscStack.length == 0 && typeof window != 'undefined') {
		window.removeEventListener('keydown', onSharedWebEsc)
		webEscBound = false
	}
	// #endif
}
