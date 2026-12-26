/**
 * 跨五端 SVG 图像源编码与鸿蒙真矢量本地缓存工具：
 * - Web / iOS / Android：输出标准 URI 编码 `data:image/svg+xml,...`（零额外 IO，同步直出）；
 * - 微信小程序：纯 TS UTF-8 Base64 编码 `data:image/svg+xml;base64,...`（兼容全部基础库）；
 * - 鸿蒙（APP-HARMONY）：遵循官方 image.md 矢量保真规范，落盘至 `uni.env.CACHE_PATH` 并做并发去重与内存命中缓存，
 *   避免 `data:image/svg+xml;base64` 在 API < 26 退化为位图。
 */

/** 清理孤立 UTF-16 代理码元，防止截断 emoji 导致 encodeURIComponent 抛出 URIError */
function sanitizeUtf16(str: string): string {
	let out = ''
	for (let i = 0; i < str.length; i++) {
		const code = str.charCodeAt(i)
		if (code >= 0xd800 && code <= 0xdbff) {
			if (i + 1 < str.length) {
				const next = str.charCodeAt(i + 1)
				if (next >= 0xdc00 && next <= 0xdfff) {
					out = out + str.charAt(i) + str.charAt(i + 1)
					i = i + 1
					continue
				}
			}
			out = out + '\uFFFD'
		} else if (code >= 0xdc00 && code <= 0xdfff) {
			out = out + '\uFFFD'
		} else {
			out = out + str.charAt(i)
		}
	}
	return out
}

// #ifdef MP-WEIXIN
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function utf8ToBase64(str: string): string {
	const encoded = encodeURIComponent(sanitizeUtf16(str))
	const bytes: number[] = []
	let i = 0
	while (i < encoded.length) {
		if (encoded.charAt(i) == '%' && i + 2 < encoded.length) {
			bytes.push(parseInt(encoded.substring(i + 1, i + 3), 16))
			i = i + 3
		} else {
			bytes.push(encoded.charCodeAt(i))
			i = i + 1
		}
	}
	let out = ''
	let j = 0
	while (j < bytes.length) {
		const b0 = bytes[j]
		const b1 = j + 1 < bytes.length ? bytes[j + 1] : 0
		const b2 = j + 2 < bytes.length ? bytes[j + 2] : 0
		const has1 = j + 1 < bytes.length
		const has2 = j + 2 < bytes.length
		out =
			out +
			B64_CHARS.charAt(b0 >> 2) +
			B64_CHARS.charAt(((b0 & 3) << 4) | (b1 >> 4)) +
			(has1 ? B64_CHARS.charAt(((b1 & 15) << 2) | (b2 >> 6)) : '=') +
			(has2 ? B64_CHARS.charAt(b2 & 63) : '=')
		j = j + 3
	}
	return out
}
// #endif

// #ifdef APP-HARMONY
type PendingSvgCb = {
	onOk: (path: string) => void
	onFail: () => void
}

const MAX_HARMONY_SVG_CACHE = 256
const harmonyPathCache = new Map<string, string>()
const harmonyInflight = new Map<string, PendingSvgCb[]>()

function hashSvg(str: string): string {
	let h1 = 2166136261
	let h2 = 0x811c9dc5 ^ str.length
	for (let i = 0; i < str.length; i++) {
		const c = str.charCodeAt(i)
		h1 = Math.imul(h1 ^ c, 16777619)
		h2 = Math.imul(h2 ^ ((c + i) & 0xffff), 2654435761)
	}
	return (h1 >>> 0).toString(16) + '_' + (h2 >>> 0).toString(16) + '_' + str.length.toString(16)
}

function setHarmonyCache(key: string, val: string): void {
	if (harmonyPathCache.size >= MAX_HARMONY_SVG_CACHE && !harmonyPathCache.has(key)) {
		const oldest = harmonyPathCache.keys().next()
		if (!oldest.done) {
			harmonyPathCache.delete(oldest.value)
		}
	}
	harmonyPathCache.set(key, val)
}

export function getCachedHarmonySvgPath(markup: string): string {
	if (typeof markup != 'string' || markup.length == 0) {
		return ''
	}
	const hit = harmonyPathCache.get(markup)
	return hit != null ? hit : ''
}

export function writeHarmonySvgFile(
	markup: string,
	onOk: (path: string) => void,
	onFail: () => void,
	prefix: string = 'ms_illu_',
): void {
	if (typeof markup != 'string' || markup.trim().length == 0) {
		try {
			onFail()
		} catch (_e) {}
		return
	}
	const cached = harmonyPathCache.get(markup)
	if (cached != null && cached.length > 0) {
		try {
			onOk(cached)
		} catch (_e) {}
		return
	}
	const dir = typeof uni != 'undefined' && uni.env != null ? uni.env.CACHE_PATH : ''
	if (dir == null || dir.length == 0) {
		try {
			onOk('data:image/svg+xml,' + encodeURIComponent(sanitizeUtf16(markup)))
		} catch (_e) {
			try {
				onFail()
			} catch (_e2) {}
		}
		return
	}
	const targetPath = dir + '/' + prefix + hashSvg(markup) + '.svg'
	const existing = harmonyInflight.get(targetPath)
	if (existing != null) {
		existing.push({ onOk, onFail } as PendingSvgCb)
		return
	}
	const queue: PendingSvgCb[] = [{ onOk, onFail } as PendingSvgCb]
	harmonyInflight.set(targetPath, queue)
	const notifyOk = (path: string): void => {
		const list = harmonyInflight.get(targetPath)
		harmonyInflight.delete(targetPath)
		if (list != null) {
			for (let i = 0; i < list.length; i++) {
				try {
					list[i].onOk(path)
				} catch (_e) {}
			}
		}
	}
	const notifyFail = (): void => {
		const list = harmonyInflight.get(targetPath)
		harmonyInflight.delete(targetPath)
		if (list != null) {
			for (let i = 0; i < list.length; i++) {
				try {
					list[i].onFail()
				} catch (_e) {}
			}
		}
	}
	try {
		const fsm = uni.getFileSystemManager()
		fsm.writeFile({
			filePath: targetPath,
			data: markup,
			encoding: 'utf-8',
			success: () => {
				setHarmonyCache(markup, targetPath)
				notifyOk(targetPath)
			},
			fail: () => {
				notifyFail()
			},
		})
	} catch (_) {
		notifyFail()
	}
}
// #endif

/** 同步编码为非鸿蒙端图片源（鸿蒙端优先走 writeHarmonySvgFile 本地真矢量路径） */
export function encodeMsSvgDataUri(markup: string): string {
	if (typeof markup != 'string') {
		return ''
	}
	const raw = markup.trim()
	if (raw.length == 0) {
		return ''
	}
	// #ifdef MP-WEIXIN
	return 'data:image/svg+xml;base64,' + utf8ToBase64(raw)
	// #endif
	// #ifndef MP-WEIXIN
	return 'data:image/svg+xml,' + encodeURIComponent(sanitizeUtf16(raw))
	// #endif
}
