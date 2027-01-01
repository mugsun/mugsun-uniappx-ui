/**
 * ms-webview 外链校验（纯函数，无平台依赖）：
 * 规则：先 trim 首尾空白，只放行 http/https；host 小写精确匹配，或 ".example.com" 前导点表示含子域名；
 * 支持标准 IPv6 方括号地址（如 http://[::1]:8080/ -> host="[::1]"）；
 * 列表为空且未 allowAny 时一律拒绝。以下情况直接拒绝：
 * - URL 含控制字符（U+0000–U+001F、U+007F，含 tab/换行）
 * - authority 含反斜杠 `\`
 * - authority 含 userinfo（任何 `@`）
 */

export function hasControlChar(url: string): boolean {
	let i = 0
	while (i < url.length) {
		const c = url.charCodeAt(i)
		if (c != null && (c < 32 || c == 127)) {
			return true
		}
		i++
	}
	return false
}

/** 仅接受包内 HTML 原始路径，不对路径做 trim、解码或归一化。 */
export function isBundledStaticHtml(raw: string): boolean {
	return typeof raw == 'string' && /^\/static\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.html$/.test(raw)
}

/** 取 scheme 之后、首个 / ? # 之前的 authority；非 http/https 返回 null */
export function extractAuthority(url: string): string | null {
	const trimmed = url.trim()
	const lower = trimmed.toLowerCase()
	let rest = ''
	if (lower.indexOf('https://') == 0) {
		rest = trimmed.substring(8)
	} else if (lower.indexOf('http://') == 0) {
		rest = trimmed.substring(7)
	} else {
		return null
	}
	let end = rest.length
	const slash = rest.indexOf('/')
	const q = rest.indexOf('?')
	const hash = rest.indexOf('#')
	if (slash >= 0 && slash < end) {
		end = slash
	}
	if (q >= 0 && q < end) {
		end = q
	}
	if (hash >= 0 && hash < end) {
		end = hash
	}
	return rest.substring(0, end)
}

/** 返回小写 host；正确保留 IPv6 方括号主机（[::1]），不合规返回空串 */
export function extractHost(url: string): string {
	if (hasControlChar(url)) {
		return ''
	}
	const trimmed = url.trim()
	const authority = extractAuthority(trimmed)
	if (authority == null) {
		return ''
	}
	if (authority.indexOf('\\') >= 0 || authority.indexOf('@') >= 0 || authority.indexOf(' ') >= 0) {
		return ''
	}
	const lower = authority.toLowerCase()
	if (lower.indexOf('[') == 0) {
		const closeIdx = lower.indexOf(']')
		if (closeIdx <= 1) {
			return ''
		}
		// Reject anything after ']' unless it is a valid numeric port (e.g. :8080)
		if (closeIdx + 1 < lower.length) {
			if (lower.charAt(closeIdx + 1) != ':' || closeIdx + 2 >= lower.length) {
				return ''
			}
			let p = closeIdx + 2
			while (p < lower.length) {
				const ch = lower.charCodeAt(p)
				if (ch == null || ch < 48 || ch > 57) {
					return ''
				}
				p++
			}
		}
		return lower.substring(0, closeIdx + 1)
	}
	let host = lower
	const colon = host.indexOf(':')
	if (colon >= 0) {
		// Validate numeric port after ':' and reject multiple colons or empty port
		if (colon == 0 || colon + 1 >= host.length) {
			return ''
		}
		let p = colon + 1
		while (p < host.length) {
			const ch = host.charCodeAt(p)
			if (ch == null || ch < 48 || ch > 57) {
				return ''
			}
			p++
		}
		host = host.substring(0, colon)
	}
	return host
}

export function hostMatches(host: string, rule: string): boolean {
	const r = rule.toLowerCase().trim()
	if (r.length == 0 || host.length == 0) {
		return false
	}
	if (r.indexOf('.') == 0) {
		if (host == r.substring(1)) {
			return true
		}
		return host.length > r.length && host.substring(host.length - r.length) == r
	}
	if (host == r) {
		return true
	}
	// Accept IPv6 allowHost rules written either with or without brackets ("::1" or "[::1]")
	if (host.indexOf('[') == 0 && host.charAt(host.length - 1) == ']') {
		const bare = host.substring(1, host.length - 1)
		if (bare == r) {
			return true
		}
	}
	return false
}

/** 空串视为"未设置"返回 true（由组件显示空态） */
export function isUrlAllowed(url: string, allowHosts: string[], allowAnyHost: boolean): boolean {
	if (hasControlChar(url)) {
		return false
	}
	const trimmed = url.trim()
	if (trimmed.length == 0) {
		return true
	}
	const host = extractHost(trimmed)
	if (host.length == 0) {
		return false
	}
	if (allowAnyHost) {
		return true
	}
	let i = 0
	while (i < allowHosts.length) {
		if (hostMatches(host, allowHosts[i])) {
			return true
		}
		i++
	}
	return false
}
