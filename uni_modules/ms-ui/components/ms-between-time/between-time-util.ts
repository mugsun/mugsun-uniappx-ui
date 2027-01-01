/**
 * ms-between-time 纯 TS 日期时间区间解析、格式化、快捷范围与起止校正工具。
 * 零第三方日期库依赖，兼容多种日期时间输入格式并保证起止顺序不倒挂。
 */

export type MsBetweenTimeMode = 'year' | 'month' | 'date' | 'hour' | 'minute' | 'second'

export type MsBetweenTimePreset = 'today' | 'week' | 'month' | 'quarter' | 'year'

export type MsBetweenTimeShortcutOption = {
	label: string
	days?: number
	range?: string[]
}

export type MsBetweenTimeShortcut = MsBetweenTimePreset | MsBetweenTimeShortcutOption

export type MsDateParts = {
	year: number
	month: number
	day: number
	hour: number
	minute: number
	second: number
}

export type NormalizedRange = {
	start: MsDateParts
	end: MsDateParts
	startText: string
	endText: string
	corrected: boolean
}

export type ResolvedShortcut = {
	key: string
	label: string
	start: MsDateParts
	end: MsDateParts
}

export type DateBounds = {
	min: MsDateParts
	max: MsDateParts
}

import { msSafeArray, msSafeRecord, msSafeTrim } from '../../common/runtime-safe'
import { msT } from '../../common/i18n'

/** 列单位随语言环境自适应（支持传入作用域翻译器 msConfig.t） */
export function getDefaultColumnUnits(t?: (key: string, fallback: string) => string): string[] {
	const tr = t != null ? t : msT
	return [
		tr('pickerUnitYear', '年'),
		tr('pickerUnitMonth', '月'),
		tr('pickerUnitDay', '日'),
		tr('pickerUnitHour', '时'),
		tr('pickerUnitMinute', '分'),
		tr('pickerUnitSecond', '秒'),
	]
}

export const DEFAULT_COLUMN_UNITS: string[] = ['年', '月', '日', '时', '分', '秒']

export function modeDepth(mode: MsBetweenTimeMode): number {
	if (mode == 'year') {
		return 1
	}
	if (mode == 'month') {
		return 2
	}
	if (mode == 'hour') {
		return 4
	}
	if (mode == 'minute') {
		return 5
	}
	if (mode == 'second') {
		return 6
	}
	return 3
}

export function pad2(num: number): string {
	const safe = Math.floor(num)
	return safe < 10 && safe >= 0 ? '0' + safe.toString() : safe.toString()
}

