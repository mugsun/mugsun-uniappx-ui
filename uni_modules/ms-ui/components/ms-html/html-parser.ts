/**
 * ms-html 轻量 HTML 子集词法解析、安全清洗与图片提取模块。
 * 纯标准 TS 实现，零第三方解析库依赖；App 端与 Web/小程序端共用同一 XSS 清洗边界。
 */

export type MsHtmlSpace = '' | 'ensp' | 'emsp' | 'nbsp'
export type MsHtmlTextAlign = '' | 'left' | 'center' | 'right'

export type MsHtmlRun = {
	text: string
	strong: boolean
	em: boolean
	underline: boolean
	strike: boolean
	code: boolean
	href: string
	color: string
}

export type MsHtmlCellImage = {
	src: string
	alt: string
}

export type MsHtmlTableCell = {
	text: string
	runs: MsHtmlRun[]
	isHeader: boolean
	colspan: number
	rowspan: number
	align: MsHtmlTextAlign
	color: string
	images: MsHtmlCellImage[]
}

export type MsHtmlBlockKind = 'heading' | 'paragraph' | 'blockquote' | 'code' | 'list-item' | 'image' | 'hr' | 'table'

export type MsHtmlBlock = {
	kind: MsHtmlBlockKind
	level: number
	marker: string
	text: string
	runs: MsHtmlRun[]
	src: string
	alt: string
	rows: MsHtmlTableCell[][]
	textAlign: MsHtmlTextAlign
	inQuote: boolean
	listDepth: number
}

export type MsHtmlParseResult = {
	safeHtml: string
	blocks: MsHtmlBlock[]
	imageUrls: string[]
}

type HtmlToken = {
	kind: 'text' | 'open' | 'close' | 'self'
	tag: string
	attrs: Record<string, string>
	text: string
}

type InlineStyleState = {
	strong: number
	em: number
	underline: number
	strike: number
	code: number
	hrefs: string[]
	colors: string[]
}

const DROP_WITH_CONTENT = '|script|style|iframe|object|embed|form|noscript|svg|math|'
const VOID_TAGS = '|br|hr|img|'
const ALLOWED_TAGS =
	'|h1|h2|h3|h4|h5|h6|p|div|section|article|header|footer|main|br|hr|strong|b|em|i|u|ins|del|s|strike|code|pre|blockquote|ul|ol|li|a|img|span|small|sub|sup|table|thead|tbody|tfoot|tr|th|td|caption|'
const SAFE_COLOR_NAMES =
	'|black|white|red|green|blue|orange|yellow|purple|gray|grey|teal|cyan|pink|brown|navy|maroon|olive|silver|gold|indigo|violet|crimson|coral|tomato|steelblue|slategray|'

function inSet(table: string, name: string): boolean {
	return name.length > 0 && table.indexOf('|' + name + '|') >= 0
}

function escapeAttr(val: string): string {
	let out = val
	out = out.split('&').join('&amp;')
	out = out.split('"').join('&quot;')
	out = out.split('<').join('&lt;')
	out = out.split('>').join('&gt;')
	return out
}

function escapeText(val: string): string {
	let out = val
	out = out.split('&').join('&amp;')
	out = out.split('<').join('&lt;')
	out = out.split('>').join('&gt;')
	return out
}

function isSafeCssColor(raw: string): string {
	const v = raw.trim()
	if (v.length == 0 || v.length > 48) {
		return ''
	}
	const lower = v.toLowerCase()
	if (lower.indexOf('expression') >= 0 || lower.indexOf('url(') >= 0 || lower.indexOf('javascript') >= 0) {
		return ''
	}
	if (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(lower)) {
		return v
	}
	if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/.test(lower)) {
		return v
	}
	if (inSet(SAFE_COLOR_NAMES, lower)) {
		return lower
	}
	return ''
}

function sanitizeInlineStyle(rawStyle: string): { css: string; color: string; align: MsHtmlTextAlign } {
	let color = ''
	let align: MsHtmlTextAlign = ''
	const parts = rawStyle.split(';')
	for (let i = 0; i < parts.length; i++) {
		const seg = parts[i].trim()
		if (seg.length == 0) {
			continue
		}
		const colon = seg.indexOf(':')
		if (colon <= 0) {
			continue
		}
		const prop = seg.substring(0, colon).trim().toLowerCase()
		const val = seg.substring(colon + 1).trim()
		if (prop == 'color') {
			const safeColor = isSafeCssColor(val)
			if (safeColor.length > 0) {
				color = safeColor
			}
		} else if (prop == 'text-align') {
			const a = val.toLowerCase()
			if (a == 'left' || a == 'center' || a == 'right') {
				align = a as MsHtmlTextAlign
			}
		}
	}
	const out: string[] = []
	if (color.length > 0) {
		out.push('color:' + color)
	}
	if (align.length > 0) {
		out.push('text-align:' + align)
	}
	return {
		css: out.join(';'),
		color,
		align,
	}
}

