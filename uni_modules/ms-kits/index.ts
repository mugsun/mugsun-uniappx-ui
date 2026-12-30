/**
 * ms-kits：ms-ui 可选增强套件（高频业务合规与深度原生 API 能力，独立于核心 ms-ui，按需引入零核心包体/权限污染）。
 */

import { msT } from '../ms-ui/common/i18n'

export const MS_KITS_VERSION = '1.1.1'

export type PermissionGuideEntry = {
	title: string
	desc: string
}

type PermissionGuideKeyPair = {
	titleKey: string
	descKey: string
}

const PERMISSION_GUIDE_KEYS: Record<string, PermissionGuideKeyPair> = {
	'android.permission.CAMERA': { titleKey: 'permCameraTitle', descKey: 'permCameraDesc' },
	'android.permission.READ_MEDIA_IMAGES': { titleKey: 'permReadImagesTitle', descKey: 'permReadImagesDesc' },
	'android.permission.READ_MEDIA_VIDEO': { titleKey: 'permReadVideoTitle', descKey: 'permReadVideoDesc' },
	'android.permission.READ_EXTERNAL_STORAGE': { titleKey: 'permReadStorageTitle', descKey: 'permReadStorageDesc' },
	'android.permission.WRITE_EXTERNAL_STORAGE': { titleKey: 'permWriteStorageTitle', descKey: 'permWriteStorageDesc' },
	'android.permission.ACCESS_FINE_LOCATION': { titleKey: 'permFineLocationTitle', descKey: 'permFineLocationDesc' },
	'android.permission.ACCESS_COARSE_LOCATION': { titleKey: 'permCoarseLocationTitle', descKey: 'permCoarseLocationDesc' },
	'android.permission.RECORD_AUDIO': { titleKey: 'permMicTitle', descKey: 'permMicDesc' },
	'android.permission.POST_NOTIFICATIONS': { titleKey: 'permNotifyTitle', descKey: 'permNotifyDesc' },
	'android.permission.BLUETOOTH_SCAN': { titleKey: 'permBtScanTitle', descKey: 'permBtScanDesc' },
	'android.permission.BLUETOOTH_CONNECT': { titleKey: 'permBtConnectTitle', descKey: 'permBtConnectDesc' },
	'android.permission.READ_CONTACTS': { titleKey: 'permContactsTitle', descKey: 'permContactsDesc' },
	'android.permission.CALL_PHONE': { titleKey: 'permCallPhoneTitle', descKey: 'permCallPhoneDesc' },
	'android.permission.READ_CALENDAR': { titleKey: 'permCalendarTitle', descKey: 'permCalendarDesc' },
}

/** 按当前语言（支持 zh-CN / en-US 及 registerMsMessages 注册的任意第三语言）实时解析默认权限用途说明 */
export function getDefaultPermissionGuide(permission: string, localeOverride: string = ''): PermissionGuideEntry | null {
	const pair = PERMISSION_GUIDE_KEYS[permission]
	if (pair == null) {
		return null
	}
	return {
		title: msT(pair.titleKey, '', localeOverride),
		desc: msT(pair.descKey, '', localeOverride),
	} as PermissionGuideEntry
}

/** 返回当前语言下的全量默认权限说明映射表 */
export function getDefaultPermissionGuides(localeOverride: string = ''): Record<string, PermissionGuideEntry> {
	const out: Record<string, PermissionGuideEntry> = {}
	const keys = Object.keys(PERMISSION_GUIDE_KEYS)
	for (let i = 0; i < keys.length; i++) {
		const k = keys[i]
		const entry = getDefaultPermissionGuide(k, localeOverride)
		if (entry != null) {
			out[k] = entry
		}
	}
	return out
}

export const DEFAULT_PERMISSION_GUIDES: Record<string, PermissionGuideEntry> = getDefaultPermissionGuides()

const VALID_ID_PROVINCES = new Set<string>([
	'11', '12', '13', '14', '15',
	'21', '22', '23',
	'31', '32', '33', '34', '35', '36', '37',
	'41', '42', '43', '44', '45', '46',
	'50', '51', '52', '53', '54',
	'61', '62', '63', '64', '65',
	'71', '81', '82',
])

