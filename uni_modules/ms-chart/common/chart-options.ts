/**
 * ms-chart 语义选项编译器：将简明业务 props 自动编译为旗舰级 Apache ECharts 6 配置，
 * 同时支持外部直传完整 ECharts `:option` 并自动同步亮色 / 曜石黑暗黑 / 品牌色与适老化大字。
 */

import { msColorWithAlpha } from '../../ms-ui/common/color'

export type MsChartThemeTokens = {
	dark: boolean
	largeScale: boolean
	primary: string
	isWeb: boolean
	palette: string[]
	surfaceBg: string
	textPrimary: string
	textSecondary: string
	textMuted: string
	gridLine: string
	axisLine: string
	tooltipBg: string
	tooltipBorder: string
	tooltipText: string
}

export type MsChartBuildParams = {
	type: string
	list: Record<string, any>[]
	compareList: Record<string, any>[]
	showGrid: boolean
	showLabel: boolean
	showLegend: boolean
	smooth: boolean
	showTip: boolean
	stack: boolean
	seriesName: string
	compareName: string
	showSeries0: boolean
	showSeries1: boolean
	totalLabel: string
	tokens: MsChartThemeTokens
}

function toFiniteNum(v: any): number {
	if (v == null) return 0
	const n = Number(v)
	return Number.isFinite(n) ? n : 0
}

function labelOf(row: Record<string, any> | null | undefined): string {
	if (row == null) return ''
	const v = row['label'] ?? row['name']
	return v == null ? '' : String(v)
}

function valueOf(row: Record<string, any> | null | undefined): number {
	if (row == null) return 0
	if (row['value'] != null) return toFiniteNum(row['value'])
	return toFiniteNum(row['y'])
}

function scatterXOf(row: Record<string, any> | null | undefined, idx: number): number {
	if (row == null) return idx
	if (row['x'] != null) return toFiniteNum(row['x'])
	return idx
}

export function formatChartValue(v: number): string {
	const abs = Math.abs(v)
	if (abs >= 10000) {
		return (Math.round(v / 100) / 100).toString() + 'w'
	}
	if (abs >= 1000) {
		return (Math.round(v / 100) / 10).toString() + 'k'
	}
	if (v == Math.floor(v)) {
		return v.toString()
	}
	return (Math.round(v * 10) / 10).toString()
}

export function hexToRgba(raw: string, alpha: number): string {
	return msColorWithAlpha(raw, alpha, '22, 119, 255')
}

export function buildThemeTokens(
	dark: boolean,
	largeScale: boolean,
	primary: string,
	customPalette: string[],
	isWeb: boolean,
): MsChartThemeTokens {
	const curated = dark
		? [primary, '#34d399', '#818cf8', '#fbbf24', '#fb7185', '#22d3ee', '#a78bfa', '#2dd4bf']
		: [primary, '#10b981', '#6366f1', '#f59e0b', '#f43f5e', '#06b6d4', '#8b5cf6', '#14b8a6']
	return {
		dark,
		largeScale,
		primary,
		isWeb,
		palette: customPalette.length > 0 ? customPalette : curated,
		surfaceBg: dark ? '#1c1c1e' : '#ffffff',
		textPrimary: dark ? '#f4f4f5' : '#18181b',
		textSecondary: dark ? '#a1a1aa' : '#52525b',
		textMuted: dark ? '#71717a' : '#71717a',
		gridLine: dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.07)',
		axisLine: dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.12)',
		tooltipBg: dark ? 'rgba(28, 28, 32, 0.94)' : 'rgba(255, 255, 255, 0.96)',
		tooltipBorder: dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.08)',
		tooltipText: dark ? '#f4f4f5' : '#18181b',
	}
}

function verticalGradient(topColor: string, bottomColor: string): Record<string, any> {
	return {
		type: 'linear',
		x: 0,
		y: 0,
		x2: 0,
		y2: 1,
		colorStops: [
			{ offset: 0, color: topColor },
			{ offset: 1, color: bottomColor },
		],
	}
}

