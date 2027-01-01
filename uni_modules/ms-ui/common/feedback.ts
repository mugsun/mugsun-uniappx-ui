/**
 * 命令式全局反馈（msToast / msLoading / msModal / msActionSheet）：
 * 1. App（Android / iOS / HarmonyOS）与 Web 优先使用 uni.openDialogPage 打开顶层模态弹窗页，
 *    可覆盖原生导航栏与 tabBar，并拦截 Android/HarmonyOS 返回键，无需每个页面手动挂载宿主组件；
 * 2. 若未注册 dialogPage 路由或运行在小程序端，优先回落到当前页按需挂载的 <ms-feedback-host /> 宿主；
 * 3. 若两者皆不可用，优雅降级为系统 uni.showToast / showModal / showActionSheet / showLoading，零配置可用。
 */

import { computed, nextTick, ref, watch } from 'vue'
import { msT } from './i18n'
import { msHaptic } from './haptic'
import { msSafeArray, msSafeIndex, msSafeRecord } from './runtime-safe'

export type MsToastType = 'text' | 'success' | 'warning' | 'error' | 'loading'

export type MsToastOptions = {
	message: string
	type?: MsToastType
	duration?: number
	mask?: boolean
}

// 两种弹窗共用正文测量。首帧和无法取得布局高度的平台按显式换行与字宽预估。
export function useMsModalTextHeight(content: () => string, viewportWidth: () => number) {
	const bodyText = ref<{ readonly offsetHeight: number } | null>(null)
	const measured = ref(0)
	// #ifndef MP-WEIXIN
	watch(
		() => [bodyText.value, content(), viewportWidth()],
		() => {
			nextTick(() => {
				const el = bodyText.value
				measured.value = el != null ? el.offsetHeight : 0
			})
		},
	)
	// #endif
	const textHeight = computed((): number => {
		const text = content()
		if (text.length == 0) return 0
		if (measured.value > 0) return measured.value
		// 304px 卡片，左右各 20px 内边距和 1px 边框；正文字号 14px，行高约 22px。
		const width = Math.min(304, Math.max(240, viewportWidth() - 48)) - 42
		let lines = 1
		let used = 0
		for (let i = 0; i < text.length; i++) {
			const code = text.charCodeAt(i)
			if (code == 10 || code == 13) {
				if (code == 13 && text.charCodeAt(i + 1) == 10) i++
				lines++
				used = 0
			} else {
				const advance = code <= 255 ? 7 : 14
				if (used + advance > width) {
					lines++
					used = 0
				}
				used += advance
			}
		}
		return lines * 22
	})
	return { bodyText, textHeight }
}

export type MsModalOptions = {
	title?: string
	content: string
	confirmText?: string
	cancelText?: string
	showCancel?: boolean
	confirmDanger?: boolean
	buttonLayout?: 'horizontal' | 'vertical'
	closeOnOverlayClick?: boolean
}

export type MsActionSheetOptionItem = {
	label: string
	description?: string
	danger?: boolean
	disabled?: boolean
}

export type MsActionSheetOptions = {
	title?: string
	description?: string
	actions: MsActionSheetOptionItem[]
	cancelText?: string
	showCancel?: boolean
}

export type MsFeedbackConfig = {
	/** 顶层 dialogPage 路径，需在宿主 pages.json 中注册并设 disableScroll: true */
	dialogPageUrl?: string
	/** 是否在支持的端（App / Web）优先启用 uni.openDialogPage 跨层弹窗 */
	useDialogPage?: boolean
}

export type MsFeedbackHost = {
	showToast: (opts: MsToastOptions, onRelease?: () => void) => void
	hideToast: () => void
	showModal: (opts: MsModalOptions) => Promise<boolean>
	showActionSheet: (opts: MsActionSheetOptions) => Promise<number>
}

export type MsFeedbackDialogKind = 'modal' | 'action-sheet' | 'loading' | 'toast'

