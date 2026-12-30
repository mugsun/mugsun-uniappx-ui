/**
 * 全端零包体负担旗舰 Canvas 2D 渲染器（App、微信小程序默认使用，Web 未注册 ECharts 时同样零依赖直出）。
 * 与可选的 Apache ECharts 6 引擎保持统一视觉设计语言：
 * 同套协调色板、无硬轴框虚线网格、垂直多段渐变、圆角柱帽、环形中心总计、平滑贝塞尔曲线与仪表盘支持。
 */
import { formatChartValue, hexToRgba, type MsChartThemeTokens } from './chart-options'

export type MpChartDrawInput = {
	ctx: CanvasRenderingContext2D
	cw: number
	ch: number
	type: string
	option: Record<string, any> | null
	list: Record<string, any>[]
	compareList: Record<string, any>[]
	showGrid: boolean
	showLabel: boolean
	showLegend: boolean
	smooth: boolean
	stack: boolean
	showSeries0: boolean
	showSeries1: boolean
	selectedIndex: number
	totalLabel: string
	tokens: MsChartThemeTokens
}

export type MpHitState = {
	isPie: boolean
	pieCx: number
	pieCy: number
	pieR: number
	pieStart: number[]
	pieEnd: number[]
	hitX: number[]
	hitY: number[]
	hitW: number[]
	hitH: number[]
	hitIndex: number[]
}

function toNum(v: any): number {
	if (v == null) return 0
	const n = Number(v)
	return Number.isFinite(n) ? n : 0
}

function rowLabel(row: Record<string, any> | null | undefined): string {
	if (row == null) return ''
	const v = row['label'] ?? row['name']
	return v == null ? '' : String(v)
}

function rowVal(row: Record<string, any> | null | undefined): number {
	if (row == null) return 0
	return row['value'] != null ? toNum(row['value']) : toNum(row['y'])
}

function roundRectTop(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
	const rr = Math.min(r, w / 2, h)
	ctx.beginPath()
	ctx.moveTo(x, y + h)
	ctx.lineTo(x, y + rr)
	ctx.arcTo(x, y, x + rr, y, rr)
	ctx.lineTo(x + w - rr, y)
	ctx.arcTo(x + w, y, x + w, y + rr, rr)
	ctx.lineTo(x + w, y + h)
	ctx.closePath()
}

function niceStep(raw: number): number {
	if (raw <= 0) return 1
	const exp = Math.floor(Math.log(raw) / Math.log(10))
	const pow = Math.pow(10, exp)
	const base = raw / pow
	const unit = base > 5 ? 10 : base > 2.5 ? 5 : base > 2 ? 2.5 : base > 1 ? 2 : 1
	return unit * pow
}

function drawGaugeOption(ctx: CanvasRenderingContext2D, cw: number, ch: number, option: Record<string, any>, tokens: MsChartThemeTokens): void {
	const series = option['series']
	const seriesArr = Array.isArray(series) ? series : series != null ? [series] : []
	const s0 = seriesArr.length > 0 ? seriesArr[0] : null
	const dataArr = s0 != null && Array.isArray(s0['data']) ? (s0['data'] as Record<string, any>[]) : []
	const d0 = dataArr.length > 0 ? dataArr[0] : null
	const val = d0 != null ? toNum(d0['value']) : 0
	const name = d0 != null && d0['name'] != null ? String(d0['name']) : ''
	const minV = s0 != null && typeof s0['min'] == 'number' ? (s0['min'] as number) : 0
	const maxV = s0 != null && typeof s0['max'] == 'number' ? (s0['max'] as number) : 100
	const ratio = Math.max(0, Math.min(1, maxV > minV ? (val - minV) / (maxV - minV) : 0))
	const cx = cw / 2
	const cy = ch * 0.58
	const r = Math.min(cw, ch) * 0.36
	const startAng = (155 * Math.PI) / 180
	const totalSweep = (230 * Math.PI) / 180
	const endAng = startAng + totalSweep
	const valAng = startAng + totalSweep * ratio

	ctx.lineCap = 'round'
	ctx.lineWidth = 14
	ctx.beginPath()
	ctx.arc(cx, cy, r, startAng, endAng)
	ctx.strokeStyle = tokens.gridLine
	ctx.stroke()

	ctx.beginPath()
	ctx.arc(cx, cy, r, startAng, valAng)
	ctx.strokeStyle = tokens.primary
	ctx.stroke()

	ctx.textAlign = 'center'
	ctx.textBaseline = 'middle'
	ctx.font = '700 ' + (tokens.largeScale ? '30' : '28') + 'px sans-serif'
	ctx.fillStyle = tokens.primary
	ctx.fillText(Math.round(val).toString() + '%', cx, cy - 6)
	if (name.length > 0) {
		ctx.font = '500 ' + (tokens.largeScale ? '13' : '12') + 'px sans-serif'
		ctx.fillStyle = tokens.textMuted
		ctx.fillText(name, cx, cy + 22)
	}
}