function baseTooltip(tokens: MsChartThemeTokens, trigger: 'axis' | 'item'): Record<string, any> {
	return {
		trigger,
		confine: true,
		renderMode: 'richText',
		backgroundColor: tokens.tooltipBg,
		borderColor: tokens.tooltipBorder,
		borderWidth: 1,
		padding: [8, 12],
		textStyle: {
			color: tokens.tooltipText,
			fontSize: tokens.largeScale ? 13 : 12,
		},
	}
}

/** 融合外部自定义 ECharts Option 与 ms-ui 主题默认配置 */
export function normalizeCustomOption(
	rawOption: Record<string, any>,
	tokens: MsChartThemeTokens,
): Record<string, any> {
	const out: Record<string, any> = {}
	if (rawOption == null || typeof rawOption != 'object' || Array.isArray(rawOption)) return out
	const keys = Object.keys(rawOption)
	for (let i = 0; i < keys.length; i++) {
		out[keys[i]] = rawOption[keys[i]]
	}
	if (out['backgroundColor'] == null) {
		out['backgroundColor'] = 'transparent'
	}
	if (out['color'] == null) {
		out['color'] = tokens.palette
	}
	if (out['textStyle'] == null) {
		out['textStyle'] = {
			color: tokens.textSecondary,
			fontFamily: 'sans-serif',
		}
	}
	if (out['tooltip'] != null && typeof out['tooltip'] == 'object') {
		const tip: Record<string, any> = {}
		const srcTip = out['tooltip'] as Record<string, any>
		const tKeys = Object.keys(srcTip)
		for (let i = 0; i < tKeys.length; i++) {
			tip[tKeys[i]] = srcTip[tKeys[i]]
		}
		if (tip['confine'] == null) tip['confine'] = true
		if (tip['renderMode'] == null) tip['renderMode'] = 'richText'
		if (tip['backgroundColor'] == null) tip['backgroundColor'] = tokens.tooltipBg
		if (tip['borderColor'] == null) tip['borderColor'] = tokens.tooltipBorder
		if (tip['textStyle'] == null) {
			tip['textStyle'] = { color: tokens.tooltipText, fontSize: tokens.largeScale ? 13 : 12 }
		}
		out['tooltip'] = tip
	}
	return out
}

