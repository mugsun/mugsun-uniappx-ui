/**
 * Markdown 块树转轻量 HTML 串（供 App 蒸汽模式 C 语言 <rich-text mode="native"> 极速通道消费）。
 * 完整支持标题、段落、引用、代码块、图片、无序/有序/任务列表与表格，并对链接/图片做协议白名单清洗。
 */

import { msPrimaryHex } from '../../../ms-ui/common/brand'

export type MarkdownSegLike = {
	text: string
	bold: boolean
	italic: boolean
	strike: boolean
	code: boolean
	href: string
}

export type MarkdownBlockLike = {
	kind: string
	level: number
	text: string
	segs: MarkdownSegLike[]
	rows: string[]
	tableGrid?: MarkdownSegLike[][][]
	marker: string
	src: string
}

function escapeHtml(raw: string): string {
	return raw
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
}

export function isSafeRichUrl(raw: string, allowDataImage: boolean): boolean {
	const v = raw.trim().toLowerCase()
	if (v.length == 0) {
		return false
	}
	if (
		v.startsWith('http://') ||
		v.startsWith('https://') ||
		v.startsWith('/') ||
		v.startsWith('./') ||
		v.startsWith('../') ||
		v.startsWith('#') ||
		v.startsWith('mailto:') ||
		v.startsWith('tel:')
	) {
		return true
	}
	if (allowDataImage && v.startsWith('data:image/')) {
		return true
	}
	return false
}

function renderSegsHtml(segs: MarkdownSegLike[], isDark: boolean = false): string {
	let out = ''
	for (let i = 0; i < segs.length; i++) {
		const s = segs[i]
		let t = escapeHtml(s.text)
		if (s.code) {
			const brand = msPrimaryHex(isDark)
			const bg = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,122,255,0.08)'
			t = '<code style="background-color:' + bg + ';color:' + brand + ';padding:1px 4px;border-radius:4px;">' + t + '</code>'
		}
		if (s.bold) {
			t = '<strong>' + t + '</strong>'
		}
		if (s.italic) {
			t = '<i>' + t + '</i>'
		}
		if (s.strike) {
			t = '<del>' + t + '</del>'
		}
		if (s.href.length > 0 && isSafeRichUrl(s.href, false)) {
			const linkColor = msPrimaryHex(isDark)
			t = '<a href="' + escapeHtml(s.href) + '" style="color:' + linkColor + ';text-decoration:underline;">' + t + '</a>'
		}
		out = out + t
	}
	return out
}

function splitTableRow(row: string): string[] {
	let s = row.trim()
	if (s.startsWith('|')) {
		s = s.substring(1)
	}
	if (s.endsWith('|')) {
		s = s.substring(0, s.length - 1)
	}
	const cells = s.split('|')
	const out: string[] = []
	for (let i = 0; i < cells.length; i++) {
		out.push(cells[i].trim())
	}
	return out
}

export function blocksToNativeHtml(list: MarkdownBlockLike[], isDark: boolean = false): string {
	const parts: string[] = []
	for (let i = 0; i < list.length; i++) {
		const b = list[i]
		if (b.kind == 'heading') {
			const tag = 'h' + (b.level >= 1 && b.level <= 6 ? b.level.toString() : '3')
			const hfs = b.level <= 1 ? '19px' : b.level == 2 ? '17px' : '15px'
			parts.push('<' + tag + ' style="margin:0 0 10px;font-size:' + hfs + ';font-weight:600;line-height:1.4;">' + renderSegsHtml(b.segs, isDark) + '</' + tag + '>')
		} else if (b.kind == 'quote') {
			const qBorder = isDark ? '#2e2e32' : '#ebedf0'
			parts.push('<blockquote style="margin:0 0 10px;padding:4px 0 4px 10px;border-left:3px solid ' + qBorder + ';opacity:0.86;"><p style="margin:0;line-height:1.65;">' + renderSegsHtml(b.segs, isDark) + '</p></blockquote>')
		} else if (b.kind == 'code') {
			parts.push(
				'<pre style="background-color:#111827;color:#f2f2f7;padding:12px;margin:0 0 10px;border-radius:10px;overflow:auto;"><code>' +
					escapeHtml(b.text) +
					'</code></pre>',
			)
		} else if (b.kind == 'image' && b.src.length > 0 && isSafeRichUrl(b.src, true)) {
			parts.push('<img src="' + escapeHtml(b.src) + '" style="max-width:100%;border-radius:8px;margin:0 0 10px;"/>')
		} else if (b.kind == 'table' && b.rows.length > 0) {
			const rowHtml: string[] = []
			const grid = b.tableGrid
			for (let r = 0; r < b.rows.length; r++) {
				const cellTag = r == 0 ? 'th' : 'td'
				let line = ''
				if (grid != null && r < grid.length) {
					const rowSegs = grid[r]
					for (let c = 0; c < rowSegs.length; c++) {
						line = line + '<' + cellTag + '>' + renderSegsHtml(rowSegs[c], isDark) + '</' + cellTag + '>'
					}
				} else {
					const cells = splitTableRow(b.rows[r])
					for (let c = 0; c < cells.length; c++) {
						line = line + '<' + cellTag + '>' + escapeHtml(cells[c]) + '</' + cellTag + '>'
					}
				}
				rowHtml.push('<tr>' + line + '</tr>')
			}
			parts.push('<table style="width:100%;border-collapse:collapse;margin:0 0 10px;">' + rowHtml.join('') + '</table>')
		} else if (b.kind == 'hr') {
			parts.push('<p style="margin:8px 0;opacity:0.45;">────────</p>')
		} else if (b.kind == 'ul' || b.kind == 'ol' || b.kind == 'li' || b.kind == 'task') {
			parts.push('<p style="margin:0 0 6px;line-height:1.65;">' + escapeHtml(b.marker.length > 0 ? b.marker + ' ' : '• ') + renderSegsHtml(b.segs, isDark) + '</p>')
		} else {
			parts.push('<p style="margin:0 0 10px;line-height:1.65;">' + renderSegsHtml(b.segs, isDark) + '</p>')
		}
	}
	return parts.join('')
}
