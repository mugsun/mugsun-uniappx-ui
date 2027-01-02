/**
 * ms-table 纯 TS 布局与数据辅助函数：列拆分、数值/本地化排序、可勾选过滤与汇总行计算。
 */

import { msSafeArray, msSafeRecord } from '../../common/runtime-safe'

export type TableFixedSide = 'left' | 'right' | ''
export type TableAlign = 'left' | 'center' | 'right'

export type TableRowHeight = number | ((row: Record<string, any>, index: number) => number)
export type TableLoadMoreStatus = 'none' | 'more' | 'loading' | 'finished' | 'error'

export type TableColMeta = {
	wrap?: boolean
	maxLines?: number
	key: string
	title: string
	width: number
	sortable: boolean
	fixed: TableFixedSide
	align: TableAlign
	index: number
	raw: Record<string, any>
}

export type TableColGroups = {
	left: TableColMeta[]
	center: TableColMeta[]
	right: TableColMeta[]
	hasFixed: boolean
}

export type TableSelectionState = {
	allSelected: boolean
	indeterminate: boolean
	checkableKeys: string[]
}

export function readTableString(row: Record<string, any>, key: string): string {
	const value = msSafeRecord(row)?.[key]
	return value == null ? '' : ('' + value)
}

const fallbackRowKeys = new WeakMap<Record<string, any>, string>()
let nextRowId = 0

export function resolveRowKey(row: Record<string, any>, rowKey: string): string {
	if (msSafeRecord(row) == null) return ''
	const key = rowKey.length > 0 ? readTableString(row, rowKey) : ''
	if (key.length > 0) return key
	const cached = fallbackRowKeys.get(row)
	if (cached != null) return cached
	nextRowId = nextRowId + 1
	const generated = '__ms_row_' + nextRowId.toString()
	fallbackRowKeys.set(row, generated)
	return generated
}

export function readTableBool(row: Record<string, any>, key: string, fallback: boolean): boolean {
	const value = msSafeRecord(row)?.[key]
	if (value == null) {
		return fallback
	}
	return value as boolean
}

export function readTableWidth(col: Record<string, any>, minWidth: number): number {
	const value = col['width']
	if (value == null) {
		return minWidth
	}
	const n = value as number
	return n > 0 ? n : minWidth
}

export function readTableFixed(col: Record<string, any>): TableFixedSide {
	const raw = col['fixed']
	if (raw == 'left') {
		return 'left'
	}
	if (raw == 'right') {
		return 'right'
	}
	return ''
}

export function readTableAlign(col: Record<string, any>): TableAlign {
	const raw = col['align']
	if (raw == 'center') {
		return 'center'
	}
	if (raw == 'right') {
		return 'right'
	}
	return 'left'
}

export function isRowCheckable(row: Record<string, any>): boolean {
	return readTableBool(row, 'checkable', true)
}

export function buildColMetas(columns: Record<string, any>[], minWidth: number): TableColMeta[] {
	const list: TableColMeta[] = [] as TableColMeta[]
	const source = msSafeArray(columns)
	for (let i = 0; i < source.length; i++) {
		const col = msSafeRecord(source[i])
		if (col == null) continue
		list.push({
			key: readTableString(col, 'key'),
			title: readTableString(col, 'title'),
			width: readTableWidth(col, minWidth),
			sortable: readTableBool(col, 'sortable', false),
			wrap: col['wrap'] == null ? undefined : col['wrap'] == true,
			maxLines: Number.isInteger(col['maxLines']) && col['maxLines'] > 0 ? col['maxLines'] : 0,
			fixed: readTableFixed(col),
			align: readTableAlign(col),
			index: i,
			raw: col,
		} as TableColMeta)
	}
	return list
}

export function splitColGroups(cols: TableColMeta[]): TableColGroups {
	const left: TableColMeta[] = [] as TableColMeta[]
	const center: TableColMeta[] = [] as TableColMeta[]
	const right: TableColMeta[] = [] as TableColMeta[]
	for (let i = 0; i < cols.length; i++) {
		const col = cols[i]
		if (col.fixed == 'left') {
			left.push(col)
		} else if (col.fixed == 'right') {
			right.push(col)
		} else {
			center.push(col)
		}
	}
	return {
		left: left,
		center: center,
		right: right,
		hasFixed: left.length > 0 || right.length > 0,
	} as TableColGroups
}

/**
 * 解析常见数值文本（支持正负号、千分位逗号、货币符号 ¥/￥/$/€/£、可选末尾 %）。
 */