export function daysInMonth(year: number, month: number): number {
	const m = month < 1 ? 1 : month > 12 ? 12 : month
	if (m == 2) {
		const isLeap = (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
		return isLeap ? 29 : 28
	}
	if (m == 4 || m == 6 || m == 9 || m == 11) {
		return 30
	}
	return 31
}

export function cloneParts(parts: MsDateParts): MsDateParts {
	return {
		year: parts.year,
		month: parts.month,
		day: parts.day,
		hour: parts.hour,
		minute: parts.minute,
		second: parts.second,
	} as MsDateParts
}

export function dateToParts(date: Date): MsDateParts {
	return {
		year: date.getFullYear(),
		month: date.getMonth() + 1,
		day: date.getDate(),
		hour: date.getHours(),
		minute: date.getMinutes(),
		second: date.getSeconds(),
	} as MsDateParts
}

export function clampPartsDay(parts: MsDateParts): MsDateParts {
	const month = parts.month < 1 ? 1 : parts.month > 12 ? 12 : parts.month
	const maxDay = daysInMonth(parts.year, month)
	const day = parts.day < 1 ? 1 : parts.day > maxDay ? maxDay : parts.day
	const hour = parts.hour < 0 ? 0 : parts.hour > 23 ? 23 : parts.hour
	const minute = parts.minute < 0 ? 0 : parts.minute > 59 ? 59 : parts.minute
	const second = parts.second < 0 ? 0 : parts.second > 59 ? 59 : parts.second
	return {
		year: parts.year,
		month,
		day,
		hour,
		minute,
		second,
	} as MsDateParts
}

export function partsToTimestamp(parts: MsDateParts): number {
	const safe = clampPartsDay(parts)
	return Date.UTC(safe.year, safe.month - 1, safe.day, safe.hour, safe.minute, safe.second)
}

export function comparePartsByMode(a: MsDateParts, b: MsDateParts, mode: MsBetweenTimeMode): number {
	const depth = modeDepth(mode)
	const ca = clampPartsDay(a)
	const cb = clampPartsDay(b)
	if (ca.year != cb.year) {
		return ca.year - cb.year
	}
	if (depth >= 2 && ca.month != cb.month) {
		return ca.month - cb.month
	}
	if (depth >= 3 && ca.day != cb.day) {
		return ca.day - cb.day
	}
	if (depth >= 4 && ca.hour != cb.hour) {
		return ca.hour - cb.hour
	}
	if (depth >= 5 && ca.minute != cb.minute) {
		return ca.minute - cb.minute
	}
	if (depth >= 6 && ca.second != cb.second) {
		return ca.second - cb.second
	}
	return 0
}

function extractNumberTokens(raw: string): number[] {
	const tokens: number[] = []
	let buf = ''
	for (let i = 0; i < raw.length; i++) {
		const code = raw.charCodeAt(i)
		if (code >= 48 && code <= 57) {
			buf = buf + raw.substring(i, i + 1)
		} else if (buf.length > 0) {
			const val = parseInt(buf, 10)
			if (!isNaN(val)) {
				tokens.push(val)
			}
			buf = ''
		}
	}
	if (buf.length > 0) {
		const val = parseInt(buf, 10)
		if (!isNaN(val)) {
			tokens.push(val)
		}
	}
	return tokens
}

/**
 * 宽松解析日期时间串：兼容 YYYY / YYYY-MM / YYYY-MM-DD / YYYY/MM/DD / YYYY-MM-DD HH:mm:ss 及空串。
 * 缺失的高精度位按 fillEnd 自动补齐（下界 00:00:00，上界 23:59:59），永不抛异常。
 */
export function parseDateTime(raw: string, fillEnd: boolean, fallback: MsDateParts): MsDateParts {
	const trimmed = msSafeTrim(raw)
	if (trimmed.length == 0) {
		return cloneParts(fallback)
	}
	const nums = extractNumberTokens(trimmed)
	if (nums.length == 0) {
		return cloneParts(fallback)
	}
	const year = nums[0]
	if (year < 1900 || year > 2200) {
		return cloneParts(fallback)
	}
	const month = nums.length >= 2 ? nums[1] : fillEnd ? 12 : 1
	const safeMonth = month < 1 ? 1 : month > 12 ? 12 : month
	const maxDay = daysInMonth(year, safeMonth)
	const day = nums.length >= 3 ? nums[2] : fillEnd ? maxDay : 1
	const safeDay = day < 1 ? 1 : day > maxDay ? maxDay : day
	const hour = nums.length >= 4 ? nums[3] : fillEnd ? 23 : 0
	const minute = nums.length >= 5 ? nums[4] : fillEnd ? 59 : 0
	const second = nums.length >= 6 ? nums[5] : fillEnd ? 59 : 0
	return clampPartsDay({
		year,
		month: safeMonth,
		day: safeDay,
		hour,
		minute,
		second,
	} as MsDateParts)
}

export function resolveBounds(startStr: string, endStr: string, now?: Date): DateBounds {
	const base = now != null ? now : new Date()
	const defaultMax: MsDateParts = {
		year: base.getFullYear(),
		month: base.getMonth() + 1,
		day: base.getDate(),
		hour: 23,
		minute: 59,
		second: 59,
	} as MsDateParts
	const prevYear = base.getFullYear() - 1
	const prevMonth = base.getMonth() + 1
	const prevMaxDay = daysInMonth(prevYear, prevMonth)
	const prevDay = base.getDate() > prevMaxDay ? prevMaxDay : base.getDate()
	const defaultMin: MsDateParts = {
		year: prevYear,
		month: prevMonth,
		day: prevDay,
		hour: 0,
		minute: 0,
		second: 0,
	} as MsDateParts

	let min = parseDateTime(startStr, false, defaultMin)
	let max = parseDateTime(endStr, true, defaultMax)
	if (partsToTimestamp(min) > partsToTimestamp(max)) {
		const tmp = min
		min = max
		max = tmp
	}
	return { min, max } as DateBounds
}

export function clampParts(parts: MsDateParts, min: MsDateParts, max: MsDateParts): MsDateParts {
	const safe = clampPartsDay(parts)
	const ts = partsToTimestamp(safe)
	const minTs = partsToTimestamp(min)
	const maxTs = partsToTimestamp(max)
	if (ts < minTs) {
		return cloneParts(min)
	}
	if (ts > maxTs) {
		return cloneParts(max)
	}
	return safe
}

export function defaultFormatForMode(mode: MsBetweenTimeMode): string {
	if (mode == 'year') {
		return 'YYYY'
	}
	if (mode == 'month') {
		return 'YYYY-MM'
	}
	if (mode == 'hour') {
		return 'YYYY-MM-DD HH'
	}
	if (mode == 'minute') {
		return 'YYYY-MM-DD HH:mm'
	}
	if (mode == 'second') {
		return 'YYYY-MM-DD HH:mm:ss'
	}
	return 'YYYY-MM-DD'
}

export function formatDateTime(parts: MsDateParts, mode: MsBetweenTimeMode, format: string): string {
	const safe = clampPartsDay(parts)
	const tpl = msSafeTrim(format) || defaultFormatForMode(mode)
	let out = tpl
	out = out.split('YYYY').join(safe.year.toString())
	out = out.split('MM').join(pad2(safe.month))
	out = out.split('DD').join(pad2(safe.day))
	out = out.split('HH').join(pad2(safe.hour))
	out = out.split('mm').join(pad2(safe.minute))
	out = out.split('ss').join(pad2(safe.second))
	return out
}

export function normalizeRange(
	draftStart: MsDateParts,
	draftEnd: MsDateParts,
	min: MsDateParts,
	max: MsDateParts,
	mode: MsBetweenTimeMode,
	format: string,
): NormalizedRange {
	let s = clampParts(draftStart, min, max)
	let e = clampParts(draftEnd, min, max)
	let corrected = false
	if (comparePartsByMode(s, e, mode) > 0) {
		const tmp = s
		s = e
		e = tmp
		corrected = true
	}
	return {
		start: s,
		end: e,
		startText: formatDateTime(s, mode, format),
		endText: formatDateTime(e, mode, format),
		corrected,
	} as NormalizedRange
}

function buildPresetRange(
	preset: MsBetweenTimePreset,
	now: Date,
	t?: (key: string, fallback: string) => string,
): { label: string; start: MsDateParts; end: MsDateParts } {
	const tr = t != null ? t : msT
	const y = now.getFullYear()
	const m = now.getMonth() + 1
	const d = now.getDate()
	const todayEnd: MsDateParts = { year: y, month: m, day: d, hour: 23, minute: 59, second: 59 } as MsDateParts

	if (preset == 'today') {
		return {
			label: tr('today', '今日'),
			start: { year: y, month: m, day: d, hour: 0, minute: 0, second: 0 } as MsDateParts,
			end: todayEnd,
		}
	}
	if (preset == 'week') {
		const weekday = now.getDay()
		const diffToMon = weekday == 0 ? 6 : weekday - 1
		const monday = new Date(y, m - 1, d - diffToMon)
		return {
			label: tr('thisWeek', '本周'),
			start: {
				year: monday.getFullYear(),
				month: monday.getMonth() + 1,
				day: monday.getDate(),
				hour: 0,
				minute: 0,
				second: 0,
			} as MsDateParts,
			end: todayEnd,
		}
	}
	if (preset == 'month') {
		return {
			label: tr('thisMonth', '本月'),
			start: { year: y, month: m, day: 1, hour: 0, minute: 0, second: 0 } as MsDateParts,
			end: todayEnd,
		}
	}
	if (preset == 'quarter') {
		const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1
		return {
			label: tr('thisQuarter', '本季'),
			start: { year: y, month: qStartMonth, day: 1, hour: 0, minute: 0, second: 0 } as MsDateParts,
			end: todayEnd,
		}
	}
	return {
		label: tr('thisYear', '今年'),
		start: { year: y, month: 1, day: 1, hour: 0, minute: 0, second: 0 } as MsDateParts,
		end: todayEnd,
	}
}

export function resolveShortcuts(
	shortcuts: MsBetweenTimeShortcut[],
	min: MsDateParts,
	max: MsDateParts,
	now?: Date,
	t?: (key: string, fallback: string) => string,
): ResolvedShortcut[] {
	const base = now != null ? now : new Date()
	const out: ResolvedShortcut[] = []
	const todayEnd: MsDateParts = {
		year: base.getFullYear(),
		month: base.getMonth() + 1,
		day: base.getDate(),
		hour: 23,
		minute: 59,
		second: 59,
	} as MsDateParts

	const items = msSafeArray(shortcuts)
	for (let i = 0; i < items.length; i++) {
		const item = items[i]
		if (typeof item == 'string') {
			const preset = item as MsBetweenTimePreset
			const built = buildPresetRange(preset, base, t)
			let s = clampParts(built.start, min, max)
			let e = clampParts(built.end, min, max)
			if (partsToTimestamp(s) > partsToTimestamp(e)) {
				const tmp = s
				s = e
				e = tmp
			}
			out.push({
				key: 'preset-' + preset + '-' + i.toString(),
				label: built.label,
				start: s,
				end: e,
			} as ResolvedShortcut)
		} else {
			const opt = msSafeRecord<MsBetweenTimeShortcutOption>(item)
			if (opt == null) continue
			const label = msSafeTrim(opt.label)
			if (label.length == 0) {
				continue
			}
			let rawStart: MsDateParts = cloneParts(min)
			let rawEnd: MsDateParts = cloneParts(todayEnd)
			if (opt.range != null && opt.range.length >= 2) {
				rawStart = parseDateTime(opt.range[0], false, min)
				rawEnd = parseDateTime(opt.range[1], true, max)
			} else if (opt.days != null && opt.days > 0) {
				const offset = Math.floor(opt.days) - 1
				const fromDate = new Date(base.getFullYear(), base.getMonth(), base.getDate() - (offset > 0 ? offset : 0))
				rawStart = {
					year: fromDate.getFullYear(),
					month: fromDate.getMonth() + 1,
					day: fromDate.getDate(),
					hour: 0,
					minute: 0,
					second: 0,
				} as MsDateParts
				rawEnd = cloneParts(todayEnd)
			}
			let s = clampParts(rawStart, min, max)
			let e = clampParts(rawEnd, min, max)
			if (partsToTimestamp(s) > partsToTimestamp(e)) {
				const tmp = s
				s = e
				e = tmp
			}
			out.push({
				key: 'custom-' + i.toString() + '-' + label,
				label,
				start: s,
				end: e,
			} as ResolvedShortcut)
		}
	}
	return out
}