export type MsFeedbackDialogSession = {
	id: string
	kind: MsFeedbackDialogKind
	modal?: MsModalOptions
	sheet?: MsActionSheetOptions
	toast?: MsToastOptions
	loadingMessage?: string
	settled: boolean
	dialogPage: UniPage | null
	createdAt?: number
	expiresAt?: number
	onCloseFailed?: () => void
	isMountedAlive?: () => boolean
	resolveModal?: (ok: boolean) => void
	resolveSheet?: (index: number) => void
	updateToast?: (opts: MsToastOptions) => void
	updateLoading?: (message: string) => void
}

const DEFAULT_DIALOG_URL = '/uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog'

let dialogPageUrl = DEFAULT_DIALOG_URL
let dialogPageEnabled = true
let dialogSeq = 0
let activeLoadingSessionId = ''
let activeToastSessionId = ''
let toastWatchdogTimer = -1

function clearToastWatchdog(): void {
	if (toastWatchdogTimer != -1) {
		clearTimeout(toastWatchdogTimer)
		toastWatchdogTimer = -1
	}
}

function armToastWatchdog(session: MsFeedbackDialogSession, opts: MsToastOptions): void {
	clearToastWatchdog()
	const dur = opts.duration != null ? opts.duration! : 2000
	if (dur > 0 && opts.type != 'loading') {
		session.expiresAt = Date.now() + dur + 600
		const sid = session.id
		toastWatchdogTimer = setTimeout(() => {
			toastWatchdogTimer = -1
			if (activeToastSessionId == sid) {
				closeMsFeedbackDialogSession(sid)
			}
		}, dur + 650) as unknown as number
	} else {
		session.expiresAt = 0
	}
}

type FeedbackFallbackKind = 'toast' | 'loading'
type FeedbackFallbackOwner = {
	generation: number
	kind: FeedbackFallbackKind
	target: 'native' | 'host'
	host: MsFeedbackHost | null
}

const fallbackOwners = new Map<FeedbackFallbackKind, FeedbackFallbackOwner>()
const fallbackGeneration = { toast: 0, loading: 0 }

function dismissFallback(kind: FeedbackFallbackKind): void {
	const owner = fallbackOwners.get(kind)
	if (owner == null) return
	// 目标回调可同步触发下一次显示，先解除旧归属。
	fallbackOwners.delete(kind)
	try {
		if (owner.target == 'host') {
			owner.host?.hideToast()
		} else if (typeof uni != 'undefined') {
			if (owner.kind == 'loading') uni.hideLoading()
			else uni.hideToast()
		}
	} catch (_e) {}
}

function beginFeedback(kind: FeedbackFallbackKind): boolean {
	const generation = ++fallbackGeneration[kind]
	dismissFallback(kind)
	return generation == fallbackGeneration[kind]
}

function showFallback(kind: FeedbackFallbackKind, opts: MsToastOptions, host: MsFeedbackHost | null): void {
	const generation = fallbackGeneration[kind]
	// 同一宿主只有一个 toast 槽，复用时旧类型的 hide 不能关闭新内容。
	const other = kind == 'loading' ? 'toast' : 'loading'
	if (host != null && fallbackOwners.get(other)?.host == host) fallbackOwners.delete(other)
	fallbackOwners.set(kind, { generation, kind, target: host == null ? 'native' : 'host', host })
	const release = (): void => {
		if (fallbackOwners.get(kind)?.generation == generation) fallbackOwners.delete(kind)
	}
	try {
		if (host != null) {
			host.showToast(opts, release)
		} else if (kind == 'loading') {
			uni.showLoading({ title: opts.message, mask: true })
		} else {
			showNativeToast(opts)
		}
	} catch (_e) {
		release()
	}
}

const hosts: MsFeedbackHost[] = []
const sessions = new Map<string, MsFeedbackDialogSession>()

export function configureMsFeedback(config: MsFeedbackConfig | null): void {
	if (config == null) {
		return
	}
	if (typeof config.dialogPageUrl == 'string' && config.dialogPageUrl.length > 0) {
		dialogPageUrl = config.dialogPageUrl
	}
	if (config.useDialogPage != null) {
		dialogPageEnabled = config.useDialogPage == true
	}
}

