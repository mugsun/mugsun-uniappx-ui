/**
 * 一维条码纯算法编码器（无 DOM/canvas）。
 * 思路参考公开 GS1 / Code128-B / Code39 / ITF / Codabar 码表与
 * 按条码制式拆分；本文件为 ms 蒸汽组件的 UTS 函数式实现。
 */

export type BarcodeEncodeKind = 'ean13' | 'ean8' | 'upca' | 'code128' | 'code39' | 'itf25' | 'codabar'

/** 返回 { bits: '0101...', label: 显示文案 }；无法编码时 bits 为空串 */
export type BarcodeEncodeResult = {
	bits : string
	label : string
}

/** EAN L 码（奇） */
const MS_BC_EAN_L : string[] = [
	'0001101', '0011001', '0010011', '0111101', '0100011',
	'0110001', '0101111', '0111011', '0110111', '0001011'
] as string[]

/** EAN G 码（偶） */
const MS_BC_EAN_G : string[] = [
	'0100111', '0110011', '0011011', '0100001', '0011101',
	'0111001', '0000101', '0010001', '0001001', '0010111'
] as string[]

/** EAN R 码 */
const MS_BC_EAN_R : string[] = [
	'1110010', '1100110', '1101100', '1000010', '1011100',
	'1001110', '1010000', '1000100', '1001000', '1110100'
] as string[]

/** EAN-13 首位决定左侧六位 L/G 结构 */
const MS_BC_EAN13_STRUCT : string[] = [
	'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
	'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'
] as string[]

const MS_BC_GUARD : string = '101'
const MS_BC_CENTER : string = '01010'

/**
 * Code 128 模式表 0..106（1=黑 0=白）。
 * StartB=104 → 11010010000；Stop=106 → 1100011101011
 */
const MS_BC_C128 : string[] = [
	'11011001100', '11001101100', '11001100110', '10010011000', '10010001100', '10001001100',
	'10011001000', '10011000100', '10001100100', '11001001000', '11001000100', '11000100100',
	'10110011100', '10011011100', '10011001110', '10111001100', '10011101100', '10011100110',
	'11001110010', '11001011100', '11001001110', '11011100100', '11001110100', '11101101110',
	'11101001100', '11100101100', '11100100110', '11101100100', '11100110100', '11100110010',
	'11011011000', '11011000110', '11000110110', '10100011000', '10001011000', '10001000110',
	'10110001000', '10001101000', '10001100010', '11010001000', '11000101000', '11000100010',
	'10110111000', '10110001110', '10001101110', '10111011000', '10111000110', '10001110110',
	'11101110110', '11010001110', '11000101110', '11011101000', '11011100010', '11011101110',
	'11101011000', '11101000110', '11100010110', '11101101000', '11101100010', '11100011010',
	'11101111010', '11001000010', '11110001010', '10100110000', '10100001100', '10010110000',
	'10010000110', '10000101100', '10000100110', '10110010000', '10110000100', '10011010000',
	'10011000010', '10000110100', '10000110010', '11000010010', '11001010000', '11110111010',
	'11000010100', '10001111010', '10100111100', '10010111100', '10010011110', '10111100100',
	'10011110100', '10011110010', '11110100100', '11110010100', '11110010010', '11011011110',
	'11011110110', '11110110110', '10101111000', '10100011110', '10001011110', '10111101000',
	'10111100010', '11110101000', '11110100010', '10111011110', '10111101110', '11101011110',
	'11110101110', '11010000100', '11010010000', '11010011100', '1100011101011'
] as string[]

/** Code39 字符集（索引 0..42）；* 为 TABLE[43] */
const MS_BC_C39_CHARS : string = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%'

/** Code39 宽窄表（末位为字符间隙）；来自公开 C39 / libzint 表思路 */
const MS_BC_C39_PAT : string[] = [
	'1112212111', '2112111121', '1122111121', '2122111111', '1112211121',
	'2112211111', '1122211111', '1112112121', '2112112111', '1122112111',
	'2111121121', '1121121121', '2121121111', '1111221121', '2111221111',
	'1121221111', '1111122121', '2111122111', '1121122111', '1111222111',
	'2111111221', '1121111221', '2121111211', '1111211221', '2111211211',
	'1121211211', '1111112221', '2111112211', '1121112211', '1111212211',
	'2211111121', '1221111121', '2221111111', '1211211121', '2211211111',
	'1221211111', '1211112121', '2211112111', '1221112111', '1212121111',
	'1212111211', '1211121211', '1112121211', '1211212111'
] as string[]