export function parseTableNumber(raw: string, allowPercent: boolean = true): number | null {
	let s = raw.trim()
	if (s.length == 0) {
		return null
	}
	if (s.endsWith('%')) {
		if (!allowPercent) {
			return null
		}
		s = s.substring(0, s.length - 1).trim()
	}
	let sign = 1
	if (s.startsWith('+') || s.startsWith('-')) {
		if (s.startsWith('-')) {
			sign = -1
		}
		s = s.substring(1).trim()
	}
	if (s.length > 0) {
		const c0 = s.charAt(0)
		if (c0 == '¥' || c0 == '￥' || c0 == '$' || c0 == '€' || c0 == '£') {
			s = s.substring(1).trim()
		}
	}
	if (s.startsWith('+') || s.startsWith('-')) {
		if (s.startsWith('-')) {
			sign = sign * -1
		}
		s = s.substring(1).trim()
	}
	if (s.length == 0) {
		return null
	}
	const cleaned = s.split(',').join('')
	let dot = false
	let digits = 0
	for (let i = 0; i < cleaned.length; i++) {
		const ch = cleaned.charAt(i)
		if (ch == '.') {
			if (dot) {
				return null
			}
			dot = true
		} else if (ch >= '0' && ch <= '9') {
			digits = digits + 1
		} else {
			return null
		}
	}
	if (digits == 0) {
		return null
	}
	const n = parseFloat(cleaned)
	if (isNaN(n)) {
		return null
	}
	return sign * n
}

export function isStrictNumber(raw: string): boolean {
	return parseTableNumber(raw, true) != null
}

let zhCollatorReady = false
let cachedZhCollator: Intl.Collator | null = null

function getZhCollator(): Intl.Collator | null {
	if (zhCollatorReady) {
		return cachedZhCollator
	}
	zhCollatorReady = true
	try {
		if (typeof Intl != 'undefined' && typeof Intl.Collator == 'function') {
			cachedZhCollator = new Intl.Collator('zh-CN')
		}
	} catch (_) {
		cachedZhCollator = null
	}
	return cachedZhCollator
}

function compareZhStrings(a: string, b: string): number {
	const col = getZhCollator()
	if (col != null) {
		return col.compare(a, b)
	}
	try {
		return a.localeCompare(b, 'zh-CN')
	} catch (_) {
		if (a < b) {
			return -1
		}
		if (a > b) {
			return 1
		}
		return 0
	}
}

export function compareTableValues(a: string, b: string): number {
	const na = parseTableNumber(a, true)
	const nb = parseTableNumber(b, true)
	if (na != null && nb != null) {
		if (na < nb) {
			return -1
		}
		if (na > nb) {
			return 1
		}
		return 0
	}
	return compareZhStrings(a, b)
}

type DecoratedTableRow = {
	row: Record<string, any>
	str: string
	num: number | null
}

export function sortTableRows(
	data: Record<string, any>[],
	sortKey: string,
	sortOrder: string,
	sortMethod?: ((a: Record<string, any>, b: Record<string, any>) => number) | null,
): Record<string, any>[] {
	if (sortKey.length == 0 || sortOrder == 'none' || data.length <= 1) {
		return data
	}
	const dir = sortOrder == 'desc' ? -1 : 1
	if (sortMethod != null) {
		const copy: Record<string, any>[] = data.slice()
		copy.sort((a: Record<string, any>, b: Record<string, any>): number => {
			return dir * sortMethod(a, b)
		})
		return copy
	}
	// Schwartzian transform：O(N) 预解析数值 + 缓存 Collator，消除排序比较器内 O(N log N) 重复解析与 ICU 初始化
	const n = data.length
	const decorated: DecoratedTableRow[] = new Array(n)
	for (let i = 0; i < n; i++) {
		const row = data[i]
		const str = readTableString(row, sortKey)
		decorated[i] = {
			row: row,
			str: str,
			num: parseTableNumber(str, true),
		}
	}
	const col = getZhCollator()
	decorated.sort((a: DecoratedTableRow, b: DecoratedTableRow): number => {
		let cmp = 0
		if (a.num != null && b.num != null) {
			cmp = a.num < b.num ? -1 : a.num > b.num ? 1 : 0
		} else if (col != null) {
			cmp = col.compare(a.str, b.str)
		} else {
			cmp = compareZhStrings(a.str, b.str)
		}
		return dir * cmp
	})
	const out: Record<string, any>[] = new Array(n)
	for (let i = 0; i < n; i++) {
		out[i] = decorated[i].row
	}
	return out
}

export function filterCheckableKeys(data: Record<string, any>[], rowKey: string): string[] {
	const keys: string[] = [] as string[]
	for (let i = 0; i < data.length; i++) {
		const row = data[i]
		if (isRowCheckable(row)) {
			keys.push(resolveRowKey(row, rowKey))
		}
	}
	return keys
}

