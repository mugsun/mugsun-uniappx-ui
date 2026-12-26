// iOS 模拟器（蒸汽模式）真实操作的公共部分：
//   - HBuilderX 的 uniappx-vapor-devtools 命令行：打开页面、读节点树、读节点位置和计算样式（它不能点按）；
//   - WebDriverAgent（装在模拟器里的开源触摸驱动，默认 http://127.0.0.1:8100）：点按、拖动、键盘输入、截屏。
// 两边用同一套坐标（点）：节点位置是相对页面可视区域的，页面可视区域在导航栏下方，换算到屏幕要加上纵向偏移。
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const CLI = process.env.HX_CLI ?? '/Applications/HBuilderX.app/Contents/MacOS/cli'
/** 分块读取时每块往下读几层：8 层的输出在几十 KB，远低于会读空的大小 */
const CHUNK_DEPTH = 8

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export const attr = (n, k) => {
	const a = n?.attributes ?? []
	for (let i = 0; i + 1 < a.length; i += 2) if (a[i] === k) return a[i + 1]
	return ''
}

export const hasClass = (n, c) => attr(n, 'class').split(/\s+/).includes(c)

export function findAll(root, pred) {
	const out = []
	const walk = (n) => {
		if (n == null) return
		if (pred(n)) out.push(n)
		for (const c of n.children ?? []) walk(c)
	}
	walk(root)
	return out
}

export const byId = (root, id) => findAll(root, (n) => attr(n, 'id') === id)[0] ?? null

export function textOf(n) {
	let s = ''
	const walk = (x) => {
		if (x == null) return
		if (x.nodeName === '#text') s += x.nodeValue ?? ''
		for (const c of x.children ?? []) walk(c)
	}
	walk(n)
	return s
}

/**
 * @param port     devtools 会话端口（`cli uniappx-vapor-devtools --command list` 可查）
 * @param wda      WebDriverAgent 地址
 * @param offsetY  页面坐标到屏幕坐标的纵向偏移；不传时按「页面贴着屏幕底边」推算，带底部标签栏的页面要自己传
 * @param scrollX  滚动页面时手指落在哪一列：默认贴左边（演示页的留白区），避免落在滑块、轮播、画布这类会自己吃掉拖动的组件上
 * @param touch    换一套触摸后端（不传就用 WebDriverAgent）。Android 用 android-driver.mjs 里的 adbTouch。
 *                 要实现：screen() 返回 { screenSize: { width, height }, scale }、tap(x, y)、drag(x1, y1, x2, y2, hold)、
 *                 stroke(points, stepMs, { cancel })、keys(text)、shot() 返回 PNG 字节；坐标都是屏幕坐标，单位和节点位置一致
 */
