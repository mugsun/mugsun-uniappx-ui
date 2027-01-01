type PageListener = (hidden: boolean) => void
type RegisterHook = (hook: () => void) => void
type PageState = {
	hidden: boolean
	listeners: Set<PageListener>
}

// 页内最后一个实例卸载后仍复用原钩子，页面销毁后弱键随之释放。
const pages = new WeakMap<object, PageState>()

function dispatch(page: PageState, hidden: boolean): void {
	if (page.hidden == hidden) return
	page.hidden = hidden
	page.listeners.forEach((listener) => listener(hidden))
}

// 页面钩子只引用共享状态，不捕获首次订阅的组件或它的回调。
function installPage(hide: RegisterHook, show: RegisterHook): PageState {
	const page: PageState = { hidden: false, listeners: new Set<PageListener>() }
	hide(() => dispatch(page, true))
	show(() => dispatch(page, false))
	return page
}

export function subscribeBarragePage(
	root: object | null | undefined,
	hide: RegisterHook,
	show: RegisterHook,
	listener: PageListener,
): () => void {
	if (root == null) return () => {}
	let page = pages.get(root)
	if (page == null) {
		page = installPage(hide, show)
		pages.set(root, page)
	}
	const listeners = page.listeners
	listeners.add(listener)
	if (page.hidden) listener(true)
	return () => { listeners.delete(listener) }
}
