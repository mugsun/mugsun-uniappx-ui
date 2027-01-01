// iOS 模拟器（蒸汽模式）逐页验收：用 HBuilderX 的 uniappx-vapor-devtools CLI 逐页 reLaunch、校验路由、截图、取节点树，
// 并把运行日志（launch.log 的新增部分）按页归档。
// 前提：项目已用 `cli launch app-ios --iosTarget simulator` 运行起来，输出重定向到 launchLog。
// 用法：node ios-crawl.mjs <project> <udid> <launchLog> <outDir> [--only 子串] [--port 已有会话端口] [--settle 毫秒]
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { readRoutes } from './routes.mjs'
import { readCrawlTree } from './crawl-tree.mjs'

const CLI = process.env.HX_CLI ?? '/Applications/HBuilderX.app/Contents/MacOS/cli'
const SKILL = process.env.HX_DEVTOOLS_SKILL ?? path.resolve(path.dirname(CLI), '../HBuilderX/plugins/hbuilderx-ai-chat/uni-agent/skills/uniappx-vapor-devtools')
const [project, target, launchLog, outDir, ...rest] = process.argv.slice(2)
if (!project || !target || !launchLog || !outDir) {
	console.error('usage: node ios-crawl.mjs <project> <udid> <launchLog> <outDir> [--only substr] [--port n] [--settle ms]')
	process.exit(2)
}
const udid = simulatorId(target)
const knownOpts = ['only', 'port', 'settle', 'pages', 'merge']
const unknownOpt = rest.find((a) => a.startsWith('--') && !knownOpts.includes(a.slice(2)))
if (unknownOpt != null) {
	console.error('不认识的参数：' + unknownOpt + '（可用：' + knownOpts.map((k) => '--' + k).join(' ') + '）')
	process.exit(2)
}
const opt = (k, d) => {
	const i = rest.indexOf('--' + k)
	return i >= 0 ? rest[i + 1] : d
}
const only = opt('only', '')
const settle = Number(opt('settle', '1200'))
const pages = readRoutes(opt('pages', path.resolve(project, 'pages.json'))).filter((p) => !only || p.includes(only))
fs.mkdirSync(outDir, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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

let port = opt('port', '')
let created = false
if (!port) {
	const list = dev(['--command', 'list'])
	const hit = (list.data?.sessions ?? []).find((s) => s.projectPath === project && s.deviceId === udid)
	if (hit) port = String(hit.port)
}
if (!port) {
	const st = dev(['--command', 'start', '--project', project, '--platform', 'app-ios', '--deviceId', udid, '--iosTarget', 'simulator'], 40000)
	if (!st.ok) {
		console.error('start failed', JSON.stringify(st.error ?? {}).slice(0, 300))
		process.exit(1)
	}
	port = String(st.data.port)
	created = true
}
console.log('devtools port', port, created ? '(created)' : '(reused)')

const runtimeState = () => dev(['--command', 'status', '--port', port]).data?.runtimeState ?? ''

async function ensureConnected() {
	if (runtimeState() === 'connected') return true
	try {
		const out = execFileSync('node', [path.join(SKILL, 'restartApp.js'), '--cli', CLI, '--port', port], { encoding: 'utf8', timeout: 60000 })
		console.log('restartApp:', out.trim().slice(0, 60))
	} catch (e) {
		console.error('restartApp failed', String(e.stdout ?? e).slice(0, 200))
		return false
	}
	for (let i = 0; i < 20; i++) {
		await sleep(1000)
		if (runtimeState() === 'connected') return true
	}
	return false
}

if (!(await ensureConnected())) {
	console.error('runtime not connected')
	if (created) dev(['--command', 'stop', '--port', port])
	process.exit(1)
}

function simulatorId(id) {
	if (id !== 'booted' && id !== 'auto') return id
	const data = execFileSync('xcrun', ['simctl', 'list', 'devices', 'booted', '--json'], { encoding: 'utf8', timeout: 10000 })
	const booted = Object.values(JSON.parse(data).devices).flat().filter(d => d.state === 'Booted')
	if (booted.length !== 1) throw new Error('use an explicit simulator UDID')
	return booted[0].udid
}

function capture(png) {
	const shot = dev(['--command', 'page', '--port', port, '--action', 'capture-screenshot', '--output', png], 30000)
	if (shot.ok || !/Maximum call stack size exceeded/i.test(JSON.stringify(shot))) return shot
	try {
		execFileSync('xcrun', ['simctl', 'io', udid, 'screenshot', png], { timeout: 30000, stdio: 'pipe' })
		return { ok: fs.statSync(png).size > 0, fallback: 'simctl' }
	} catch {
		return { ok: false, fallback: 'simctl' }
	}
}

/**
 * 读一个节点往下 depth 层（-1 为读到底）；nodeId 为 null 时读整个文档。读不出来返回 null。
 * devtools 命令行的输出超过约 0.5 MB 时，经常什么都不输出就以退出码 0 结束（实测 3866 个节点的页面输出 2.1 MB，
 * 约一半的调用读空；0.5 MB 以下连读几十次没有读空过），所以不能把「读空」当成「页面是空的」。
 */
function readNode(nodeId, depth) {
	const target = nodeId == null ? ['--action', 'get-document'] : ['--action', 'describe-node', '--node', String(nodeId)]
	const res = dev(['--command', 'dom', '--port', port, ...target, '--depth', String(depth)], 60000)
	return (nodeId == null ? res.data?.root : res.data?.node) ?? null
}

/** 只读两层（文档 → PAGE）取当前路由：输出只有几 KB，节点再多的页面也读得出来 */
function readRoute() {
	const page = (readNode(null, 2) ?? readNode(null, 1))?.children?.find((c) => c.nodeName === 'PAGE')
	const attrs = page?.attributes ?? []
	const ri = attrs.indexOf('route')
	return ri >= 0 ? attrs[ri + 1] : ''
}

function readDoc() {
	const stat = { chunks: 0, lost: 0 }
	const root = readCrawlTree(readNode, stat)
	const page = root?.children?.find((c) => c.nodeName === 'PAGE')
	const attrs = page?.attributes ?? []
	const ri = attrs.indexOf('route')
	const route = ri >= 0 ? attrs[ri + 1] : ''
	const names = {}
	const texts = []
	let nodes = 0
	const walk = (n) => {
		if (!n || typeof n !== 'object') return
		nodes++
		names[n.nodeName] = (names[n.nodeName] ?? 0) + 1
		if (n.nodeType === 3 && n.nodeValue) texts.push(n.nodeValue)
		for (const c of n.children ?? []) walk(c)
	}
	walk(root)
	return { ok: root != null && stat.lost == 0, route, nodes, names, texts, chunks: stat.chunks, lost: stat.lost }
}

// --merge：只重跑部分页面时，保留 outDir 里已有报告的其它页面
const reportFile = path.join(outDir, 'report.json')
const previous = rest.includes('--merge') && fs.existsSync(reportFile) ? JSON.parse(fs.readFileSync(reportFile, 'utf8')) : []
const saveReport = (list) => {
	const mine = new Map(list.map((r) => [r.page, r]))
	const merged = previous.map((r) => mine.get(r.page) ?? r)
	for (const r of list) if (!previous.some((x) => x.page === r.page)) merged.push(r)
	fs.writeFileSync(reportFile, JSON.stringify(merged, null, 1))
}

const clean = (t) => t.replace(/\r/g, '\n').replace(/\x1b\[[0-9;]*m/g, '')
const ERR_RE = /error|exception|fail|warn|错误|异常|undefined is not|is not a function|not defined|cannot read|null is not/i
const results = []
for (const p of pages) {
	const name = p.replace(/\//g, '__')
	const off = fs.statSync(launchLog).size
	const t0 = Date.now()
	let nav = dev(['--command', 'page', '--port', port, '--action', 'navigate', '--type', 'reLaunch', '--url', '/' + p], 30000)
	if (!nav.ok && runtimeState() !== 'connected') {
		// 应用崩溃或断连：记录后重连一次再试，避免一个页面拖垮整轮
		console.log(`reconnect before ${p}`)
		if (await ensureConnected()) nav = dev(['--command', 'page', '--port', port, '--action', 'navigate', '--type', 'reLaunch', '--url', '/' + p], 30000)
	}
	// 路由和节点树分开读：路由用几 KB 的浅读判断，不受页面大小影响；节点树读不全单独记 treeOk=false，不算成路由不对
	let route = ''
	for (let i = 0; i < 12; i++) {
		await sleep(400)
		route = readRoute()
		if (route === p) break
	}
	await sleep(settle)
	const png = path.join(outDir, name + '.png')
	if (fs.existsSync(png)) fs.unlinkSync(png)
	const shot = capture(png)
	const doc = route === p ? readDoc() : { ok: false, route, nodes: 0, names: {}, texts: [], chunks: 0, lost: 0 }
	const fd = fs.openSync(launchLog, 'r')
	const size = fs.statSync(launchLog).size
	const buf = Buffer.alloc(Math.max(0, size - off))
	fs.readSync(fd, buf, 0, buf.length, off)
	fs.closeSync(fd)
	const logLines = clean(buf.toString('utf8')).split('\n').map((l) => l.trim()).filter(Boolean)
	const errLines = logLines.filter((l) => ERR_RE.test(l))
	const rec = {
		page: p,
		navOk: !!nav.ok,
		navErr: nav.ok ? undefined : nav.error,
		routeOk: route === p && (!doc.ok || doc.route === p),
		route: doc.route || route,
		shotOk: !!shot.ok && fs.existsSync(png),
		shotFallback: shot.fallback,
		treeOk: doc.ok,
		treeChunks: doc.chunks,
		treeLost: doc.lost,
		nodes: doc.nodes,
		names: doc.names,
		textCount: doc.texts.length,
		textHash: crypto.createHash('sha1').update(doc.texts.join('\n')).digest('hex').slice(0, 12),
		texts: doc.texts,
		logCount: logLines.length,
		logLines: logLines.slice(0, 40).map((l) => l.slice(0, 300)),
		errLines: errLines.slice(0, 20).map((l) => l.slice(0, 400)),
		ms: Date.now() - t0,
	}
	results.push(rec)
	const good = rec.navOk && rec.routeOk && rec.shotOk && rec.treeOk && !errLines.length
	if (!good) process.exitCode = 1
	const why = (rec.navErr ? ' nav=' + JSON.stringify(rec.navErr).slice(0, 160) : '') + (rec.routeOk ? '' : ' route=' + rec.route) + (rec.routeOk && !rec.treeOk ? ' 节点树没读全（缺 ' + rec.treeLost + ' 棵子树）' : '')
	console.log(`${good ? 'ok ' : 'ERR'} ${p} nodes=${rec.nodes} texts=${rec.textCount} logs=${rec.logCount} errLines=${errLines.length} ${rec.ms}ms${rec.treeChunks > 0 ? ' 分块读取=' + rec.treeChunks : ''}${why}`)
	saveReport(results)
}
console.log(`\nSUMMARY pages=${results.length} navOk=${results.filter((r) => r.navOk).length} routeOk=${results.filter((r) => r.routeOk).length} shotOk=${results.filter((r) => r.shotOk).length} treeOk=${results.filter((r) => r.treeOk).length} pagesWithErrLines=${results.filter((r) => r.errLines.length).length}`)
if (pages.length === 0) process.exitCode = 1
if (created) dev(['--command', 'stop', '--port', port])
