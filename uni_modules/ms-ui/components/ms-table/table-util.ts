/**
 * ms-table 纯 TS 布局与数据辅助函数：列拆分、数值/本地化排序、可勾选过滤与汇总行计算。
 */

import { msSafeArray, msSafeRecord } from '../../common/runtime-safe'

export type TableFixedSide = 'left' | 'right' | ''
export type TableAlign = 'left' | 'center' | 'right'

export type TableColMeta = {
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
