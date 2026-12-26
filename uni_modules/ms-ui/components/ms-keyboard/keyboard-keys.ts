import { msT } from '../../common/i18n'

/**
 * 键盘键表：纯数据，无样式。特殊键用约定字面量：del / confirm / shift / 123 / abc / space / province / letter
 */

export type KeyRow = string[]

export function numberRows(digit: boolean, extraKey: string = ''): KeyRow[] {
	if (digit) {
		const extra = extraKey.length > 0 ? extraKey : '.'
		return [
			['1', '2', '3'] as string[],
			['4', '5', '6'] as string[],
			['7', '8', '9'] as string[],
			['00', '0', extra] as string[],
		] as KeyRow[]
	}
	return [
		['1', '2', '3'] as string[],
		['4', '5', '6'] as string[],
		['7', '8', '9'] as string[],
		extraKey.length > 0 ? ([extraKey, '0'] as string[]) : (['0'] as string[]),
	] as KeyRow[]
}

export function idcardRows(): KeyRow[] {
	return [
		['1', '2', '3'] as string[],
		['4', '5', '6'] as string[],
		['7', '8', '9'] as string[],
		['X', '0', 'del'] as string[],
	] as KeyRow[]
}

export function passwordAbcRows(): KeyRow[] {
	return [
		['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'] as string[],
		['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'] as string[],
		['shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'del'] as string[],
		['123', 'space', 'confirm'] as string[],
	] as KeyRow[]
}

export function passwordNumRows(): KeyRow[] {
	return [
		['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as string[],
		['_', '-', '/', ':', ';', '(', ')', '[', ']', '@'] as string[],
		['#', '$', '%', '&', '*', '+', '=', '<', '>', 'del'] as string[],
		['abc', '!', '?', '.', ',', '"', "'", '\\', '~', 'confirm'] as string[],
	] as KeyRow[]
}

/** 车牌省份页：31 个常用内地省份在前，港澳台警使学教在末行 */
export function carProvinceRows(): KeyRow[] {
	return [
		['京', '沪', '津', '渝', '冀', '晋', '蒙', '辽', '吉', '黑'] as string[],
		['苏', '浙', '皖', '闽', '赣', '鲁', '豫', '鄂', '湘', '粤'] as string[],
		['桂', '琼', '川', '贵', '云', '藏', '陕', '甘', '青', '宁'] as string[],
		['新', '港', '澳', '台', '警', '使', '学', '挂'] as string[],
		['letter', 'del', 'confirm'] as string[],
	] as KeyRow[]
}

export function carLetterRows(): KeyRow[] {
	return [
		['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as string[],
		['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K'] as string[],
		['L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V'] as string[],
		['province', 'W', 'X', 'Y', 'Z', 'del', 'confirm'] as string[],
	] as KeyRow[]
}

/** 展示文案：特殊键 → 国际化标签 */
export function keyLabel(key: string, t?: (k: string, fb: string) => string): string {
	const tr = t != null ? t : msT
	if (key == 'del') return tr('delete', '删除')
	if (key == 'confirm') return tr('confirmShort', '确认')
	if (key == 'shift') return '⇧'
	if (key == 'space') return tr('kbSpace', '空格')
	if (key == '123') return '123'
	if (key == 'abc') return 'ABC'
	if (key == 'province') return tr('kbProvince', '省份')
	if (key == 'letter') return 'ABC'
	if (key == '\\') {
		// uni-app x Web 端 <text> 会把单个反斜杠按转义前缀吞掉，展示时双写以渲染单个 \（实际输入仍为 ASCII \）
		// #ifdef WEB
		return '\\\\'
		// #endif
		// #ifndef WEB
		return '\\'
		// #endif
	}
	return key
}

export function isActionKey(key: string): boolean {
	return (
		key == 'del' ||
		key == 'confirm' ||
		key == 'shift' ||
		key == '123' ||
		key == 'abc' ||
		key == 'space' ||
		key == 'province' ||
		key == 'letter'
	)
}
