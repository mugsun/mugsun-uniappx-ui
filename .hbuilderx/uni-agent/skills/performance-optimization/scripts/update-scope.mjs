// 量一次操作的代价（只读，不改任何文件）。用本机 Chrome 打开演示页，真实点按，统计点按之后 DOM 的增、删、属性和文字改动，以及画布方法的调用次数。
// 用途：
//   一、找不必要的更新：点一个条目，结果整组条目都被改了。看「涉及元素」占范围内元素总数的比例，和按组件归类的分布。
//   二、找泄漏：弹层反复开关之后，节点数和事件监听器数有没有逐次增长（--then 加 --repeat）。
//   三、画布组件：首次渲染和每次操作各调用了多少次画布方法（改一个数据点却整张重画、同一条路径重复建）。
// 用法：
//   node update-scope.mjs <baseUrl> <路由> --tap <选择器> [--nth 0] [--repeat 1] [--settle 600] [--scope uni-page-body]
//                                         [--then <第二步点按的选择器>] [--max-touched N] [--json 输出文件]
//   例：node update-scope.mjs http://localhost:5173 pages/demo/form/checkbox --tap .ms-checkbox__body --nth 2
//   例：node update-scope.mjs http://localhost:5173 pages/demo/feedback/popup --tap .ms-btn --nth 3 --then .ms-popup__mask --repeat 20
//   --tap / --then 只在当前可见的元素里找：--nth 是第几个可见的匹配元素（从 0 数），--then 点第一个可见的匹配元素。
//   选择器要写渲染出来的类名（按钮是 .ms-btn，不是组件标签名），拿不准就先在浏览器里看一眼节点。
// 说明：
//   - 量的是 Web 端（VDOM 方式运行）的 DOM 改动。它反映组件的响应式依赖写得是否精确，App 蒸汽模式的绝对数字不同，但「改一处动全组」这类问题两端都会有。
//   - 样式过渡动画本身不产生 DOM 改动；类名切换计 1 次属性改动。
//   - --max-touched：任一次点按涉及的元素超过 N 个时退出码为 1，可以用来锁住优化结果。用法不对退出码为 2。
import { chromium } from 'playwright'
import fs from 'node:fs'

