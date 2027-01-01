// 用本机 Chrome 对演示页做真实交互（真实触摸/鼠标事件 + 真实键盘输入），分三段：
//   1. 锚点与组件根：点按页面预留的测试锚点（id 以 probe- 开头）和被测组件根节点的中心；
//   2. 可点击元素：逐个点按页面上所有绑定了点击/触摸事件的元素（按文档顺序，有上限）；
//   3. 输入框：点按聚焦后敲字。
// 每一步之后记录：页面探针状态（__MS_DEMO_PROBE__ 的 get* 方法）、页面文字的增减、节点数变化、是否跳转、控制台报错。
// 同一脚本在改动前后各跑一遍，用 web-interact-diff.mjs 对比，就能看出行为有没有变。
// 默认使用可控时钟（页面加载完后暂停，每步固定推进一段时间），让定时器、倒计时、自动消失的提示在两轮里表现一致。
// 用法：node web-interact.mjs <baseUrl> <outDir> [--pages pages.json] [--only 子串] [--concurrency 4]
//        [--max-roots 5] [--max-clicks 24] [--pointer touch|mouse] [--clock fake|real]
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { readRoutes } from './routes.mjs'
import { drainExternalReactions, installProtocolGuard } from './web-protocols.mjs'

const [baseUrlRaw, outDir, ...rest] = process.argv.slice(2)
if (!baseUrlRaw || !outDir) {
	console.error('usage: node web-interact.mjs <baseUrl> <outDir> [--pages file] [--only substr] [--concurrency n] [--max-roots n] [--max-clicks n] [--pointer touch|mouse] [--clock fake|real]')
	process.exit(2)
}
const knownOpts = ['pages', 'only', 'concurrency', 'max-roots', 'max-clicks', 'pointer', 'clock']
const unknownOpt = rest.find((a) => a.startsWith('--') && !knownOpts.includes(a.slice(2)))
if (unknownOpt != null) {
	console.error('不认识的参数：' + unknownOpt + '（可用：' + knownOpts.map((k) => '--' + k).join(' ') + '）')
	process.exit(2)
}
const opt = (k, d) => {
	const i = rest.indexOf('--' + k)
	return i >= 0 ? rest[i + 1] : d
}
const baseUrl = baseUrlRaw.endsWith('/') ? baseUrlRaw : baseUrlRaw + '/'
const only = opt('only', '')
const concurrency = parseInt(opt('concurrency', '4'), 10)
const maxRoots = parseInt(opt('max-roots', '5'), 10)
const maxClicks = parseInt(opt('max-clicks', '24'), 10)
const pointer = opt('pointer', 'touch')
const fakeClock = opt('clock', 'fake') === 'fake'
const STEP_MS = 500
const T0 = Date.parse('2026-06-01T02:00:00Z')
const pages = readRoutes(opt('pages', path.resolve('pages.json'))).filter((p) => !only || p.includes(only))
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const results = []

const readState = (page) =>
	page.evaluate(() => {
		const api = globalThis.__MS_DEMO_PROBE__
		const out = {}
		if (!api) return out
		for (const k of Object.keys(api)) {
			if (!/^get[A-Z]/.test(k)) continue
			try {
				const v = api[k]()
				out[k] = v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v)
			} catch (e) {
				out[k] = 'THROW ' + String(e && e.message ? e.message : e).slice(0, 120)
			}
		}
		return out
	})

const readSnap = (page) =>
	page.evaluate(() => ({
		lines: (document.body.innerText || '')
			.split('\n')
			.map((s) => s.trim())
			.filter(Boolean),
		// 只数 body 里的：开发服务器会在后台陆续加载其它页面的模块，每个模块往 head 里加一个 style，和点按无关
		nodes: document.body.querySelectorAll('*').length,
		hash: location.hash,
	}))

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
	const cut = (a) => a.slice(0, 8).map((s) => s.slice(0, 60))
	return { addCount: add.length, delCount: del.length, add: cut(add), del: cut(del) }
}

