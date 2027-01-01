// Playwright serializes this function into each document. Keep its dependencies local.
export function installProtocolGuard(scope = window) {
	const { document, HTMLAnchorElement } = scope
	const blocked = []
	scope.__msExternalReactions = blocked
	const intercept = url => {
		const protocol = /^(tel|mailto):/i.exec(String(url).replace(/[\u0000-\u0020]/g, ''))?.[1]
		if (!protocol) return false
		blocked.push(protocol.toLowerCase() + ':')
		return true
	}
	const click = HTMLAnchorElement.prototype.click
	HTMLAnchorElement.prototype.click = function () {
		if (!intercept(this.href)) return click.call(this)
	}
	document.addEventListener('click', e => {
		const anchor = e.composedPath().find(node => node instanceof HTMLAnchorElement)
		if (anchor && intercept(anchor.href)) e.preventDefault()
	}, true)
	const open = scope.open
	scope.open = function (url, ...args) {
		return intercept(url) ? null : open.call(this, url, ...args)
	}
	// Location itself is non-configurable in Chromium.
	scope.navigation?.addEventListener('navigate', e => {
		if (e.cancelable && intercept(e.destination.url)) e.preventDefault()
	})
}

export function drainExternalReactions(scope = window) {
	return scope.__msExternalReactions?.splice(0) ?? []
}
