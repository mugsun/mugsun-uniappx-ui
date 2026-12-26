/**
 * QR Code Model 2 matrix encoder（纯算法，无 DOM/canvas）。
 * 思路源自 Project Nayuki QR Code generator（MIT License）
 * https://www.nayuki.io/page/qr-code-generator-library
 * 本文件为 ms 蒸汽组件用 UTS 函数式重写，非整文件粘贴。
 */

export type QrEccLevel = 'L' | 'M' | 'Q' | 'H'

const MS_QR_MIN_VERSION : number = 1
const MS_QR_MAX_VERSION : number = 40
const MS_QR_PENALTY_N1 : number = 3
const MS_QR_PENALTY_N2 : number = 3
const MS_QR_PENALTY_N3 : number = 40
const MS_QR_PENALTY_N4 : number = 10
const MS_QR_MODE_BYTE : number = 0x4
const MS_QR_BITS_TOO_LONG : number = 999999999

/** ECC codewords per block；行 = L/M/Q/H，列 = version（0 占位） */
const MS_QR_ECC_CODEWORDS_PER_BLOCK : number[][] = [
	[-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
	[-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
	[-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
	[-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
]

const MS_QR_NUM_ERROR_CORRECTION_BLOCKS : number[][] = [
	[-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
	[-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
	[-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
	[-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
]

/**
 * 将文本编码为二维布尔矩阵（true = 深色模块）。
 * 使用 byte/UTF-8；自动选最小 version；level 非法时按 M。
 * 空字符串或数据过长无法容纳时返回空数组。
 */
export function encodeQrMatrix(text : string, level : string) : boolean[][] {
	const empty : boolean[][] = [] as boolean[][]
	if (text.length == 0) {
		return empty
	}
	let eclOrd = msQrParseEclOrdinal(level)
	const dataBytes = msQrUtf8Bytes(text)
	const numChars = dataBytes.length
	const segBits : number[] = [] as number[]
	let bi = 0
	while (bi < dataBytes.length) {
		msQrAppendBits(dataBytes[bi], 8, segBits)
		bi++
	}

	let version = MS_QR_MIN_VERSION
	let dataUsedBits = 0
	while (true) {
		const ccbits = msQrByteCharCountBits(version)
		if (numChars >= (1 << ccbits)) {
			dataUsedBits = MS_QR_BITS_TOO_LONG
		} else {
			dataUsedBits = 4 + ccbits + segBits.length
		}
		const capacityBits = msQrGetNumDataCodewords(version, eclOrd) * 8
		if (dataUsedBits <= capacityBits) {
			break
		}
		if (version >= MS_QR_MAX_VERSION) {
			return empty
		}
		version++
	}

	// 同 version 内尽量抬高纠错（与 Nayuki boostEcl 一致：依次试 M/Q/H）
	const boostList : number[] = [1, 2, 3] as number[]
	let boostIdx = 0
	while (boostIdx < boostList.length) {
		const newEcl = boostList[boostIdx]
		if (dataUsedBits <= msQrGetNumDataCodewords(version, newEcl) * 8) {
			eclOrd = newEcl
		}
		boostIdx++
	}
	const eclFormatBits = msQrEclFormatBits(eclOrd)

	const bb : number[] = [] as number[]
	msQrAppendBits(MS_QR_MODE_BYTE, 4, bb)
	msQrAppendBits(numChars, msQrByteCharCountBits(version), bb)
	let si = 0
	while (si < segBits.length) {
		bb.push(segBits[si])
		si++
	}

	const dataCapacityBits = msQrGetNumDataCodewords(version, eclOrd) * 8
	msQrAppendBits(0, Math.min(4, dataCapacityBits - bb.length), bb)
	msQrAppendBits(0, (8 - (bb.length % 8)) % 8, bb)
	let padByte = 0xec
	while (bb.length < dataCapacityBits) {
		msQrAppendBits(padByte, 8, bb)
		padByte = padByte ^ (0xec ^ 0x11)
	}

	const dataCodewords : number[] = [] as number[]
	const needBytes = Math.floor(bb.length / 8)
	let di = 0
	while (di < needBytes) {
		dataCodewords.push(0)
		di++
	}
	let bitI = 0
	while (bitI < bb.length) {
		const byteIndex = bitI >>> 3
		dataCodewords[byteIndex] = dataCodewords[byteIndex] | (bb[bitI] << (7 - (bitI & 7)))
		bitI++
	}

	const size = version * 4 + 17
	const modules = msQrNewBoolGrid(size)
	const isFunction = msQrNewBoolGrid(size)
	msQrDrawFunctionPatterns(modules, isFunction, size, version, eclFormatBits)
	const allCodewords = msQrAddEccAndInterleave(dataCodewords, version, eclOrd)
	msQrDrawCodewords(modules, isFunction, size, allCodewords)

	let mask = 0
	let minPenalty = 1000000000
	let m = 0
	while (m < 8) {
		msQrApplyMask(modules, isFunction, size, m)
		msQrDrawFormatBits(modules, isFunction, size, eclFormatBits, m)
		const penalty = msQrGetPenaltyScore(modules, size)
		if (penalty < minPenalty) {
			mask = m
			minPenalty = penalty
		}
		msQrApplyMask(modules, isFunction, size, m)
		m++
	}
	msQrApplyMask(modules, isFunction, size, mask)
	msQrDrawFormatBits(modules, isFunction, size, eclFormatBits, mask)
	return modules
}

function msQrParseEclOrdinal(level : string) : number {
	if (level == 'L') {
		return 0
	}
	if (level == 'Q') {
		return 2
	}
	if (level == 'H') {
		return 3
	}
	return 1
}

function msQrEclFormatBits(ordinal : number) : number {
	if (ordinal == 0) {
		return 1
	}
	if (ordinal == 2) {
		return 3
	}
	if (ordinal == 3) {
		return 2
	}
	return 0
}

function msQrAppendBits(val : number, len : number, bb : number[]) : void {
	let i = len - 1
	while (i >= 0) {
		bb.push((val >>> i) & 1)
		i--
	}
}

function msQrGetBit(x : number, i : number) : boolean {
	return ((x >>> i) & 1) != 0
}

/** UTF-16 码元 → UTF-8 字节（含代理对） */
function msQrUtf8Bytes(text : string) : number[] {
	const out : number[] = [] as number[]
	let i = 0
	while (i < text.length) {
		let cp = text.charCodeAt(i)
		if (cp >= 0xD800 && cp <= 0xDBFF && i + 1 < text.length) {
			const lo = text.charCodeAt(i + 1)
			if (lo >= 0xDC00 && lo <= 0xDFFF) {
				cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00)
				i++
			}
		}
		i++
		if (cp <= 0x7F) {
			out.push(cp)
		} else if (cp <= 0x7FF) {
			out.push(0xC0 | (cp >> 6))
			out.push(0x80 | (cp & 0x3F))
		} else if (cp <= 0xFFFF) {
			out.push(0xE0 | (cp >> 12))
			out.push(0x80 | ((cp >> 6) & 0x3F))
			out.push(0x80 | (cp & 0x3F))
		} else {
			out.push(0xF0 | (cp >> 18))
			out.push(0x80 | ((cp >> 12) & 0x3F))
			out.push(0x80 | ((cp >> 6) & 0x3F))
			out.push(0x80 | (cp & 0x3F))
		}
	}
	return out
}

function msQrByteCharCountBits(ver : number) : number {
	const idx = Math.floor((ver + 7) / 17)
	if (idx == 0) {
		return 8
	}
	return 16
}

function msQrGetNumRawDataModules(ver : number) : number {
	let result = (16 * ver + 128) * ver + 64
	if (ver >= 2) {
		const numAlign = Math.floor(ver / 7) + 2
		result = result - ((25 * numAlign - 10) * numAlign - 55)
		if (ver >= 7) {
			result = result - 36
		}
	}
	return result
}

function msQrGetNumDataCodewords(ver : number, eclOrd : number) : number {
	return Math.floor(msQrGetNumRawDataModules(ver) / 8) -
		MS_QR_ECC_CODEWORDS_PER_BLOCK[eclOrd][ver] * MS_QR_NUM_ERROR_CORRECTION_BLOCKS[eclOrd][ver]
}

function msQrReedSolomonMultiply(x : number, y : number) : number {
	let z = 0
	let i = 7
	while (i >= 0) {
		z = (z << 1) ^ ((z >>> 7) * 0x11d)
		z = z ^ (((y >>> i) & 1) * x)
		i--
	}
	return z
}

function msQrReedSolomonComputeDivisor(degree : number) : number[] {
	const result : number[] = [] as number[]
	let i = 0
	while (i < degree - 1) {
		result.push(0)
		i++
	}
	result.push(1)
	let root = 1
	i = 0
	while (i < degree) {
		let j = 0
		while (j < result.length) {
			result[j] = msQrReedSolomonMultiply(result[j], root)
			if (j + 1 < result.length) {
				result[j] = result[j] ^ result[j + 1]
			}
			j++
		}
		root = msQrReedSolomonMultiply(root, 0x02)
		i++
	}
	return result
}

function msQrReedSolomonComputeRemainder(data : number[], divisor : number[]) : number[] {
	const result : number[] = [] as number[]
	let i = 0
	while (i < divisor.length) {
		result.push(0)
		i++
	}
	let di = 0
	while (di < data.length) {
		const head = result[0]
		i = 0
		while (i < result.length - 1) {
			result[i] = result[i + 1]
			i++
		}
		result[result.length - 1] = 0
		const factor = data[di] ^ head
		i = 0
		while (i < divisor.length) {
			result[i] = result[i] ^ msQrReedSolomonMultiply(divisor[i], factor)
			i++
		}
		di++
	}
	return result
}

function msQrNewBoolGrid(size : number) : boolean[][] {
	const g : boolean[][] = [] as boolean[][]
	let y = 0
	while (y < size) {
		const row : boolean[] = [] as boolean[]
		let x = 0
		while (x < size) {
			row.push(false)
			x++
		}
		g.push(row)
		y++
	}
	return g
}

function msQrSetFunction(modules : boolean[][], isFunction : boolean[][], x : number, y : number, isDark : boolean) : void {
	modules[y][x] = isDark
	isFunction[y][x] = true
}

function msQrDrawFinder(modules : boolean[][], isFunction : boolean[][], size : number, cx : number, cy : number) : void {
	let dy = -4
	while (dy <= 4) {
		let dx = -4
		while (dx <= 4) {
			const dist = Math.max(Math.abs(dx), Math.abs(dy))
			const xx = cx + dx
			const yy = cy + dy
			if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
				msQrSetFunction(modules, isFunction, xx, yy, dist != 2 && dist != 4)
			}
			dx++
		}
		dy++
	}
}

function msQrDrawAlignment(modules : boolean[][], isFunction : boolean[][], cx : number, cy : number) : void {
	let dy = -2
	while (dy <= 2) {
		let dx = -2
		while (dx <= 2) {
			msQrSetFunction(modules, isFunction, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) != 1)
			dx++
		}
		dy++
	}
}

function msQrAlignmentPositions(version : number, size : number) : number[] {
	const result : number[] = [] as number[]
	if (version == 1) {
		return result
	}
	const numAlign = Math.floor(version / 7) + 2
	let step = Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2
	if (version == 32) {
		step = 26
	}
	const temp : number[] = [] as number[]
	let pos = size - 7
	while (temp.length < numAlign - 1) {
		temp.push(pos)
		pos = pos - step
	}
	result.push(6)
	let i = temp.length - 1
	while (i >= 0) {
		result.push(temp[i])
		i--
	}
	return result
}

function msQrDrawFormatBits(modules : boolean[][], isFunction : boolean[][], size : number, eclFormatBits : number, mask : number) : void {
	const data = (eclFormatBits << 3) | mask
	let rem = data
	let i = 0
	while (i < 10) {
		rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
		i++
	}
	const bits = ((data << 10) | rem) ^ 0x5412
	i = 0
	while (i <= 5) {
		msQrSetFunction(modules, isFunction, 8, i, msQrGetBit(bits, i))
		i++
	}
	msQrSetFunction(modules, isFunction, 8, 7, msQrGetBit(bits, 6))
	msQrSetFunction(modules, isFunction, 8, 8, msQrGetBit(bits, 7))
	msQrSetFunction(modules, isFunction, 7, 8, msQrGetBit(bits, 8))
	i = 9
	while (i < 15) {
		msQrSetFunction(modules, isFunction, 14 - i, 8, msQrGetBit(bits, i))
		i++
	}
	i = 0
	while (i < 8) {
		msQrSetFunction(modules, isFunction, size - 1 - i, 8, msQrGetBit(bits, i))
		i++
	}
	i = 8
	while (i < 15) {
		msQrSetFunction(modules, isFunction, 8, size - 15 + i, msQrGetBit(bits, i))
		i++
	}
	msQrSetFunction(modules, isFunction, 8, size - 8, true)
}

function msQrDrawVersion(modules : boolean[][], isFunction : boolean[][], size : number, version : number) : void {
	if (version < 7) {
		return
	}
	let rem = version
	let i = 0
	while (i < 12) {
		rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
		i++
	}
	const bits = (version << 12) | rem
	i = 0
	while (i < 18) {
		const color = msQrGetBit(bits, i)
		const a = size - 11 + (i % 3)
		const b = Math.floor(i / 3)
		msQrSetFunction(modules, isFunction, a, b, color)
		msQrSetFunction(modules, isFunction, b, a, color)
		i++
	}
}

function msQrDrawFunctionPatterns(modules : boolean[][], isFunction : boolean[][], size : number, version : number, eclFormatBits : number) : void {
	let i = 0
	while (i < size) {
		msQrSetFunction(modules, isFunction, 6, i, i % 2 == 0)
		msQrSetFunction(modules, isFunction, i, 6, i % 2 == 0)
		i++
	}
	msQrDrawFinder(modules, isFunction, size, 3, 3)
	msQrDrawFinder(modules, isFunction, size, size - 4, 3)
	msQrDrawFinder(modules, isFunction, size, 3, size - 4)
	const alignPatPos = msQrAlignmentPositions(version, size)
	const numAlign = alignPatPos.length
	let ai = 0
	while (ai < numAlign) {
		let aj = 0
		while (aj < numAlign) {
			const skip = (ai == 0 && aj == 0) || (ai == 0 && aj == numAlign - 1) || (ai == numAlign - 1 && aj == 0)
			if (!skip) {
				msQrDrawAlignment(modules, isFunction, alignPatPos[ai], alignPatPos[aj])
			}
			aj++
		}
		ai++
	}
	msQrDrawFormatBits(modules, isFunction, size, eclFormatBits, 0)
	msQrDrawVersion(modules, isFunction, size, version)
}

function msQrAddEccAndInterleave(data : number[], version : number, eclOrd : number) : number[] {
	const numBlocks = MS_QR_NUM_ERROR_CORRECTION_BLOCKS[eclOrd][version]
	const blockEccLen = MS_QR_ECC_CODEWORDS_PER_BLOCK[eclOrd][version]
	const rawCodewords = Math.floor(msQrGetNumRawDataModules(version) / 8)
	const numShortBlocks = numBlocks - (rawCodewords % numBlocks)
	const shortBlockLen = Math.floor(rawCodewords / numBlocks)
	const blocks : number[][] = [] as number[][]
	const rsDiv = msQrReedSolomonComputeDivisor(blockEccLen)
	let k = 0
	let i = 0
	while (i < numBlocks) {
		const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1)
		const dat : number[] = [] as number[]
		let t = 0
		while (t < datLen) {
			dat.push(data[k + t])
			t++
		}
		k = k + datLen
		const ecc = msQrReedSolomonComputeRemainder(dat, rsDiv)
		if (i < numShortBlocks) {
			dat.push(0)
		}
		const block : number[] = [] as number[]
		t = 0
		while (t < dat.length) {
			block.push(dat[t])
			t++
		}
		t = 0
		while (t < ecc.length) {
			block.push(ecc[t])
			t++
		}
		blocks.push(block)
		i++
	}
	const result : number[] = [] as number[]
	i = 0
	while (i < blocks[0].length) {
		let j = 0
		while (j < blocks.length) {
			if (i != shortBlockLen - blockEccLen || j >= numShortBlocks) {
				result.push(blocks[j][i])
			}
			j++
		}
		i++
	}
	return result
}

function msQrDrawCodewords(modules : boolean[][], isFunction : boolean[][], size : number, data : number[]) : void {
	let i = 0
	let right = size - 1
	while (right >= 1) {
		if (right == 6) {
			right = 5
		}
		let vert = 0
		while (vert < size) {
			let j = 0
			while (j < 2) {
				const x = right - j
				const upward = ((right + 1) & 2) == 0
				const y = upward ? size - 1 - vert : vert
				if (!isFunction[y][x] && i < data.length * 8) {
					modules[y][x] = msQrGetBit(data[i >>> 3], 7 - (i & 7))
					i++
				}
				j++
			}
			vert++
		}
		right = right - 2
	}
}

function msQrApplyMask(modules : boolean[][], isFunction : boolean[][], size : number, mask : number) : void {
	let y = 0
	while (y < size) {
		let x = 0
		while (x < size) {
			let invert = false
			if (mask == 0) {
				invert = (x + y) % 2 == 0
			} else if (mask == 1) {
				invert = y % 2 == 0
			} else if (mask == 2) {
				invert = x % 3 == 0
			} else if (mask == 3) {
				invert = (x + y) % 3 == 0
			} else if (mask == 4) {
				invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 == 0
			} else if (mask == 5) {
				invert = ((x * y) % 2) + ((x * y) % 3) == 0
			} else if (mask == 6) {
				invert = (((x * y) % 2) + ((x * y) % 3)) % 2 == 0
			} else if (mask == 7) {
				invert = (((x + y) % 2) + ((x * y) % 3)) % 2 == 0
			}
			if (!isFunction[y][x] && invert) {
				modules[y][x] = !modules[y][x]
			}
			x++
		}
		y++
	}
}

function msQrFinderPenaltyAddHistory(runLen : number, runHistory : number[], size : number) : void {
	let currentRunLength = runLen
	if (runHistory[0] == 0) {
		currentRunLength = currentRunLength + size
	}
	let i = runHistory.length - 1
	while (i > 0) {
		runHistory[i] = runHistory[i - 1]
		i--
	}
	runHistory[0] = currentRunLength
}

function msQrFinderPenaltyCountPatterns(runHistory : number[]) : number {
	const n = runHistory[1]
	const core = n > 0 && runHistory[2] == n && runHistory[3] == n * 3 && runHistory[4] == n && runHistory[5] == n
	let total = 0
	if (core && runHistory[0] >= n * 4 && runHistory[6] >= n) {
		total++
	}
	if (core && runHistory[6] >= n * 4 && runHistory[0] >= n) {
		total++
	}
	return total
}

function msQrFinderPenaltyTerminateAndCount(currentRunColor : boolean, oriLen : number, runHistory : number[], size : number) : number {
	let currentRunLength = oriLen
	if (currentRunColor) {
		msQrFinderPenaltyAddHistory(currentRunLength, runHistory, size)
		currentRunLength = 0
	}
	currentRunLength = currentRunLength + size
	msQrFinderPenaltyAddHistory(currentRunLength, runHistory, size)
	return msQrFinderPenaltyCountPatterns(runHistory)
}

function msQrGetPenaltyScore(modules : boolean[][], size : number) : number {
	let result = 0
	let y = 0
	while (y < size) {
		let runColor = false
		let runX = 0
		const runHistory : number[] = [0, 0, 0, 0, 0, 0, 0] as number[]
		let x = 0
		while (x < size) {
			if (modules[y][x] == runColor) {
				runX++
				if (runX == 5) {
					result = result + MS_QR_PENALTY_N1
				} else if (runX > 5) {
					result++
				}
			} else {
				msQrFinderPenaltyAddHistory(runX, runHistory, size)
				if (!runColor) {
					result = result + msQrFinderPenaltyCountPatterns(runHistory) * MS_QR_PENALTY_N3
				}
				runColor = modules[y][x]
				runX = 1
			}
			x++
		}
		result = result + msQrFinderPenaltyTerminateAndCount(runColor, runX, runHistory, size) * MS_QR_PENALTY_N3
		y++
	}
	let x = 0
	while (x < size) {
		let runColor = false
		let runY = 0
		const runHistory : number[] = [0, 0, 0, 0, 0, 0, 0] as number[]
		y = 0
		while (y < size) {
			if (modules[y][x] == runColor) {
				runY++
				if (runY == 5) {
					result = result + MS_QR_PENALTY_N1
				} else if (runY > 5) {
					result++
				}
			} else {
				msQrFinderPenaltyAddHistory(runY, runHistory, size)
				if (!runColor) {
					result = result + msQrFinderPenaltyCountPatterns(runHistory) * MS_QR_PENALTY_N3
				}
				runColor = modules[y][x]
				runY = 1
			}
			y++
		}
		result = result + msQrFinderPenaltyTerminateAndCount(runColor, runY, runHistory, size) * MS_QR_PENALTY_N3
		x++
	}
	y = 0
	while (y < size - 1) {
		x = 0
		while (x < size - 1) {
			const color = modules[y][x]
			if (color == modules[y][x + 1] && color == modules[y + 1][x] && color == modules[y + 1][x + 1]) {
				result = result + MS_QR_PENALTY_N2
			}
			x++
		}
		y++
	}
	let dark = 0
	y = 0
	while (y < size) {
		x = 0
		while (x < size) {
			if (modules[y][x]) {
				dark++
			}
			x++
		}
		y++
	}
	const total = size * size
	const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1
	result = result + k * MS_QR_PENALTY_N4
	return result
}