const [baseUrlRaw, route, ...rest] = process.argv.slice(2)
const knownOpts = ['tap', 'nth', 'repeat', 'settle', 'scope', 'then', 'max-touched', 'json']
const unknownOpt = rest.find((a) => a.startsWith('--') && !knownOpts.includes(a.slice(2)))
if (unknownOpt != null) {
	console.error('不认识的参数：' + unknownOpt + '（可用：' + knownOpts.map((k) => '--' + k).join(' ') + '）')
	process.exit(2)
}
const opt = (k, d) => {
	const i = rest.indexOf('--' + k)
	return i >= 0 && i + 1 < rest.length ? rest[i + 1] : d
}
const tapSel = opt('tap', '')
if (!baseUrlRaw || !route || tapSel === '') {
	console.error('用法：node update-scope.mjs <baseUrl> <路由> --tap <选择器> [--nth 0] [--repeat 1] [--settle 600] [--scope 选择器] [--then 选择器] [--max-touched N] [--json 文件]')
	process.exit(2)
}
const baseUrl = baseUrlRaw.replace(/\/+$/, '') + '/'
const thenSel = opt('then', '')
const nth = parseInt(opt('nth', '0'), 10)
const repeat = Math.max(1, parseInt(opt('repeat', '1'), 10))
const settle = parseInt(opt('settle', '600'), 10)
const scopeSel = opt('scope', 'uni-page-body')
const maxTouched = opt('max-touched', '')
const jsonOut = opt('json', '')

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const ctx = await browser.newContext({
	viewport: { width: 390, height: 844 },
	deviceScaleFactor: 2,
	hasTouch: true,
	isMobile: true,
	locale: 'zh-CN',
	timezoneId: 'Asia/Shanghai',
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
let requestCount = 0
page.on('request', () => requestCount++)
await page.addInitScript(() => {
	// 画布方法调用计数：只数方法（moveTo、arc、fill 等），不数属性赋值
	window.__msCanvasCalls = 0
	const proto = window.CanvasRenderingContext2D == null ? null : window.CanvasRenderingContext2D.prototype
	if (proto == null) return
	for (const name of Object.getOwnPropertyNames(proto)) {
		const d = Object.getOwnPropertyDescriptor(proto, name)
		if (d == null || typeof d.value !== 'function' || name === 'constructor') continue
		const original = d.value
		proto[name] = function (...args) {
			window.__msCanvasCalls++
			return original.apply(this, args)
		}
	}
})

let failed = ''
const rows = []
let before = null
let afterFirst = null
let afterLast = null
let total = 0
let firstPaintCanvas = 0
let quietNote = ''
try {
	await page.goto(baseUrl + '#/' + route, { waitUntil: 'load', timeout: 90000 })
	await page.waitForSelector('uni-page-body', { timeout: 60000 })
	await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
	await page.waitForTimeout(1200)

	// 开发服务器会在页面打开后的几十秒里陆续加载其它页面的模块，每个模块往 head 里加一个 style：
	// 什么都不点，整页节点数和 JS 堆也在涨。量「反复开关」之前必须等它停下来，否则会误判成没释放。
	const headStyles = async () => await page.evaluate(() => document.head.querySelectorAll('style').length)
	if (repeat > 1) {
		const started = Date.now()
		let calm = 0
		let lastStyles = -1
		let lastRequests = -1
		while (calm < 3 && Date.now() - started < 120000) {
			const n = await headStyles()
			calm = n === lastStyles && requestCount === lastRequests ? calm + 1 : 0
			lastStyles = n
			lastRequests = requestCount
			await page.waitForTimeout(1000)
		}
		quietNote = calm >= 3 ? `等后台模块加载停下来用了 ${Math.round((Date.now() - started) / 1000)} 秒（head 里的 style ${lastStyles} 个）` : '等了 120 秒后台模块加载还没停，下面的整页指标不可信'
	}

	await page.evaluate((sel) => {
		const scope = document.querySelector(sel)
		if (scope == null) throw new Error('找不到统计范围：' + sel)
		let s = null
		const reset = () => {
			s = { added: 0, removed: 0, attrs: 0, text: 0, touched: new Set(), attrNames: {}, canvasBase: window.__msCanvasCalls ?? 0 }
		}
		reset()
		const take = (records) => {
			for (const r of records) {
				if (r.type === 'childList') {
					for (const n of r.addedNodes) {
						if (n.nodeType === 1) {
							s.added += 1 + n.querySelectorAll('*').length
							s.touched.add(n)
						} else if (n.nodeType === 3) {
							s.text++
						}
					}
					for (const n of r.removedNodes) {
						if (n.nodeType === 1) s.removed += 1 + n.querySelectorAll('*').length
						else if (n.nodeType === 3) s.text++
					}
					if (r.target.nodeType === 1) s.touched.add(r.target)
				} else if (r.type === 'attributes') {
					s.attrs++
					s.attrNames[r.attributeName] = (s.attrNames[r.attributeName] ?? 0) + 1
					s.touched.add(r.target)
				} else {
					s.text++
					if (r.target.parentElement != null) s.touched.add(r.target.parentElement)
				}
			}
		}
		const observer = new MutationObserver(take)
		observer.observe(scope, { subtree: true, childList: true, attributes: true, characterData: true })
		// 元素属于哪个组件：往上找第一个带 ms-xxx 类名的节点，取块名（__ 和 -- 之前的部分）
		const blockOf = (el) => {
			for (let cur = el; cur != null && cur !== scope.parentElement; cur = cur.parentElement) {
				const cls = typeof cur.className === 'string' ? cur.className : ''
				for (const token of cls.split(/\s+/)) {
					const m = /^(ms-[a-z0-9]+(?:-[a-z0-9]+)*?)(?:__|--|$)/.exec(token)
					if (m != null) return m[1]
				}
			}
			return '（页面自身）'
		}
		window.__msUpdateScope = {
			reset() {
				observer.takeRecords()
				reset()
			},
			read() {
				take(observer.takeRecords())
				const blocks = {}
				for (const el of s.touched) {
					const b = blockOf(el)
					blocks[b] = (blocks[b] ?? 0) + 1
				}
				return {
					added: s.added,
					removed: s.removed,
					attrs: s.attrs,
					text: s.text,
					touched: s.touched.size,
					total: scope.querySelectorAll('*').length,
					canvas: (window.__msCanvasCalls ?? 0) - s.canvasBase,
					blocks,
					attrNames: s.attrNames,
				}
			},
		}
	}, scopeSel)

	const cdp = await ctx.newCDPSession(page)
	await cdp.send('Performance.enable')
	await cdp.send('HeapProfiler.enable').catch(() => {})
	// 还活着、但已经不在页面上的元素。反复开关后这个数持续上涨，才是节点真的没释放；量不出来时返回 -1。
	const detachedAlive = async () => {
		try {
			const proto = await cdp.send('Runtime.evaluate', { expression: 'Element.prototype' })
			const all = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.result.objectId })
			const res = await cdp.send('Runtime.callFunctionOn', {
				objectId: all.objects.objectId,
				returnByValue: true,
				// 查询结果里混着各元素类的原型对象，读它们的 isConnected 会抛错，跳过
				functionDeclaration: 'function () { let n = 0; for (const el of this) { try { if (!el.isConnected) n++ } catch (e) {} } return n }',
			})
			await cdp.send('Runtime.releaseObject', { objectId: all.objects.objectId }).catch(() => {})
			return res.exceptionDetails == null ? res.result.value : -1
		} catch (e) {
			return -1
		}
	}
	const metrics = async () => {
		// 先放掉统计用的引用，免得测量脚本自己把刚删掉的节点留在内存里
		await page.evaluate(() => window.__msUpdateScope.reset())
		await cdp.send('HeapProfiler.collectGarbage').catch(() => {})
		await cdp.send('HeapProfiler.collectGarbage').catch(() => {})
		const res = await cdp.send('Performance.getMetrics')
		const get = (name) => res.metrics.find((m) => m.name === name)?.value ?? 0
		return { nodes: get('Nodes'), listeners: get('JSEventListeners'), heapKB: Math.round(get('JSHeapUsedSize') / 1024), detached: await detachedAlive(), headStyles: await headStyles() }
	}
	const step = async (selector, index) => {
		await page.evaluate(() => window.__msUpdateScope.reset())
		await page.locator(selector).filter({ visible: true }).nth(index).tap({ timeout: 10000 })
		await page.waitForTimeout(settle)
		return await page.evaluate(() => window.__msUpdateScope.read())
	}

	total = await page.evaluate((sel) => document.querySelector(sel).querySelectorAll('*').length, scopeSel)
	firstPaintCanvas = await page.evaluate(() => window.__msCanvasCalls ?? 0)
	before = await metrics()
	for (let i = 0; i < repeat; i++) {
		const first = await step(tapSel, nth)
		const second = thenSel === '' ? null : await step(thenSel, 0)
		rows.push({ round: i + 1, tap: first, then: second })
		if (i === 0) afterFirst = await metrics()
	}
	afterLast = await metrics()
} catch (e) {
	failed = String(e).slice(0, 300)
}
await browser.close()