const VALID_PLATE_PROVINCES = '京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼'

/** 校验 18 位中国大陆居民身份证号（含省级码、真实公历出生日期与 GB 11643-1999 校验位） */
export function validateChinaIdCard(raw: string): boolean {
	const code = raw.trim().toUpperCase()
	if (!/^[1-9]\d{5}(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[0-9X]$/.test(code)) {
		return false
	}
	if (!VALID_ID_PROVINCES.has(code.slice(0, 2))) {
		return false
	}
	const year = Number(code.slice(6, 10))
	const month = Number(code.slice(10, 12))
	const day = Number(code.slice(12, 14))
	const dt = new Date(year, month - 1, day)
	if (dt.getFullYear() != year || dt.getMonth() != month - 1 || dt.getDate() != day) {
		return false
	}
	const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
	const map = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2']
	let sum = 0
	for (let i = 0; i < 17; i++) {
		sum = sum + Number(code.charAt(i)) * weights[i]
	}
	return map[sum % 11] == code.charAt(17)
}

/** 清洗粘贴的中国手机号（自动剔除 +86 / 0086 / 86 国际区号前缀与连字符空格） */
export function cleanChinaPhone(raw: string): string {
	let digits = raw.replace(/\D/g, '')
	if (digits.startsWith('0086') && digits.length >= 15) {
		digits = digits.slice(4)
	} else if (digits.startsWith('86') && digits.length >= 13 && digits.charAt(2) == '1') {
		digits = digits.slice(2)
	}
	return digits.slice(0, 11)
}

/** 格式化 11 位中国手机号为 3-4-4 分段（138 0013 8000） */
export function formatChinaPhone(raw: string): string {
	const digits = cleanChinaPhone(raw)
	if (digits.length <= 3) {
		return digits
	}
	if (digits.length <= 7) {
		return digits.slice(0, 3) + ' ' + digits.slice(3)
	}
	return digits.slice(0, 3) + ' ' + digits.slice(3, 7) + ' ' + digits.slice(7)
}

/** 格式化 18 位中国身份证号为 6-8-4 分段（110105 19491231 002X） */
export function formatChinaIdCard(raw: string): string {
	const clean = raw.toUpperCase().replace(/[^0-9X]/g, '').slice(0, 18)
	if (clean.length <= 6) {
		return clean
	}
	if (clean.length <= 14) {
		return clean.slice(0, 6) + ' ' + clean.slice(6)
	}
	return clean.slice(0, 6) + ' ' + clean.slice(6, 14) + ' ' + clean.slice(14)
}

/** 校验中国大陆手机号（1[3-9] 开头 11 位） */
export function validateChinaPhone(raw: string): boolean {
	const digits = cleanChinaPhone(raw)
	return /^1[3-9]\d{9}$/.test(digits)
}

/** 校验中国普通 7 位燃油/特种车牌（含挂/学/警/港/澳/领/使）或 8 位新能源绿牌（含 D/F 规则） */
export function validateChinaPlate(raw: string): boolean {
	const code = raw.trim().toUpperCase().replace(/[\s·•.-]+/g, '')
	if (code.length != 7 && code.length != 8) {
		return false
	}
	if (VALID_PLATE_PROVINCES.indexOf(code.charAt(0)) < 0) {
		return false
	}
	if (!/^[A-Z]$/.test(code.charAt(1))) {
		return false
	}
	const tail = code.slice(2)
	if (code.length == 7) {
		// 7 位燃油车牌：后 5 位为大写字母（不含 I/O）/数字，末位允许挂学警港澳领使
		return /^[A-HJ-NP-Z0-9]{4}[A-HJ-NP-Z0-9挂学警港澳领使]$/.test(tail)
	}
	// 8 位新能源绿牌：小型车第 1 位 D/F + 1 位字母或数字 + 4 位数字；大型车 5 位数字 + 末位 D/F
	const isSmallNev = /^[DF][A-HJ-NP-Z0-9]\d{4}$/.test(tail)
	const isLargeNev = /^\d{5}[DF]$/.test(tail)
	return isSmallNev || isLargeNev
}
