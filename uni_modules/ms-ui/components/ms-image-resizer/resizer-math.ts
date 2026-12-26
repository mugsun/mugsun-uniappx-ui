/**
 * ms-image-resizer 纯 TS 几何计算工具（零 DOM/Canvas 依赖）。
 */

export type Point2D = {
	x: number
	y: number
}

export type Offset2D = {
	x: number
	y: number
}

export type CoverSize = {
	/** 未旋转时图片绘制宽 */
	drawW: number
	/** 未旋转时图片绘制高 */
	drawH: number
	/** 旋转后视觉外接宽 */
	boundW: number
	/** 旋转后视觉外接高 */
	boundH: number
}

export type PinchResult = {
	scale: number
	offsetX: number
	offsetY: number
}

export type CropFrame = {
	left: number
	top: number
	width: number
	height: number
}

export type StageBounds = {
	width: number
	height: number
	pad: number
}

export type CornerKey = 'tl' | 'tr' | 'bl' | 'br'

function clampValue(val: number, minVal: number, maxVal: number): number {
	if (val < minVal) return minVal
	if (val > maxVal) return maxVal
	return val
}

/** 规范化角度至 0 / 90 / 180 / 270 */
export function normalizeRotation(deg: number): number {
	const snapped = Math.round(deg / 90) * 90
	const mod = ((snapped % 360) + 360) % 360
	return mod
}

/** 顺时针旋转平移偏移量（用于放大平移后点 90° 旋转保持聚焦点连贯） */
export function rotateOffset90(offsetX: number, offsetY: number, stepDeg: number): Offset2D {
	const mod = normalizeRotation(stepDeg)
	if (mod == 90) {
		return { x: -offsetY, y: offsetX } as Offset2D
	}
	if (mod == 180) {
		return { x: -offsetX, y: -offsetY } as Offset2D
	}
	if (mod == 270) {
		return { x: offsetY, y: -offsetX } as Offset2D
	}
	return { x: offsetX, y: offsetY } as Offset2D
}

/** 按 90° 奇数次互换逻辑宽高，计算铺满裁剪框的最小基准尺寸 */
export function calcCoverSize(
	imgW: number,
	imgH: number,
	boxW: number,
	boxH: number,
	rotation: number,
): CoverSize {
	if (imgW <= 0 || imgH <= 0 || boxW <= 0 || boxH <= 0) {
		return {
			drawW: 0,
			drawH: 0,
			boundW: 0,
			boundH: 0,
		} as CoverSize
	}
	const rot = normalizeRotation(rotation)
	const swapped = rot == 90 || rot == 270
	const effW = swapped ? imgH : imgW
	const effH = swapped ? imgW : imgH
	const rw = boxW / effW
	const rh = boxH / effH
	const ratio = rw > rh ? rw : rh
	return {
		drawW: imgW * ratio,
		drawH: imgH * ratio,
		boundW: effW * ratio,
		boundH: effH * ratio,
	} as CoverSize
}

/** 平移与旋转后防露边钳位 */
export function clampTranslate(
	dx: number,
	dy: number,
	imgBoundW: number,
	imgBoundH: number,
	boxW: number,
	boxH: number,
): Offset2D {
	const maxX = Math.max(0, (imgBoundW - boxW) / 2)
	const maxY = Math.max(0, (imgBoundH - boxH) / 2)
	return {
		x: clampValue(dx, -maxX, maxX),
		y: clampValue(dy, -maxY, maxY),
	} as Offset2D
}

/**
 * 双指捏合缩放与中点位移计算：
 * 当提供 cropCenter（裁剪框中心在屏幕坐标中的位置）时，围绕双指实际捏合中点（pivot）缩放，局部放大不跑偏。
 */
export function calcPinch(
	p1Start: Point2D,
	p2Start: Point2D,
	p1Now: Point2D,
	p2Now: Point2D,
	baseScale: number,
	baseOffset: Offset2D,
	minScale: number,
	maxScale: number,
	cropCenter?: Point2D | null,
): PinchResult {
	const sdx = p2Start.x - p1Start.x
	const sdy = p2Start.y - p1Start.y
	const startDist = Math.sqrt(sdx * sdx + sdy * sdy)
	if (startDist < 1) {
		return {
			scale: baseScale,
			offsetX: baseOffset.x,
			offsetY: baseOffset.y,
		} as PinchResult
	}
	const ndx = p2Now.x - p1Now.x
	const ndy = p2Now.y - p1Now.y
	const nowDist = Math.sqrt(ndx * ndx + ndy * ndy)
	const rawScale = baseScale * (nowDist / startDist)
	const nextScale = clampValue(rawScale, minScale, maxScale)
	const midStartX = (p1Start.x + p2Start.x) / 2
	const midStartY = (p1Start.y + p2Start.y) / 2
	const midNowX = (p1Now.x + p2Now.x) / 2
	const midNowY = (p1Now.y + p2Now.y) / 2
	const factor = baseScale > 0 ? nextScale / baseScale : 1
	const pivotX = cropCenter != null ? midStartX - cropCenter.x : 0
	const pivotY = cropCenter != null ? midStartY - cropCenter.y : 0
	return {
		scale: nextScale,
		offsetX: pivotX + (baseOffset.x - pivotX) * factor + (midNowX - midStartX),
		offsetY: pivotY + (baseOffset.y - pivotY) * factor + (midNowY - midStartY),
	} as PinchResult
}

