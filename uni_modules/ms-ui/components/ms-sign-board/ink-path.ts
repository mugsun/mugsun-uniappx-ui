/**
 * 签名板墨迹几何：把手指采样点换算成可以直接填充或描边的图形数据。
 * 只做数值计算，不碰画布，可以脱离页面单独验证。
 *
 * 做法：
 * - 相邻采样点的中点之间用二次曲线连接（采样点本身作控制点），笔迹在采样点处不出折角；
 * - 笔速、笔宽按经过的时间滤波，不按事件次数，采样率不同的设备写出来的粗细一致；
 * - 输出的四边形一律按屏幕上顺时针排列顶点，调用方画圆时也要显式指定顺时针；
 *   这样把一次移动产生的所有图形放进同一条路径、按非零环绕填充一次即可，图形之间只会叠加，不会抵消出空洞。
 */

/** 一笔（落笔到抬笔）的运行状态 */
export type InkStroke = {
	/** default / pen / pencil，落笔时定下，一笔之内不变 */
	pen: string
	/** 基准笔宽 px */
	base: number
	/** 上一个采样点 */
	prevX: number
	prevY: number
	/** 上一个采样点的时间 ms */
	prevTime: number
	/** 已经画到的位置，以及那里的笔宽 */
	tipX: number
	tipY: number
	tipWidth: number
	/** 滤波后的笔速 px/ms */
	speed: number
	/** 铅笔：距离上一组颗粒已经走过的路程 px */
	grainRun: number
	/** 铅笔颗粒的伪随机数种子：输入相同则颗粒相同 */
	seed: number
}

/**
 * 一次绘制用到的图形。
 * quads：每 8 个数一个四边形（四个顶点的 x、y）；discs：每 3 个数一个圆（圆心 x、y、半径）；
 * bands：铅笔的底色带，每 6 个数一段二次曲线（起点、控制点、终点），按基准笔宽半透明描边；
 * tone：这一段底色带的深浅系数（1 上下浮动），模拟下笔轻重不匀；
 * specks：铅笔颗粒，每 4 个数一个小方块（x、y、宽、高）。
 */
export type InkShapes = {
	quads: number[]
	discs: number[]
	bands: number[]
	tone: number
	specks: number[]
}

/** 移动不足这个距离的采样点忽略：太近的两点算出的方向和速度都是噪声 */
const MIN_MOVE = 1
/** 笔速滤波的时间常数 ms */
const SPEED_SETTLE_MS = 35
/** 笔宽跟随目标值的时间常数 ms：默认笔稳一些，钢笔跟手一些 */
const WIDTH_SETTLE_MS = 45
const NIB_SETTLE_MS = 30
/** 默认笔：写得再快，笔宽也不低于基准笔宽的这个比例 */
const ROUND_FLOOR = 0.3
/** 默认笔：笔速每增加这么多 px/ms，可变部分衰减到 1/e */
const ROUND_FALLOFF = 1.1
/**
 * 钢笔：笔尖长边相对基准笔宽的下限、可变部分、衰减速度。
 * 笔尖是扁的，粗细主要靠运笔方向拉开，笔速只负责其余部分，所以慢写时也不到基准笔宽。
 */
const NIB_FLOOR = 0.14
const NIB_SWING = 0.6
const NIB_FALLOFF = 0.65
/** 钢笔：笔尖是菱形，短轴 / 长轴 */
const NIB_ASPECT = 0.3
/** 钢笔：笔尖短半轴的下限 px，顺着长轴走笔时也能留下看得见的细线 */
const NIB_MIN_HALF = 0.4
/** 钢笔：笔尖长轴方向（屏幕坐标，y 向下），固定 45° */
const NIB_DIR_X = 0.7071067811865476
const NIB_DIR_Y = 0.7071067811865476
/** 曲线折成直线段时允许偏离曲线的最大距离 px */
const FLATNESS = 0.25
const MAX_STEPS = 24
/** 铅笔：每走这么多 px 撒一组颗粒，颗粒密度只跟路程有关，不跟采样率有关 */
const GRAIN_STEP = 3
/** 铅笔：每组颗粒的个数 = 基准笔宽 × 这个系数 */
const GRAIN_PER_WIDTH = 0.5
/** 铅笔：颗粒横向撒布范围相对笔宽的比例，略大于 1 让边缘不那么整齐 */
const GRAIN_SPREAD = 1.05
/** 伪随机数：线性同余，中间值不超过 2^32，各端结果一致 */
const RAND_MOD = 233280

