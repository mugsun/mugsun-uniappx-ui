/**
 * 跨端无障碍语义辅助：
 * App 蒸汽模式 `<view>` 模板静态属性不支持 `role`/`aria-*`（会触发属性告警），
 * 本模块在 Web 端通过 DOM `setAttribute` 安全同步无障碍属性，在 App/小程序端保持零编译告警与零运行时开销。
 */

type A11yAttrMap = Record<string, string | number | boolean | null | undefined>

// #ifdef WEB
function applyMsA11yAttrs(el: any, attrs: A11yAttrMap): void {
	if (el == null) {
		return
	}
	const raw = el.$el != null ? el.$el : el
	if (raw == null || typeof raw.setAttribute != 'function') {
		return
	}
	const keys = Object.keys(attrs)
	for (let i = 0; i < keys.length; i++) {
		const k = keys[i]
		const v = attrs[k]
		if (v == null || (typeof v == 'boolean' && !v)) {
			if (typeof raw.removeAttribute == 'function') {
				raw.removeAttribute(k)
			}
		} else {
			const str = String(v)
			if (str.length == 0 && k != 'alt') {
				if (typeof raw.removeAttribute == 'function') {
					raw.removeAttribute(k)
				}
			} else {
				raw.setAttribute(k, str)
			}
		}
	}
}
// #endif

export function syncMsA11y(el: UniElement | null, attrs: Record<string, string | null | undefined>): void {
	// #ifdef WEB
	applyMsA11yAttrs(el, attrs)
	// #endif
}

export function bindMsA11y(el: any, attrs: A11yAttrMap, targetRef?: { value: any }): void {
	if (targetRef != null) {
		targetRef.value = el
	}
	// #ifdef WEB
	applyMsA11yAttrs(el, attrs)
	// #endif
}

export function syncMsWebA11ySel(
	rootEl: any,
	selector: string,
	attrsOrFn: A11yAttrMap | ((el: any, index: number) => A11yAttrMap),
): void {
	// #ifdef WEB
	if (rootEl == null) {
		return
	}
	const raw = rootEl.$el != null ? rootEl.$el : rootEl
	if (raw == null || typeof raw.querySelectorAll != 'function') {
		return
	}
	const nodes = raw.querySelectorAll(selector)
	for (let i = 0; i < nodes.length; i++) {
		const node = nodes[i]
		const attrs = typeof attrsOrFn == 'function' ? attrsOrFn(node, i) : attrsOrFn
		applyMsA11yAttrs(node, attrs)
	}
	// #endif
}