/** 在舞台区域内计算居中初始裁剪框 */
export function fitInitialFrame(
	reqW: number,
	reqH: number,
	stage: StageBounds,
	minSize: number,
	aspectRatio: number,
): CropFrame {
	const safeMin = minSize > 24 ? minSize : 24
	const availW = Math.max(safeMin, stage.width - stage.pad * 2)
	const availH = Math.max(safeMin, stage.height - stage.pad * 2)
	let w = reqW > 0 ? reqW : 240
	let h = reqH > 0 ? reqH : 240
	if (aspectRatio > 0) {
		h = w / aspectRatio
	}
	if (w > availW) {
		const r = availW / w
		w = availW
		if (aspectRatio > 0) {
			h = h * r
		}
	}
	if (h > availH) {
		const r = availH / h
		h = availH
		if (aspectRatio > 0) {
			w = w * r
		}
	}
	if (aspectRatio > 0) {
		const minW = Math.max(safeMin, safeMin * aspectRatio)
		const maxW = Math.min(availW, availH * aspectRatio)
		if (maxW >= minW) {
			w = clampValue(w, minW, maxW)
		} else {
			w = Math.max(24, maxW)
		}
		h = w / aspectRatio
	} else {
		w = clampValue(w, Math.min(safeMin, availW), availW)
		h = clampValue(h, Math.min(safeMin, availH), availH)
	}
	const rw = Math.round(w)
	const rh = Math.round(h)
	return {
		left: Math.round((stage.width - rw) / 2),
		top: Math.round((stage.height - rh) / 2),
		width: rw,
		height: rh,
	} as CropFrame
}

/** 舞台尺寸微调时在边界内温和钳制用户现有裁剪框，不粗暴重置 */
export function clampExistingFrame(frame: CropFrame, stage: StageBounds, minSize: number, aspectRatio: number): CropFrame {
	const safeMin = minSize > 24 ? minSize : 24
	const availW = Math.max(safeMin, stage.width - stage.pad * 2)
	const availH = Math.max(safeMin, stage.height - stage.pad * 2)
	let w = Math.min(frame.width, availW)
	let h = Math.min(frame.height, availH)
	if (aspectRatio > 0) {
		if (w / aspectRatio > availH) {
			h = availH
			w = h * aspectRatio
		} else {
			h = w / aspectRatio
		}
	}
	const rw = Math.max(24, Math.round(w))
	const rh = Math.max(24, Math.round(h))
	const maxL = Math.max(stage.pad, stage.width - stage.pad - rw)
	const maxT = Math.max(stage.pad, stage.height - stage.pad - rh)
	return {
		left: Math.round(clampValue(frame.left, stage.pad, maxL)),
		top: Math.round(clampValue(frame.top, stage.pad, maxT)),
		width: rw,
		height: rh,
	} as CropFrame
}

/** 四角拖拽钳位（支持舞台边界限制、最小尺寸下限与可选宽高比锁定） */
export function clampCornerResize(
	corner: CornerKey,
	deltaX: number,
	deltaY: number,
	frame: CropFrame,
	stage: StageBounds,
	minSize: number,
	aspectRatio: number,
): CropFrame {
	const safeMin = minSize > 24 ? minSize : 24
	const fromLeft = corner == 'tl' || corner == 'bl'
	const fromTop = corner == 'tl' || corner == 'tr'
	const anchorX = fromLeft ? frame.left + frame.width : frame.left
	const anchorY = fromTop ? frame.top + frame.height : frame.top

	const maxW = fromLeft ? anchorX - stage.pad : stage.width - stage.pad - anchorX
	const maxH = fromTop ? anchorY - stage.pad : stage.height - stage.pad - anchorY
	const safeMaxW = maxW > 24 ? maxW : 24
	const safeMaxH = maxH > 24 ? maxH : 24

	const rawW = fromLeft ? frame.width - deltaX : frame.width + deltaX
	const rawH = fromTop ? frame.height - deltaY : frame.height + deltaY

	let nextW = clampValue(rawW, Math.min(safeMin, safeMaxW), safeMaxW)
	let nextH = clampValue(rawH, Math.min(safeMin, safeMaxH), safeMaxH)

	if (aspectRatio > 0) {
		const minW = Math.max(safeMin, safeMin * aspectRatio)
		const maxWAllowed = Math.min(safeMaxW, safeMaxH * aspectRatio)
		const drivenW =
			Math.abs(deltaX) >= Math.abs(deltaY) * aspectRatio ? rawW : rawH * aspectRatio
		if (maxWAllowed >= minW) {
			nextW = clampValue(drivenW, minW, maxWAllowed)
		} else {
			nextW = Math.max(24, maxWAllowed)
		}
		nextH = nextW / aspectRatio
	}

	const rw = Math.round(nextW)
	const rh = Math.round(nextH)
	const nextLeft = fromLeft ? Math.round(anchorX - rw) : Math.round(anchorX)
	const nextTop = fromTop ? Math.round(anchorY - rh) : Math.round(anchorY)

	return {
		left: nextLeft,
		top: nextTop,
		width: rw,
		height: rh,
	} as CropFrame
}
