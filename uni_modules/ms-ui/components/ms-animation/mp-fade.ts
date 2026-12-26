// #ifdef MP-WEIXIN
/**
 * 小程序上的透明度渐变，只在微信小程序用：各组件在 #ifdef MP-WEIXIN 里引入和调用，别的端照旧用 UniElement.animate。
 *
 * 为什么要有它：小程序上，组件里的元素调 animate 不会放。运行时把这次动画记在页面的数据上，
 * 组件自己的节点读的是组件的数据，读不到。行内样式是写到元素所属组件上的，能生效，所以这里用行内过渡来放：
 * 先撤掉过渡、把起始值画出来，隔一小会儿带着过渡写下一个值，放完把行内的过渡去掉。
 *
 * 用的时候要知道的几件事（开发者工具模拟器里量的，真机没有量）：
 * - 起始值和带过渡的下一个值不能连着写：连着写界面只看到后一个值，没有渐变。中间要隔 MP_SETTLE_MS，
 *   所以小程序上整段比别的端晚这么多毫秒结束。
 * - 放完把过渡写成空串，不写 none：行内样式是整串替换的，空值的那一条等于去掉，样式表里原有的过渡
 *   （比如按压态的）照常生效；写 none 会一直盖着它。
 * - 放完以后终值留不留在行内，由 keep 定。开合类（基础样式是另一个值，比如弹出层基础样式是透明）传 true；
 *   闪一下又回到原样的（选中反馈）传 false，把行内值去掉交还给样式表：留着的话行内的 1 会盖住按下态、禁用态的类，
 *   同一项第二次按下去就没有变暗的反馈了（标签页实测）。
 * - 取组件根节点要小心：宿主在组件标签上写了 id，根节点的 id 就换成宿主写的，按组件自己的 id 取不到，要靠模板引用；
 *   而模板引用要等这一轮更新发到视图层以后才赋值。根节点是刚用 v-if 渲染出来的，就在实例的 $nextTick 里取，
 *   用全局的 nextTick 取到的是空（弹出层实测：取不到元素，打开后一直是透明的）。
 * - 定时器记在 MpFadeJob 里，组件卸载时要调 mpFadeStop，不然卸载后还会去写样式、调回调。
 */

/** 一段渐变的记录，每个组件实例自己建一个 */
export type MpFadeJob = {
	/** 挂着的定时器，没有时是 -1 */
	timer: number
	/** 正在放的元素，没在放时是 null */
	el: UniElement | null
	/** 这一段的终值 */
	last: string
	/** 这一段放完后终值留不留在行内 */
	keep: boolean
}

/** 起始值画出来到开始渐变之间隔多久（毫秒） */
const MP_SETTLE_MS = 48
/** 渐变放完后多等多久再收尾（毫秒） */
const MP_TAIL_MS = 24

export function mpFadeJob(): MpFadeJob {
	return { timer: -1, el: null, last: '', keep: true } as MpFadeJob
}

/** 只停定时器，不动已经写上去的样式，也不调回调。组件卸载时调这个 */
export function mpFadeStop(job: MpFadeJob): void {
	if (job.timer != -1) {
		clearTimeout(job.timer)
		job.timer = -1
	}
}

/**
 * 让元素的透明度依次经过 stops 里的值：第一个是起始值，直接画出来；后面每两个值之间渐变，各段平分 spanMs。
 * keep：放完后终值留不留在行内，见文件开头的说明。
 * 放完调 done；中途被 mpFadeStop 停掉、或者同一个 job 又放了下一段，这一段的 done 不再调。
 */
export function mpFadePlay(
	job: MpFadeJob,
	el: UniElement,
	stops: string[],
	spanMs: number,
	easing: string,
	keep: boolean,
	done: (() => void) | null,
): void {
	mpFadeStop(job)
	const before = job.el
	if (before != null && before != el) {
		/* 上一段没放完，放的还是另一个元素：让它直接停到终值，不然会留在半路上 */
		const beforeStyle = before.style
		if (beforeStyle != null) {
			beforeStyle.setProperty('transition', '')
			beforeStyle.setProperty('opacity', job.keep ? job.last : '')
		}
	}
	job.el = null
	const style = el.style
	const legs = stops.length - 1
	if (style == null || legs < 1) {
		if (done != null) {
			done()
		}
		return
	}
	const legMs = Math.floor((spanMs > 0 ? spanMs : 0) / legs)
	let reached = 0
	function next(): void {
		job.timer = -1
		if (reached >= legs) {
			job.el = null
			style.setProperty('transition', '')
			if (!keep) {
				style.setProperty('opacity', '')
			}
			if (done != null) {
				done()
			}
			return
		}
		reached = reached + 1
		style.setProperty('transition', 'opacity ' + legMs.toString() + 'ms ' + easing)
		style.setProperty('opacity', stops[reached])
		job.timer = setTimeout(next, reached >= legs ? legMs + MP_TAIL_MS : legMs)
	}
	job.el = el
	job.last = stops[legs]
	job.keep = keep
	style.setProperty('transition', 'none')
	style.setProperty('opacity', stops[0])
	job.timer = setTimeout(next, MP_SETTLE_MS)
}
// #endif
