/**
 * 全局弹层返回栈（按当前页面栈隔离，专治 Android / HarmonyOS 物理或侧滑返回键直接退出页面而非关闭顶层弹窗）：
 * - 弹层组件打开时通过 useMsBackStack(isOpen, onClose) 自动记录所属页面并入栈，关闭或卸载时自动出栈；
 * - A 页打开的弹层不会在跳转至 B 页后被 B 页的返回键误消费；
 * - 若弹层定义了 beforeClose 拦截返回 false，弹层保持打开，栈项不被误删，下次按返回键仍继续拦截；
 * - 页面在 onBackPress(() => handleMsBackPress()) 中一行接入，即可按 LIFO 顺序逐层关闭当前页最顶层弹层。
 */
import { onBeforeUnmount, onMounted, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { emitMsDiagnostic } from './diagnostics'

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
	// 回调可以注销自己或注册同名的新项。本次只处理按键发生时仍有效的项。
	const pending = backStack.slice()
	for (let i = pending.length - 1; i >= 0; i--) {
		const top = pending[i]
		if (!pageKeyMatches(top.pageKey, activeKey) || backStack.indexOf(top) < 0) continue
		let vetoed = false
		try {
			const result: any = top.close()
			vetoed = result == false
		} catch (_e) {
			const index = backStack.indexOf(top)
			if (index >= 0) backStack.splice(index, 1)
			emitMsDiagnostic({ code: 'lifecycle-error', level: 'error', component: 'ms-ui', detail: { phase: 'interaction', recovered: true } })
			continue
		}
		if (!top.managed && !vetoed) {
			const index = backStack.indexOf(top)
			if (index >= 0) backStack.splice(index, 1)
		}
		return true
	}
	return false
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
	if (e == null || e.key != 'Escape' || e.isComposing || e.defaultPrevented || webEscStack.length == 0) {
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
	// 先消费，再由栈顶决定能否关闭。长按也不能连续穿透多层。
	if (typeof e.stopImmediatePropagation == 'function') {
		e.stopImmediatePropagation()
	}
	if (e.repeat) return
	try {
		target.close()
	} catch (_e) {}
}
// #endif

/**
 * Web 端全局 LIFO Escape 键关闭栈：按页面栈隔离，多个弹层/气泡嵌套打开时，
 * 可见即入栈，受保护层的回调可以拒绝关闭，绝不继续查找下一层。
 */
export function pushMsWebEsc(id: string, close: () => void, pageKey?: string): void {
	// #ifdef WEB
	if (typeof id != 'string' || id.length == 0) {
		return
	}
	removeMsWebEsc(id)
	const resolvedKey = pageKey != null ? pageKey : currentPageKey()
	webEscStack.push({ id, pageKey: resolvedKey, close })
	if (!webEscBound && typeof window != 'undefined') {
		window.addEventListener('keydown', onSharedWebEsc)
		webEscBound = true
	}
	// #endif
}

export function removeMsWebEsc(id: string): void {
	// #ifdef WEB
	for (let i = webEscStack.length - 1; i >= 0; i--) {
		if (webEscStack[i].id == id) {
			webEscStack.splice(i, 1)
		}
	}
	if (webEscBound && webEscStack.length == 0 && typeof window != 'undefined') {
		window.removeEventListener('keydown', onSharedWebEsc)
		webEscBound = false
	}
	// #endif
}

type WebBackEntry = {
	id: string
	onBack: () => boolean | void
	stateToken: string
}

const webBackStack: WebBackEntry[] = []
let webBackSeq = 0
let webBackBound = false
let suppressOwnPopCount = 0
let suppressResetTimer = -1

// #ifdef WEB
function clearSuppressResetTimer(): void {
	if (suppressResetTimer != -1) {
		clearTimeout(suppressResetTimer)
		suppressResetTimer = -1
	}
}

function maybeUnbindWebPopState(): void {
	if (webBackBound && webBackStack.length == 0 && suppressOwnPopCount == 0 && typeof window != 'undefined') {
		window.removeEventListener('popstate', onSharedWebPopState, true)
		webBackBound = false
		clearSuppressResetTimer()
	}
}

function cloneHistoryStateWithToken(token: string): Record<string, any> {
	const out: Record<string, any> = {}
	try {
		const cur = typeof window != 'undefined' && window.history != null ? window.history.state : null
		if (cur != null && typeof cur == 'object') {
			const keys = Object.keys(cur)
			for (let i = 0; i < keys.length; i++) {
				out[keys[i]] = (cur as any)[keys[i]]
			}
		}
	} catch (_e) {}
	out['__msBackGuard'] = token
	return out
}

function onSharedWebPopState(e: PopStateEvent): void {
	if (suppressOwnPopCount > 0) {
		suppressOwnPopCount = suppressOwnPopCount - 1
		if (e != null && typeof e.stopImmediatePropagation == 'function') {
			e.stopImmediatePropagation()
		}
		if (suppressOwnPopCount == 0) {
			clearSuppressResetTimer()
			maybeUnbindWebPopState()
		}
		return
	}
	if (webBackStack.length == 0) {
		maybeUnbindWebPopState()
		return
	}
	const top = webBackStack[webBackStack.length - 1]
	if (e != null && typeof e.stopImmediatePropagation == 'function') {
		e.stopImmediatePropagation()
	}
	let vetoed = false
	try {
		const res: any = top.onBack()
		if (res == false) {
			vetoed = true
		}
	} catch (_e) {}
	if (vetoed) {
		try {
			if (typeof window != 'undefined' && window.history != null && typeof window.history.pushState == 'function') {
				window.history.pushState(cloneHistoryStateWithToken(top.stateToken), '', window.location.href)
				return
			}
		} catch (_e) {
			// 恢复哨兵失败时也要移除失效守卫，避免下次返回误拦截。
		}
	}
	for (let i = webBackStack.length - 1; i >= 0; i--) {
		if (webBackStack[i] == top) {
			webBackStack.splice(i, 1)
		}
	}
	maybeUnbindWebPopState()
}
// #endif

/**
 * Web 端物理返回键（Android Chrome / H5 popstate）顶层弹窗拦截栈：
 * - 打开模态弹窗/动作面板时压入携带原路由 state 的轻量哨兵历史项，捕获阶段拦截 popstate 仅关闭弹窗而不弹出底层页面；
 * - 正常点击确认/取消/遮罩/Esc 关闭时调用 releaseMsWebBackGuard，仅当栈顶仍为本哨兵项时回退并吞掉合成 popstate，绝不误退已发生的新路由跳转。
 */
export function pushMsWebBackGuard(id: string, onBack: () => boolean | void): void {
	if (typeof id != 'string' || id.length == 0) {
		return
	}
	// #ifdef WEB
	if (typeof window == 'undefined' || window.history == null || typeof window.history.pushState != 'function') {
		return
	}
	webBackSeq = webBackSeq + 1
	const token = 'msbg_' + webBackSeq.toString()
	try {
		if (!webBackBound) {
			window.addEventListener('popstate', onSharedWebPopState, true)
			webBackBound = true
		}
		window.history.pushState(cloneHistoryStateWithToken(token), '', window.location.href)
	} catch (_e) {
		maybeUnbindWebPopState()
		return
	}
	// pushState 成功后才提交新项，失败不会丢失同名的旧守卫。
	for (let i = webBackStack.length - 1; i >= 0; i--) {
		if (webBackStack[i].id == id) webBackStack.splice(i, 1)
	}
	webBackStack.push({ id, onBack, stateToken: token })
	// #endif
}

export function releaseMsWebBackGuard(id: string): void {
	if (typeof id != 'string' || id.length == 0) {
		return
	}
	// #ifdef WEB
	let removed: WebBackEntry | null = null
	for (let i = webBackStack.length - 1; i >= 0; i--) {
		if (webBackStack[i].id == id) {
			removed = webBackStack[i]
			webBackStack.splice(i, 1)
			break
		}
	}
	if (removed == null) {
		return
	}
	try {
		if (
			typeof window != 'undefined' &&
			window.history != null &&
			typeof window.history.back == 'function' &&
			window.history.state != null &&
			(window.history.state as any).__msBackGuard == removed.stateToken
		) {
			suppressOwnPopCount = suppressOwnPopCount + 1
			if (!webBackBound) {
				window.addEventListener('popstate', onSharedWebPopState, true)
				webBackBound = true
			}
			clearSuppressResetTimer()
			suppressResetTimer = setTimeout(() => {
				suppressResetTimer = -1
				suppressOwnPopCount = 0
				maybeUnbindWebPopState()
			}, 200) as unknown as number
			window.history.back()
			return
		}
	} catch (_e) {}
	maybeUnbindWebPopState()
	// #endif
}
