// 多实例共用一条队列。首次取上下文和异步返回后的绘制都错峰，避免同帧集中等待 GL。
const iosDrawQueue: (() => void)[] = []
let iosFrameTimer = -1

function scheduleIosFrame(): void {
	if (iosFrameTimer != -1 || iosDrawQueue.length == 0) return
	iosFrameTimer = setTimeout(() => {
		iosFrameTimer = -1
		const batch = iosDrawQueue.splice(0, 2)
		for (const run of batch) {
			try {
				run()
			} catch (_e) {
				// 单个画布异常不影响同帧的其他实例。
			}
		}
		scheduleIosFrame()
	}, 16)
}

export function queueIosDraw(run: () => void): void {
	if (iosDrawQueue.indexOf(run) < 0) iosDrawQueue.push(run)
	scheduleIosFrame()
}

export function cancelIosDraw(run: () => void): void {
	const pos = iosDrawQueue.indexOf(run)
	if (pos >= 0) iosDrawQueue.splice(pos, 1)
	if (iosDrawQueue.length == 0 && iosFrameTimer != -1) {
		clearTimeout(iosFrameTimer)
		iosFrameTimer = -1
	}
}

// 仅给图表绘制器提供宽度缓存，不改写原生对象。原生方法保持原有的 this。
export function withIosTextCache(ctx: CanvasRenderingContext2D): CanvasRenderingContext2D {
	const widths = new Map<string, number>()
	let cachedFont = ''
	const measure = (text: string): { width: number } => {
		const font = cachedFont.length > 0 ? cachedFont : ctx.font
		const key = font + '\u0000' + text
		const cached = widths.get(key)
		if (cached != null) return { width: cached }
		const width = ctx.measureText(text).width
		if (widths.size >= 500) widths.clear()
		widths.set(key, width)
		return { width }
	}
	const methods = new Map<string | symbol, unknown>()
	return new Proxy({} as CanvasRenderingContext2D, {
		get(_target, key) {
			if (key == 'measureText') return measure
			if (methods.has(key)) return methods.get(key)
			const value = Reflect.get(ctx, key, ctx)
			if (typeof value != 'function') return value
			const bound = value.bind(ctx)
			let method = bound
			if (key == 'restore' || key == 'reset') {
				method = (): void => {
					try {
						bound()
					} finally {
						cachedFont = ''
					}
				}
			}
			methods.set(key, method)
			return method
		},
		set(_target, key, value) {
			const applied = Reflect.set(ctx, key, value, ctx)
			if (applied && key == 'font' && typeof value == 'string') cachedFont = value
			return applied
		},
	})
}