function decodeNumericEntity(body: string): string {
	if (body.length < 2 || body.substring(0, 1) != '#') {
		return ''
	}
	const isHex = body.substring(1, 2) == 'x' || body.substring(1, 2) == 'X'
	const numStr = isHex ? body.substring(2) : body.substring(1)
	if (numStr.length == 0) {
		return ''
	}
	const code = parseInt(numStr, isHex ? 16 : 10)
	if (isNaN(code) || code <= 0 || code > 0x10ffff) {
		return ''
	}
	if (code <= 0xffff) {
		return String.fromCharCode(code)
	}
	const cp = code - 0x10000
	const high = 0xd800 + (cp >> 10)
	const low = 0xdc00 + (cp & 0x3ff)
	return String.fromCharCode(high, low)
}

export function decodeHtmlEntities(raw: string, spaceMode: MsHtmlSpace = ''): string {
	if (raw.length == 0) {
		return ''
	}
	let out = ''
	let i = 0
	while (i < raw.length) {
		const ch = raw.substring(i, i + 1)
		if (ch == '&') {
			const semi = raw.indexOf(';', i + 1)
			if (semi > i + 1 && semi - i <= 12) {
				const entity = raw.substring(i + 1, semi)
				const lower = entity.toLowerCase()
				let mapped = ''
				if (lower == 'amp') {
					mapped = '&'
				} else if (lower == 'lt') {
					mapped = '<'
				} else if (lower == 'gt') {
					mapped = '>'
				} else if (lower == 'quot') {
					mapped = '"'
				} else if (lower == 'apos') {
					mapped = "'"
				} else if (lower == 'nbsp') {
					mapped = '\u00A0'
				} else if (lower == 'ensp') {
					mapped = '\u2002'
				} else if (lower == 'emsp') {
					mapped = '\u2003'
				} else if (lower == 'copy') {
					mapped = '\u00A9'
				} else if (lower == 'reg') {
					mapped = '\u00AE'
				} else if (lower == 'mdash') {
					mapped = '\u2014'
				} else if (lower == 'ndash') {
					mapped = '\u2013'
				} else if (lower == 'hellip') {
					mapped = '\u2026'
				} else if (entity.substring(0, 1) == '#') {
					mapped = decodeNumericEntity(entity)
				}
				if (mapped.length > 0) {
					out = out + mapped
					i = semi + 1
					continue
				}
			}
		}
		out = out + ch
		i = i + 1
	}

	if (spaceMode == 'ensp') {
		out = out.split('  ').join('\u2002\u2002')
	} else if (spaceMode == 'emsp') {
		out = out.split('  ').join('\u2003\u2003')
	} else if (spaceMode == 'nbsp') {
		out = out.split('  ').join('\u00A0\u00A0')
	}
	return out
}

export function isSafeUrl(raw: string, allowDataImage: boolean): boolean {
	const decoded = decodeHtmlEntities(raw, '').trim()
	if (decoded.length == 0) {
		return false
	}
	let compact = ''
	for (let i = 0; i < decoded.length; i++) {
		const code = decoded.charCodeAt(i)
		if (code > 32) {
			compact = compact + decoded.substring(i, i + 1)
		}
	}
	const lower = compact.toLowerCase()
	if (lower.indexOf('javascript:') == 0 || lower.indexOf('vbscript:') == 0 || lower.indexOf('file:') == 0) {
		return false
	}
	if (lower.indexOf('data:') == 0) {
		if (!allowDataImage) {
			return false
		}
		return (
			lower.indexOf('data:image/png;') == 0 ||
			lower.indexOf('data:image/jpeg;') == 0 ||
			lower.indexOf('data:image/jpg;') == 0 ||
			lower.indexOf('data:image/gif;') == 0 ||
			lower.indexOf('data:image/webp;') == 0
		)
	}
	if (
		lower.indexOf('http://') == 0 ||
		lower.indexOf('https://') == 0 ||
		lower.indexOf('mailto:') == 0 ||
		lower.indexOf('tel:') == 0 ||
		lower.indexOf('/') == 0 ||
		lower.indexOf('./') == 0 ||
		lower.indexOf('../') == 0 ||
		lower.indexOf('#') == 0
	) {
		return true
	}
	const colonIdx = lower.indexOf(':')
	const slashIdx = lower.indexOf('/')
	if (colonIdx < 0) {
		return true
	}
	return slashIdx >= 0 && slashIdx < colonIdx
}

