// 逐页扫描文字与背景的对比度（WCAG 算法），找出亮色 / 暗色下看不清的文字。
// 用法：node contrast-scan.mjs <baseUrl> <outDir> [--min 3] [--pages pages.json] [--only 子串] [--concurrency 4]
// 做法：
//   1. 同一个页面先扫亮色，再给页面根节点加 ms-theme-dark 扫暗色。
//   2. 先按样式算：文字色对逐层祖先背景的合成色。输入控件按样式算就作数（空输入框没有像素可复核）。
//   3. 文字节点不达标的再按截图像素复核，排除兄弟节点垫底、图片背景造成的误报。
//   4. 「只在暗色下不达标」按元素本身比对：亮色下已经不达标的那个元素不算，同一个类名下的其它元素照算。
//      两遍之间被框架重建的元素认不出来，按「只在暗色下」报出，宁可多报。
// 输出：<outDir>/contrast-report.json，及有「只在暗色下不达标」条目的页面的暗色长图。
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import fs from 'node:fs'
import path from 'node:path'
import { readRoutes } from './routes.mjs'

const [baseUrlRaw, outDir, ...rest] = process.argv.slice(2)
if (!baseUrlRaw || !outDir) {
	console.error('usage: node contrast-scan.mjs <baseUrl> <outDir> [--min 3] [--pages file] [--only substr] [--concurrency n]')
	process.exit(2)
}
const knownOpts = ['min', 'pages', 'only', 'concurrency']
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
const min = parseFloat(opt('min', '3'))
const only = opt('only', '')
const concurrency = parseInt(opt('concurrency', '4'), 10)
const pages = readRoutes(opt('pages', path.resolve('pages.json'))).filter((p) => !only || p.includes(only))
fs.mkdirSync(outDir, { recursive: true })
const DPR = 2