export function createDriver({ port, wda = 'http://127.0.0.1:8100', offsetY = null, scrollX = 6, touch = null }) {
	function dev(args, timeout = 20000) {
		let out = ''
		try {
			out = execFileSync(CLI, ['uniappx-vapor-devtools', ...args], { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 })
		} catch (e) {
			out = (e.stdout ?? '') + (e.stderr ?? '')
			if (!out) return { ok: false, error: { code: 'CLI_FAILED', message: String(e).slice(0, 200) } }
		}
		const line = out.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop()
		if (!line) return { ok: false, error: { code: 'NO_JSON', message: out.slice(0, 200) } }
		try {
			return JSON.parse(line)
		} catch {
			return { ok: false, error: { code: 'BAD_JSON', message: line.slice(0, 200) } }
		}
	}

	function readNode(nodeId, depth) {
		const target = nodeId == null ? ['--action', 'get-document'] : ['--action', 'describe-node', '--node', String(nodeId)]
		const res = dev(['--command', 'dom', '--port', String(port), ...target, '--depth', String(depth)], 60000)
		return (nodeId == null ? res.data?.root : res.data?.node) ?? null
	}

	function readSubtree(nodeId) {
		const whole = readNode(nodeId, -1)
		if (whole != null) return whole
		const part = readNode(nodeId, CHUNK_DEPTH)
		if (part == null) throw new Error('节点树读不出来：node=' + String(nodeId))
		const fill = (n) => {
			if (n.children == null && (n.childNodeCount ?? 0) > 0) {
				n.children = readSubtree(n.nodeId).children ?? []
				return
			}
			for (const c of n.children ?? []) fill(c)
		}
		fill(part)
		return part
	}

	/**
	 * 读整棵节点树，每次都是当前状态。输出太大（约 0.5 MB 以上）时命令行会读空，改成分块读；缺块就抛错，
	 * 不把「没读全」当成「页面就这些内容」。
	 */
	function tree() {
		return readSubtree(null)
	}

	/**
	 * 读一个节点的子树。describe-node 给的是上一次 get-document 时的快照（实测：点按改了文字后直接读还是旧的），
	 * 所以先做一次只读两层的 get-document 刷新，再读节点。
	 */
	function node(nodeId) {
		readNode(null, 2)
		return readSubtree(nodeId)
	}

	function pageNode() {
		return readNode(null, 2)?.children?.find((c) => c.nodeName === 'PAGE') ?? null
	}

	function route() {
		return attr(pageNode(), 'route')
	}

	async function open(page, settle = 1200) {
		const url = '/' + page.replace(/^\/+/, '')
		const nav = dev(['--command', 'page', '--port', String(port), '--action', 'navigate', '--type', 'reLaunch', '--url', url], 30000)
		if (!nav.ok) throw new Error('打开页面失败：' + JSON.stringify(nav.error ?? {}).slice(0, 200))
		let now = ''
		for (let i = 0; i < 15; i++) {
			await sleep(400)
			now = route()
			if (now === page) break
		}
		if (now !== page) throw new Error('路由没切过去：期望 ' + page + '，实际 ' + now)
		await sleep(settle)
		metrics = null
	}

	/** 节点的外框（页面可视区域坐标，随滚动实时变化）；读不到返回 null */
	function box(nodeId) {
		const res = dev(['--command', 'dom', '--port', String(port), '--action', 'box-model', '--node', String(nodeId)])
		const q = res.data?.model?.border
		if (!Array.isArray(q) || q.length < 8) return null
		const xs = [q[0], q[2], q[4], q[6]]
		const ys = [q[1], q[3], q[5], q[7]]
		const x = Math.min(...xs)
		const y = Math.min(...ys)
		const w = Math.max(...xs) - x
		const h = Math.max(...ys) - y
		return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }
	}

	function computed(nodeId, names) {
		const res = dev(['--command', 'dom', '--port', String(port), '--action', 'computed-style', '--node', String(nodeId)])
		const all = res.data?.computedStyle ?? {}
		const out = {}
		for (const k of names) out[k] = all[k] ?? ''
		return out
	}

	async function wdaCall(method, path, body, timeout = 30000) {
		const res = await fetch(wda + path, {
			method,
			headers: { 'content-type': 'application/json' },
			body: body == null ? undefined : JSON.stringify(body),
			signal: AbortSignal.timeout(timeout),
		})
		const json = await res.json()
		if (json?.value?.error) {
			const err = new Error(('WDA ' + path + '：' + json.value.error + ' ' + (json.value.message ?? '')).slice(0, 300))
			err.code = json.value.error
			throw err
		}
		return json
	}

	let sessionId = ''
	async function session() {
		if (sessionId) return sessionId
		const r = await wdaCall('POST', '/session', { capabilities: { alwaysMatch: {} } })
		sessionId = r.sessionId ?? r.value?.sessionId ?? ''
		if (!sessionId) throw new Error('WDA 会话没建起来')
		// 不等「应用空闲」：有循环动画的页面永远不空闲，等下去每次点按都会卡到超时
		await wdaCall('POST', '/session/' + sessionId + '/appium/settings', { settings: { waitForIdleTimeout: 0, animationCoolOffTimeout: 0 } }).catch(() => {})
		return sessionId
	}

	let metrics = null
	/** 屏幕与页面尺寸。没有底部标签栏的页面贴着屏幕底边，所以纵向偏移 = 屏幕高 − 页面高 */
	async function measure() {
		if (metrics != null) return metrics
		const info = touch != null ? await touch.screen() : (await wdaCall('GET', '/wda/screen')).value
		const pn = pageNode()
		const pb = pn == null ? null : box(pn.nodeId)
		if (pb == null) throw new Error('读不到页面尺寸')
		metrics = { screenW: info.screenSize.width, screenH: info.screenSize.height, scale: info.scale, pageW: pb.w, pageH: pb.h, offsetY: offsetY ?? info.screenSize.height - pb.h }
		return metrics
	}

	/** 按屏幕坐标点一下 */
	async function tapScreen(x, y) {
		if (touch != null) return touch.tap(x, y)
		const id = await session()
		await wdaCall('POST', '/session/' + id + '/wda/tap', { x, y })
	}

	/** 按屏幕坐标拖动：hold 是按下后停多久再动（秒） */
	async function dragScreen(x1, y1, x2, y2, hold = 0.05) {
		if (touch != null) return touch.drag(x1, y1, x2, y2, hold)
		const id = await session()
		await wdaCall('POST', '/session/' + id + '/wda/dragfromtoforduration', { fromX: x1, fromY: y1, toX: x2, toY: y2, duration: hold })
	}

	/**
	 * 按页面坐标的一串点连续移动手指（一笔），stepMs 是相邻两点间的用时。
	 * opts.cancel 为真时最后不抬起，改发「触摸被系统打断」：只有 Android 的后端发得出来
	 */
	async function stroke(points, stepMs = 16, opts = {}) {
		const m = await measure()
		if (touch != null) return touch.stroke(points.map((p) => ({ x: p.x, y: p.y + m.offsetY })), stepMs, opts)
		if (opts.cancel) throw new Error('WebDriverAgent 发不出「触摸被系统打断」')
		const id = await session()
		const at = (p) => ({ x: Math.round(p.x), y: Math.round(p.y + m.offsetY) })
		const actions = [{ type: 'pointerMove', duration: 0, ...at(points[0]) }, { type: 'pointerDown', button: 0 }]
		for (const p of points.slice(1)) actions.push({ type: 'pointerMove', duration: stepMs, ...at(p) })
		actions.push({ type: 'pointerUp', button: 0 })
		await wdaCall('POST', '/session/' + id + '/actions', { actions: [{ type: 'pointer', id: 'finger1', parameters: { pointerType: 'touch' }, actions }] }, 60000)
	}

	/**
	 * 把节点滚进可视区域：每滚一次重新量一次位置，不靠估算。返回最后量到的外框，moved 是滚了几次；
	 * 滚不动（页面不能滚或已到底）时带 stuck=true，由调用方决定还点不点。
	 * 刚滚完的一秒内滚动条还在淡出，要拿截图做前后对比时先等一等。
	 */
	async function reveal(nodeId, margin = 80) {
		const m = await measure()
		let prev = null
		let moved = 0
		for (let i = 0; i < 16; i++) {
			const b = box(nodeId)
			if (b == null) return null
			const top = Math.min(margin, m.pageH / 4)
			if (b.cy >= top && b.cy <= m.pageH - top) return { ...b, moved }
			if (prev != null && Math.abs(prev - b.cy) < 1) return { ...b, moved, stuck: true }
			prev = b.cy
			const want = b.cy - m.pageH / 2
			const step = Math.max(-380, Math.min(380, want))
			const startY = m.offsetY + m.pageH / 2 + step / 2
			await dragScreen(scrollX, startY, scrollX, startY - step, 0.05)
			moved++
			await sleep(650)
		}
		const b = box(nodeId)
		return b == null ? null : { ...b, moved, stuck: true }
	}

	const inView = (b, m) => b != null && b.cx >= 0 && b.cx <= m.pageW && b.cy >= 0 && b.cy <= m.pageH

	/** 点一个节点：fx / fy 是节点内的相对位置（0~1），默认正中间。节点不在可视区域时不点，返回 hit=false */
	async function tapNode(nodeId, { fx = 0.5, fy = 0.5 } = {}) {
		const m = await measure()
		const b = await reveal(nodeId)
		if (b == null) return { hit: false, why: '读不到位置' }
		if (b.w < 1 || b.h < 1) return { hit: false, why: '不可见', box: b }
		const x = b.x + b.w * fx
		const y = b.y + b.h * fy
		if (!inView({ cx: x, cy: y }, m)) return { hit: false, why: '不在可视区域', box: b }
		await tapScreen(x, y + m.offsetY)
		return { hit: true, x, y, box: b }
	}

	async function typeText(text) {
		if (touch != null) return touch.keys(text)
		const id = await session()
		await wdaCall('POST', '/session/' + id + '/wda/keys', { value: Array.from(text) })
	}

	/** 整屏截图（PNG 字节）；传文件名就顺便存盘 */
	async function shot(file = '') {
		const buf = touch != null ? await touch.shot() : Buffer.from((await wdaCall('GET', '/screenshot')).value, 'base64')
		if (file) fs.writeFileSync(file, buf)
		return buf
	}

	async function activeApp() {
		return (await wdaCall('GET', '/wda/activeAppInfo')).value?.bundleId ?? ''
	}

	async function activate(bundleId) {
		const id = await session()
		await wdaCall('POST', '/session/' + id + '/wda/apps/activate', { bundleId })
	}

	/** 当前系统弹窗的文字；没有弹窗返回空串 */
	async function alertText() {
		const id = await session()
		try {
			const r = await wdaCall('GET', '/session/' + id + '/alert/text')
			return typeof r.value === 'string' ? r.value : ''
		} catch {
			return ''
		}
	}

	async function alertDismiss() {
		const id = await session()
		await wdaCall('POST', '/session/' + id + '/alert/dismiss', {}).catch(() => {})
	}

	return { dev, tree, node, route, pageNode, open, box, computed, wdaCall, session, measure, tapScreen, dragScreen, stroke, reveal, tapNode, typeText, shot, activeApp, activate, alertText, alertDismiss }
}
