/**
 * 周条日期纯函数。日期比较统一走 dateKey（y*10000+m*100+d）整数比较，避开日期对象比对。
 */

import { msSafeTrim } from '../../common/runtime-safe'
import { msT } from '../../common/i18n'

function pad2(value: number): string {
	return value < 10 ? '0' + value.toString() : value.toString()
}

/** 严格校验 `YYYY-MM-DD` / `YYYY-M-D`（拒空串与 2026-02-31 类溢出日期），非法返回 null */
export function parseStrictDate(input: string): Date | null {
	const raw = msSafeTrim(input)
	if (raw.length == 0) {
		return null
	}
	const head = raw.split(' ')[0]
	const parts = head.split('-')
	if (parts.length != 3) {
		return null
	}
	const year = parseInt(parts[0], 10)
	const month = parseInt(parts[1], 10)
	const day = parseInt(parts[2], 10)
	if (isNaN(year) || isNaN(month) || isNaN(day) || month < 1 || month > 12 || day < 1 || day > 31) {
		return null
	}
	const dt = new Date(year, month - 1, day)
	if (dt.getFullYear() != year || dt.getMonth() != month - 1 || dt.getDate() != day) {
		return null
	}
	return dt
}

/** `YYYY-MM-DD` / `YYYY-M-D`；非法回落今天 */
export function parseDate(input: string): Date {
	return parseStrictDate(input) ?? new Date()
}

export function formatDate(date: Date): string {
	return date.getFullYear().toString() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate())
}

export function dateKey(date: Date): number {
	return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
}

export function addDays(date: Date, days: number): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

/**
 * 本周起始日。`firstDay` 0=周一 … 6=周日。
 */
export function startOfWeek(date: Date, firstDay: number): Date {
	// JS getDay(): 0=周日；先换成 0=周一 的索引
	const mondayIndex = (date.getDay() + 6) % 7
	let offset = mondayIndex - firstDay
	if (offset < 0) {
		offset = offset + 7
	}
	return addDays(date, -offset)
}

/** 周名按起始日重排，返回 7 项（支持透传 msConfig.t 响应局部语言环境） */
export function weekNames(firstDay: number, translator?: (key: string, fallback: string) => string): string[] {
	const tr = translator != null ? translator : msT
	const base: string[] = [
		tr('weekMon', '一'),
		tr('weekTue', '二'),
		tr('weekWed', '三'),
		tr('weekThu', '四'),
		tr('weekFri', '五'),
		tr('weekSat', '六'),
		tr('weekSun', '日'),
	]
	const result: string[] = []
	for (let i = 0; i < 7; i++) {
		result.push(base[(i + firstDay) % 7])
	}
	return result
}