export function registerMsFeedbackHost(host: MsFeedbackHost): void {
	const idx = hosts.indexOf(host)
	if (idx >= 0) {
		hosts.splice(idx, 1)
	}
	hosts.push(host)
}

/** 置顶激活指定页的反馈宿主（多 TabBar 页在 onPageShow 调用，确保命令式反馈路由到当前可见页） */
export function activateMsFeedbackHost(host: MsFeedbackHost): void {
	registerMsFeedbackHost(host)
}

export function unregisterMsFeedbackHost(host: MsFeedbackHost): void {
	const idx = hosts.indexOf(host)
	if (idx >= 0) {
		hosts.splice(idx, 1)
	}
	if (fallbackOwners.get('toast')?.host == host) dismissFallback('toast')
	if (fallbackOwners.get('loading')?.host == host) dismissFallback('loading')
}

export function getMsFeedbackHostCount(): number {
	return hosts.length
}

function activeHost(): MsFeedbackHost | null {
	return hosts.length > 0 ? hosts[hosts.length - 1] : null
}

function nextSessionId(): string {
	dialogSeq = dialogSeq + 1
	return 'msfd_' + dialogSeq.toString()
}

export function getMsFeedbackDialogSession(id: string): MsFeedbackDialogSession | null {
	return sessions.get(id) ?? null
}

export function closeMsFeedbackDialogSession(id: string, modalResult: boolean = false, sheetResult: number = -1): boolean {
	if (activeLoadingSessionId == id) {
		activeLoadingSessionId = ''
	}
	if (activeToastSessionId == id) {
		clearToastWatchdog()
		activeToastSessionId = ''
	}
	const session = sessions.get(id)
	if (session == null) {
		return false
	}
	sessions.delete(id)
	// 先关闭顶层 dialogPage 再 resolve Promise，防止调用方在 then() 中触发路由切换导致 parentPage 脱钩、弹层残留遮挡
	// #ifdef WEB || APP
	const page = session.dialogPage
	session.dialogPage = null
	if (page != null) {
		let failed = false
		const onFailure = (): void => {
			if (failed) return
			failed = true
			session.onCloseFailed?.()
		}
		try {
			uni.closeDialogPage({ dialogPage: page, fail: onFailure })
		} catch (_e) {
			onFailure()
		}
	}
	// #endif
	if (!session.settled) {
		session.settled = true
		if (session.kind == 'modal' && session.resolveModal != null) {
			session.resolveModal!(modalResult)
		} else if (session.kind == 'action-sheet' && session.resolveSheet != null) {
			session.resolveSheet!(sheetResult)
		}
	}
	return true
}

export type MsOrphanPageKind = 'root' | 'back' | 'dialog' | 'unknown'

/** 仅依据页面对象身份进行归类。同路由可以有多个实例。 */
export function getMsOrphanPageKind(dialogPage: any | null): MsOrphanPageKind {
	if (dialogPage == null || typeof dialogPage != 'object') return 'unknown'
	try {
		if (typeof dialogPage.getParentPage == 'function' && dialogPage.getParentPage() != null) return 'dialog'
	} catch (_e) {}
	try {
		const pages = getCurrentPages()
		if (!Array.isArray(pages) || pages.length == 0) return 'unknown'
		const top = pages[pages.length - 1] as any
		if (top == dialogPage || top?.$page == dialogPage) return pages.length == 1 ? 'root' : 'back'
		const host = top?.$page ?? top
		if (typeof host?.getDialogPages == 'function') {
			const dialogs = host.getDialogPages()
			if (Array.isArray(dialogs) && dialogs.indexOf(dialogPage) >= 0) return 'dialog'
		}
	} catch (_e) {}
	return 'unknown'
}

/** 只关闭可确认身份的弹窗，普通路由只能回退当前栈顶。 */
export function dismissOrphanMsFeedbackDialogPage(dialogPage: any | null, onRecovery?: () => void): void {
	const kind = getMsOrphanPageKind(dialogPage)
	let recovered = false
	const recover = (): void => {
		if (recovered) return
		recovered = true
		if (onRecovery != null) onRecovery()
	}
	try {
		// #ifdef WEB || APP
		if (kind == 'dialog' && typeof uni != 'undefined' && typeof uni.closeDialogPage == 'function') {
			uni.closeDialogPage({ dialogPage, fail: recover })
			return
		}
		// #endif
		if (kind == 'back' && typeof uni != 'undefined' && typeof uni.navigateBack == 'function') {
			uni.navigateBack({ delta: 1, fail: recover })
			return
		}
	} catch (_e) {}
	recover()
}