function lum(c) {
	const f = (v) => {
		v /= 255
		return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
	}
	return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
}
function ratio(a, b) {
	const x = lum(a)
	const y = lum(b)
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// 截图里取一块区域：面积最大的颜色当背景，占比够的颜色里与背景对比最大的当文字。
function pixelContrast(png, rect) {
	const x0 = Math.max(0, Math.floor(rect.x * DPR))
	const y0 = Math.max(0, Math.floor(rect.y * DPR))
	const x1 = Math.min(png.width, Math.ceil((rect.x + rect.w) * DPR))
	const y1 = Math.min(png.height, Math.ceil((rect.y + rect.h) * DPR))
	if (x1 - x0 < 2 || y1 - y0 < 2) return null
	const buckets = new Map()
	let total = 0
	for (let y = y0; y < y1; y++) {
		for (let x = x0; x < x1; x++) {
			const i = (y * png.width + x) * 4
			const r = png.data[i]
			const g = png.data[i + 1]
			const b = png.data[i + 2]
			const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
			let e = buckets.get(key)
			if (!e) {
				e = { n: 0, r: 0, g: 0, b: 0 }
				buckets.set(key, e)
			}
			e.n++
			e.r += r
			e.g += g
			e.b += b
			total++
		}
	}
	let dom = null
	for (const e of buckets.values()) if (!dom || e.n > dom.n) dom = e
	const bg = { r: dom.r / dom.n, g: dom.g / dom.n, b: dom.b / dom.n }
	const minN = Math.max(4, total * 0.004)
	let best = 1
	for (const e of buckets.values()) {
		if (e.n < minN) continue
		const q = ratio({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n }, bg)
		if (q > best) best = q
	}
	return Math.round(best * 100) / 100
}

// 在页面里执行：按样式算每段文字、每个输入控件的对比度，返回不达标的条目。
// 亮色那一遍把不达标的元素存进 window.__msContrastEls，复核后由外面打上 __msLowInLight；暗色那一遍读这个标记。
function scanInPage({ minRatio, mode }) {
	const parse = (s) => {
		const m = String(s).match(/rgba?\(([^)]+)\)/)
		if (!m) return null
		const a = m[1].split(/[,/ ]+/).filter((x) => x != '').map((x) => parseFloat(x))
		return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }
	}
	const blend = (t, u) => ({ r: t.r * t.a + u.r * (1 - t.a), g: t.g * t.a + u.g * (1 - t.a), b: t.b * t.a + u.b * (1 - t.a), a: 1 })
	const lum = (c) => {
		const f = (v) => {
			v /= 255
			return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
		}
		return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
	}
	const ratio = (a, b) => {
		const x = lum(a)
		const y = lum(b)
		return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
	}
	const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
	const root = document.querySelector('uni-page-body')
	const out = { items: [], checked: 0, offscreen: 0 }
	if (!root) return out
	if (mode == 'light') window.__msContrastEls = []
	const vw = window.innerWidth
	const vh = window.innerHeight
	// 最近的带 ms- 类名的节点，用来指认是哪个组件的哪个部位
	const owner = (el) => {
		let node = el
		while (node && node.nodeType == 1 && node != root) {
			const cls = String(node.className || '')
			const hit = cls.split(/\s+/).find((c) => c.startsWith('ms-') && !c.startsWith('ms-theme'))
			if (hit) return hit
			node = node.parentElement
		}
		return String(el.className || el.tagName).split(/\s+/)[0]
	}
	const consider = (el, kind, text) => {
		const rect = el.getBoundingClientRect()
		if (rect.width < 2 || rect.height < 2) return
		const cs = getComputedStyle(el)
		if (cs.visibility == 'hidden' || cs.display == 'none') return
		if (rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) {
			out.offscreen++
			return
		}
		const col = parse(cs.color)
		if (!col) return
		let op = 1
		let image = false
		let opaque = false
		const layers = []
		let node = el
		while (node && node.nodeType == 1) {
			const s = node == el ? cs : getComputedStyle(node)
			op *= parseFloat(s.opacity)
			if (!opaque) {
				if (s.backgroundImage && s.backgroundImage != 'none') image = true
				const c = parse(s.backgroundColor)
				if (c && c.a > 0) {
					layers.push(c)
					if (c.a >= 0.999) opaque = true
				}
			}
			node = node.parentElement
		}
		if (op < 0.05) return
		let bg = { r: 255, g: 255, b: 255, a: 1 }
		for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i], bg)
		const fg = blend({ r: col.r, g: col.g, b: col.b, a: col.a * op }, bg)
		out.checked++
		const q = ratio(fg, bg)
		if (q < minRatio) {
			const item = {
				kind,
				owner: owner(el),
				text: String(text).slice(0, 24),
				rect: { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
				color: hex(fg),
				bg: hex(bg),
				styleRatio: Math.round(q * 100) / 100,
				dimmed: op < 0.999,
				image,
			}
			if (mode == 'light') item.ref = window.__msContrastEls.push(el) - 1
			else item.lowInLight = el.__msLowInLight === true
			out.items.push(item)
		}
	}
	const seen = new Set()
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
	while (walker.nextNode()) {
		const t = walker.currentNode
		const v = t.nodeValue ? t.nodeValue.trim() : ''
		if (v == '') continue
		const el = t.parentElement
		if (!el || seen.has(el)) continue
		const tag = el.tagName
		if (tag == 'STYLE' || tag == 'SCRIPT' || tag == 'TEXTAREA') continue
		seen.add(el)
		consider(el, 'text', v)
	}
	for (const el of root.querySelectorAll('input, textarea')) {
		if (el.type == 'hidden' || el.type == 'file') continue
		consider(el, 'input', el.value || '(输入框)')
	}
	return out
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const results = []

