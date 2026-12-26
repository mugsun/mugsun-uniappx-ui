// 对比两次逐页验收结果：截图像素差异 + 控制台报错差异。
// 用法：node web-diff.mjs <beforeDir> <afterDir> <outDir> [--scheme light|dark] [--theme dark] [--threshold 0.5]
//   --scheme / --theme 和 web-crawl.mjs 的同名参数对应，决定比哪一组截图：不带 --theme 比 <scheme>，带 --theme dark 比 <scheme>-theme-dark。
//   只比改动后那一轮里有的页面（改动后用 --only 只跑了几页时，就只比这几页）。
// 退出码：参数不对或目录不存在为 2；其余为 0（有没有差异看输出，差异是否合理要人来判断）。
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'

const [beforeRoot, afterRoot, outRoot, ...rest] = process.argv.slice(2)
const usage = 'usage: node web-diff.mjs <beforeDir> <afterDir> <outDir> [--scheme light|dark] [--theme dark] [--threshold 0.5]'
const known = ['scheme', 'theme', 'threshold']
if (!beforeRoot || !afterRoot || !outRoot || outRoot.startsWith('--')) {
	console.error(usage)
	process.exit(2)
}
for (let i = 0; i < rest.length; i += 2) {
	if (!rest[i].startsWith('--') || !known.includes(rest[i].slice(2)) || rest[i + 1] == null) {
		console.error(`不认识的参数：${rest.slice(i, i + 2).join(' ')}\n${usage}`)
		process.exit(2)
	}
}
const opt = (k, d) => {
	const i = rest.indexOf('--' + k)
	return i >= 0 ? rest[i + 1] : d
}
const theme = opt('theme', '')
const scheme = opt('scheme', 'light') + (theme ? '-theme-' + theme : '')
const threshold = parseFloat(opt('threshold', '0.5'))
const before = path.join(beforeRoot, scheme)
const after = path.join(afterRoot, scheme)
const out = path.join(outRoot, scheme)
for (const dir of [before, after]) {
	if (!fs.existsSync(path.join(dir, 'report.json'))) {
		console.error(`没有找到巡检结果：${path.join(dir, 'report.json')}\n先用 web-crawl.mjs 以相同的 --scheme / --theme 跑出这一组。`)
		process.exit(2)
	}
}
fs.mkdirSync(out, { recursive: true })

const rb = JSON.parse(fs.readFileSync(path.join(before, 'report.json'), 'utf8'))
const ra = JSON.parse(fs.readFileSync(path.join(after, 'report.json'), 'utf8'))
const mapB = new Map(rb.map((r) => [r.page, r]))
const norm = (l) => l.type + '|' + l.text.replace(/\?[tv]=\d+/g, '').replace(/:\d+:\d+/g, '') + '|' + (l.at ?? '').replace(/\?[tv]=\d+/g, '')
const keep = (l) => !(l.at ?? '').includes('favicon.ico') && !l.text.includes('favicon.ico')

const rows = []
for (const a of ra) {
	const b = mapB.get(a.page)
	const row = { page: a.page, loadedBefore: b ? b.ok : null, loadedAfter: a.ok, diffPct: null, tallDiffPct: null, newLogs: [], goneLogs: [] }
	if (b) {
		const sb = new Set(b.logs.filter(keep).map(norm))
		const sa = new Set(a.logs.filter(keep).map(norm))
		row.newLogs = [...sa].filter((x) => !sb.has(x))
		row.goneLogs = [...sb].filter((x) => !sa.has(x))
		row.nodesBefore = b.nodes
		row.nodesAfter = a.nodes
		row.textBefore = b.textLen
		row.textAfter = a.textLen
		row.probeSame = JSON.stringify(b.probeKeys) === JSON.stringify(a.probeKeys)
	}
	for (const suffix of ['', '.tall']) {
		const name = a.page.replace(/\//g, '__') + suffix + '.png'
		const fb = path.join(before, name)
		const fa = path.join(after, name)
		if (!fs.existsSync(fb) || !fs.existsSync(fa)) continue
		const pb = PNG.sync.read(fs.readFileSync(fb))
		const pa = PNG.sync.read(fs.readFileSync(fa))
		let pct = 100
		if (pb.width === pa.width && pb.height === pa.height) {
			const diff = new PNG({ width: pb.width, height: pb.height })
			const n = pixelmatch(pb.data, pa.data, diff.data, pb.width, pb.height, { threshold: 0.1 })
			pct = (n * 100) / (pb.width * pb.height)
			if (pct >= threshold) fs.writeFileSync(path.join(out, name.replace('.png', '.diff.png')), PNG.sync.write(diff))
		}
		if (suffix === '') row.diffPct = +pct.toFixed(3)
		else row.tallDiffPct = +pct.toFixed(3)
	}
	rows.push(row)
}
rows.sort((x, y) => (y.tallDiffPct ?? 0) - (x.tallDiffPct ?? 0))
fs.writeFileSync(path.join(out, 'diff-report.json'), JSON.stringify(rows, null, 1))

const changed = rows.filter((r) => (r.diffPct ?? 0) >= threshold || (r.tallDiffPct ?? 0) >= threshold)
const newErr = rows.filter((r) => r.newLogs.length > 0)
const structural = rows.filter((r) => r.nodesBefore !== r.nodesAfter || r.textBefore !== r.textAfter || r.probeSame === false)
console.log(`pages=${rows.length} pixelChanged(>=${threshold}%)=${changed.length} pagesWithNewLogs=${newErr.length} structureChanged=${structural.length} notLoadedAfter=${rows.filter((r) => !r.loadedAfter).length}`)
const afterPages = new Set(ra.map((r) => r.page))
const onlyBefore = rb.filter((r) => !afterPages.has(r.page))
if (onlyBefore.length > 0) console.log(`  onlyBefore=${onlyBefore.length}（改动前有、改动后这一轮没有的页面；改动后是全量巡检时这个数应为 0）`)
for (const r of changed.slice(0, 40)) console.log(`  px ${r.page} first=${r.diffPct}% tall=${r.tallDiffPct}%`)
for (const r of structural.slice(0, 40)) console.log(`  dom ${r.page} nodes ${r.nodesBefore}->${r.nodesAfter} text ${r.textBefore}->${r.textAfter} probeSame=${r.probeSame}`)
for (const r of newErr.slice(0, 40)) console.log(`  log ${r.page}: ${r.newLogs.slice(0, 3).join(' || ').slice(0, 300)}`)
