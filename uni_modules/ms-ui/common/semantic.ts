/**
 * 语义色别名统一：同时兼容 primary <-> brand、danger <-> error，
 * 让习惯主流组件库命名的开发者无需猜字段名。
 */

export type MsSemanticTone = 'default' | 'primary' | 'success' | 'warning' | 'danger'
export type MsSemanticTheme = 'dark' | 'light' | 'brand' | 'success' | 'warning' | 'error'

export function normalizeMsTone(raw: string, fallback: MsSemanticTone = 'default'): MsSemanticTone {
	const v = raw.trim().toLowerCase()
	if (v == 'primary' || v == 'brand') {
		return 'primary'
	}
	if (v == 'danger' || v == 'error') {
		return 'danger'
	}
	if (v == 'success') {
		return 'success'
	}
	if (v == 'warning' || v == 'warn') {
		return 'warning'
	}
	if (v == 'default' || v == 'info' || v == 'neutral') {
		return 'default'
	}
	return fallback
}

export function normalizeMsTheme(raw: string, fallback: MsSemanticTheme = 'dark'): MsSemanticTheme {
	const v = raw.trim().toLowerCase()
	if (v == 'brand' || v == 'primary') {
		return 'brand'
	}
	if (v == 'error' || v == 'danger') {
		return 'error'
	}
	if (v == 'success') {
		return 'success'
	}
	if (v == 'warning' || v == 'warn') {
		return 'warning'
	}
	if (v == 'light' || v == 'default') {
		return 'light'
	}
	if (v == 'dark') {
		return 'dark'
	}
	return fallback
}