// 给页面里绑定了点击/触摸事件的元素按文档顺序编号（Vue 把事件处理器记在元素的 _vei 上）
const markClickables = (page) =>
	page.evaluate(() => {
		const veiOf = (el) => {
			if (el._vei) return el._vei
			const s = Object.getOwnPropertySymbols(el).find((x) => x.description === '_vei')
			return s ? el[s] : null
		}
		const out = []
		let idx = 0
		for (const el of document.querySelectorAll('uni-page-body *')) {
			el.removeAttribute('data-e2e-click')
			const vei = veiOf(el)
			if (!vei) continue
			const evts = Object.keys(vei).filter((k) => vei[k] && /^on(Click|Tap|Touchstart|Touchend|Longpress|Mousedown)/.test(k))
			if (evts.length === 0) continue
			el.setAttribute('data-e2e-click', String(idx))
			const cls = (typeof el.className === 'string' ? el.className : '').split(/\s+/).filter(Boolean).slice(0, 2).join('.')
			out.push({
				idx,
				desc: el.tagName.toLowerCase() + (cls ? '.' + cls : ''),
				text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 16),
				evts: evts.join(','),
			})
			idx++
		}
		return out
	})

async function visit(p) {
	const ctx = await browser.newContext({
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		hasTouch: true,
		isMobile: true,
		locale: 'zh-CN',
		timezoneId: 'Asia/Shanghai',
	})
	const page = await ctx.newPage()
	// Detached anchors (e.g. document.createElement('a').click()) never bubble to document.
	// Record only the scheme, never the phone number or email address.
	await page.addInitScript(installProtocolGuard)
	// 点链接等可能弹出新窗口，直接关掉，避免越积越多
	ctx.on('page', (pg) => {
		if (pg !== page) pg.close().catch(() => {})
	})
	let errors = []
	page.on('console', (m) => {
		if (m.type() !== 'error') return
		const text = m.text().slice(0, 300)
		// 资源加载失败单独归类，避免和脚本报错混在一起
		errors.push({ type: /Failed to load resource/.test(text) ? 'resource' : 'console', text })
	})
	page.on('pageerror', (e) => errors.push({ type: 'pageerror', text: String(e).slice(0, 300) }))
	page.on('dialog', (d) => d.dismiss().catch(() => {}))
	const takeErrors = () => {
		const e = errors
		errors = []
		return e
	}

	let clockK = 0
	if (fakeClock) await page.clock.install({ time: T0 })
	const openPage = async () => {
		if (fakeClock && clockK > 0) await page.clock.resume().catch(() => {})
		await page.goto(baseUrl + '#/' + p, { waitUntil: 'load', timeout: 90000 })
		if (clockK > 0) await page.reload({ waitUntil: 'load', timeout: 90000 })
		await page.waitForSelector('uni-page-body', { timeout: 60000 })
		await page.waitForLoadState('networkidle', { timeout: clockK > 0 ? 2500 : 5000 }).catch(() => {})
		await page.waitForTimeout(clockK > 0 ? 600 : 900)
		clockK++
		// 跳到一个固定时刻并暂停：此后定时器只在 settle() 里按固定步长推进
		if (fakeClock) await page.clock.pauseAt(T0 + clockK * 600000)
		await page.waitForTimeout(150)
	}
	const settle = async (ms = STEP_MS) => {
		if (fakeClock) {
			await page.clock.runFor(ms)
			await page.waitForTimeout(120)
		} else {
			await page.waitForTimeout(ms)
		}
	}
	const tapAt = async (x, y) => {
		await page.evaluate(drainExternalReactions)
		if (pointer === 'mouse') await page.mouse.click(x, y)
		else await page.touchscreen.tap(x, y)
	}

	const name = p.split('/').pop()
	// nodeScope 标明节点数的统计范围，对照脚本只采信带这个标记的报告里的节点数
	const rec = { page: p, ok: false, nodeScope: 'body', probeKeys: [], steps: [], loadErrors: [], resets: 0 }
	const t0 = Date.now()

	// 点一下并记录前后变化；返回是否发生了跳转
	const tapAndRecord = async (step, x, y) => {
		const before = await readState(page)
		const snapBefore = await readSnap(page)
		await tapAt(x, y)
		step.hit = true
		await settle()
		const protocols = await page.evaluate(drainExternalReactions)
		if (protocols.length) step.reaction = 'external-protocol-blocked ' + protocols.join(',')
		const after = await readState(page)
		const snapAfter = await readSnap(page)
		step.changed = Object.keys(after).filter((k) => after[k] !== before[k])
		step.state = after
		step.nodeDelta = snapAfter.nodes - snapBefore.nodes
		step.text = textDelta(snapBefore.lines, snapAfter.lines)
		const left = !snapAfter.hash.includes(p) || !page.url().startsWith(baseUrl)
		if (left) step.navigatedTo = page.url().startsWith(baseUrl) ? snapAfter.hash.slice(0, 120) : page.url().slice(0, 120)
		return left
	}

	try {
		await openPage()
		rec.probeKeys = await page.evaluate(() => Object.keys(globalThis.__MS_DEMO_PROBE__ ?? {}))
		rec.loadErrors = takeErrors()
		rec.initial = await readState(page)

		// —— 第 1 段：锚点与组件根 ——
		const anchors = await page.$$eval('[id^="probe-"]', (els) => els.map((e) => e.id))
		const rootCount = await page.locator(`.ms-${name}`).count()
		const targets = anchors.map((id) => ({ kind: 'anchor', label: '#' + id, loc: () => page.locator(`[id="${id}"]`).first() }))
		let picked = 0
		for (let i = 0; i < rootCount && picked < maxRoots; i++) {
			// 已经被锚点包住的根节点不重复点
			const inside = await page.locator(`.ms-${name}`).nth(i).evaluate((el) => !!el.closest('[id^="probe-"]')).catch(() => true)
			if (inside) continue
			const idx = i
			targets.push({ kind: 'root', label: `.ms-${name}[${idx}]`, loc: () => page.locator(`.ms-${name}`).nth(idx) })
			picked++
		}
		for (const t of targets) {
			const step = { kind: t.kind, target: t.label, hit: false }
			try {
				const loc = t.loc()
				await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {})
				const box = await loc.boundingBox({ timeout: 3000 }).catch(() => null)
				if (!box || box.width < 1 || box.height < 1) {
					step.skip = '不可见'
				} else {
					const left = await tapAndRecord(step, box.x + box.width / 2, box.y + box.height / 2)
					if (left) {
						await openPage()
						rec.resets++
					} else if (rec.probeKeys.includes('closePopup')) {
						// 收尾：把弹层关掉，避免挡住后面的点按（只用于复位，不计入交互结果）
						await page.evaluate(() => globalThis.__MS_DEMO_PROBE__.closePopup()).catch(() => {})
						await settle(400)
					}
				}
			} catch (e) {
				step.error = String(e).slice(0, 200)
			}
			step.errors = takeErrors()
			rec.steps.push(step)
		}

		// —— 第 2 段：逐个点按绑定了点击/触摸事件的元素 ——
		await openPage()
		rec.resets++
		takeErrors()
		const first = await markClickables(page)
		rec.clickables = first.length
		const total = Math.min(first.length, maxClicks)
		const locate = async (i) => {
			const list = await markClickables(page)
			const item = list[i]
			if (!item) return { item: null }
			const loc = page.locator(`[data-e2e-click="${i}"]`).first()
			await loc.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {})
			const box = await loc.boundingBox({ timeout: 2000 }).catch(() => null)
			if (!box || box.width < 1 || box.height < 1) return { item, box: null }
			const x = box.x + box.width / 2
			const y = box.y + box.height / 2
			const onTop = await page.evaluate(
				([px, py, idx]) => {
					const el = document.elementFromPoint(px, py)
					const t = document.querySelector(`[data-e2e-click="${idx}"]`)
					return !!(el && t && (t === el || t.contains(el)))
				},
				[x, y, i],
			)
			return { item, box, x, y, onTop }
		}
		for (let i = 0; i < total; i++) {
			const step = { kind: 'click', target: `click[${i}]`, hit: false }
			try {
				let r = await locate(i)
				if (r.item && r.box && !r.onTop && rec.probeKeys.includes('closePopup')) {
					// 被前面步骤打开的弹层挡住：先用页面自带的关闭接口复位（只用于复位，不计入交互结果）
					await page.evaluate(() => globalThis.__MS_DEMO_PROBE__.closePopup()).catch(() => {})
					await settle(400)
					step.reset = 'close'
					r = await locate(i)
				}
				if (r.item && r.box && !r.onTop) {
					// 仍被挡住：重新打开页面复位后再试一次
					await openPage()
					rec.resets++
					step.reset = 'reload'
					r = await locate(i)
				}
				if (!r.item) {
					step.skip = '元素已不存在'
				} else {
					step.target = `click[${i}] ${r.item.desc}${r.item.text ? ' 「' + r.item.text + '」' : ''}`
					step.evts = r.item.evts
					if (!r.box) step.skip = '不可见'
					else if (!r.onTop) step.skip = '被遮挡'
					else {
						const left = await tapAndRecord(step, r.x, r.y)
						if (left) {
							await openPage()
							rec.resets++
						}
					}
				}
			} catch (e) {
				step.error = String(e).slice(0, 200)
			}
			step.errors = takeErrors()
			rec.steps.push(step)
		}

		// —— 第 3 段：输入框，点按聚焦后敲字 ——
		await openPage()
		rec.resets++
		takeErrors()
		const inputSel = 'uni-input input:not([disabled]):not([readonly]), uni-textarea textarea:not([disabled]):not([readonly])'
		const inputCount = Math.min(await page.locator(inputSel).count(), 3)
		for (let i = 0; i < inputCount; i++) {
			const step = { kind: 'input', target: `input[${i}]`, hit: false }
			try {
				const loc = page.locator(inputSel).nth(i)
				await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {})
				const box = await loc.boundingBox({ timeout: 3000 }).catch(() => null)
				if (!box || box.width < 1 || box.height < 1) {
					step.skip = '不可见'
				} else {
					const before = await readState(page)
					const snapBefore = await readSnap(page)
					await tapAt(box.x + box.width / 2, box.y + box.height / 2)
					await settle(200)
					await loc.focus().catch(() => {})
					await page.keyboard.type('Ab12', { delay: 30 })
					step.hit = true
					await settle()
					const after = await readState(page)
					const snapAfter = await readSnap(page)
					step.changed = Object.keys(after).filter((k) => after[k] !== before[k])
					step.state = after
					step.nodeDelta = snapAfter.nodes - snapBefore.nodes
					step.text = textDelta(snapBefore.lines, snapAfter.lines)
					step.value = await loc.inputValue().catch(() => null)
					await page.keyboard.press('Tab').catch(() => {})
					await settle(200)
				}
			} catch (e) {
				step.error = String(e).slice(0, 200)
			}
			step.errors = takeErrors()
			rec.steps.push(step)
		}
		await page.screenshot({ path: path.join(outDir, p.replace(/\//g, '__') + '.interact.png'), animations: 'disabled', caret: 'hide' }).catch(() => {})
		rec.ok = true
	} catch (e) {
		rec.error = String(e).slice(0, 300)
	}
	rec.ms = Date.now() - t0
	await ctx.close()
	return rec
}

const reactedOf = (s) => s.hit && ((s.changed?.length ?? 0) > 0 || s.nodeDelta || s.reaction || s.navigatedTo || s.value || (s.text && (s.text.addCount || s.text.delCount)))
let next = 0
async function worker() {
	while (next < pages.length) {
		const p = pages[next++]
		const rec = await visit(p)
		results.push(rec)
		const hits = rec.steps.filter((s) => s.hit).length
		const reacted = rec.steps.filter(reactedOf).length
		const errs = rec.steps.reduce((a, s) => a + s.errors.filter((e) => e.type !== 'resource').length, 0)
		console.log(`${rec.ok ? 'ok ' : 'ERR'} ${p} clickables=${rec.clickables ?? '-'} steps=${rec.steps.length} hit=${hits} reacted=${reacted} errs=${errs} resets=${rec.resets} ${rec.ms}ms${rec.error ? ' ' + rec.error : ''}`)
	}
}
await Promise.all(Array.from({ length: concurrency }, worker))
await browser.close()

results.sort((a, b) => a.page.localeCompare(b.page))
fs.writeFileSync(path.join(outDir, 'interact-report.json'), JSON.stringify(results, null, 1))
const steps = results.flatMap((r) => r.steps)
const hit = steps.filter((s) => s.hit)
const reacted = steps.filter(reactedOf)
const scriptErrs = steps.reduce((a, s) => a + s.errors.filter((e) => e.type !== 'resource').length, 0)
const byKind = {}
for (const s of steps) {
	const k = (byKind[s.kind] ??= { steps: 0, hit: 0, reacted: 0 })
	k.steps++
	if (s.hit) k.hit++
	if (reactedOf(s)) k.reacted++
}
console.log(`\nSUMMARY pages=${results.length} loaded=${results.filter((r) => r.ok).length} steps=${steps.length} hit=${hit.length} reacted=${reacted.length} scriptErrors=${scriptErrs} pagesWithoutSteps=${results.filter((r) => r.ok && !r.steps.length).length} byKind=${JSON.stringify(byKind)}`)
