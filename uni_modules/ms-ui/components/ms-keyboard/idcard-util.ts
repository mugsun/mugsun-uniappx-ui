/**
 * 第二代身份证校验：省码 + 生日 + 校验位。
 */

const PROVINCE_CODES = [
	11, 12, 13, 14, 15, 21, 22, 23, 31, 32, 33, 34, 35, 36, 37,
	41, 42, 43, 44, 45, 46, 50, 51, 52, 53, 54, 61, 62, 63, 64, 65, 71, 81, 82, 91,
] as number[]

function hasProvince(code: number): boolean {
	for (let i = 0; i < PROVINCE_CODES.length; i++) {
		if (PROVINCE_CODES[i] == code) {
			return true
		}
	}
	return false
}

function isAllDigit(text: string): boolean {
	if (text.length == 0) {
		return false
	}
	for (let i = 0; i < text.length; i++) {
		const ch = text.substring(i, i + 1)
		if (ch < '0' || ch > '9') {
			return false
		}
	}
	return true
}

function verifyBirthday(year: number, month: number, day: number): boolean {
	if (month < 1 || month > 12 || day < 1 || day > 31) {
		return false
	}
	const now = new Date()
	if (year < 1900 || year > now.getFullYear()) {
		return false
	}
	const birthday = new Date(year, month - 1, day)
	if (birthday.getFullYear() != year || birthday.getMonth() != month - 1 || birthday.getDate() != day) {
		return false
	}
	return birthday.getTime() <= now.getTime()
}

function checkParity(card: string): boolean {
	if (card.length != 18) {
		return true
	}
	const factor = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2] as number[]
	const parity = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'] as string[]
	let sum = 0
	for (let i = 0; i < 17; i++) {
		sum = sum + parseInt(card.substring(i, i + 1)) * factor[i]
	}
	const code = parity[sum % 11]
	const last = card.substring(17, 18).toUpperCase()
	return last == code
}

export function validateIdCard(idCard: string): boolean {
	const card = idCard.trim().toUpperCase()
	if (card.length != 15 && card.length != 18) {
		return false
	}
	if (card.length == 15) {
		if (!isAllDigit(card)) {
			return false
		}
	} else {
		const body = card.substring(0, 17)
		const last = card.substring(17, 18)
		if (!isAllDigit(body)) {
			return false
		}
		if (!(last >= '0' && last <= '9') && last != 'X') {
			return false
		}
	}
	const province = parseInt(card.substring(0, 2))
	if (!hasProvince(province)) {
		return false
	}
	if (card.length == 15) {
		const year = 1900 + parseInt(card.substring(6, 8))
		const month = parseInt(card.substring(8, 10))
		const day = parseInt(card.substring(10, 12))
		if (!verifyBirthday(year, month, day)) {
			return false
		}
	} else {
		const year = parseInt(card.substring(6, 10))
		const month = parseInt(card.substring(10, 12))
		const day = parseInt(card.substring(12, 14))
		if (!verifyBirthday(year, month, day)) {
			return false
		}
		if (!checkParity(card)) {
			return false
		}
	}
	return true
}