export function newInkShapes(): InkShapes {
	return {
		quads: [] as number[],
		discs: [] as number[],
		bands: [] as number[],
		tone: 1,
		specks: [] as number[],
	} as InkShapes
}

/** 经过 dt 毫秒后向目标值靠拢的比例（0 到 1） */
function settle(dt: number, constant: number): number {
	return 1 - Math.exp(-dt / constant)
}

function nextRandom(s: InkStroke): number {
	s.seed = (s.seed * 9301 + 49297) % RAND_MOD
	return s.seed / RAND_MOD
}

/** 这支笔在当前笔速下想要的笔宽 */
function targetWidth(s: InkStroke): number {
	if (s.pen == 'pencil') {
		return s.base
	}
	if (s.pen == 'pen') {
		return s.base * (NIB_FLOOR + NIB_SWING * Math.exp(-s.speed / NIB_FALLOFF))
	}
	return s.base * (ROUND_FLOOR + (1 - ROUND_FLOOR) * Math.exp(-s.speed / ROUND_FALLOFF))
}

/**
 * 追加一个四边形，顶点顺序统一成「屏幕上顺时针」。
 * 鞋带公式在 y 向下的坐标系里结果为正即顺时针，和按顺时针画的圆同向。
 */
function pushQuad(out: number[], x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void {
	const twice = x0 * y1 - x1 * y0 + (x1 * y2 - x2 * y1) + (x2 * y3 - x3 * y2) + (x3 * y0 - x0 * y3)
	if (twice >= 0) {
		out.push(x0, y0, x1, y1, x2, y2, x3, y3)
	} else {
		out.push(x3, y3, x2, y2, x1, y1, x0, y0)
	}
}

/** 钢笔笔尖短半轴 */
function nibShort(half: number): number {
	const k = half * NIB_ASPECT
	return k < NIB_MIN_HALF ? NIB_MIN_HALF : k
}

/** 在 (x, y) 盖一个笔尖菱形，width 为长轴全长 */
function pushNib(out: number[], x: number, y: number, width: number): void {
	const h = width / 2
	const k = nibShort(h)
	pushQuad(
		out,
		x + NIB_DIR_X * h,
		y + NIB_DIR_Y * h,
		x - NIB_DIR_Y * k,
		y + NIB_DIR_X * k,
		x - NIB_DIR_X * h,
		y - NIB_DIR_Y * h,
		x + NIB_DIR_Y * k,
		y - NIB_DIR_X * k,
	)
}

/** 二次曲线 A→(C)→E 要折成几段，折线才不会偏离曲线超过 FLATNESS */
function curveSteps(ax: number, ay: number, cx: number, cy: number, ex: number, ey: number): number {
	const bx = ax - 2 * cx + ex
	const by = ay - 2 * cy + ey
	const bend = Math.sqrt(bx * bx + by * by)
	const n = Math.ceil(Math.sqrt(bend / (4 * FLATNESS)))
	if (n < 1) {
		return 1
	}
	return n > MAX_STEPS ? MAX_STEPS : n
}

/** 默认笔的一小段直线：两端笔宽不同的梯形，终点补一个圆当圆角接头 */
function roundStep(out: InkShapes, x0: number, y0: number, w0: number, x1: number, y1: number, w1: number): void {
	const sx = x1 - x0
	const sy = y1 - y0
	const len = Math.sqrt(sx * sx + sy * sy)
	if (len > 0.01) {
		const nx = -sy / len
		const ny = sx / len
		const h0 = w0 / 2
		const h1 = w1 / 2
		pushQuad(out.quads, x0 - nx * h0, y0 - ny * h0, x1 - nx * h1, y1 - ny * h1, x1 + nx * h1, y1 + ny * h1, x0 + nx * h0, y0 + ny * h0)
	}
	out.discs.push(x1, y1, w1 / 2)
}

/**
 * 钢笔的一小段直线：菱形笔尖从起点平移到终点扫过的面。
 * 扫过的面 = 两端的菱形 + 「离走笔方向更远的那条对角线」扫出的四边形；
 * 起点的菱形已由上一段（或落笔点）画过，这里只补终点的。
 */
function nibStep(out: InkShapes, x0: number, y0: number, w0: number, x1: number, y1: number, w1: number): void {
	const sx = x1 - x0
	const sy = y1 - y0
	const h0 = w0 / 2
	const h1 = w1 / 2
	const k0 = nibShort(h0)
	const k1 = nibShort(h1)
	// 走笔方向到两条对角线端点的垂直距离（都省掉了除以步长）
	const alongLong = Math.abs(sx * NIB_DIR_Y - sy * NIB_DIR_X) * (h0 + h1)
	const alongShort = Math.abs(sx * NIB_DIR_X + sy * NIB_DIR_Y) * (k0 + k1)
	if (alongLong >= alongShort) {
		pushQuad(
			out.quads,
			x0 - NIB_DIR_X * h0,
			y0 - NIB_DIR_Y * h0,
			x1 - NIB_DIR_X * h1,
			y1 - NIB_DIR_Y * h1,
			x1 + NIB_DIR_X * h1,
			y1 + NIB_DIR_Y * h1,
			x0 + NIB_DIR_X * h0,
			y0 + NIB_DIR_Y * h0,
		)
	} else {
		pushQuad(
			out.quads,
			x0 + NIB_DIR_Y * k0,
			y0 - NIB_DIR_X * k0,
			x1 + NIB_DIR_Y * k1,
			y1 - NIB_DIR_X * k1,
			x1 - NIB_DIR_Y * k1,
			y1 + NIB_DIR_X * k1,
			x0 - NIB_DIR_Y * k0,
			y0 + NIB_DIR_X * k0,
		)
	}
	pushNib(out.quads, x1, y1, w1)
}

/** 铅笔：在 (x, y) 附近撒一组颗粒，(dx, dy) 是走笔方向的单位向量 */
function grainGroup(s: InkStroke, out: InkShapes, x: number, y: number, dx: number, dy: number): void {
	const count = Math.max(1, Math.round(s.base * GRAIN_PER_WIDTH))
	for (let i = 0; i < count; i++) {
		const side = (nextRandom(s) - 0.5) * s.base * GRAIN_SPREAD
		const along = (nextRandom(s) - 0.5) * GRAIN_STEP
		const w = 0.6 + nextRandom(s) * 0.9
		const h = 0.6 + nextRandom(s) * 0.9
		out.specks.push(x - dy * side + dx * along - w / 2, y + dx * side + dy * along - h / 2, w, h)
	}
}

/** 铅笔的一段曲线：一条底色带，再按走过的路程均匀撒颗粒；路程不足一组时记账，留到后面的段 */
function grainCurve(s: InkStroke, out: InkShapes, cx: number, cy: number, ex: number, ey: number): void {
	const ax = s.tipX
	const ay = s.tipY
	out.bands.push(ax, ay, cx, cy, ex, ey)
	out.tone = 0.88 + nextRandom(s) * 0.24
	const l0 = Math.sqrt((cx - ax) * (cx - ax) + (cy - ay) * (cy - ay))
	const l1 = Math.sqrt((ex - cx) * (ex - cx) + (ey - cy) * (ey - cy))
	const run = s.grainRun + l0 + l1
	const groups = Math.floor(run / GRAIN_STEP)
	s.grainRun = run - groups * GRAIN_STEP
	for (let g = 0; g < groups; g++) {
		const t = (g + 0.5) / groups
		const k = 1 - t
		const x = k * k * ax + 2 * k * t * cx + t * t * ex
		const y = k * k * ay + 2 * k * t * cy + t * t * ey
		// 曲线在 t 处的切线方向
		let dx = k * (cx - ax) + t * (ex - cx)
		let dy = k * (cy - ay) + t * (ey - cy)
		const len = Math.sqrt(dx * dx + dy * dy)
		if (len < 0.0001) {
			continue
		}
		dx = dx / len
		dy = dy / len
		grainGroup(s, out, x, y, dx, dy)
	}
}

/** 从已画位置沿二次曲线（控制点 C）画到 E，笔宽线性过渡到 endWidth，并把已画位置推进到 E */
function drawCurve(s: InkStroke, out: InkShapes, cx: number, cy: number, ex: number, ey: number, endWidth: number): void {
	const ax = s.tipX
	const ay = s.tipY
	const aw = s.tipWidth
	if (s.pen == 'pencil') {
		grainCurve(s, out, cx, cy, ex, ey)
	} else {
		const steps = curveSteps(ax, ay, cx, cy, ex, ey)
		let px = ax
		let py = ay
		let pw = aw
		for (let i = 1; i <= steps; i++) {
			const t = i / steps
			const k = 1 - t
			const qx = k * k * ax + 2 * k * t * cx + t * t * ex
			const qy = k * k * ay + 2 * k * t * cy + t * t * ey
			const qw = aw + (endWidth - aw) * t
			if (s.pen == 'pen') {
				nibStep(out, px, py, pw, qx, qy, qw)
			} else {
				roundStep(out, px, py, pw, qx, qy, qw)
			}
			px = qx
			py = qy
			pw = qw
		}
	}
	s.tipX = ex
	s.tipY = ey
	s.tipWidth = endWidth
}

/** 落笔：建立一笔的状态。seed 取任意非负整数，只影响铅笔颗粒的分布 */
export function beginInk(pen: string, base: number, x: number, y: number, time: number, seed: number): InkStroke {
	const s: InkStroke = {
		pen: pen,
		base: base,
		prevX: x,
		prevY: y,
		prevTime: time,
		tipX: x,
		tipY: y,
		tipWidth: base,
		speed: 0,
		grainRun: 0,
		seed: Math.abs(Math.floor(seed)) % RAND_MOD,
	} as InkStroke
	// 落笔时笔是静止的：起笔笔宽取静止时的目标宽度，和慢写时连得上
	s.tipWidth = targetWidth(s)
	return s
}

/** 落笔点的痕迹：只点一下不移动，也要留下一个和笔型相称的点 */
export function inkDot(s: InkStroke, out: InkShapes): void {
	if (s.pen == 'pen') {
		pushNib(out.quads, s.tipX, s.tipY, s.tipWidth)
		return
	}
	out.discs.push(s.tipX, s.tipY, s.tipWidth / 2)
	if (s.pen == 'pencil') {
		grainGroup(s, out, s.tipX, s.tipY, 1, 0)
	}
}

/**
 * 新采样点：推进状态，输出「已画位置 → 新的中点」这一段的图形。
 * 移动不足 MIN_MOVE 时不输出并返回 false（这段时间会算进下一个采样点的笔速里）。
 */
export function extendInk(s: InkStroke, x: number, y: number, time: number, out: InkShapes): boolean {
	const mx = x - s.prevX
	const my = y - s.prevY
	const moved = Math.sqrt(mx * mx + my * my)
	if (moved < MIN_MOVE) {
		return false
	}
	const dt = Math.max(1, time - s.prevTime)
	s.speed = s.speed + (moved / dt - s.speed) * settle(dt, SPEED_SETTLE_MS)
	const width = s.tipWidth + (targetWidth(s) - s.tipWidth) * settle(dt, s.pen == 'pen' ? NIB_SETTLE_MS : WIDTH_SETTLE_MS)
	drawCurve(s, out, s.prevX, s.prevY, (s.prevX + x) / 2, (s.prevY + y) / 2, width)
	s.prevX = x
	s.prevY = y
	s.prevTime = time
	return true
}

/** 抬笔：曲线只画到最后两个采样点的中点，这里把剩下的半段直线补到最后一个采样点 */
export function finishInk(s: InkStroke, out: InkShapes): void {
	const rx = s.prevX - s.tipX
	const ry = s.prevY - s.tipY
	if (rx * rx + ry * ry < 0.0001) {
		return
	}
	drawCurve(s, out, (s.tipX + s.prevX) / 2, (s.tipY + s.prevY) / 2, s.prevX, s.prevY, s.tipWidth)
}