export function computeSelectionState(
	data: Record<string, any>[],
	rowKey: string,
	selectedKeys: string[],
): TableSelectionState {
	const checkableKeys = filterCheckableKeys(data, rowKey)
	if (checkableKeys.length == 0) {
		return {
			allSelected: false,
			indeterminate: false,
			checkableKeys: checkableKeys,
		} as TableSelectionState
	}
	const selectedSet = new Set<string>(selectedKeys)
	let hit = 0
	for (let i = 0; i < checkableKeys.length; i++) {
		if (selectedSet.has(checkableKeys[i])) {
			hit = hit + 1
		}
	}
	return {
		allSelected: hit == checkableKeys.length,
		indeterminate: hit > 0 && hit < checkableKeys.length,
		checkableKeys: checkableKeys,
	} as TableSelectionState
}

/**
 * 全选 / 取消全选仅操作可勾选行，保留宿主预选的不可勾选行状态不被误改。
 */
export function toggleAllCheckable(
	data: Record<string, any>[],
	rowKey: string,
	selectedKeys: string[],
): string[] {
	const state = computeSelectionState(data, rowKey, selectedKeys)
	if (state.checkableKeys.length == 0) {
		return selectedKeys.slice()
	}
	const checkableSet = new Set<string>(state.checkableKeys)
	const next: string[] = [] as string[]
	if (state.allSelected) {
		for (let i = 0; i < selectedKeys.length; i++) {
			const k = selectedKeys[i]
			if (!checkableSet.has(k)) {
				next.push(k)
			}
		}
		return next
	}
	const seen = new Set<string>()
	for (let i = 0; i < selectedKeys.length; i++) {
		const k = selectedKeys[i]
		if (!seen.has(k)) {
			seen.add(k)
			next.push(k)
		}
	}
	for (let i = 0; i < state.checkableKeys.length; i++) {
		const k = state.checkableKeys[i]
		if (!seen.has(k)) {
			seen.add(k)
			next.push(k)
		}
	}
	return next
}

function formatSummaryNumber(sum: number): string {
	const rounded = Math.round(sum * 1000000) / 1000000
	return rounded.toString()
}

export function buildSummaryMap(
	cols: TableColMeta[],
	data: Record<string, any>[],
	summaryRow: Record<string, any> | null,
	summaryText: string,
): Record<string, string> {
	const map: Record<string, string> = {}
	if (summaryRow != null) {
		for (let i = 0; i < cols.length; i++) {
			const k = cols[i].key
			map[k] = readTableString(summaryRow, k)
		}
		return map
	}
	// 汇总标题放在首个可见列（优先左冻结首列，其次第 0 列）
	let labelColKey = cols.length > 0 ? cols[0].key : ''
	for (let i = 0; i < cols.length; i++) {
		if (cols[i].fixed == 'left') {
			labelColKey = cols[i].key
			break
		}
	}
	for (let i = 0; i < cols.length; i++) {
		const col = cols[i]
		if (col.key == labelColKey) {
			map[col.key] = summaryText
			continue
		}
		let sum = 0
		let numCount = 0
		let allNumeric = data.length > 0
		for (let r = 0; r < data.length; r++) {
			const raw = readTableString(data[r], col.key)
			if (raw.length == 0) {
				continue
			}
			const parsed = parseTableNumber(raw, false)
			if (parsed != null) {
				sum = sum + parsed
				numCount = numCount + 1
			} else {
				allNumeric = false
				break
			}
		}
		map[col.key] = allNumeric && numCount > 0 ? formatSummaryNumber(sum) : ''
	}
	return map
}


export function shouldEmitLoadMore(status: string): boolean {
	return status == 'none' || status == 'more'
}

export function resolveBaseRowHeight(
	rowHeightProp: TableRowHeight,
	row: Record<string, any>,
	index: number,
	fallback: number = 44,
): number {
	const safe = Number.isFinite(fallback) ? Math.max(32, fallback) : 44
	try {
		const height = typeof rowHeightProp == 'function' ? rowHeightProp(row, index) : rowHeightProp
		return Number.isFinite(height) ? Math.max(32, height) : safe
	} catch {
		return safe
	}
}

// 单元格左右各 12px，正文 14px。只为尚未测量的行估算，不调用用户的 formatter。
export const TABLE_WRAP_PAD_Y = 16

export function estimateAutoRowHeight(row: Record<string, any>, cols: TableColMeta[], baseH: number): number {
	let height = baseH
	for (const col of cols) {
		if (col.wrap == false) continue
		const width = Math.max(14, col.width - 24)
		const limit = col.maxLines != null && col.maxLines > 0 ? col.maxLines : Infinity
		let lines = 1
		let used = 0
		for (const ch of readTableString(row, col.key)) {
			if (lines >= limit) break
			if (ch == '\r') continue
			const advance = ch.charCodeAt(0) < 128 ? 7 : 14
			if (ch == '\n' || used + advance > width) {
				lines++
				used = 0
			}
			if (ch != '\n') used += advance
		}
		height = Math.max(height, lines * 20 + TABLE_WRAP_PAD_Y)
	}
	return height
}