/** 将简明 ms-chart props 编译为现代高颜值 ECharts 6 Option */
export function buildMsChartOption(params: MsChartBuildParams): Record<string, any> {
	const { type, list, compareList, tokens } = params
	const fsAxis = tokens.largeScale ? 12 : 11
	const fsLabel = tokens.largeScale ? 12 : 10
	const c0 = tokens.palette[0]
	const c1 = tokens.palette[1 % tokens.palette.length]

	if (type == 'pie' || type == 'ring') {
		const isRing = type == 'ring'
		let total = 0
		const pieData: Record<string, any>[] = []
		for (let i = 0; i < list.length; i++) {
			const val = valueOf(list[i])
			total = total + val
			pieData.push({
				name: labelOf(list[i]),
				value: val,
			})
		}
		const radius = isRing
			? (params.showLegend ? ['50%', '72%'] : ['52%', '74%'])
			: (params.showLabel ? ['0%', '46%'] : ['0%', '72%'])
		const centerY = params.showLegend ? '45%' : '50%'
		const opt: Record<string, any> = {
			backgroundColor: 'transparent',
			color: tokens.palette,
			animationDuration: 480,
			animationEasing: 'cubicOut',
			tooltip: baseTooltip(tokens, 'item'),
			series: [
				{
					type: 'pie',
					radius,
					center: ['50%', centerY],
					avoidLabelOverlap: true,
					padAngle: isRing ? 2 : 1,
					itemStyle: {
						borderRadius: 6,
						borderColor: tokens.surfaceBg,
						borderWidth: 2,
					},
					label: {
						show: params.showLabel,
						color: tokens.textSecondary,
						fontSize: fsAxis,
						formatter: (p: any): string => {
							const name = p != null && p.name != null ? String(p.name) : ''
							const pct = p != null && typeof p.percent == 'number' ? Math.round(p.percent) : 0
							return name + ' ' + pct.toString() + '%'
						},
					},
					labelLine: {
						show: params.showLabel,
						length: 8,
						length2: 8,
						smooth: 0.2,
						lineStyle: { color: tokens.axisLine },
					},
					emphasis: {
						scale: true,
						scaleSize: 5,
					},
					data: pieData,
				},
			],
		}
		if (isRing && total > 0) {
			opt['title'] = {
				text: formatChartValue(total),
				subtext: params.totalLabel,
				left: 'center',
				top: params.showLegend ? '36%' : '41%',
				itemGap: 3,
				textStyle: {
					fontSize: tokens.largeScale ? 22 : 20,
					fontWeight: 700,
					color: tokens.textPrimary,
				},
				subtextStyle: {
					fontSize: tokens.largeScale ? 12 : 11,
					color: tokens.textMuted,
				},
			}
		}
		if (params.showLegend) {
			opt['legend'] = {
				bottom: 4,
				left: 'center',
				icon: 'circle',
				itemWidth: 8,
				itemHeight: 8,
				itemGap: 14,
				textStyle: {
					color: tokens.textSecondary,
					fontSize: fsAxis,
				},
			}
		}
		return opt
	}

	if (type == 'radar') {
		let maxV = 0
		const values: number[] = []
		const indicators: Record<string, any>[] = []
		for (let i = 0; i < list.length; i++) {
			const v = valueOf(list[i])
			if (v > maxV) maxV = v
			values.push(v)
		}
		const ceilMax = maxV > 0 ? Math.ceil(maxV / 10) * 10 : 100
		for (let i = 0; i < list.length; i++) {
			indicators.push({
				name: labelOf(list[i]),
				max: ceilMax,
			})
		}
		return {
			backgroundColor: 'transparent',
			color: [c0],
			animationDuration: 480,
			tooltip: baseTooltip(tokens, 'item'),
			radar: {
				radius: '64%',
				center: ['50%', '52%'],
				splitNumber: 4,
				axisName: {
					color: tokens.textSecondary,
					fontSize: fsAxis,
				},
				splitLine: {
					lineStyle: { color: tokens.gridLine },
				},
				axisLine: {
					lineStyle: { color: tokens.gridLine },
				},
				splitArea: {
					areaStyle: {
						color: tokens.dark
							? ['rgba(255,255,255,0.03)', 'rgba(255,255,255,0.01)']
							: ['rgba(15,23,42,0.025)', 'rgba(15,23,42,0.005)'],
					},
				},
				indicator: indicators,
			},
			series: [
				{
					type: 'radar',
					symbol: 'circle',
					symbolSize: 6,
					lineStyle: { width: 2.2, color: c0 },
					itemStyle: { color: c0, borderColor: tokens.surfaceBg, borderWidth: 1.5 },
					areaStyle: {
						color: verticalGradient(hexToRgba(c0, 0.34), hexToRgba(c0, 0.08)),
					},
					data: [{ value: values, name: params.seriesName }],
				},
			],
		}
	}

	if (type == 'scatter') {
		const pts: Record<string, any>[] = []
		for (let i = 0; i < list.length; i++) {
			const col = tokens.palette[i % tokens.palette.length]
			pts.push({
				name: labelOf(list[i]),
				value: [scatterXOf(list[i], i), valueOf(list[i])],
				itemStyle: {
					color: hexToRgba(col, 0.85),
					borderColor: col,
					borderWidth: 1.5,
				},
			})
		}
		return {
			backgroundColor: 'transparent',
			animationDuration: 450,
			tooltip: baseTooltip(tokens, 'item'),
			grid: {
				left: 14,
				right: 18,
				top: 22,
				bottom: 14,
				containLabel: true,
			},
			xAxis: {
				type: 'value',
				scale: true,
				axisLine: { lineStyle: { color: tokens.axisLine } },
				axisTick: { show: false },
				axisLabel: { color: tokens.textSecondary, fontSize: fsAxis },
				splitLine: { show: params.showGrid, lineStyle: { color: tokens.gridLine, type: 'dashed' } },
			},
			yAxis: {
				type: 'value',
				scale: true,
				axisLine: { show: false },
				axisTick: { show: false },
				axisLabel: { color: tokens.textSecondary, fontSize: fsAxis },
				splitLine: { show: params.showGrid, lineStyle: { color: tokens.gridLine, type: 'dashed' } },
			},
			series: [
				{
					type: 'scatter',
					symbolSize: 13,
					label: {
						show: params.showLabel,
						position: 'top',
						formatter: '{b}',
						color: tokens.textSecondary,
						fontSize: fsLabel,
					},
					emphasis: { scale: 1.35 },
					data: pts,
				},
			],
		}
	}

	if (type == 'funnel') {
		const fData: Record<string, any>[] = []
		const totalSteps = list.length
		for (let i = 0; i < totalSteps; i++) {
			const rawV = valueOf(list[i])
			// 使用温和递减视觉宽度值，避免首尾相差百倍时中间层缩成细条，同时原始值保留用于标签与浮层展示
			const visualWeight = Math.round(100 - (i * 64) / Math.max(1, totalSteps - 1))
			fData.push({
				name: labelOf(list[i]),
				value: visualWeight,
				rawValue: rawV,
			})
		}
		return {
			backgroundColor: 'transparent',
			color: tokens.palette,
			animationDuration: 480,
			tooltip: {
				...baseTooltip(tokens, 'item'),
				formatter: (p: any): string => {
					const nm = p?.name != null ? String(p.name) : ''
					const rv = p?.data?.rawValue != null ? Number(p.data.rawValue) : 0
					return nm + '：' + formatChartValue(rv)
				},
			},
			series: [
				{
					type: 'funnel',
					left: '8%',
					right: '8%',
					top: 14,
					bottom: 14,
					minSize: '34%',
					maxSize: '96%',
					sort: 'descending',
					gap: 4,
					itemStyle: {
						borderColor: tokens.surfaceBg,
						borderWidth: 1.5,
						borderRadius: 6,
					},
					label: {
						show: params.showLabel,
						position: 'inside',
						color: '#ffffff',
						fontSize: fsAxis,
						fontWeight: 600,
						formatter: (p: any): string => {
							const nm = p?.name != null ? String(p.name) : ''
							const rv = p?.data?.rawValue != null ? Number(p.data.rawValue) : 0
							return nm + ' · ' + formatChartValue(rv)
						},
					},
					emphasis: {
						label: { fontSize: fsAxis + 1 },
					},
					data: fData,
				},
			],
		}
	}

	// 直角坐标系：line / area / bar
	const labels: string[] = []
	const data0: number[] = []
	const data1: number[] = []
	const hasCompare = compareList.length > 0
	for (let i = 0; i < list.length; i++) {
		labels.push(labelOf(list[i]))
		data0.push(valueOf(list[i]))
		if (hasCompare) {
			data1.push(i < compareList.length ? valueOf(compareList[i]) : 0)
		}
	}

	const isBar = type == 'bar'
	const isArea = type == 'area'
	const isStack = params.stack && hasCompare && (isBar || isArea)
	const seriesList: Record<string, any>[] = []

	if (isBar) {
		const barRadiusTop = isStack && params.showSeries1 ? [0, 0, 0, 0] : [6, 6, 0, 0]
		if (params.showSeries0) {
			seriesList.push({
				name: params.seriesName,
				type: 'bar',
				stack: isStack ? 'total' : undefined,
				barMaxWidth: hasCompare && !isStack ? 16 : 24,
				barGap: '24%',
				itemStyle: {
					borderRadius: barRadiusTop,
					color: verticalGradient(c0, hexToRgba(c0, 0.78)),
				},
				label: {
					show: params.showLabel && (!isStack || !params.showSeries1),
					position: 'top',
					color: tokens.textSecondary,
					fontSize: fsLabel,
				},
				data: data0,
			})
		}
		if (hasCompare && params.showSeries1) {
			seriesList.push({
				name: params.compareName,
				type: 'bar',
				stack: isStack ? 'total' : undefined,
				barMaxWidth: !isStack ? 16 : 24,
				itemStyle: {
					borderRadius: [6, 6, 0, 0],
					color: verticalGradient(c1, hexToRgba(c1, 0.78)),
				},
				label: {
					show: params.showLabel && (!params.showSeries0 || isStack),
					position: 'top',
					color: tokens.textSecondary,
					fontSize: fsLabel,
				},
				data: data1,
			})
		}
	} else {
		if (params.showSeries0) {
			seriesList.push({
				name: params.seriesName,
				type: 'line',
				stack: isStack ? 'total' : undefined,
				smooth: params.smooth ? 0.38 : false,
				symbol: 'circle',
				symbolSize: list.length > 10 ? 5 : 6,
				showSymbol: list.length <= 14,
				lineStyle: {
					width: 2.5,
					color: c0,
				},
				itemStyle: {
					color: c0,
					borderColor: tokens.surfaceBg,
					borderWidth: 2,
				},
				areaStyle: isArea
					? {
							color: verticalGradient(hexToRgba(c0, tokens.dark ? 0.36 : 0.26), hexToRgba(c0, 0.01)),
						}
					: {
							color: verticalGradient(hexToRgba(c0, tokens.dark ? 0.14 : 0.09), hexToRgba(c0, 0.0)),
						},
				label: {
					show: params.showLabel,
					position: 'top',
					distance: 6,
					color: tokens.textSecondary,
					fontSize: fsLabel,
				},
				data: data0,
			})
		}
		if (hasCompare && params.showSeries1) {
			seriesList.push({
				name: params.compareName,
				type: 'line',
				stack: isStack ? 'total' : undefined,
				smooth: params.smooth ? 0.38 : false,
				symbol: 'circle',
				symbolSize: list.length > 10 ? 5 : 6,
				showSymbol: list.length <= 14,
				lineStyle: {
					width: 2.2,
					color: c1,
				},
				itemStyle: {
					color: c1,
					borderColor: tokens.surfaceBg,
					borderWidth: 2,
				},
				areaStyle: isArea
					? {
							color: verticalGradient(hexToRgba(c1, tokens.dark ? 0.30 : 0.22), hexToRgba(c1, 0.01)),
						}
					: undefined,
				label: {
					show: params.showLabel && !params.showSeries0,
					position: 'top',
					distance: 6,
					color: tokens.textSecondary,
					fontSize: fsLabel,
				},
				data: data1,
			})
		}
	}

	const tip = baseTooltip(tokens, 'axis')
	tip['axisPointer'] = isBar
		? { type: 'shadow', shadowStyle: { color: hexToRgba(c0, tokens.dark ? 0.12 : 0.06) } }
		: { type: 'line', lineStyle: { color: hexToRgba(c0, 0.45), type: 'dashed', width: 1 } }

	return {
		backgroundColor: 'transparent',
		color: tokens.palette,
		animationDuration: 460,
		animationEasing: 'cubicOut',
		tooltip: tip,
		grid: {
			left: 10,
			right: 14,
			top: params.showLabel ? 28 : 18,
			bottom: 10,
			containLabel: true,
		},
		xAxis: {
			type: 'category',
			boundaryGap: isBar,
			data: labels,
			axisLine: { lineStyle: { color: tokens.axisLine } },
			axisTick: { show: false },
			axisLabel: {
				color: tokens.textSecondary,
				fontSize: fsAxis,
				margin: 10,
				hideOverlap: true,
			},
		},
		yAxis: {
			type: 'value',
			splitNumber: 4,
			axisLine: { show: false },
			axisTick: { show: false },
			axisLabel: {
				color: tokens.textMuted,
				fontSize: fsAxis,
				margin: 10,
				formatter: (v: number): string => formatChartValue(v),
			},
			splitLine: {
				show: params.showGrid,
				lineStyle: {
					color: tokens.gridLine,
					type: 'dashed',
				},
			},
		},
		series: seriesList,
	}
}