/** ITF 数字宽窄（ISO/IEC 16390） */
const MS_BC_ITF_PAT : string[] = [
	'11331', '31113', '13113', '33111', '11313',
	'31311', '13311', '11133', '31131', '13131'
] as string[]

/** Codabar 字符集 */
const MS_BC_CODABAR_CHARS : string = '0123456789-$:/.+ABCD'

/** Codabar 宽窄表（EN 798 / Rationalized） */
const MS_BC_CODABAR_PAT : string[] = [
	'11111221', '11112211', '11121121', '22111111', '11211211',
	'21111211', '12111211', '12121111', '12211111', '21121111',
	'11122111', '11221111', '21112121', '21211211', '21212111',
	'11212121', '11221211', '12121121', '11121221', '11122211'
] as string[]

function msBcEmptyResult() : BarcodeEncodeResult {
	return { bits: '', label: '' } as BarcodeEncodeResult
}

function msBcOk(bits : string, label : string) : BarcodeEncodeResult {
	return { bits: bits, label: label } as BarcodeEncodeResult
}

function msBcIsDigitChar(ch : string) : boolean {
	return ch >= '0' && ch <= '9'
}

function msBcAllDigits(s : string) : boolean {
	if (s.length == 0) {
		return false
	}
	let i = 0
	while (i < s.length) {
		if (!msBcIsDigitChar(s.charAt(i))) {
			return false
		}
		i++
	}
	return true
}

function msBcDigitAt(s : string, i : number) : number {
	return parseInt(s.charAt(i))
}

/**
 * GS1 校验位：对 dataDigits（不含校验位）从右起交替权重 3、1。
 */
function msBcGs1CheckDigit(dataDigits : string) : number {
	const n = dataDigits.length
	let sum = 0
	let i = 0
	while (i < n) {
		const d = msBcDigitAt(dataDigits, i)
		const fromRight = n - 1 - i
		if (fromRight % 2 == 0) {
			sum = sum + d * 3
		} else {
			sum = sum + d
		}
		i++
	}
	return (10 - (sum % 10)) % 10
}

function msBcEanPattern(kind : string, digit : number) : string {
	if (digit < 0 || digit > 9) {
		return ''
	}
	if (kind == 'L') {
		return MS_BC_EAN_L[digit]
	}
	if (kind == 'G') {
		return MS_BC_EAN_G[digit]
	}
	if (kind == 'R') {
		return MS_BC_EAN_R[digit]
	}
	return ''
}

function msBcEncodeEanSide(digits : string, structure : string) : string {
	let out = ''
	let i = 0
	while (i < digits.length) {
		const kind = structure.charAt(i)
		const d = msBcDigitAt(digits, i)
		const pat = msBcEanPattern(kind, d)
		if (pat.length == 0) {
			return ''
		}
		out = out + pat
		i++
	}
	return out
}

function msBcEncodeEan13Body(d13 : string) : string {
	if (d13.length != 13 || !msBcAllDigits(d13)) {
		return ''
	}
	const first = msBcDigitAt(d13, 0)
	const struct = MS_BC_EAN13_STRUCT[first]
	const left = d13.substring(1, 7)
	const right = d13.substring(7, 13)
	const leftBits = msBcEncodeEanSide(left, struct)
	const rightBits = msBcEncodeEanSide(right, 'RRRRRR')
	if (leftBits.length == 0 || rightBits.length == 0) {
		return ''
	}
	return MS_BC_GUARD + leftBits + MS_BC_CENTER + rightBits + MS_BC_GUARD
}