function isSpaceChar(ch: string): boolean {
	return ch == ' ' || ch == '\t' || ch == '\n' || ch == '\r'
}

function isNameChar(code: number): boolean {
	return (
		(code >= 97 && code <= 122) ||
		(code >= 65 && code <= 90) ||
		(code >= 48 && code <= 57) ||
		code == 45 ||
		code == 95 ||
		code == 58
	)
}

function parseAttributes(raw: string): Record<string, string> {
	const attrs: Record<string, string> = {}
	let i = 0
	const len = raw.length
	while (i < len) {
		while (i < len && isSpaceChar(raw.substring(i, i + 1))) {
			i = i + 1
		}
		if (i >= len || raw.substring(i, i + 1) == '/') {
			break
		}
		const nameStart = i
		while (i < len && isNameChar(raw.charCodeAt(i))) {
			i = i + 1
		}
		const name = raw.substring(nameStart, i).toLowerCase()
		if (name.length == 0) {
			i = i + 1
			continue
		}
		while (i < len && isSpaceChar(raw.substring(i, i + 1))) {
			i = i + 1
		}
		let val = ''
		if (i < len && raw.substring(i, i + 1) == '=') {
			i = i + 1
			while (i < len && isSpaceChar(raw.substring(i, i + 1))) {
				i = i + 1
			}
			if (i < len) {
				const quote = raw.substring(i, i + 1)
				if (quote == '"' || quote == "'") {
					i = i + 1
					const valStart = i
					while (i < len && raw.substring(i, i + 1) != quote) {
						i = i + 1
					}
					val = raw.substring(valStart, i)
					if (i < len) {
						i = i + 1
					}
				} else {
					const valStart = i
					while (i < len && !isSpaceChar(raw.substring(i, i + 1)) && raw.substring(i, i + 1) != '>') {
						i = i + 1
					}
					val = raw.substring(valStart, i)
				}
			}
		}
		attrs[name] = decodeHtmlEntities(val, '')
	}
	return attrs
}

function findTagClose(src: string, start: number): number {
	let inQuote = ''
	for (let i = start; i < src.length; i++) {
		const ch = src.substring(i, i + 1)
		if (inQuote.length > 0) {
			if (ch == inQuote) {
				inQuote = ''
			}
		} else {
			if (ch == '"' || ch == "'") {
				inQuote = ch
			} else if (ch == '>') {
				return i
			}
		}
	}
	return -1
}

function findClosingTagIndex(lowerSrc: string, tag: string, from: number): number {
	const needle = '</' + tag
	let cursor = from
	while (cursor < lowerSrc.length) {
		const hit = lowerSrc.indexOf(needle, cursor)
		if (hit < 0) {
			return -1
		}
		const afterPos = hit + needle.length
		if (afterPos < lowerSrc.length) {
			const nextCh = lowerSrc.substring(afterPos, afterPos + 1)
			if (nextCh == '>' || isSpaceChar(nextCh)) {
				const endBracket = lowerSrc.indexOf('>', afterPos)
				return endBracket >= 0 ? endBracket + 1 : lowerSrc.length
			}
		}
		cursor = afterPos
	}
	return -1
}