export type TableRowMetrics = { heights: number[]; offsets: number[]; totalHeight: number }

export function computeRowMetrics(
	rows: Record<string, any>[],
	rowHeightProp: TableRowHeight,
	cols: TableColMeta[],
	autoRowHeight: boolean,
	measuredMap: Map<string, number>,
	rowKeyFn: (row: Record<string, any>, index: number) => string,
): TableRowMetrics {
	const heights: number[] = []
	const offsets: number[] = [0]
	const dynamic = typeof rowHeightProp != 'function' && (autoRowHeight || cols.some(col => col.wrap == true))
	const wrapping = autoRowHeight ? cols : cols.filter(col => col.wrap == true)
	let totalHeight = 0
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i]
		const base = resolveBaseRowHeight(rowHeightProp, row, i)
		let height = base
		if (dynamic) {
			const measured = measuredMap.get(rowKeyFn(row, i))
			height = measured != null && Number.isFinite(measured) && measured > 0
				? Math.max(base, measured)
				: estimateAutoRowHeight(row, wrapping, base)
		}
		heights.push(height)
		totalHeight += height
		offsets.push(totalHeight)
	}
	return { heights, offsets, totalHeight }
}

// 二分定位与 [top, bottom) 相交的首尾行，end 是不包含的右边界。
export function findVirtualWindow(
	offsets: number[], totalHeight: number, scrollTop: number, viewHeight: number, overscan: number,
): { start: number; end: number; topPad: number; bottomPad: number } {
	const count = offsets.length - 1
	if (count <= 0) return { start: 0, end: 0, topPad: 0, bottomPad: 0 }
	const total = Number.isFinite(totalHeight) ? Math.max(0, totalHeight) : offsets[count]
	const view = Number.isFinite(viewHeight) ? Math.max(0, viewHeight) : 0
	const top = Number.isFinite(scrollTop) ? Math.min(Math.max(0, total - view), Math.max(0, scrollTop)) : 0
	const extra = Number.isFinite(overscan) ? Math.max(0, Math.floor(overscan)) : 0
	let lo = 0
	let hi = count
	while (lo < hi) {
		const mid = Math.floor((lo + hi) / 2)
		if (offsets[mid + 1] <= top) lo = mid + 1
		else hi = mid
	}
	const first = Math.min(count - 1, lo)
	const start = Math.max(0, first - extra)
	lo = first + 1
	hi = count
	while (lo < hi) {
		const mid = Math.floor((lo + hi) / 2)
		if (offsets[mid] < top + view) lo = mid + 1
		else hi = mid
	}
	const end = Math.min(count, lo + extra)
	return { start, end, topPad: offsets[start], bottomPad: Math.max(0, total - offsets[end]) }
}

// 每个窗格按行返回内容节点。缺失节点时整批放弃，避免把下一行的测量值串到上一行。
export function reconcileRowHeights(
	keys: string[], counts: number[], rects: { height: number }[][],
	baseH: number, previous: Map<string, number>, paneWrapPads?: number[][],
): Map<string, number> {
	if (rects == null || rects.length != counts.length || counts.length == 0) return previous
	for (let p = 0; p < counts.length; p++) {
		if (rects[p] == null || rects[p].length != keys.length * counts[p]) return previous
		if (paneWrapPads != null && paneWrapPads[p]?.length != counts[p]) return previous
	}
	// 隐藏容器的零高节点没有布局信息。先按 key 聚合，再与缓存比较，避免重复键反复改写。
	const batch = new Map<string, number>()
	for (let i = 0; i < keys.length; i++) {
		let maxCellH = 0
		for (let p = 0; p < counts.length; p++) {
			for (let j = 0; j < counts[p]; j++) {
				const rect = rects[p][i * counts[p] + j]
				if (rect == null || !Number.isFinite(rect.height)) return previous
				if (rect.height <= 0) continue
				const padY = paneWrapPads == null ? TABLE_WRAP_PAD_Y : paneWrapPads[p][j]
				maxCellH = Math.max(maxCellH, rect.height + padY)
			}
		}
		if (maxCellH <= 0) continue
		const key = keys[i]
		batch.set(key, Math.max(batch.get(key) ?? baseH, Math.ceil(maxCellH)))
	}
	let next = previous
	batch.forEach((height, key) => {
		if (previous.get(key) == height) return
		if (next == previous) next = new Map(previous)
		next.set(key, height)
	})
	return next
}
