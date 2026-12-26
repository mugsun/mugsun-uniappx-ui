// 用本机 Chrome 逐页访问演示页：收集控制台报错、页面异常、失败请求，并截首屏图和长图。
// 用法：node web-crawl.mjs <baseUrl> <outDir> [--scheme light|dark] [--theme dark] [--pages pages.json] [--only 子串] [--concurrency 3]
//   --scheme  浏览器上报的系统外观（prefers-color-scheme）。示例工程默认跟随系统，dark 时页面和原生导航栏一起变暗，输出到 <scheme> 目录。
//   --theme   dark：页面加载后给页面根节点加 ms-theme-dark，只让页面内容变暗（不经过主题运行时，导航栏不变），输出到 <scheme>-theme-dark 目录。
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { readRoutes } from './routes.mjs'

const [baseUrlRaw, outDir, ...rest] = process.argv.slice(2)
if (!baseUrlRaw || !outDir) {
	console.error('usage: node web-crawl.mjs <baseUrl> <outDir> [--scheme light|dark] [--theme dark] [--pages file] [--only substr] [--concurrency n]')
	process.exit(2)
}
const knownOpts = ['scheme', 'theme', 'pages', 'only', 'concurrency']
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
const scheme = opt('scheme', 'light')
const only = opt('only', '')
const concurrency = parseInt(opt('concurrency', '3'), 10)
const pages = readRoutes(opt('pages', path.resolve('pages.json'))).filter((p) => !only || p.includes(only))
const theme = opt('theme', '')
const dir = path.join(outDir, theme ? scheme + '-theme-' + theme : scheme)
fs.mkdirSync(dir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const results = []

async function visit(p) {
	const ctx = await browser.newContext({
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		colorScheme: scheme,
		hasTouch: true,
		isMobile: true,
		locale: 'zh-CN',
		timezoneId: 'Asia/Shanghai',
	})
	const page = await ctx.newPage()
	const logs = []
	page.on('console', (m) => {
		const t = m.type()
		if (t === 'error' || t === 'warning') {
			const loc = m.location()?.url ?? ''
			logs.push({ type: t, text: m.text().slice(0, 400), at: loc.replace(baseUrl, '/').slice(0, 160) })
		}
	})
	page.on('pageerror', (e) => logs.push({ type: 'pageerror', text: String(e).slice(0, 400) }))
	page.on('requestfailed', (r) => logs.push({ type: 'requestfailed', text: r.url().slice(0, 160) + ' ' + (r.failure()?.errorText ?? '') }))
	page.on('response', (r) => {
		if (r.status() >= 400) logs.push({ type: 'http' + r.status(), text: r.url().slice(0, 160) })
	})
	const name = p.replace(/\//g, '__')
	const rec = { page: p, ok: false, logs, probeKeys: null, textLen: 0, nodes: 0, ms: 0 }
	const t0 = Date.now()
	try {
		await page.goto(baseUrl + '#/' + p, { waitUntil: 'load', timeout: 90000 })
		await page.waitForSelector('uni-page-body', { timeout: 60000 })
		await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
		await page.waitForTimeout(1200)
		if (theme) {
			await page.evaluate((cls) => document.querySelector('uni-page-body')?.classList.add(cls), 'ms-theme-' + theme)
			await page.waitForTimeout(400)
		}
		const info = await page.evaluate(() => {
			const body = document.querySelector('uni-page-body')
			const probe = globalThis.__MS_DEMO_PROBE__
			return {
				textLen: body ? body.innerText.length : 0,
				nodes: body ? body.querySelectorAll('*').length : 0,
				probeKeys: probe ? Object.keys(probe) : null,
				route: location.hash,
				bgVar: body && body.firstElementChild ? getComputedStyle(body.firstElementChild).getPropertyValue('--ms-color-bg').trim() : '',
			}
		})
		Object.assign(rec, info)
		await page.screenshot({ path: path.join(dir, name + '.png'), animations: 'disabled', caret: 'hide' })
		await page.setViewportSize({ width: 390, height: 3200 })
		await page.waitForTimeout(500)
		await page.screenshot({ path: path.join(dir, name + '.tall.png'), animations: 'disabled', caret: 'hide' })
		rec.ok = true
	} catch (e) {
		rec.error = String(e).slice(0, 300)
	}
	rec.ms = Date.now() - t0
	await ctx.close()
	return rec
}

let next = 0
async function worker() {
	while (next < pages.length) {
		const p = pages[next++]
		const rec = await visit(p)
		results.push(rec)
		const errs = rec.logs.filter((l) => l.type !== 'warning').length
		console.log(`${rec.ok ? 'ok ' : 'ERR'} ${p} nodes=${rec.nodes} errs=${errs} warns=${rec.logs.length - errs} ${rec.ms}ms${rec.error ? ' ' + rec.error : ''}`)
	}
}
await Promise.all(Array.from({ length: concurrency }, worker))
await browser.close()

results.sort((a, b) => a.page.localeCompare(b.page))
fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(results, null, 1))
const failed = results.filter((r) => !r.ok)
const withErr = results.filter((r) => r.logs.some((l) => l.type !== 'warning'))
console.log(`\nSUMMARY scheme=${scheme}${theme ? ' theme=' + theme : ''} pages=${results.length} loaded=${results.length - failed.length} failed=${failed.length} pagesWithErrors=${withErr.length} noProbe=${results.filter((r) => r.ok && !r.probeKeys).length}`)