function openDialogWithFallback(session: MsFeedbackDialogSession, fallback: () => void): void {
	// #ifdef WEB || APP
	if (dialogPageEnabled && dialogPageUrl.length > 0 && typeof uni != 'undefined' && typeof uni.openDialogPage == 'function') {
		if (session.kind == 'toast') {
			activeToastSessionId = session.id
		} else if (session.kind == 'loading') {
			activeLoadingSessionId = session.id
		}
		sessions.set(session.id, session)
		let failed = false
		const triggerFallback = (): void => {
			if (failed || session.settled || !sessions.has(session.id)) {
				return
			}
			failed = true
			if (activeLoadingSessionId == session.id) {
				activeLoadingSessionId = ''
			}
			if (activeToastSessionId == session.id) {
				clearToastWatchdog()
				activeToastSessionId = ''
			}
			sessions.delete(session.id)
			fallback()
		}
		try {
			const sep = dialogPageUrl.indexOf('?') >= 0 ? '&' : '?'
			const page = uni.openDialogPage({
				url: dialogPageUrl + sep + 'id=' + session.id,
				animationType: 'none',
				fail: () => {
					triggerFallback()
				},
			})
			if (page == null) {
				triggerFallback()
				return
			}
			session.dialogPage = page
			return
		} catch (e) {
			triggerFallback()
			return
		}
	}
	// #endif
	fallback()
}

function calcToastDisplayUnits(text: string): number {
	let units = 0
	for (let i = 0; i < text.length; i++) {
		units = units + (text.charCodeAt(i) > 127 ? 2 : 1)
	}
	return units
}

function showNativeOrHostToast(opts: MsToastOptions): void {
	const msg = typeof opts.message == 'string' ? opts.message : opts.message != null ? String(opts.message) : ''
	const normalized: MsToastOptions = { ...opts, message: msg }
	const host = activeHost()
	if (host != null || (typeof uni != 'undefined' && typeof uni.showToast == 'function')) {
		showFallback('toast', normalized, host)
	}
}

function showNativeToast(normalized: MsToastOptions): void {
	const msg = normalized.message
	if (normalized.type == 'success' || normalized.type == 'warning' || normalized.type == 'error') {
		msHaptic(normalized.type == 'error' ? 'medium' : 'light')
	}
	let icon: 'success' | 'error' | 'none' = normalized.type == 'success' ? 'success' : normalized.type == 'error' ? 'error' : 'none'
	// #ifdef MP-WEIXIN
	// 微信小程序带图标 toast 最多显示 7 个汉字（14 显示单位），超长自动降级 icon: 'none' 避免尾部硬截断
	if (icon != 'none' && calcToastDisplayUnits(msg) > 14) {
		icon = 'none'
	}
	// #endif
	uni.showToast({
		title: msg,
		icon: icon,
		duration: normalized.duration != null ? normalized.duration! : 2000,
		mask: normalized.mask == true,
	})
}