export function paintMpCanvasChart(input: MpChartDrawInput): MpHitState {
	const { ctx, cw, ch, type, option, list, compareList, tokens } = input
	const hit: MpHitState = {
		isPie: false,
		pieCx: 0,
		pieCy: 0,
		pieR: 0,
		pieStart: [] as number[],
		pieEnd: [] as number[],
		hitX: [] as number[],
		hitY: [] as number[],
		hitW: [] as number[],
		hitH: [] as number[],
		hitIndex: [] as number[],
	}

	ctx.fillStyle = tokens.surfaceBg
	ctx.fillRect(0, 0, cw, ch)

	if (option != null && Object.keys(option).length > 0) {
		const series = option['series']
		const seriesArr = Array.isArray(series) ? series : series != null ? [series] : []
		if (seriesArr.length > 0 && seriesArr[0]?.['type'] == 'gauge') {
			drawGaugeOption(ctx, cw, ch, option, tokens)
			return hit
		}
		if (seriesArr.length > 0 && seriesArr[0] != null) {
			const s0 = seriesArr[0]
			const optTypeRaw = String(s0['type'] ?? type)
			const xAxisRaw = option['xAxis']
			const xAxisObj = Array.isArray(xAxisRaw) ? (xAxisRaw[0] as Record<string, any>) : (xAxisRaw as Record<string, any>)
			const xLabels = Array.isArray(xAxisObj?.['data']) ? (xAxisObj['data'] as any[]) : []
			const s0Data = Array.isArray(s0['data']) ? (s0['data'] as any[]) : []
			const mapped0: Record<string, any>[] = []
			for (let i = 0; i < s0Data.length; i++) {
				const d = s0Data[i]
				if (d != null && typeof d == 'object') {
					mapped0.push({
						label: String(d['name'] ?? d['label'] ?? xLabels[i] ?? (i + 1).toString()),
						value: toNum(d['value']),
					})
				} else {
					mapped0.push({
						label: String(xLabels[i] ?? (i + 1).toString()),
						value: toNum(d),
					})
				}
			}
			const mapped1: Record<string, any>[] = []
			if (seriesArr.length > 1 && Array.isArray(seriesArr[1]?.['data'])) {
				const s1Data = seriesArr[1]['data'] as any[]
				for (let i = 0; i < s1Data.length; i++) {
					const d = s1Data[i]
					mapped1.push({
						label: String(xLabels[i] ?? (i + 1).toString()),
						value: d != null && typeof d == 'object' ? toNum(d['value']) : toNum(d),
					})
				}
			}
			if (mapped0.length > 0) {
				let mappedType = optTypeRaw
				if (optTypeRaw == 'pie' && Array.isArray(s0['radius'])) mappedType = 'ring'
				else if (optTypeRaw == 'line' && s0['areaStyle'] != null) mappedType = 'area'
				return paintMpCanvasChart({
					...input,
					type: mappedType,
					option: null,
					list: mapped0,
					compareList: mapped1,
				})
			}
		}
	}

	const n = list.length
	if (n == 0) return hit

	const fsAxis = tokens.largeScale ? 12 : 11
	const fsLabel = tokens.largeScale ? 12 : 10
	const c0 = tokens.palette[0]
	const c1 = tokens.palette[1 % tokens.palette.length]

	if (type == 'pie' || type == 'ring') {
		hit.isPie = true
		let total = 0
		for (let i = 0; i < n; i++) total += Math.max(0, rowVal(list[i]))
		if (total <= 0) return hit
		const isRing = type == 'ring'
		const legendH = input.showLegend ? 28 : 0
		const cx = cw / 2
		const cy = (ch - legendH) / 2
		let maxLabelW = 0
		if (input.showLabel && !isRing) {
			ctx.font = fsAxis.toString() + 'px sans-serif'
			for (let i = 0; i < n; i++) {
				const v = Math.max(0, rowVal(list[i]))
				const text = rowLabel(list[i]) + ' ' + Math.round((v / total) * 100).toString() + '%'
				const measured = ctx.measureText(text).width
				const est = measured > 0 ? measured : text.length * fsAxis * 0.85
				if (est > maxLabelW) maxLabelW = est
			}
		}
		const maxRByLabels = input.showLabel && !isRing ? Math.max(28, cw / 2 - maxLabelW - 16) : cw / 2
		const r = Math.max(24, Math.min(Math.min(cw, ch - legendH) * (input.showLabel && !isRing ? 0.26 : 0.36), maxRByLabels))
		hit.pieCx = cx
		hit.pieCy = cy
		hit.pieR = r
		let ang = -Math.PI / 2
		for (let i = 0; i < n; i++) {
			const v = Math.max(0, rowVal(list[i]))
			const sweep = (v / total) * Math.PI * 2
			const end = ang + sweep
			hit.pieStart.push(ang)
			hit.pieEnd.push(end)
			ctx.beginPath()
			ctx.moveTo(cx, cy)
			ctx.arc(cx, cy, input.selectedIndex == i ? r + 4 : r, ang, end)
			ctx.closePath()
			ctx.fillStyle = tokens.palette[i % tokens.palette.length]
			ctx.fill()
			ctx.strokeStyle = tokens.surfaceBg
			ctx.lineWidth = 2
			ctx.stroke()
			if (input.showLabel && !isRing) {
				const mid = (ang + end) / 2
				const text = rowLabel(list[i]) + ' ' + Math.round((v / total) * 100).toString() + '%'
				ctx.font = fsAxis.toString() + 'px sans-serif'
				const measured = ctx.measureText(text).width
				const tw = measured > 0 ? measured : text.length * fsAxis * 0.85
				const cosA = Math.cos(mid)
				const isRight = cosA >= 0
				let lx = cx + cosA * (r + 10)
				const ly = Math.max(fsAxis, Math.min(ch - legendH - fsAxis, cy + Math.sin(mid) * (r + 12)))
				const edgePad = 4
				if (isRight) {
					if (lx + tw > cw - edgePad) lx = Math.max(edgePad, cw - edgePad - tw)
					ctx.textAlign = 'left'
				} else {
					if (lx - tw < edgePad) lx = Math.min(cw - edgePad, edgePad + tw)
					ctx.textAlign = 'right'
				}
				ctx.fillStyle = tokens.textSecondary
				ctx.textBaseline = 'middle'
				ctx.fillText(text, lx, ly)
			}
			ang = end
		}
		if (isRing) {
			ctx.beginPath()
			ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2)
			ctx.fillStyle = tokens.surfaceBg
			ctx.fill()
			ctx.textAlign = 'center'
			ctx.textBaseline = 'middle'
			ctx.font = '700 ' + (tokens.largeScale ? '22' : '20') + 'px sans-serif'
			ctx.fillStyle = tokens.textPrimary
			ctx.fillText(formatChartValue(total), cx, cy - 8)
			ctx.font = '500 ' + fsAxis.toString() + 'px sans-serif'
			ctx.fillStyle = tokens.textMuted
			ctx.fillText(input.totalLabel, cx, cy + 12)
		}
		if (input.showLegend) {
			ctx.font = fsAxis.toString() + 'px sans-serif'
			ctx.textBaseline = 'middle'
			ctx.textAlign = 'left'
			const itemW = cw / Math.max(1, n)
			const ly = ch - 14
			for (let i = 0; i < n; i++) {
				const lx = itemW * i + itemW * 0.2
				ctx.beginPath()
				ctx.arc(lx, ly, 4, 0, Math.PI * 2)
				ctx.fillStyle = tokens.palette[i % tokens.palette.length]
				ctx.fill()
				ctx.fillStyle = tokens.textSecondary
				ctx.fillText(rowLabel(list[i]), lx + 8, ly)
			}
		}
		return hit
	}

	if (type == 'radar') {
		const cx = cw / 2
		const cy = ch / 2 + 4
		const r = Math.min(cw, ch) * 0.32
		let maxV = 0
		for (let i = 0; i < n; i++) maxV = Math.max(maxV, rowVal(list[i]))
		const top = maxV > 0 ? Math.ceil(maxV / 10) * 10 : 100
		for (let ring = 1; ring <= 4; ring++) {
			const rr = (r * ring) / 4
			ctx.beginPath()
			for (let i = 0; i < n; i++) {
				const a = -Math.PI / 2 + (Math.PI * 2 * i) / n
				const x = cx + Math.cos(a) * rr
				const y = cy + Math.sin(a) * rr
				if (i == 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.closePath()
			ctx.strokeStyle = tokens.gridLine
			ctx.lineWidth = 1
			ctx.stroke()
		}
		ctx.font = fsAxis.toString() + 'px sans-serif'
		ctx.textBaseline = 'middle'
		for (let i = 0; i < n; i++) {
			const a = -Math.PI / 2 + (Math.PI * 2 * i) / n
			ctx.beginPath()
			ctx.moveTo(cx, cy)
			ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
			ctx.strokeStyle = tokens.gridLine
			ctx.stroke()
			ctx.fillStyle = tokens.textSecondary
			ctx.textAlign = Math.abs(Math.cos(a)) < 0.2 ? 'center' : Math.cos(a) > 0 ? 'left' : 'right'
			ctx.fillText(rowLabel(list[i]), cx + Math.cos(a) * (r + 14), cy + Math.sin(a) * (r + 14))
		}
		ctx.beginPath()
		for (let i = 0; i < n; i++) {
			const a = -Math.PI / 2 + (Math.PI * 2 * i) / n
			const rr = (rowVal(list[i]) / top) * r
			const x = cx + Math.cos(a) * rr
			const y = cy + Math.sin(a) * rr
			if (i == 0) ctx.moveTo(x, y)
			else ctx.lineTo(x, y)
			hit.hitX.push(x - 12)
			hit.hitY.push(y - 12)
			hit.hitW.push(24)
			hit.hitH.push(24)
			hit.hitIndex.push(i)
		}
		ctx.closePath()
		ctx.fillStyle = hexToRgba(c0, 0.24)
		ctx.fill()
		ctx.strokeStyle = c0
		ctx.lineWidth = 2.2
		ctx.stroke()
		return hit
	}

	if (type == 'funnel') {
		const padX = 20
		const padY = 14
		const plotW = cw - padX * 2
		const plotH = ch - padY * 2
		const layerH = (plotH - (n - 1) * 4) / n
		ctx.font = '600 ' + fsAxis.toString() + 'px sans-serif'
		ctx.textAlign = 'center'
		ctx.textBaseline = 'middle'
		for (let i = 0; i < n; i++) {
			const topRatio = 0.96 - (i * 0.56) / Math.max(1, n)
			const botRatio = 0.96 - ((i + 1) * 0.56) / Math.max(1, n)
			const topW = plotW * topRatio
			const botW = plotW * Math.max(0.32, botRatio)
			const y0 = padY + i * (layerH + 4)
			const y1 = y0 + layerH
			ctx.beginPath()
			ctx.moveTo(cw / 2 - topW / 2, y0)
			ctx.lineTo(cw / 2 + topW / 2, y0)
			ctx.lineTo(cw / 2 + botW / 2, y1)
			ctx.lineTo(cw / 2 - botW / 2, y1)
			ctx.closePath()
			ctx.fillStyle = tokens.palette[i % tokens.palette.length]
			ctx.fill()
			hit.hitX.push(cw / 2 - topW / 2)
			hit.hitY.push(y0)
			hit.hitW.push(topW)
			hit.hitH.push(layerH)
			hit.hitIndex.push(i)
			if (input.showLabel) {
				ctx.fillStyle = '#ffffff'
				ctx.fillText(rowLabel(list[i]) + ' · ' + formatChartValue(rowVal(list[i])), cw / 2, y0 + layerH / 2)
			}
		}
		return hit
	}

	// 直角坐标系：line / area / bar / scatter
	const padL = tokens.largeScale ? 44 : 38
	const padR = 14
	const padT = input.showLabel ? 26 : 18
	const padB = tokens.largeScale ? 28 : 24
	const plotW = cw - padL - padR
	const plotH = ch - padT - padB

	if (type == 'scatter') {
		let xMin = toNum(list[0]['x'])
		let xMax = xMin
		let yMin = rowVal(list[0])
		let yMax = yMin
		for (let i = 1; i < n; i++) {
			const xv = toNum(list[i]['x'])
			const yv = rowVal(list[i])
			if (xv < xMin) xMin = xv
			if (xv > xMax) xMax = xv
			if (yv < yMin) yMin = yv
			if (yv > yMax) yMax = yv
		}
		const xSpan = xMax > xMin ? xMax - xMin : 1
		const yStep = niceStep((yMax > 0 ? yMax : 1) / 4)
		const yTop = Math.ceil(yMax / yStep) * yStep
		if (input.showGrid) {
			ctx.font = fsAxis.toString() + 'px sans-serif'
			ctx.textAlign = 'right'
			ctx.textBaseline = 'middle'
			ctx.setLineDash([3, 3])
			for (let k = 0; k <= 4; k++) {
				const y = padT + plotH - (plotH * k) / 4
				ctx.beginPath()
				ctx.moveTo(padL, y)
				ctx.lineTo(padL + plotW, y)
				ctx.strokeStyle = tokens.gridLine
				ctx.stroke()
				ctx.fillStyle = tokens.textMuted
				ctx.fillText(formatChartValue((yTop * k) / 4), padL - 6, y)
			}
			ctx.setLineDash([])
		}
		for (let i = 0; i < n; i++) {
			const px = padL + ((toNum(list[i]['x']) - xMin) / xSpan) * plotW
			const py = padT + plotH - (rowVal(list[i]) / (yTop > 0 ? yTop : 1)) * plotH
			const col = tokens.palette[i % tokens.palette.length]
			ctx.beginPath()
			ctx.arc(px, py, 6.5, 0, Math.PI * 2)
			ctx.fillStyle = hexToRgba(col, 0.82)
			ctx.fill()
			ctx.strokeStyle = col
			ctx.lineWidth = 1.5
			ctx.stroke()
			hit.hitX.push(px - 10)
			hit.hitY.push(py - 10)
			hit.hitW.push(20)
			hit.hitH.push(20)
			hit.hitIndex.push(i)
		}
		return hit
	}

	const hasCmp = compareList.length > 0
	const isStack = input.stack && hasCmp && (type == 'bar' || type == 'area')
	let maxV = 0
	for (let i = 0; i < n; i++) {
		const v0 = input.showSeries0 ? rowVal(list[i]) : 0
		const v1 = hasCmp && input.showSeries1 && i < compareList.length ? rowVal(compareList[i]) : 0
		const m = isStack ? v0 + v1 : Math.max(v0, v1)
		if (m > maxV) maxV = m
	}
	const step = niceStep((maxV > 0 ? maxV : 1) / 4)
	const topVal = Math.max(step * 4, Math.ceil(maxV / step) * step)
	const yOf = (val: number): number => padT + plotH - (val / (topVal > 0 ? topVal : 1)) * plotH

	ctx.font = fsAxis.toString() + 'px sans-serif'
	ctx.textBaseline = 'middle'
	if (input.showGrid) {
		ctx.textAlign = 'right'
		ctx.setLineDash([3, 3])
		for (let k = 0; k <= 4; k++) {
			const y = padT + plotH - (plotH * k) / 4
			ctx.beginPath()
			ctx.moveTo(padL, y)
			ctx.lineTo(padL + plotW, y)
			ctx.strokeStyle = tokens.gridLine
			ctx.lineWidth = 1
			ctx.stroke()
			ctx.fillStyle = tokens.textMuted
			ctx.fillText(formatChartValue((topVal * k) / 4), padL - 6, y)
		}
		ctx.setLineDash([])
	}
	// 仅绘底轴细线（去除沉重左轴竖框）
	ctx.beginPath()
	ctx.moveTo(padL, padT + plotH)
	ctx.lineTo(padL + plotW, padT + plotH)
	ctx.strokeStyle = tokens.axisLine
	ctx.lineWidth = 1
	ctx.stroke()

	const slot = plotW / n
	if (type == 'bar') {
		const showBoth = hasCmp && !isStack
		const barW = Math.min(24, slot * (showBoth ? 0.32 : 0.5))
		const gap = showBoth ? Math.max(3, Math.min(6, barW * 0.25)) : 0
		const groupW = showBoth ? barW * 2 + gap : barW
		for (let i = 0; i < n; i++) {
			const v0 = input.showSeries0 ? Math.max(0, rowVal(list[i])) : 0
			const v1 = hasCmp && input.showSeries1 && i < compareList.length ? Math.max(0, rowVal(compareList[i])) : 0
			const x = padL + slot * i + (slot - groupW) / 2
			const h0 = (v0 / topVal) * plotH
			const h1 = (v1 / topVal) * plotH
			if (isStack) {
				if (v0 > 0) {
					ctx.fillStyle = c0
					if (v1 > 0) {
						ctx.fillRect(x, padT + plotH - h0, barW, h0)
					} else {
						roundRectTop(ctx, x, padT + plotH - h0, barW, h0, 5)
						ctx.fill()
					}
				}
				if (v1 > 0) {
					roundRectTop(ctx, x, padT + plotH - h0 - h1, barW, h1, 5)
					ctx.fillStyle = c1
					ctx.fill()
				}
				hit.hitX.push(x)
				hit.hitY.push(padT + plotH - h0 - h1)
				hit.hitW.push(barW)
				hit.hitH.push(Math.max(8, h0 + h1))
				hit.hitIndex.push(i)
			} else {
				const x0 = x
				const x1 = x + barW + gap
				if (v0 > 0) {
					const grad0 = ctx.createLinearGradient(0, padT + plotH - h0, 0, padT + plotH)
					grad0.addColorStop(0, c0)
					grad0.addColorStop(1, hexToRgba(c0, 0.78))
					roundRectTop(ctx, x0, padT + plotH - h0, barW, h0, 5)
					ctx.fillStyle = grad0
					ctx.fill()
				}
				if (showBoth && v1 > 0) {
					const grad1 = ctx.createLinearGradient(0, padT + plotH - h1, 0, padT + plotH)
					grad1.addColorStop(0, c1)
					grad1.addColorStop(1, hexToRgba(c1, 0.78))
					roundRectTop(ctx, x1, padT + plotH - h1, barW, h1, 5)
					ctx.fillStyle = grad1
					ctx.fill()
				}
				const maxH = Math.max(h0, showBoth ? h1 : 0)
				hit.hitX.push(x0)
				hit.hitY.push(padT + plotH - maxH)
				hit.hitW.push(groupW)
				hit.hitH.push(Math.max(8, maxH))
				hit.hitIndex.push(i)
			}
		}
	} else {
		const px: number[] = []
		const py: number[] = []
		for (let i = 0; i < n; i++) {
			px.push(padL + slot * i + slot / 2)
			py.push(yOf(input.showSeries0 ? rowVal(list[i]) : 0))
		}
		if (n > 1 && input.showSeries0) {
			const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH)
			grad.addColorStop(0, hexToRgba(c0, type == 'area' ? 0.28 : 0.10))
			grad.addColorStop(1, hexToRgba(c0, 0.01))
			ctx.beginPath()
			ctx.moveTo(px[0], padT + plotH)
			for (let i = 0; i < n; i++) {
				if (input.smooth && i > 0) {
					const mx = (px[i - 1] + px[i]) / 2
					ctx.bezierCurveTo(mx, py[i - 1], mx, py[i], px[i], py[i])
				} else {
					ctx.lineTo(px[i], py[i])
				}
			}
			ctx.lineTo(px[n - 1], padT + plotH)
			ctx.closePath()
			ctx.fillStyle = grad
			ctx.fill()

			ctx.beginPath()
			for (let i = 0; i < n; i++) {
				if (i == 0) ctx.moveTo(px[i], py[i])
				else if (input.smooth) {
					const mx = (px[i - 1] + px[i]) / 2
					ctx.bezierCurveTo(mx, py[i - 1], mx, py[i], px[i], py[i])
				} else ctx.lineTo(px[i], py[i])
			}
			ctx.strokeStyle = c0
			ctx.lineWidth = 2.4
			ctx.stroke()

		}
		if (input.showSeries0) {
			for (let i = 0; i < n; i++) {
				ctx.beginPath()
				ctx.arc(px[i], py[i], 3.2, 0, Math.PI * 2)
				ctx.fillStyle = c0
				ctx.fill()
				ctx.strokeStyle = tokens.surfaceBg
				ctx.lineWidth = 1.8
				ctx.stroke()
				hit.hitX.push(px[i] - slot / 2)
				hit.hitY.push(padT)
				hit.hitW.push(slot)
				hit.hitH.push(plotH)
				hit.hitIndex.push(i)
				if (input.showLabel) {
					ctx.font = fsLabel.toString() + 'px sans-serif'
					ctx.fillStyle = tokens.textSecondary
					ctx.textAlign = 'center'
					ctx.fillText(formatChartValue(rowVal(list[i])), px[i], py[i] - 11)
				}
			}
		}
		if (hasCmp && input.showSeries1) {
			const n1 = Math.min(n, compareList.length)
			const py1: number[] = []
			for (let i = 0; i < n1; i++) {
				const base = isStack && input.showSeries0 ? rowVal(list[i]) : 0
				py1.push(yOf(base + rowVal(compareList[i])))
			}
			if (n1 > 1) {
				if (type == 'area') {
					const grad1 = ctx.createLinearGradient(0, padT, 0, padT + plotH)
					grad1.addColorStop(0, hexToRgba(c1, 0.22))
					grad1.addColorStop(1, hexToRgba(c1, 0.01))
					ctx.beginPath()
					ctx.moveTo(px[0], padT + plotH)
					for (let i = 0; i < n1; i++) {
						if (input.smooth && i > 0) {
							const mx = (px[i - 1] + px[i]) / 2
							ctx.bezierCurveTo(mx, py1[i - 1], mx, py1[i], px[i], py1[i])
						} else ctx.lineTo(px[i], py1[i])
					}
					ctx.lineTo(px[n1 - 1], padT + plotH)
					ctx.closePath()
					ctx.fillStyle = grad1
					ctx.fill()
				}
				ctx.beginPath()
				for (let i = 0; i < n1; i++) {
					if (i == 0) ctx.moveTo(px[i], py1[i])
					else if (input.smooth) {
						const mx = (px[i - 1] + px[i]) / 2
						ctx.bezierCurveTo(mx, py1[i - 1], mx, py1[i], px[i], py1[i])
					} else ctx.lineTo(px[i], py1[i])
				}
				ctx.strokeStyle = c1
				ctx.lineWidth = 2.2
				ctx.stroke()

			}
			for (let i = 0; i < n1; i++) {
				ctx.beginPath()
				ctx.arc(px[i], py1[i], 3, 0, Math.PI * 2)
				ctx.fillStyle = c1
				ctx.fill()
				ctx.strokeStyle = tokens.surfaceBg
				ctx.lineWidth = 1.6
				ctx.stroke()
				if (!input.showSeries0) {
					hit.hitX.push(px[i] - slot / 2)
					hit.hitY.push(padT)
					hit.hitW.push(slot)
					hit.hitH.push(plotH)
					hit.hitIndex.push(i)
				}
			}
		}
	}

	ctx.font = fsAxis.toString() + 'px sans-serif'
	ctx.fillStyle = tokens.textSecondary
	ctx.textAlign = 'center'
	const stride = n > 6 ? Math.ceil(n / 6) : 1
	const minLabelGap = 10
	let lastLabelRight = -10000
	for (let i = 0; i < n; i += stride) {
		const lbl = rowLabel(list[i])
		if (lbl.length == 0) continue
		let lblW = lbl.length * fsAxis
		if (typeof ctx.measureText == 'function') {
			const m = ctx.measureText(lbl)
			if (m != null && typeof m.width == 'number' && m.width > 0) {
				lblW = m.width
			}
		}
		let drawX = padL + slot * i + slot / 2
		const minCenter = padL + lblW / 2 - 2
		const maxCenter = cw - 4 - lblW / 2
		if (drawX < minCenter) drawX = minCenter
		if (drawX > maxCenter) drawX = maxCenter
		const drawLeft = drawX - lblW / 2
		if (drawLeft < lastLabelRight + minLabelGap) {
			continue
		}
		ctx.fillText(lbl, drawX, padT + plotH + 14)
		lastLabelRight = drawLeft + lblW
	}
	return hit
}
