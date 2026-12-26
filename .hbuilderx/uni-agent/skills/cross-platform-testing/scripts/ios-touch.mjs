// iOS 模拟器（蒸汽模式）逐页真实点按，分三段：
//   1. 锚点：点按页面预留的测试锚点（id 以 probe- 开头）的中心；中心没落在可点的元素上（没反应）时，
//      改点锚点里面带按压态的元素，最多试 3 个；
//   2. 按压元素：点按页面上带按压态（hover-class）的元素。iOS 的节点树里读不到事件监听，按压态是
//      「这个元素设计成可点」的标记；同一种元素（标签名 + 第一个类名）每页最多点 --per-class 个；
//   3. 输入框：点按聚焦后用系统键盘敲字。
// 触摸和键盘由 WebDriverAgent 发出（和手指点屏幕走的是同一条路径），位置和结果由 HBuilderX 的 devtools 命令行读取。
// 每一步在点按前后各读一次完整节点树，记录：文字增减、节点数变化、属性变化（class / style / value）、是否跳转、
// 是否弹出系统弹窗、是否切到别的应用、运行日志里新增的报错行；节点树没变化时再比较点按前后的截图，
// 区分「只有画面变化」（画布、原生提示）和「完全没反应」。有反应的步骤之后会重新打开页面，保证下一步从干净状态开始。
// 前提：
//   - 项目已用 `cli launch app-ios --iosTarget simulator` 运行起来，输出重定向到 launchLog；
//   - devtools 会话已建立（跑过一次 ios-crawl.mjs 即可），端口用 --port 传入；
//   - WebDriverAgent 已在同一台模拟器上启动（做法见 SKILL.md 的「iOS 真实点按」）。
// 用法：node ios-touch.mjs <launchLog> <outDir> --port <端口> [--wda http://127.0.0.1:8100] [--bundle io.dcloud.uniappx]
//        [--pages pages.json] [--only 子串] [--skip 子串,子串] [--max-anchors 10] [--max-press 6] [--per-class 3]
//        [--max-inputs 2] [--settle 600] [--merge]
// --skip：会调起系统界面的页面（相册、相机、原生图片预览）要跳过：系统界面盖在应用上面，重新打开页面关不掉它，
//         后面的点按会全部落在系统界面上。这些页面单独手工验证。
import fs from 'node:fs'
import path from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { attr, byId, createDriver, findAll, sleep, textOf } from './ios-driver.mjs'
import { readRoutes } from './routes.mjs'

const [launchLog, outDir, ...rest] = process.argv.slice(2)
if (!launchLog || !outDir || launchLog.startsWith('--') || outDir.startsWith('--')) {
	console.error(
		'usage: node ios-touch.mjs <launchLog> <outDir> --port n [--wda url] [--bundle id] [--pages file] [--only substr] [--skip a,b] [--max-anchors n] [--max-press n] [--per-class n] [--max-inputs n] [--settle ms] [--merge]',
	)
	process.exit(2)
}
const knownOpts = ['port', 'wda', 'bundle', 'pages', 'only', 'skip', 'max-anchors', 'max-press', 'per-class', 'max-inputs', 'settle', 'merge']
const unknownOpt = rest.find((a) => a.startsWith('--') && !knownOpts.includes(a.slice(2)))
if (unknownOpt != null) {
	console.error('不认识的参数：' + unknownOpt + '（可用：' + knownOpts.map((k) => '--' + k).join(' ') + '）')
	process.exit(2)
}
const opt = (k, d) => {
	const i = rest.indexOf('--' + k)
	return i >= 0 ? rest[i + 1] : d
}
const port = opt('port', '')
if (!port) {
	console.error('缺少 --port（devtools 会话端口，`cli uniappx-vapor-devtools --command list` 可查）')
	process.exit(2)
}
const bundle = opt('bundle', 'io.dcloud.uniappx')
const only = opt('only', '')
const skip = opt('skip', '').split(',').filter(Boolean)
const maxAnchors = parseInt(opt('max-anchors', '10'), 10)
const maxPress = parseInt(opt('max-press', '6'), 10)
const perClass = parseInt(opt('per-class', '3'), 10)
const maxInputs = parseInt(opt('max-inputs', '2'), 10)
const settle = parseInt(opt('settle', '600'), 10)
const pages = readRoutes(opt('pages', path.resolve('pages.json'))).filter((p) => (!only || p.includes(only)) && !skip.some((s) => p.includes(s)))
fs.mkdirSync(outDir, { recursive: true })