async function visit(p) {
	const ctx = await browser.newContext({
		viewport: { width: 390, height: 3200 },
		deviceScaleFactor: DPR,
		hasTouch: true,
		isMobile: true,
		locale: 'zh-CN',
		timezoneId: 'Asia/Shanghai',
	})
	const page = await ctx.newPage()
	const rec = { page: p, ok: false }
	try {
		await page.goto(baseUrl + '#/' + p, { waitUntil: 'load', timeout: 90000 })
		await page.waitForSelector('uni-page-body', { timeout: 60000 })
		await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
		await page.waitForTimeout(1200)
		for (const mode of ['light', 'dark']) {
			if (mode == 'dark') {
				await page.evaluate(() => document.querySelector('uni-page-body')?.classList.add('ms-theme-dark'))
				await page.waitForTimeout(500)
			}
			const data = await page.evaluate(scanInPage, { minRatio: min, mode })
			const shot = await page.screenshot({ animations: 'disabled', caret: 'hide' })
			const png = PNG.sync.read(shot)
			const confirmed = []
			for (const it of data.items) {
				if (it.kind == 'text') {
					it.pixelRatio = pixelContrast(png, it.rect)
					if (it.pixelRatio != null && it.pixelRatio >= min) continue
				}
				confirmed.push(it)
			}
			rec[mode] = { checked: data.checked, offscreen: data.offscreen, styleFlagged: data.items.length, confirmed }
			if (mode == 'light') {
				await page.evaluate(
					(refs) => {
						for (const i of refs) window.__msContrastEls[i].__msLowInLight = true
					},
					confirmed.map((it) => it.ref),
				)
			}
			if (mode == 'dark') rec.darkShot = shot
		}
		rec.darkOnly = rec.dark.confirmed.filter((it) => !it.lowInLight)
		if (rec.darkOnly.length > 0) fs.writeFileSync(path.join(outDir, p.replace(/\//g, '__') + '.dark.png'), rec.darkShot)
		delete rec.darkShot
		rec.ok = true
	} catch (e) {
		rec.error = String(e).slice(0, 300)
	}
	await ctx.close()
	return rec
}

let next = 0
async function worker() {
	while (next < pages.length) {
		const p = pages[next++]
		const rec = await visit(p)
		results.push(rec)
		if (rec.ok) {
			console.log(`ok  ${p} checked=${rec.light.checked}/${rec.dark.checked} offscreen=${rec.dark.offscreen} light=${rec.light.confirmed.length} dark=${rec.dark.confirmed.length} darkOnly=${rec.darkOnly.length}`)
		} else {
			console.log(`ERR ${p} ${rec.error}`)
		}
	}
}
await Promise.all(Array.from({ length: concurrency }, worker))
await browser.close()

results.sort((a, b) => a.page.localeCompare(b.page))
fs.writeFileSync(path.join(outDir, 'contrast-report.json'), JSON.stringify(results, null, 1))

const good = results.filter((r) => r.ok)
const group = (pick) => {
	const m = new Map()
	for (const r of good) {
		for (const it of pick(r)) {
			const key = it.kind + ' ' + it.owner + (it.dimmed ? ' (半透明)' : '')
			let e = m.get(key)
			if (!e) {
				e = { n: 0, pages: new Set(), sample: it }
				m.set(key, e)
			}
			e.n++
			e.pages.add(r.page.split('/').slice(-2).join('/'))
		}
	}
	return [...m.entries()].sort((a, b) => b[1].n - a[1].n)
}
const show = (title, rows) => {
	console.log(`\n${title}：${rows.length} 类`)
	for (const [key, e] of rows) {
		const s = e.sample
		console.log(`  ${String(e.n).padStart(3)}  ${key}  ${s.color} on ${s.bg} = ${s.pixelRatio ?? s.styleRatio}  页：${[...e.pages].slice(0, 4).join(', ')}${e.pages.size > 4 ? ' 等 ' + e.pages.size + ' 页' : ''}`)
	}
}
show(`只在暗色下对比度低于 ${min}`, group((r) => r.darkOnly))
show(`亮色下对比度低于 ${min}`, group((r) => r.light.confirmed))
const sum = (f) => good.reduce((n, r) => n + f(r), 0)
console.log(
	`\nSUMMARY pages=${results.length} loaded=${good.length} min=${min} checkedLight=${sum((r) => r.light.checked)} checkedDark=${sum((r) => r.dark.checked)} lightLow=${sum((r) => r.light.confirmed.length)} darkLow=${sum((r) => r.dark.confirmed.length)} darkOnly=${sum((r) => r.darkOnly.length)} pagesWithDarkOnly=${good.filter((r) => r.darkOnly.length > 0).length}`,
)