function tokenizeSafeHtml(raw: string): HtmlToken[] {
	const tokens: HtmlToken[] = []
	const lower = raw.toLowerCase()
	let i = 0
	const len = raw.length

	while (i < len) {
		const lt = raw.indexOf('<', i)
		if (lt < 0) {
			if (i < len) {
				tokens.push({ kind: 'text', tag: '', attrs: {}, text: raw.substring(i) } as HtmlToken)
			}
			break
		}
		if (lt > i) {
			tokens.push({ kind: 'text', tag: '', attrs: {}, text: raw.substring(i, lt) } as HtmlToken)
		}

		// 注释 <!-- ... -->
		if (raw.substring(lt, lt + 4) == '<!--') {
			const endComment = raw.indexOf('-->', lt + 4)
			i = endComment >= 0 ? endComment + 3 : len
			continue
		}

		// DOCTYPE / 处理指令
		if (lt + 1 < len && (raw.substring(lt + 1, lt + 2) == '!' || raw.substring(lt + 1, lt + 2) == '?')) {
			const endDecl = raw.indexOf('>', lt + 2)
			i = endDecl >= 0 ? endDecl + 1 : len
			continue
		}

		const gt = findTagClose(raw, lt + 1)
		if (gt < 0) {
			tokens.push({ kind: 'text', tag: '', attrs: {}, text: raw.substring(lt) } as HtmlToken)
			break
		}

		const inside = raw.substring(lt + 1, gt).trim()
		if (inside.length == 0) {
			i = gt + 1
			continue
		}

		const isClosing = inside.substring(0, 1) == '/'
		const body = isClosing ? inside.substring(1).trim() : inside
		let nameEnd = 0
		while (nameEnd < body.length && isNameChar(body.charCodeAt(nameEnd))) {
			nameEnd = nameEnd + 1
		}
		const tag = body.substring(0, nameEnd).toLowerCase()
		if (tag.length == 0) {
			i = gt + 1
			continue
		}

		// 危险成对标签连同内容整段剥离
		if (!isClosing && inSet(DROP_WITH_CONTENT, tag)) {
			const selfClose = body.substring(body.length - 1) == '/'
			if (selfClose) {
				i = gt + 1
			} else {
				const closeEnd = findClosingTagIndex(lower, tag, gt + 1)
				i = closeEnd >= 0 ? closeEnd : len
			}
			continue
		}

		if (!inSet(ALLOWED_TAGS, tag)) {
			i = gt + 1
			continue
		}

		if (isClosing) {
			if (!inSet(VOID_TAGS, tag)) {
				tokens.push({ kind: 'close', tag, attrs: {}, text: '' } as HtmlToken)
			}
			i = gt + 1
			continue
		}

		const selfClosing = body.substring(body.length - 1) == '/' || inSet(VOID_TAGS, tag)
		const attrRaw = selfClosing && body.substring(body.length - 1) == '/'
			? body.substring(nameEnd, body.length - 1)
			: body.substring(nameEnd)
		const rawAttrs = parseAttributes(attrRaw)
		const safeAttrs: Record<string, string> = {}

		if (tag == 'a') {
			const href = rawAttrs['href']
			if (href != null && isSafeUrl(href, false)) {
				safeAttrs['href'] = href.trim()
			}
		} else if (tag == 'img') {
			const src = rawAttrs['src']
			if (src == null || !isSafeUrl(src, true)) {
				i = gt + 1
				continue
			}
			safeAttrs['src'] = src.trim()
			const alt = rawAttrs['alt']
			if (alt != null && alt.length > 0) {
				safeAttrs['alt'] = alt
			}
		} else if (tag == 'th' || tag == 'td') {
			const colspan = rawAttrs['colspan']
			if (colspan != null && parseInt(colspan, 10) > 0) {
				safeAttrs['colspan'] = parseInt(colspan, 10).toString()
			}
			const rowspan = rawAttrs['rowspan']
			if (rowspan != null && parseInt(rowspan, 10) > 0) {
				safeAttrs['rowspan'] = parseInt(rowspan, 10).toString()
			}
			const alignAttr = rawAttrs['align']
			if (alignAttr != null) {
				const lowAlign = alignAttr.trim().toLowerCase()
				if (lowAlign == 'left' || lowAlign == 'center' || lowAlign == 'right') {
					safeAttrs['_align'] = lowAlign
				}
			}
		}

		const rawStyle = rawAttrs['style']
		if (rawStyle != null && rawStyle.length > 0) {
			const parsedStyle = sanitizeInlineStyle(rawStyle)
			if (parsedStyle.css.length > 0) {
				safeAttrs['style'] = parsedStyle.css
			}
			if (parsedStyle.color.length > 0) {
				safeAttrs['_color'] = parsedStyle.color
			}
			if (parsedStyle.align.length > 0) {
				safeAttrs['_align'] = parsedStyle.align
			}
		}

		tokens.push({
			kind: selfClosing ? 'self' : 'open',
			tag,
			attrs: safeAttrs,
			text: '',
		} as HtmlToken)
		i = gt + 1
	}

	return tokens
}

function buildSafeHtmlFromTokens(tokens: HtmlToken[]): string {
	let out = ''
	const skippedAnchors: boolean[] = [] as boolean[]
	for (let i = 0; i < tokens.length; i++) {
		const tk = tokens[i]
		if (tk.kind == 'text') {
			out = out + escapeText(decodeHtmlEntities(tk.text, ''))
		} else if (tk.kind == 'close') {
			if (tk.tag == 'a' && skippedAnchors.length > 0) {
				const skip = skippedAnchors.pop()
				if (skip == true) {
					continue
				}
			}
			out = out + '</' + tk.tag + '>'
		} else {
			if (tk.tag == 'a') {
				const safeHref = tk.attrs['href']
				const hasSafeHref = safeHref != null && safeHref.length > 0
				if (!hasSafeHref) {
					if (tk.kind == 'open') {
						skippedAnchors.push(true)
					}
					continue
				}
				if (tk.kind == 'open') {
					skippedAnchors.push(false)
				}
			}
			let attrStr = ''
			const keys = Object.keys(tk.attrs)
			for (let k = 0; k < keys.length; k++) {
				const name = keys[k]
				if (name.substring(0, 1) == '_') {
					continue
				}
				attrStr = attrStr + ' ' + name + '="' + escapeAttr(tk.attrs[name]) + '"'
			}
			if (tk.kind == 'self') {
				out = out + '<' + tk.tag + attrStr + ' />'
			} else {
				out = out + '<' + tk.tag + attrStr + '>'
			}
		}
	}
	return out
}

