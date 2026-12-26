// App 端（iOS 模拟器 / Android 设备，蒸汽模式）：在元素里按下拖动，量页面有没有跟着滚（元素在页面里的位置变没变），
// 顺带读一段文字看组件的状态变没变。触摸是真实注入的：iOS 走 WebDriverAgent，Android 走 adb（见 android-driver.mjs）。
//
// 用法：node app-drag-scroll.mjs <仓库根> <页面路由> <目标>=<dx>,<dy> [<目标>=<dx>,<dy> ...]
//        [--android] [--port <n>] [--place 300] [--steps 8] [--hold <毫秒>] [--tail <毫秒>] [--read <选择器>] [--cancel] [--shot <前缀>] [--wait 3000]
//   页面路由   pages/ 开头的完整路由，或者省掉 pages/demo/ 的简写（如 form/sign-board）
//   目标       #id 或 .类名；可加 ~n 取第 n 个（从 0 数，负数从末尾数）；可加 @fx,fy 指定元素内的相对位置（默认正中间）
//   dx,dy      拖动的位移，单位和节点位置一致（iOS 是点，Android 是 CSS 像素）
//   --android  在 Android 设备上测。端口不传时自己找这个工程已连通的调试会话（先跑 android-ready.sh）
//   --port     调试会话端口。iOS 必须传（uniappx-vapor-devtools --command list 里查）
//   --place    拖之前先把目标点滚到离页面底边这么远的地方，每个目标都从同样的位置起步
//   --steps    拖动分几步走完（每步 40 毫秒）。步数多就是慢拖，每步位移小，用来验证「先判断方向」这类逻辑在慢拖时对不对
//   --hold     按下后先原地停这么久再开始拖（给「长按后才能拖」的组件用）
//   --tail     拖到终点后继续按住这么久再松手（默认 160 毫秒）。测「按住期间手指挪开，组件该停下」这类行为时调长
//   --read     每次拖动前后各读一次这个选择器匹配到的文字（演示页或探针页上显示事件次数、当前值的那段文字）。
//              匹配到的是输入框（没有文字子节点）时读它的当前值；可以加 ~n 只读第 n 个
//   --cancel   拖完不松手，改发「触摸被系统打断」，看组件会不会卡在拖动状态。只有 Android 发得出来
//   --shot     每个目标拖完截一张图，文件名是 <前缀>-<序号>.png
//   --wait     打开页面后等这么久再开始（毫秒）
//
// 每个目标打印一行：拖动前后元素顶边的位置，变了多少就是页面滚了多少。拖动到终点后停一下再松手，不带惯性。
// 把同一页上一个不处理触摸的普通元素也列进目标当对照：对照都不滚，说明这一页本来就滚不动，或者触摸根本没到页面，结果不能采信。
// 整轮没有一个目标出现变化（位置没动，--read 的文字也没变）时脚本按失败退出：这时分不清是「组件都拦住了」还是「触摸没到页面」。
// 退出码：0 全部量到；1 没量成（Android 没有连通的调试会话、页面没打开、有目标没找到或读不到位置、整轮没有任何变化）；2 参数不对。
// 「页面该不该滚」由调用的人对着数字判断，脚本不下结论。
const VALUE_FLAGS = ['port', 'place', 'steps', 'hold', 'tail', 'read', 'shot', 'wait']
const NUMBER_FLAGS = ['port', 'place', 'steps', 'hold', 'tail', 'wait']
const BOOL_FLAGS = ['android', 'cancel']
const argv = process.argv.slice(2)
const flags = {}
const pos = []
for (let i = 0; i < argv.length; i++) {
	const a = argv[i]
	if (!a.startsWith('--')) {
		pos.push(a)
		continue
	}
	const key = a.slice(2)
	if (BOOL_FLAGS.includes(key)) {
		flags[key] = true
	} else if (VALUE_FLAGS.includes(key) && argv[i + 1] != null) {
		flags[key] = argv[++i]
	} else {
		console.error(`不认识的参数，或者少了取值：${a}`)
		process.exit(2)
	}
}
for (const key of NUMBER_FLAGS) {
	if (flags[key] != null && (flags[key].trim() === '' || !Number.isFinite(Number(flags[key])))) {
		console.error(`--${key} 要的是数字：${flags[key]}`)
		process.exit(2)
	}
}
const [repo, page, ...jobs] = pos
if (!repo || !page || jobs.length == 0 || jobs.some((j) => !/=-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(j))) {
	console.error('usage: node app-drag-scroll.mjs <repo> <page> <target>=<dx>,<dy> [...] [--android] [--port n] [--place n] [--steps n] [--hold ms] [--tail ms] [--read selector] [--cancel] [--shot prefix] [--wait ms]')
	process.exit(2)
}