function msBcEncodeEan13(text : string) : BarcodeEncodeResult {
	let d = text
	if (d.length == 12 && msBcAllDigits(d)) {
		d = d + msBcGs1CheckDigit(d).toString()
	} else if (d.length == 13 && msBcAllDigits(d)) {
		const expect = msBcGs1CheckDigit(d.substring(0, 12))
		if (msBcDigitAt(d, 12) != expect) {
			return msBcEmptyResult()
		}
	} else {
		return msBcEmptyResult()
	}
	const bits = msBcEncodeEan13Body(d)
	if (bits.length == 0) {
		return msBcEmptyResult()
	}
	return msBcOk(bits, d)
}

/** EAN-8：左侧四位恒为 L，右侧四位恒为 R（GS1） */
function msBcEncodeEan8(text : string) : BarcodeEncodeResult {
	let d = text
	if (d.length == 7 && msBcAllDigits(d)) {
		d = d + msBcGs1CheckDigit(d).toString()
	} else if (d.length == 8 && msBcAllDigits(d)) {
		const expect = msBcGs1CheckDigit(d.substring(0, 7))
		if (msBcDigitAt(d, 7) != expect) {
			return msBcEmptyResult()
		}
	} else {
		return msBcEmptyResult()
	}
	const left = d.substring(0, 4)
	const right = d.substring(4, 8)
	const leftBits = msBcEncodeEanSide(left, 'LLLL')
	const rightBits = msBcEncodeEanSide(right, 'RRRR')
	if (leftBits.length == 0 || rightBits.length == 0) {
		return msBcEmptyResult()
	}
	const bits = MS_BC_GUARD + leftBits + MS_BC_CENTER + rightBits + MS_BC_GUARD
	return msBcOk(bits, d)
}

function msBcEncodeUpca(text : string) : BarcodeEncodeResult {
	let d = text
	if (d.length == 11 && msBcAllDigits(d)) {
		d = d + msBcGs1CheckDigit(d).toString()
	} else if (d.length == 12 && msBcAllDigits(d)) {
		const expect = msBcGs1CheckDigit(d.substring(0, 11))
		if (msBcDigitAt(d, 11) != expect) {
			return msBcEmptyResult()
		}
	} else {
		return msBcEmptyResult()
	}
	const d13 = '0' + d
	const bits = msBcEncodeEan13Body(d13)
	if (bits.length == 0) {
		return msBcEmptyResult()
	}
	return msBcOk(bits, d)
}

function msBcCode128ValueB(ch : string) : number {
	const code = ch.charCodeAt(0)
	if (code < 32 || code > 127) {
		return -1
	}
	return code - 32
}

function msBcEncodeCode128(text : string) : BarcodeEncodeResult {
	if (text.length == 0) {
		return msBcEmptyResult()
	}
	const values : number[] = [] as number[]
	let i = 0
	while (i < text.length) {
		const v = msBcCode128ValueB(text.charAt(i))
		if (v < 0) {
			return msBcEmptyResult()
		}
		values.push(v)
		i++
	}
	const startVal = 104
	let checksum = startVal
	i = 0
	while (i < values.length) {
		checksum = checksum + values[i] * (i + 1)
		i++
	}
	checksum = checksum % 103
	let bits = MS_BC_C128[startVal]
	i = 0
	while (i < values.length) {
		bits = bits + MS_BC_C128[values[i]]
		i++
	}
	bits = bits + MS_BC_C128[checksum]
	bits = bits + MS_BC_C128[106]
	return msBcOk(bits, text)
}

function msBcExpandWidths(widths : string, len : number) : string {
	let out = ''
	let isBar = true
	let i = 0
	while (i < len) {
		const w = parseInt(widths.charAt(i))
		let k = 0
		while (k < w) {
			if (isBar) {
				out = out + '1'
			} else {
				out = out + '0'
			}
			k++
		}
		isBar = !isBar
		i++
	}
	return out
}

function msBcIndexIn(alphabet : string, ch : string) : number {
	let i = 0
	while (i < alphabet.length) {
		if (alphabet.charAt(i) == ch) {
			return i
		}
		i++
	}
	return -1
}