export function buildNativeThemedHtml(safeHtml: string, dark: boolean, fontSize: number = 14): string {
	if (safeHtml.trim().length == 0) {
		return ''
	}
	const textColor = dark ? '#e5e7eb' : '#1f2329'
	const lineHeight = Math.round(fontSize * 1.65)
	return (
		'<div style="color:' +
		textColor +
		';font-size:' +
		fontSize.toString() +
		'px;line-height:' +
		lineHeight.toString() +
		'px;">' +
		safeHtml +
		'</div>'
	)
}

function collapseWhitespace(raw: string, preserveNewline: boolean): string {
	let out = ''
	let prevSpace = false
	for (let i = 0; i < raw.length; i++) {
		const ch = raw.substring(i, i + 1)
		if (ch == '\r') {
			continue
		}
		if (ch == '\n') {
			if (preserveNewline) {
				out = out + '\n'
				prevSpace = false
			} else if (!prevSpace) {
				out = out + ' '
				prevSpace = true
			}
			continue
		}
		if (ch == ' ' || ch == '\t') {
			if (!prevSpace) {
				out = out + ' '
				prevSpace = true
			}
			continue
		}
		out = out + ch
		prevSpace = false
	}
	return out
}

function makeRun(text: string, state: InlineStyleState): MsHtmlRun {
	const href = state.hrefs.length > 0 ? state.hrefs[state.hrefs.length - 1] : ''
	let color = ''
	for (let i = state.colors.length - 1; i >= 0; i--) {
		if (state.colors[i].length > 0) {
			color = state.colors[i]
			break
		}
	}
	return {
		text,
		strong: state.strong > 0,
		em: state.em > 0,
		underline: state.underline > 0,
		strike: state.strike > 0,
		code: state.code > 0,
		href,
		color,
	} as MsHtmlRun
}

function trimRuns(runs: MsHtmlRun[]): MsHtmlRun[] {
	if (runs.length == 0) {
		return runs
	}
	const out: MsHtmlRun[] = runs.slice()
	while (out.length > 0) {
		const first = out[0]
		const trimmed = first.text.replace(/^[ \t\n]+/, '')
		if (trimmed.length == 0) {
			out.shift()
		} else {
			out[0] = {
				text: trimmed,
				strong: first.strong,
				em: first.em,
				underline: first.underline,
				strike: first.strike,
				code: first.code,
				href: first.href,
				color: first.color,
			} as MsHtmlRun
			break
		}
	}
	while (out.length > 0) {
		const last = out[out.length - 1]
		const trimmed = last.text.replace(/[ \t\n]+$/, '')
		if (trimmed.length == 0) {
			out.pop()
		} else {
			out[out.length - 1] = {
				text: trimmed,
				strong: last.strong,
				em: last.em,
				underline: last.underline,
				strike: last.strike,
				code: last.code,
				href: last.href,
				color: last.color,
			} as MsHtmlRun
			break
		}
	}
	return out
}

function makeBlock(kind: MsHtmlBlockKind): MsHtmlBlock {
	return {
		kind,
		level: 0,
		marker: '',
		text: '',
		runs: [] as MsHtmlRun[],
		src: '',
		alt: '',
		rows: [] as MsHtmlTableCell[][],
		textAlign: '',
		inQuote: false,
		listDepth: 0,
	} as MsHtmlBlock
}

export function sanitizeHtml(raw: string): string {
	if (raw.trim().length == 0) {
		return ''
	}
	return buildSafeHtmlFromTokens(tokenizeSafeHtml(raw))
}