const top = (obj, n) =>
	Object.entries(obj)
		.sort((a, b) => b[1] - a[1])
		.slice(0, n)
		.map(([k, v]) => k + '×' + v)
		.join(' ')
const line = (label, r) => {
	const pct = r.total > 0 ? Math.round((r.touched / r.total) * 1000) / 10 : 0
	return `  ${label}：新增 ${r.added} 删除 ${r.removed} 属性 ${r.attrs} 文字 ${r.text}；涉及 ${r.touched} 个元素（范围内共 ${r.total} 个，${pct}%）${r.canvas > 0 ? '；画布调用 ' + r.canvas + ' 次' : ''}  ${top(r.blocks, 6)}${Object.keys(r.attrNames).length > 0 ? '  改动的属性：' + top(r.attrNames, 4) : ''}`
}

console.log(`页面 ${route}  统计范围 ${scopeSel}（操作前 ${total} 个元素）${firstPaintCanvas > 0 ? '  首次渲染画布调用 ' + firstPaintCanvas + ' 次' : ''}`)
const shown = rows.length <= 4 ? rows : [rows[0], rows[1], rows[rows.length - 1]]
for (const r of shown) {
	console.log(`第 ${r.round} 次`)
	console.log(line('点按 ' + tapSel, r.tap))
	if (r.then != null) console.log(line('再点 ' + thenSel, r.then))
}
if (rows.length > shown.length) console.log(`（共 ${rows.length} 次，只列出第 1、2 次和最后一次）`)
if (quietNote !== '') console.log(quietNote)
if (before != null && afterLast != null) {
	const fmt = (m) => `节点 ${m.nodes} 监听器 ${m.listeners} 离开页面仍存活的元素 ${m.detached < 0 ? '未量到' : m.detached} JS 堆 ${m.heapKB}KB`
	console.log(`整页指标  操作前：${fmt(before)}`)
	if (afterFirst != null && rows.length > 1) {
		const n = rows.length - 1
		const per = (k) => Math.round(((afterLast[k] - afterFirst[k]) / n) * 10) / 10
		console.log(`          第 1 次之后：${fmt(afterFirst)}`)
		console.log(`          第 ${rows.length} 次之后：${fmt(afterLast)}`)
		console.log(`          第 1 次之后平均每次净增：节点 ${per('nodes')} 监听器 ${per('listeners')} 离开页面仍存活的元素 ${afterLast.detached < 0 || afterFirst.detached < 0 ? '未量到' : per('detached')} JS 堆 ${per('heapKB')}KB`)
		console.log('          （节点、监听器、离开页面仍存活的元素持续为正，说明有东西没释放；JS 堆会波动，只作参考）')
	} else {
		console.log(`          操作后：${fmt(afterLast)}`)
	}
	if (before.headStyles !== afterLast.headStyles) {
		console.log(`注意：量的过程中 head 里的 style 从 ${before.headStyles} 个变成 ${afterLast.headStyles} 个，说明后台还在加载模块（或这次操作第一次用到某个组件）。整页节点数和 JS 堆的增长不能算在操作头上，请重跑一遍。`)
	}
}
if (errors.length > 0) console.log(`页面报错 ${errors.length} 条：${errors[0]}`)
if (jsonOut !== '') fs.writeFileSync(jsonOut, JSON.stringify({ route, scope: scopeSel, tap: tapSel, then: thenSel, total, firstPaintCanvas, rows, before, afterFirst, afterLast, errors, failed }, null, 1))
if (failed !== '') {
	console.error('没有量完：' + failed)
	process.exit(2)
}
const worst = rows.reduce((m, r) => Math.max(m, r.tap.touched, r.then != null ? r.then.touched : 0), 0)
console.log(`单次点按涉及元素最多 ${worst} 个${maxTouched !== '' ? '，上限 ' + maxTouched : ''}`)
process.exit(maxTouched !== '' && worst > parseInt(maxTouched, 10) ? 1 : 0)