/** 截图里变化的像素超过这个数才算「画面有变化」：签名板上点一个点大约几百像素，抗锯齿抖动在几十以内 */
const PIXEL_MIN = 200
const TYPED = 'Ab12'

const d = createDriver({ port, wda: opt('wda', 'http://127.0.0.1:8100') })
try {
	await d.session()
} catch (e) {
	console.error('连不上 WebDriverAgent：' + String(e.message ?? e).slice(0, 200))
	process.exit(1)
}
if ((await d.activeApp()) !== bundle) {
	await d.activate(bundle)
	await sleep(1500)
}

function snapshot() {
	const root = d.tree()
	const texts = []
	const attrs = new Map()
	let nodes = 0
	const walk = (n) => {
		nodes++
		if (n.nodeName === '#text') {
			if (n.nodeValue) texts.push(n.nodeValue)
		} else if (n.nodeId > 0) {
			attrs.set(n.nodeId, n.attributes ?? [])
		}
		for (const c of n.children ?? []) walk(c)
	}
	walk(root)
	const page = root.children?.find((c) => c.nodeName === 'PAGE')
	return { root, nodes, texts, attrs, route: attr(page, 'route') }
}

function textDelta(before, after) {
	const count = new Map()
	for (const l of before) count.set(l, (count.get(l) ?? 0) + 1)
	const add = []
	for (const l of after) {
		const n = count.get(l) ?? 0
		if (n > 0) count.set(l, n - 1)
		else add.push(l)
	}
	const del = []
	for (const [l, n] of count) for (let i = 0; i < n; i++) del.push(l)
	const cut = (a) => a.slice(0, 6).map((s) => s.slice(0, 60))
	return { addCount: add.length, delCount: del.length, add: cut(add), del: cut(del) }
}

function attrDelta(before, after) {
	let changed = 0
	const sample = []
	for (const [id, now] of after) {
		const old = before.get(id)
		if (old == null) continue
		if (JSON.stringify(old) === JSON.stringify(now)) continue
		changed++
		if (sample.length >= 3) continue
		const om = new Map()
		for (let i = 0; i + 1 < old.length; i += 2) om.set(old[i], old[i + 1])
		for (let i = 0; i + 1 < now.length; i += 2) {
			if (om.get(now[i]) !== now[i + 1]) {
				sample.push(`${now[i]}: ${String(om.get(now[i]) ?? '').slice(-50)} → ${String(now[i + 1]).slice(-50)}`)
				break
			}
		}
	}
	return { changed, sample }
}

function diff(a, b) {
	const at = attrDelta(a.attrs, b.attrs)
	return { nodeDelta: b.nodes - a.nodes, attrChanged: at.changed, attrSample: at.sample, text: textDelta(a.texts, b.texts), routeTo: a.route === b.route ? '' : b.route }
}

const domChanged = (s) => s.nodeDelta !== 0 || s.attrChanged > 0 || s.text.addCount > 0 || s.text.delCount > 0 || s.routeTo !== ''

/** 只比页面区域：状态栏里的时钟会自己变 */
function pixelChanged(bufA, bufB, skipRows) {
	const A = PNG.sync.read(bufA)
	const B = PNG.sync.read(bufB)
	if (A.width !== B.width || A.height !== B.height) return -1
	const off = skipRows * A.width * 4
	return pixelmatch(A.data.subarray(off), B.data.subarray(off), null, A.width, A.height - skipRows, { threshold: 0.1 })
}