function parse(spec) {
	let sel = spec
	let fx = 0.5
	let fy = 0.5
	const at = sel.lastIndexOf('@')
	if (at > 0) {
		const [a, b] = sel.slice(at + 1).split(',').map(Number)
		fx = a
		fy = b
		sel = sel.slice(0, at)
	}
	let nth = null
	const hit = /^(.*)~(-?\d+)$/.exec(sel)
	if (hit != null) {
		sel = hit[1]
		nth = Number(hit[2])
	}
	return { sel, nth, fx, fy }
}

const specs = jobs.map((j) => j.slice(0, j.lastIndexOf('=')))
if (flags.read) specs.push(flags.read)
const badSpec = specs.find((s) => {
	const p = parse(s)
	return !/^[#.].+/.test(p.sel) || !Number.isFinite(p.fx) || !Number.isFinite(p.fy)
})
if (badSpec != null) {
	console.error(`目标写法不对：${badSpec}（#id 或 .类名，可加 ~n 和 @fx,fy）`)
	process.exit(2)
}
const android = flags.android === true
if (flags.cancel === true && !android) {
	console.error('--cancel 只有 Android 发得出来（WebDriverAgent 没有「触摸被系统打断」）')
	process.exit(2)
}
const drv = await import(android ? './android-driver.mjs' : './ios-driver.mjs')
const { findAll, hasClass, attr, textOf, sleep } = drv
let port = Number(flags.port ?? 0)
if (!android && !(port > 0)) {
	console.error('iOS 要用 --port 指定调试会话端口（uniappx-vapor-devtools --command list）')
	process.exit(2)
}
if (android && !(port > 0)) {
	port = drv.androidSessionPort(repo)
	if (!(port > 0)) {
		console.error('没找到这个工程已连通的 Android 调试会话，一个目标都没量：先跑 android-ready.sh')
		process.exit(1)
	}
}
const d = android ? drv.createAndroidDriver({ port }) : drv.createDriver({ port })
let m = null
try {
	await d.open(page.startsWith('pages/') ? page : 'pages/demo/' + page, Number(flags.wait ?? '3000'))
	m = await d.measure()
} catch (e) {
	console.error(`页面没打开，一个目标都没量：${e.message}`)
	if (android) console.error('先跑 android-ready.sh 确认设备就绪（屏幕亮着、没锁屏、页面读得到）')
	process.exit(1)
}
const placeAt = Number(flags.place ?? '300')
const steps = Math.max(1, Math.round(Number(flags.steps ?? '8')))
const holdSteps = Math.max(0, Math.round(Number(flags.hold ?? '0') / 40))
const tailSteps = Math.max(1, Math.round(Number(flags.tail ?? '160') / 40))
console.log(`route=${d.route()} 屏幕高=${m.screenH.toFixed(1)} 页面高=${m.pageH.toFixed(1)}`)

function matches(sel) {
	const root = d.tree()
	return sel.startsWith('#') ? findAll(root, (n) => attr(n, 'id') === sel.slice(1)) : findAll(root, (n) => hasClass(n, sel.slice(1)))
}

function find(spec) {
	const p = parse(spec)
	const all = matches(p.sel)
	const node = p.nth == null ? all[0] : p.nth < 0 ? all[all.length + p.nth] : all[p.nth]
	return { node: node ?? null, count: all.length, fx: p.fx, fy: p.fy }
}

/** 慢拖页面（贴左边的一列，不碰组件），把节点内 fy 处的点放到离页面底边 dist 的位置；页面滚到头了就停在能到的地方 */
async function place(nodeId, fy, dist) {
	let lost = 10
	let still = 0
	for (let i = 0; i < 14; i++) {
		const b = d.box(nodeId)
		if (b == null) return null
		const delta = b.y + b.h * fy - (m.pageH - dist)
		if (Math.abs(delta) <= 8) return b
		const want = Math.max(-260, Math.min(260, delta))
		// 滚动容器要手指先走出一小段才开始跟，这一段按上一轮实际少滚的距离补上
		const travel = want + Math.sign(want) * lost
		const y0 = m.pageH / 2 + travel / 2
		const pts = []
		for (let k = 0; k <= 10; k++) pts.push({ x: 6, y: y0 - (travel * k) / 10 })
		for (let k = 0; k < 4; k++) pts.push({ x: 6, y: y0 - travel })
		await d.stroke(pts, 40)
		await sleep(500)
		const b2 = d.box(nodeId)
		if (b2 == null) return null
		const moved = b.y - b2.y
		if (Math.abs(moved) < 1) {
			still++
			if (still >= 2) return b2
		} else {
			still = 0
			lost = Math.max(0, Math.min(30, Math.abs(travel) - Math.abs(moved)))
		}
	}
	return d.box(nodeId)
}

/** 节点上显示的内容：有文字读文字；输入框没有文字子节点，读 value 属性 */
function shown(n) {
	const text = textOf(n).trim()
	return text !== '' ? text : (attr(n, 'value') ?? '')
}

function readText() {
	if (!flags.read) return null
	const p = parse(flags.read)
	const all = matches(p.sel)
	const list = p.nth == null ? all : [p.nth < 0 ? all[all.length + p.nth] : all[p.nth]]
	return list.map((n) => (n == null ? '无' : shown(n))).join(' | ')
}

let failed = 0
let reacted = 0
let shotNo = 0
for (const job of jobs) {
	const cut = job.lastIndexOf('=')
	const spec = job.slice(0, cut)
	const [dx, dy] = job
		.slice(cut + 1)
		.split(',')
		.map(Number)
	try {
		const t = find(spec)
		if (t.node == null) throw new Error(`没找到 ${spec}（匹配 ${t.count} 个）`)
		const b0 = await place(t.node.nodeId, t.fy, placeAt)
		if (b0 == null) throw new Error('读不到位置')
		const sx = b0.x + b0.w * t.fx
		const sy = b0.y + b0.h * t.fy
		const before = readText()
		const pts = []
		for (let k = 0; k < holdSteps; k++) pts.push({ x: sx, y: sy })
		for (let k = 0; k <= steps; k++) pts.push({ x: sx + (dx * k) / steps, y: sy + (dy * k) / steps })
		// 到终点后原地停几步再松手：松手时没有速度，滚动容器不会再靠惯性多滚一段
		for (let k = 0; k < tailSteps; k++) pts.push({ x: sx + dx, y: sy + dy })
		await d.stroke(pts, 40, { cancel: flags.cancel === true })
		await sleep(700)
		const b1 = d.box(t.node.nodeId)
		if (b1 == null) throw new Error('拖完读不到位置')
		const after = readText()
		if (Math.abs(b0.y - b1.y) >= 1 || Math.abs(b1.x - b0.x) >= 0.5 || before !== after) reacted++
		const parts = [`${spec} 从页面 (${sx.toFixed(0)}, ${sy.toFixed(0)}) 拖 (${dx}, ${dy})：元素顶边 ${b0.y.toFixed(1)} → ${b1.y.toFixed(1)}，页面滚了 ${(b0.y - b1.y).toFixed(1)}`]
		if (flags.cancel === true || Math.abs(b1.x - b0.x) >= 0.5) parts.push(`元素左边 ${b0.x.toFixed(1)} → ${b1.x.toFixed(1)}`)
		if (flags.read) parts.push(`文字 ${JSON.stringify(before)} → ${JSON.stringify(after)}`)
		console.log(parts.join('；'))
		if (flags.shot) {
			const file = `${flags.shot}-${shotNo++}.png`
			await d.shot(file)
			console.log('shot ' + file)
		}
	} catch (e) {
		failed++
		console.log(`失败 ${job}: ${e.message}`)
	}
}
if (reacted == 0 && failed < jobs.length) {
	console.log('这一轮没有一个目标出现变化（位置没动，文字也没变），证明不了触摸到了页面，结果不能采信。加一个会滚的对照目标，或者用 --read 读一段会变的文字，再跑一次')
}
process.exit(failed > 0 || reacted == 0 ? 1 : 0)