export function msToast(input: string | MsToastOptions): void {
	if (!beginFeedback('toast')) return
	const opts: MsToastOptions =
		input == null
			? ({ message: '' } as MsToastOptions)
			: typeof input == 'string'
				? ({ message: input as string } as MsToastOptions)
				: ({ ...input, message: typeof input.message == 'string' ? input.message : input.message != null ? String(input.message) : '' } as MsToastOptions)
	const isBlocking = opts.mask == true
	// #ifdef APP
	// App 蒸汽端 uni.openDialogPage 是原生全屏弹窗层，会吞掉整屏触摸事件；
	// 非阻断轻提示（mask != true）严禁走 dialogPage，优先走同页宿主或原生非阻断 uni.showToast({ mask: false })
	if (!isBlocking) {
		if (activeToastSessionId.length > 0) {
			closeMsFeedbackDialogSession(activeToastSessionId)
		}
		showNativeOrHostToast(opts)
		return
	}
	// #endif
	if (activeToastSessionId.length > 0) {
		const existing = sessions.get(activeToastSessionId)
		const now = Date.now()
		let reusable = false
		if (existing != null && !existing.settled) {
			let alive = true
			if (existing.isMountedAlive != null) {
				try {
					alive = existing.isMountedAlive!() == true
				} catch (_e) {
					alive = false
				}
			}
			const notExpired = existing.expiresAt == null || existing.expiresAt! <= 0 || now < existing.expiresAt!
			const mountStillPending = existing.updateToast == null && existing.createdAt != null && now - existing.createdAt! < 250
			if (alive && notExpired && (existing.updateToast != null || mountStillPending)) {
				reusable = true
			}
		}
		if (reusable && existing != null) {
			existing.toast = opts
			armToastWatchdog(existing, opts)
			if (existing.updateToast != null) {
				existing.updateToast!(opts)
			}
			return
		}
		closeMsFeedbackDialogSession(activeToastSessionId)
	}
	const session: MsFeedbackDialogSession = {
		id: nextSessionId(),
		kind: 'toast',
		toast: opts,
		settled: false,
		dialogPage: null,
		createdAt: Date.now(),
		expiresAt: 0,
	}
	openDialogWithFallback(session, () => {
		showNativeOrHostToast(session.toast != null ? session.toast : opts)
	})
	if (sessions.has(session.id) && activeToastSessionId == session.id) {
		armToastWatchdog(session, opts)
	}
}

// 关闭弹窗时可能同步触发新的反馈，只清理本轮开始前遗留的回退层。
export function msHideToast(): void {
	const generation = ++fallbackGeneration.toast
	try {
		if (activeToastSessionId.length > 0) closeMsFeedbackDialogSession(activeToastSessionId)
	} finally {
		if (generation == fallbackGeneration.toast) dismissFallback('toast')
	}
}

export function msLoading(message: string = ''): void {
	if (!beginFeedback('loading')) return
	const raw = typeof message == 'string' ? message : message != null ? String(message) : ''
	const text = raw.length > 0 ? raw : msT('loading', '加载中…')
	if (activeLoadingSessionId.length > 0) {
		const existing = sessions.get(activeLoadingSessionId)
		if (existing != null && !existing.settled) {
			existing.loadingMessage = text
			if (existing.updateLoading != null) {
				existing.updateLoading!(text)
			}
			return
		}
		closeMsFeedbackDialogSession(activeLoadingSessionId)
	}
	const session: MsFeedbackDialogSession = {
		id: nextSessionId(),
		kind: 'loading',
		loadingMessage: text,
		settled: false,
		dialogPage: null,
	}
	openDialogWithFallback(session, () => {
		const latest = session.loadingMessage != null ? session.loadingMessage : text
		const host = activeHost()
		if (host != null || (typeof uni != 'undefined' && typeof uni.showLoading == 'function')) {
			showFallback('loading', { message: latest, type: 'loading', duration: 0, mask: true }, host)
		}
	})
}

export function msHideLoading(): void {
	const generation = ++fallbackGeneration.loading
	try {
		if (activeLoadingSessionId.length > 0) closeMsFeedbackDialogSession(activeLoadingSessionId)
	} finally {
		if (generation == fallbackGeneration.loading) dismissFallback('loading')
	}
}