const clean = (t) => t.replace(/\r/g, '\n').replace(/\x1b\[[0-9;]*m/g, '')
const ERR_RE = /error|exception|fail|warn|错误|异常|undefined is not|is not a function|not defined|cannot read|null is not/i
const logSize = () => fs.statSync(launchLog).size
function logSince(off) {
	const size = logSize()
	if (size <= off) return { count: 0, errLines: [] }
	const fd = fs.openSync(launchLog, 'r')
	const buf = Buffer.alloc(size - off)
	fs.readSync(fd, buf, 0, buf.length, off)
	fs.closeSync(fd)
	const lines = clean(buf.toString('utf8')).split('\n').map((l) => l.trim()).filter(Boolean)
	return { count: lines.length, errLines: lines.filter((l) => ERR_RE.test(l)).slice(0, 10).map((l) => l.slice(0, 300)) }
}

// --merge：只重跑部分页面时，保留 outDir 里已有报告的其它页面
const reportFile = path.join(outDir, 'touch-report.json')
const previous = rest.includes('--merge') && fs.existsSync(reportFile) ? JSON.parse(fs.readFileSync(reportFile, 'utf8')) : []
const saveReport = (list) => {
	const mine = new Map(list.map((r) => [r.page, r]))
	const merged = previous.map((r) => mine.get(r.page) ?? r)
	for (const r of list) if (!previous.some((x) => x.page === r.page)) merged.push(r)
	fs.writeFileSync(reportFile, JSON.stringify(merged, null, 1))
}

const isEditable = (n) => (n.nodeName === 'INPUT' || n.nodeName === 'TEXTAREA') && attr(n, 'disabled') !== 'true'
const hoverOf = (n) => n.uniProperties?.properties?.hoverClass?.value ?? ''
const isPressable = (n) => n.nodeId > 0 && hoverOf(n) !== '' && hoverOf(n) !== 'none'
const sigOf = (n) => n.nodeName.toLowerCase() + '.' + (attr(n, 'class').split(/\s+/)[0] || '-')
const labelOf = (n) => {
	const t = textOf(n).replace(/\s+/g, ' ').trim().slice(0, 12)
	return t ? ' 「' + t + '」' : ''
}

/** 页面上带按压态的元素，按文档顺序；inAnchor 表示它在某个测试锚点里面（第 1 段已经覆盖） */
function pressables(root) {
	const out = []
	const walk = (n, inAnchor) => {
		const here = inAnchor || attr(n, 'id').startsWith('probe-')
		if (isPressable(n)) out.push({ node: n, sig: sigOf(n), inAnchor: here })
		for (const c of n.children ?? []) walk(c, here)
	}
	walk(root, false)
	return out
}

/** 点按之后的共同收尾：系统弹窗、是否切到别的应用、节点树变化、日志 */
async function observe(step, before, logOff) {
	const alert = await d.alertText()
	if (alert) {
		step.alert = alert.replace(/\s+/g, ' ').slice(0, 80)
		await d.alertDismiss()
		await sleep(400)
	}
	const app = await d.activeApp()
	if (app !== bundle) {
		step.leftApp = app
		await d.activate(bundle)
		await sleep(1500)
	}
	const after = snapshot()
	Object.assign(step, diff(before, after))
	const log = logSince(logOff)
	step.logCount = log.count
	step.errLines = log.errLines
	return after
}

/**
 * 滚到可见 → 取点按前的状态 → 点节点中心 → 观察。没点成时返回 null（原因写在 step.skip）；
 * 点成了返回点按后的截图（只在节点树没变化、需要比画面时才有）。
 */
async function tapStep(step, node, pre, skipRows) {
	const logOff = logSize()
	const b = await d.reveal(node.nodeId)
	if (b == null || b.w < 1 || b.h < 1) {
		step.skip = '不可见'
		return null
	}
	let before = pre
	if (b.moved > 0) {
		// 滚动条淡出要一秒左右，等它消失再取「点按前」的状态，否则会被算成画面变化
		await sleep(1000)
		before = snapshot()
	}
	const shotBefore = await d.shot()
	const tap = await d.tapNode(node.nodeId)
	if (!tap.hit) {
		step.skip = tap.why
		return null
	}
	step.hit = true
	step.at = [Math.round(tap.x), Math.round(tap.y)]
	await sleep(settle)
	await observe(step, before, logOff)
	if (domChanged(step) || step.alert || step.leftApp) {
		step.reacted = 'dom'
		return { shotAfter: null }
	}
	const shotAfter = await d.shot()
	step.pixel = pixelChanged(shotBefore, shotAfter, skipRows)
	step.reacted = step.pixel >= PIXEL_MIN ? 'visual' : 'none'
	return { shotAfter }
}

async function visit(p) {
	const name = p.replace(/\//g, '__')
	const rec = { page: p, ok: false, anchors: 0, pressables: 0, inputs: 0, idleNoise: false, steps: [], resets: 0 }
	const t0 = Date.now()
	const reopen = async () => {
		await d.open(p, 900)
		rec.resets++
	}
	try {
		await d.open(p)
		const m = await d.measure()
		const skipRows = Math.round(m.offsetY * m.scale)
		const first = snapshot()
		await sleep(settle)
		// 不碰页面，隔一个 settle 再读一次：自己会变的页面（倒计时、轮播、动画）单独标出来，这类页面上的「有反应」要人工复核
		rec.idleNoise = domChanged(diff(first, snapshot()))
		const anchorIds = findAll(first.root, (n) => attr(n, 'id').startsWith('probe-')).map((n) => attr(n, 'id'))
		const pressAll = pressables(first.root)
		const inputCount = findAll(first.root, isEditable).length
		rec.anchors = anchorIds.length
		rec.pressables = pressAll.length
		rec.inputs = inputCount

		// —— 第 1 段：锚点 ——
		let dirty = false
		for (const id of anchorIds.slice(0, maxAnchors)) {
			const step = { kind: 'anchor', target: '#' + id, hit: false }
			rec.steps.push(step)
			try {
				if (dirty) await reopen()
				dirty = false
				const pre = snapshot()
				const node = byId(pre.root, id)
				if (node == null) {
					step.skip = '元素不存在'
					continue
				}
				let res = await tapStep(step, node, pre, skipRows)
				if (res == null) continue
				if (step.reacted === 'none') {
					const inner = findAll(node, (n) => n !== node && isPressable(n)).slice(0, 3)
					step.inner = []
					for (let k = 0; k < inner.length && step.reacted === 'none'; k++) {
						const sub = { hit: false }
						const r2 = await tapStep(sub, inner[k], snapshot(), skipRows)
						const target = `${sigOf(inner[k])}[${k}]${labelOf(inner[k])}`
						step.inner.push({ target, hit: sub.hit, skip: sub.skip, reacted: sub.reacted })
						if (r2 != null) res = r2
						if (r2 != null && sub.reacted !== 'none') Object.assign(step, sub, { via: target })
					}
				}
				if (step.reacted === 'none' && res.shotAfter != null) fs.writeFileSync(path.join(outDir, `${name}__${id}.none.png`), res.shotAfter)
				dirty = step.reacted !== 'none'
			} catch (e) {
				step.error = String(e.message ?? e).slice(0, 200)
				dirty = true
			}
		}

		// —— 第 2 段：带按压态的元素（按文档顺序的序号定位，重新打开页面后节点编号会变，序号不变） ——
		const perSig = new Map()
		const chosen = []
		pressAll.forEach((it, index) => {
			if (it.inAnchor || chosen.length >= maxPress) return
			const n = perSig.get(it.sig) ?? 0
			if (n >= perClass) return
			perSig.set(it.sig, n + 1)
			chosen.push({ index, sig: it.sig })
		})
		for (const c of chosen) {
			const step = { kind: 'press', target: `${c.sig}[${c.index}]`, hit: false }
			rec.steps.push(step)
			try {
				if (dirty) await reopen()
				dirty = false
				const pre = snapshot()
				const it = pressables(pre.root)[c.index]
				if (it == null || it.sig !== c.sig) {
					step.skip = '元素已变化'
					continue
				}
				step.target += labelOf(it.node)
				const res = await tapStep(step, it.node, pre, skipRows)
				if (res == null) continue
				if (step.reacted === 'none' && res.shotAfter != null) fs.writeFileSync(path.join(outDir, `${name}__press${c.index}.none.png`), res.shotAfter)
				dirty = step.reacted !== 'none'
			} catch (e) {
				step.error = String(e.message ?? e).slice(0, 200)
				dirty = true
			}
		}

		// —— 第 3 段：输入框 ——
		for (let i = 0; i < Math.min(inputCount, maxInputs); i++) {
			const step = { kind: 'input', target: `input[${i}]`, hit: false }
			rec.steps.push(step)
			try {
				await reopen()
				const logOff = logSize()
				const before = snapshot()
				const node = findAll(before.root, isEditable)[i]
				if (node == null) {
					step.skip = '元素不存在'
					continue
				}
				step.valueBefore = attr(node, 'value')
				step.type = attr(node, 'type')
				const tap = await d.tapNode(node.nodeId)
				if (!tap.hit) {
					step.skip = tap.why
					continue
				}
				step.hit = true
				await sleep(900)
				try {
					await d.typeText(TYPED)
				} catch (e) {
					step.typeError = String(e.message ?? e).slice(0, 160)
				}
				await sleep(settle)
				const after = await observe(step, before, logOff)
				const now = findAll(after.root, (n) => n.nodeId === node.nodeId)[0]
				step.value = now == null ? null : attr(now, 'value')
				// 敲进去的字不一定反映在这个输入框的 value 上（验证码框把字画在格子里），页面上多出文字也算；
				// 只有焦点样式变了不算，那说明不了字敲进去了
				const valueChanged = step.value != null && step.value !== step.valueBefore
				const textChanged = (step.text?.addCount ?? 0) > 0
				step.evidence = valueChanged ? 'value' : textChanged ? 'text' : ''
				step.reacted = valueChanged || textChanged ? 'dom' : 'none'
				if (step.reacted === 'none') await d.shot(path.join(outDir, `${name}__input${i}.none.png`))
			} catch (e) {
				step.error = String(e.message ?? e).slice(0, 200)
			}
		}
		await d.shot(path.join(outDir, name + '.touch.png'))
		rec.ok = true
	} catch (e) {
		rec.error = String(e.message ?? e).slice(0, 300)
		if ((await d.activeApp().catch(() => bundle)) !== bundle) await d.activate(bundle).catch(() => {})
	}
	rec.ms = Date.now() - t0
	return rec
}

const results = []
for (const p of pages) {
	const rec = await visit(p)
	results.push(rec)
	const of = (kind) => rec.steps.filter((s) => s.kind === kind)
	const part = (kind) => {
		const list = of(kind)
		return `${list.filter((s) => s.reacted === 'dom' || s.reacted === 'visual').length}/${list.length}`
	}
	const errs = rec.steps.reduce((a, s) => a + (s.errLines?.length ?? 0), 0)
	const none = rec.steps.filter((s) => s.reacted === 'none').map((s) => s.target)
	const missed = rec.steps.filter((s) => s.skip || s.error).map((s) => s.target + '(' + (s.skip ?? '出错') + ')')
	console.log(
		`${rec.ok ? 'ok ' : 'ERR'} ${p} 锚点=${part('anchor')}(共${rec.anchors}) 按压=${part('press')}(共${rec.pressables}) 输入=${part('input')}(共${rec.inputs}) visual=${rec.steps.filter((s) => s.reacted === 'visual').length}` +
			` errLines=${errs} resets=${rec.resets} ${rec.ms}ms${rec.idleNoise ? ' 自己会变' : ''}` +
			`${none.length ? ' 没反应：' + none.join(' ') : ''}${missed.length ? ' 没点成：' + missed.join(' ') : ''}${rec.error ? ' ' + rec.error : ''}`,
	)
	saveReport(results)
}
const steps = results.flatMap((r) => r.steps)
const count = (f) => steps.filter(f).length
const kinds = {}
for (const s of steps) {
	const k = (kinds[s.kind] ??= { steps: 0, hit: 0, dom: 0, visual: 0, none: 0 })
	k.steps++
	if (s.hit) k.hit++
	if (s.reacted) k[s.reacted]++
}
console.log(
	`\nSUMMARY pages=${results.length} loaded=${results.filter((r) => r.ok).length} steps=${steps.length} hit=${count((s) => s.hit)} dom=${count((s) => s.reacted === 'dom')}` +
		` visual=${count((s) => s.reacted === 'visual')} none=${count((s) => s.reacted === 'none')} notHit=${count((s) => !s.hit)}` +
		` stepsWithErrLines=${count((s) => (s.errLines?.length ?? 0) > 0)} idleNoisePages=${results.filter((r) => r.idleNoise).length} byKind=${JSON.stringify(kinds)}`,
)