export function parseHtml(raw: string, spaceMode: MsHtmlSpace = ''): MsHtmlParseResult {
	if (raw.trim().length == 0) {
		return {
			safeHtml: '',
			blocks: [] as MsHtmlBlock[],
			imageUrls: [] as string[],
		} as MsHtmlParseResult
	}

	const tokens = tokenizeSafeHtml(raw)
	const safeHtml = buildSafeHtmlFromTokens(tokens)
	const blocks: MsHtmlBlock[] = []
	const imageUrls: string[] = []

	const styleState: InlineStyleState = {
		strong: 0,
		em: 0,
		underline: 0,
		strike: 0,
		code: 0,
		hrefs: [] as string[],
		colors: [] as string[],
	} as InlineStyleState

	const colorTagStack: { tag: string; hasColor: boolean }[] = []
	let currentKind: MsHtmlBlockKind | '' = ''
	let currentLevel = 0
	let currentMarker = ''
	let currentAlign: MsHtmlTextAlign = ''
	let currentRuns: MsHtmlRun[] = []
	let blockquoteDepth = 0

	let inPre = false
	let preText = ''

	const listStack: { ordered: boolean; index: number }[] = []

	let inTable = false
	let tableRows: MsHtmlTableCell[][] = []
	let currentRow: MsHtmlTableCell[] | null = null
	let currentCellText = ''
	let currentCellRuns: MsHtmlRun[] = []
	let currentCellIsHeader = false
	let currentCellColspan = 1
	let currentCellRowspan = 1
	let currentCellAlign: MsHtmlTextAlign = ''
	let currentCellColor = ''
	let currentCellImages: MsHtmlCellImage[] = []
	let inCell = false

	function flushCurrentCell(): void {
		if (!inCell) {
			return
		}
		if (currentRow == null) {
			currentRow = []
		}
		const cleanedRuns = trimRuns(currentCellRuns)
		currentRow.push({
			text: currentCellText.trim(),
			runs: cleanedRuns,
			isHeader: currentCellIsHeader,
			colspan: currentCellColspan,
			rowspan: currentCellRowspan,
			align: currentCellAlign,
			color: currentCellColor,
			images: currentCellImages,
		} as MsHtmlTableCell)
		inCell = false
		currentCellText = ''
		currentCellRuns = []
		currentCellImages = []
	}

	function flushCurrentBlock(): void {
		const cleaned = trimRuns(currentRuns)
		if (cleaned.length > 0) {
			let kind: MsHtmlBlockKind = currentKind == '' ? 'paragraph' : currentKind
			if (blockquoteDepth > 0 && kind == 'paragraph') {
				kind = 'blockquote'
			}
			const blk = makeBlock(kind)
			blk.level = currentLevel
			blk.marker = currentMarker
			blk.runs = cleaned
			blk.textAlign = currentAlign
			blk.inQuote = blockquoteDepth > 0
			blk.listDepth = listStack.length
			blocks.push(blk)
		}
		currentKind = ''
		currentLevel = 0
		currentMarker = ''
		currentAlign = ''
		currentRuns = []
	}

	function flushPre(): void {
		const trimmed = preText.replace(/^\n+/, '').replace(/\n+$/, '')
		if (trimmed.length > 0) {
			const blk = makeBlock('code')
			blk.text = trimmed
			blk.inQuote = blockquoteDepth > 0
			blocks.push(blk)
		}
		preText = ''
		inPre = false
	}

	function flushTable(): void {
		flushCurrentCell()
		if (currentRow != null && currentRow.length > 0) {
			tableRows.push(currentRow)
		}
		currentRow = null
		if (tableRows.length > 0) {
			const blk = makeBlock('table')
			blk.rows = tableRows
			blocks.push(blk)
		}
		tableRows = []
		inTable = false
		inCell = false
		currentCellText = ''
		currentCellRuns = []
		currentCellImages = []
	}

	function appendRunTo(target: MsHtmlRun[], text: string): void {
		if (text.length == 0) {
			return
		}
		const run = makeRun(text, styleState)
		if (target.length > 0) {
			const last = target[target.length - 1]
			if (
				last.strong == run.strong &&
				last.em == run.em &&
				last.underline == run.underline &&
				last.strike == run.strike &&
				last.code == run.code &&
				last.href == run.href &&
				last.color == run.color
			) {
				last.text = last.text + run.text
				return
			}
		}
		target.push(run)
	}

	function appendRun(text: string): void {
		appendRunTo(currentRuns, text)
	}

	for (let i = 0; i < tokens.length; i++) {
		const tk = tokens[i]

		if (tk.kind == 'text') {
			const decoded = decodeHtmlEntities(tk.text, spaceMode)
			if (inPre) {
				preText = preText + decoded
				continue
			}
			if (inTable) {
				if (inCell) {
					const normCell = collapseWhitespace(decoded, false)
					currentCellText = currentCellText + normCell
					appendRunTo(currentCellRuns, normCell)
				}
				continue
			}
			const normalized = collapseWhitespace(decoded, false)
			if (normalized.trim().length == 0 && currentRuns.length == 0) {
				continue
			}
			if (currentKind == '') {
				currentKind = blockquoteDepth > 0 ? 'blockquote' : 'paragraph'
			}
			appendRun(normalized)
			continue
		}

		const tag = tk.tag

		if (tk.kind == 'self') {
			if (tag == 'br') {
				if (inPre) {
					preText = preText + '\n'
				} else if (inTable && inCell) {
					currentCellText = currentCellText + '\n'
					appendRunTo(currentCellRuns, '\n')
				} else if (currentRuns.length > 0) {
					appendRun('\n')
				}
			} else if (tag == 'hr') {
				if (!inTable && !inPre) {
					flushCurrentBlock()
					blocks.push(makeBlock('hr'))
				}
			} else if (tag == 'img') {
				const src = tk.attrs['src']
				if (src != null && src.length > 0) {
					if (imageUrls.indexOf(src) < 0) {
						imageUrls.push(src)
					}
					const alt = tk.attrs['alt'] != null ? tk.attrs['alt'] : ''
					if (inTable && inCell) {
						currentCellImages.push({ src, alt } as MsHtmlCellImage)
					} else if (!inTable && !inPre) {
						flushCurrentBlock()
						const imgBlk = makeBlock('image')
						imgBlk.src = src
						imgBlk.alt = alt
						imgBlk.inQuote = blockquoteDepth > 0
						blocks.push(imgBlk)
					}
				}
			}
			continue
		}

		if (tk.kind == 'open') {
			const tkColor = tk.attrs['_color'] != null ? tk.attrs['_color'] : ''
			const tkAlign = (tk.attrs['_align'] != null ? tk.attrs['_align'] : '') as MsHtmlTextAlign
			if (tkColor.length > 0) {
				styleState.colors.push(tkColor)
				colorTagStack.push({ tag, hasColor: true })
			} else {
				colorTagStack.push({ tag, hasColor: false })
			}

			if (tag == 'pre') {
				flushCurrentBlock()
				inPre = true
				preText = ''
				continue
			}
			if (inPre) {
				continue
			}
			if (tag == 'table') {
				flushCurrentBlock()
				inTable = true
				tableRows = []
				currentRow = null
				continue
			}
			if (inTable) {
				if (tag == 'tr') {
					flushCurrentCell()
					if (currentRow != null && currentRow.length > 0) {
						tableRows.push(currentRow)
					}
					currentRow = []
				} else if (tag == 'th' || tag == 'td') {
					flushCurrentCell()
					inCell = true
					currentCellText = ''
					currentCellRuns = []
					currentCellIsHeader = tag == 'th'
					const cs = tk.attrs['colspan'] != null ? parseInt(tk.attrs['colspan'], 10) : 1
					const rs = tk.attrs['rowspan'] != null ? parseInt(tk.attrs['rowspan'], 10) : 1
					currentCellColspan = isNaN(cs) || cs < 1 ? 1 : cs
					currentCellRowspan = isNaN(rs) || rs < 1 ? 1 : rs
					currentCellAlign = tkAlign
					currentCellColor = tkColor
					currentCellImages = []
				} else if (inCell) {
					if (tag == 'strong' || tag == 'b') {
						styleState.strong = styleState.strong + 1
					} else if (tag == 'em' || tag == 'i') {
						styleState.em = styleState.em + 1
					} else if (tag == 'u' || tag == 'ins') {
						styleState.underline = styleState.underline + 1
					} else if (tag == 'del' || tag == 's' || tag == 'strike') {
						styleState.strike = styleState.strike + 1
					} else if (tag == 'code') {
						styleState.code = styleState.code + 1
					} else if (tag == 'a') {
						const href = tk.attrs['href'] != null ? tk.attrs['href'] : ''
						styleState.hrefs.push(href)
					}
				}
				continue
			}

			if (tag == 'h1' || tag == 'h2' || tag == 'h3' || tag == 'h4' || tag == 'h5' || tag == 'h6') {
				flushCurrentBlock()
				currentKind = 'heading'
				currentLevel = parseInt(tag.substring(1), 10)
				currentAlign = tkAlign
			} else if (tag == 'p' || tag == 'div' || tag == 'section' || tag == 'article' || tag == 'header' || tag == 'footer' || tag == 'main') {
				flushCurrentBlock()
				currentKind = blockquoteDepth > 0 ? 'blockquote' : 'paragraph'
				currentAlign = tkAlign
			} else if (tag == 'blockquote') {
				flushCurrentBlock()
				blockquoteDepth = blockquoteDepth + 1
				currentKind = 'blockquote'
				currentAlign = tkAlign
			} else if (tag == 'ul') {
				flushCurrentBlock()
				listStack.push({ ordered: false, index: 0 })
			} else if (tag == 'ol') {
				flushCurrentBlock()
				listStack.push({ ordered: true, index: 0 })
			} else if (tag == 'li') {
				flushCurrentBlock()
				currentKind = 'list-item'
				currentAlign = tkAlign
				if (listStack.length > 0) {
					const top = listStack[listStack.length - 1]
					top.index = top.index + 1
					currentMarker = top.ordered ? top.index.toString() + '.' : '•'
				} else {
					currentMarker = '•'
				}
			} else if (tag == 'strong' || tag == 'b') {
				styleState.strong = styleState.strong + 1
			} else if (tag == 'em' || tag == 'i') {
				styleState.em = styleState.em + 1
			} else if (tag == 'u' || tag == 'ins') {
				styleState.underline = styleState.underline + 1
			} else if (tag == 'del' || tag == 's' || tag == 'strike') {
				styleState.strike = styleState.strike + 1
			} else if (tag == 'code') {
				styleState.code = styleState.code + 1
			} else if (tag == 'a') {
				const href = tk.attrs['href'] != null ? tk.attrs['href'] : ''
				styleState.hrefs.push(href)
			}
			continue
		}

		// closing tag — 按标签名回溯弹出颜色栈，防止未闭合标签泄漏颜色到后续块
		for (let ci = colorTagStack.length - 1; ci >= 0; ci--) {
			if (colorTagStack[ci].tag == tag) {
				while (colorTagStack.length > ci) {
					const popped = colorTagStack.pop()
					if (popped != null && popped.hasColor && styleState.colors.length > 0) {
						styleState.colors.pop()
					}
				}
				break
			}
		}

		if (tag == 'pre') {
			if (inPre) {
				flushPre()
			}
			continue
		}
		if (inPre) {
			continue
		}
		if (tag == 'table') {
			if (inTable) {
				flushTable()
			}
			continue
		}
		if (inTable) {
			if (tag == 'th' || tag == 'td') {
				flushCurrentCell()
			} else if (tag == 'tr') {
				flushCurrentCell()
				if (currentRow != null && currentRow.length > 0) {
					tableRows.push(currentRow)
				}
				currentRow = null
			} else if (inCell) {
				if (tag == 'strong' || tag == 'b') {
					if (styleState.strong > 0) styleState.strong = styleState.strong - 1
				} else if (tag == 'em' || tag == 'i') {
					if (styleState.em > 0) styleState.em = styleState.em - 1
				} else if (tag == 'u' || tag == 'ins') {
					if (styleState.underline > 0) styleState.underline = styleState.underline - 1
				} else if (tag == 'del' || tag == 's' || tag == 'strike') {
					if (styleState.strike > 0) styleState.strike = styleState.strike - 1
				} else if (tag == 'code') {
					if (styleState.code > 0) styleState.code = styleState.code - 1
				} else if (tag == 'a') {
					if (styleState.hrefs.length > 0) styleState.hrefs.pop()
				}
			}
			continue
		}

		if (tag == 'blockquote') {
			flushCurrentBlock()
			if (blockquoteDepth > 0) {
				blockquoteDepth = blockquoteDepth - 1
			}
		} else if (
			tag == 'h1' ||
			tag == 'h2' ||
			tag == 'h3' ||
			tag == 'h4' ||
			tag == 'h5' ||
			tag == 'h6' ||
			tag == 'p' ||
			tag == 'div' ||
			tag == 'section' ||
			tag == 'article' ||
			tag == 'header' ||
			tag == 'footer' ||
			tag == 'main' ||
			tag == 'li'
		) {
			flushCurrentBlock()
		} else if (tag == 'ul' || tag == 'ol') {
			flushCurrentBlock()
			if (listStack.length > 0) {
				listStack.pop()
			}
		} else if (tag == 'strong' || tag == 'b') {
			if (styleState.strong > 0) {
				styleState.strong = styleState.strong - 1
			}
		} else if (tag == 'em' || tag == 'i') {
			if (styleState.em > 0) {
				styleState.em = styleState.em - 1
			}
		} else if (tag == 'u' || tag == 'ins') {
			if (styleState.underline > 0) {
				styleState.underline = styleState.underline - 1
			}
		} else if (tag == 'del' || tag == 's' || tag == 'strike') {
			if (styleState.strike > 0) {
				styleState.strike = styleState.strike - 1
			}
		} else if (tag == 'code') {
			if (styleState.code > 0) {
				styleState.code = styleState.code - 1
			}
		} else if (tag == 'a') {
			if (styleState.hrefs.length > 0) {
				styleState.hrefs.pop()
			}
		}
	}

	if (inPre) {
		flushPre()
	}
	if (inTable) {
		flushTable()
	}
	flushCurrentBlock()

	return {
		safeHtml,
		blocks,
		imageUrls,
	} as MsHtmlParseResult
}