export function msModal(input: string | MsModalOptions): Promise<boolean> {
	const defaultTip = msT('tip', '提示')
	const opts: MsModalOptions =
		input == null
			? ({ title: defaultTip, content: '', showCancel: true } as MsModalOptions)
			: typeof input == 'string'
				? ({ title: defaultTip, content: input as string, showCancel: true } as MsModalOptions)
				: ({ ...input, content: typeof input.content == 'string' ? input.content : input.content != null ? String(input.content) : '' } as MsModalOptions)
	return new Promise<boolean>((resolve) => {
		const session: MsFeedbackDialogSession = {
			id: nextSessionId(),
			kind: 'modal',
			modal: opts,
			settled: false,
			dialogPage: null,
			resolveModal: resolve,
		}
		openDialogWithFallback(session, () => {
			const host = activeHost()
			if (host != null) {
				Promise.resolve(host.showModal(opts))
					.then((ok: boolean) => {
						resolve(ok == true)
					})
					.catch(() => {
						resolve(false)
					})
				return
			}
			if (typeof uni == 'undefined' || typeof uni.showModal != 'function') {
				resolve(false)
				return
			}
			try {
				uni.showModal({
					title: opts.title != null ? opts.title! : defaultTip,
					content: opts.content,
					showCancel: opts.showCancel != false,
					confirmText: opts.confirmText != null ? opts.confirmText! : msT('confirm', '确定'),
					cancelText: opts.cancelText != null ? opts.cancelText! : msT('cancel', '取消'),
					success: (res: { confirm?: boolean }) => {
						resolve(res != null && res.confirm == true)
					},
					fail: () => {
						resolve(false)
					},
				})
			} catch (_e) {
				resolve(false)
			}
		})
	})
}

export function msActionSheet(opts: MsActionSheetOptions): Promise<number> {
	const actions = msSafeArray(opts?.actions)
	const safeActions: MsActionSheetOptionItem[] = []
	const sourceIndexes: number[] = []
	for (let i = 0; i < actions.length; i++) {
		const item = msSafeRecord<MsActionSheetOptionItem>(actions[i])
		if (item == null) continue
		const label = item.label
		if (typeof label != 'string' && typeof label != 'number' && typeof label != 'boolean') continue
		safeActions.push({ ...item, label: String(label) })
		sourceIndexes.push(item.disabled == true ? -1 : i)
	}
	if (safeActions.length == 0) return Promise.resolve(-1)
	const safeOpts: MsActionSheetOptions = { ...opts, actions: safeActions }
	return new Promise<number>((resolve) => {
		// 三种呈现方式都返回调用方原数组中的位置。
		const resolveIndex = (index: number): void => {
			resolve(sourceIndexes[msSafeIndex(index, safeActions.length)] ?? -1)
		}
		const session: MsFeedbackDialogSession = {
			id: nextSessionId(),
			kind: 'action-sheet',
			sheet: safeOpts,
			settled: false,
			dialogPage: null,
			resolveSheet: resolveIndex,
		}
		openDialogWithFallback(session, () => {
			const host = activeHost()
			if (host != null) {
				Promise.resolve().then(() => host.showActionSheet(safeOpts))
					.then(resolveIndex)
					.catch(() => {
						resolve(-1)
					})
				return
			}
			if (typeof uni == 'undefined' || typeof uni.showActionSheet != 'function') {
				resolve(-1)
				return
			}
			const itemList: string[] = []
			// 原生列表只接受文本，保留禁用项的位置并将其点击映射为取消。
			const maxNative = safeActions.length > 6 ? 6 : safeActions.length
			for (let i = 0; i < maxNative; i++) {
				const item = safeActions[i]
				const disabled = item.disabled == true
				const label = item.label
				itemList.push(disabled ? label + '（' + msT('devtoolUnavailable', '不可用') + '）' : label)
			}
			try {
				uni.showActionSheet({
					title: safeOpts.title != null ? safeOpts.title! : '',
					itemList: itemList,
					success: (res: { tapIndex: number }) => {
						const index = res != null && typeof res.tapIndex == 'number' ? res.tapIndex : -1
						resolveIndex(index < maxNative ? index : -1)
					},
					fail: () => {
						resolve(-1)
					},
				})
			} catch (_e) {
				resolve(-1)
			}
		})
	})
}

/** 推荐别名：避免在同时使用 <ms-modal> / <ms-toast> / <ms-action-sheet> / <ms-loading> 模板标签的页面触发 Vue <script setup> easycom 遮蔽 */
export const showMsToast = msToast
export const hideMsToast = msHideToast
export const showMsLoading = msLoading
export const hideMsLoading = msHideLoading
export const showMsModal = msModal
export const showMsActionSheet = msActionSheet