function msBcEncodeCode39(text : string) : BarcodeEncodeResult {
	if (text.length == 0) {
		return msBcEmptyResult()
	}
	const upper = text.toUpperCase()
	let bits = msBcExpandWidths(MS_BC_C39_PAT[43], 10)
	let i = 0
	while (i < upper.length) {
		const idx = msBcIndexIn(MS_BC_C39_CHARS, upper.charAt(i))
		if (idx < 0) {
			return msBcEmptyResult()
		}
		bits = bits + msBcExpandWidths(MS_BC_C39_PAT[idx], 10)
		i++
	}
	bits = bits + msBcExpandWidths(MS_BC_C39_PAT[43].substring(0, 9), 9)
	return msBcOk(bits, upper)
}

function msBcItfSeg(widthCh : string, isBar : boolean) : string {
	const u = widthCh == '1' ? 1 : 3
	let out = ''
	let k = 0
	while (k < u) {
		if (isBar) {
			out = out + '1'
		} else {
			out = out + '0'
		}
		k++
	}
	return out
}

function msBcItfAltFromWidths(seq : string) : string {
	let out = ''
	let isBar = true
	let i = 0
	while (i < seq.length) {
		out = out + msBcItfSeg(seq.charAt(i), isBar)
		isBar = !isBar
		i++
	}
	return out
}

function msBcEncodeItf25(text : string) : BarcodeEncodeResult {
	let d = ''
	let i = 0
	while (i < text.length) {
		const c = text.charAt(i)
		if (msBcIsDigitChar(c)) {
			d = d + c
		}
		i++
	}
	if (d.length == 0) {
		return msBcEmptyResult()
	}
	if (d.length % 2 == 1) {
		d = '0' + d
	}
	let bits = msBcItfAltFromWidths('1111')
	i = 0
	while (i < d.length) {
		const a = msBcDigitAt(d, i)
		const b = msBcDigitAt(d, i + 1)
		const bars = MS_BC_ITF_PAT[a]
		const spaces = MS_BC_ITF_PAT[b]
		let j = 0
		while (j < 5) {
			bits = bits + msBcItfSeg(bars.charAt(j), true)
			bits = bits + msBcItfSeg(spaces.charAt(j), false)
			j++
		}
		i = i + 2
	}
	bits = bits + msBcItfAltFromWidths('311')
	return msBcOk(bits, d)
}

function msBcIsCodabarStop(ch : string) : boolean {
	return ch == 'A' || ch == 'B' || ch == 'C' || ch == 'D'
}

function msBcEncodeCodabar(text : string) : BarcodeEncodeResult {
	const s = text.toUpperCase()
	if (s.length < 3) {
		return msBcEmptyResult()
	}
	const first = s.charAt(0)
	const last = s.charAt(s.length - 1)
	if (!msBcIsCodabarStop(first) || !msBcIsCodabarStop(last)) {
		return msBcEmptyResult()
	}
	let bits = ''
	let i = 0
	while (i < s.length) {
		const ch = s.charAt(i)
		const idx = msBcIndexIn(MS_BC_CODABAR_CHARS, ch)
		if (idx < 0) {
			return msBcEmptyResult()
		}
		if (i > 0 && i < s.length - 1) {
			if (msBcIsCodabarStop(ch)) {
				return msBcEmptyResult()
			}
		}
		bits = bits + msBcExpandWidths(MS_BC_CODABAR_PAT[idx], 8)
		i++
	}
	return msBcOk(bits, s)
}

/**
 * 按制式编码一维条码。
 * encode：ean13 | ean8 | upca | code128 | code39 | itf25 | codabar
 * 空 text 或非法内容 → bits 为空串。
 */
export function encodeBarcode(encode : string, text : string) : BarcodeEncodeResult {
	if (text.length == 0) {
		return msBcEmptyResult()
	}
	if (encode == 'ean13') {
		return msBcEncodeEan13(text)
	}
	if (encode == 'ean8') {
		return msBcEncodeEan8(text)
	}
	if (encode == 'upca') {
		return msBcEncodeUpca(text)
	}
	if (encode == 'code128') {
		return msBcEncodeCode128(text)
	}
	if (encode == 'code39') {
		return msBcEncodeCode39(text)
	}
	if (encode == 'itf25') {
		return msBcEncodeItf25(text)
	}
	if (encode == 'codabar') {
		return msBcEncodeCodabar(text)
	}
	return msBcEmptyResult()
}
