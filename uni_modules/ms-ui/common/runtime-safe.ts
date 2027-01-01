/** 仅接受对应原始类型，不对外部值执行隐式转换。 */
export function msSafeString(value: unknown, fallback: string = ''): string {
	return typeof value == 'string' ? value : fallback
}

export function msSafeTrim(value: unknown, fallback: string = ''): string {
	return msSafeString(value, fallback).trim()
}

export function msSafeNumber(value: unknown, fallback: number = 0): number {
	if (typeof value == 'number' && Number.isFinite(value)) return value
	return typeof fallback == 'number' && Number.isFinite(fallback) ? fallback : 0
}

export function msSafeBool(value: unknown, fallback: boolean = false): boolean {
	return typeof value == 'boolean' ? value : fallback
}

export function msSafeArray<T>(value: readonly T[] | null | undefined): T[] {
	return Array.isArray(value) ? value : []
}

export function msSafeRecord<T extends object = Record<string, any>>(value: unknown): T | null {
	return value == null || typeof value != 'object' || Array.isArray(value) ? null : value as T
}

export function msSafeIndex(value: unknown, length: number): number {
	if (!Number.isInteger(length) || length <= 0) return -1
	return typeof value == 'number' && Number.isInteger(value) && value >= 0 && value < length ? value : -1
}

export function msSafeArrayEqual<T>(a: readonly T[] | null | undefined, b: readonly T[] | null | undefined): boolean {
	if (a == null || b == null) return a == null && b == null
	if (!Array.isArray(a) || !Array.isArray(b)) return false
	if (Object.is(a, b)) return true
	if (a.length != b.length) return false
	for (let i = 0; i < a.length; i++) {
		if (!Object.is(a[i], b[i])) return false
	}
	return true
}
