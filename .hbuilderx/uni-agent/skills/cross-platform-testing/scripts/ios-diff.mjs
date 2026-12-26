// 对比两轮 iOS 模拟器逐页验收结果（ios-crawl.mjs 的输出目录）：跳转/路由、节点结构、文本、错误日志、首屏截图像素差。
// 用法：node ios-diff.mjs <beforeDir> <afterDir> <outDir> [--threshold 0.5]
import fs from 'node:fs'
import path from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

const [beforeDir, afterDir, outDir, ...rest] = process.argv.slice(2)
if (!beforeDir || !afterDir || !outDir) {
	console.error('usage: node ios-diff.mjs <beforeDir> <afterDir> <outDir> [--threshold pct]')
	process.exit(2)
}
const knownOpts = ['threshold']
const unknownOpt = rest.find((a) => a.startsWith('--') && !knownOpts.includes(a.slice(2)))
if (unknownOpt != null) {
	console.error('不认识的参数：' + unknownOpt + '（可用：' + knownOpts.map((k) => '--' + k).join(' ') + '）')
	process.exit(2)
}
const ti = rest.indexOf('--threshold')
const threshold = ti >= 0 ? Number(rest[ti + 1]) : 0.5
for (const d of [beforeDir, afterDir]) {
	if (!fs.existsSync(path.join(d, 'report.json'))) {
		console.error('这个目录里没有 report.json（要的是 ios-crawl 的输出目录）：' + d)
		process.exit(2)
	}
}
fs.mkdirSync(outDir, { recursive: true })
const load = (d) => new Map(JSON.parse(fs.readFileSync(path.join(d, 'report.json'), 'utf8')).map((r) => [r.page, r]))
const A = load(beforeDir)
const B = load(afterDir)
// 节点树有没有读全：新报告带 treeOk；旧报告没有这个字段，路由对上但一个节点都没有的按没读出来算
const treeRead = (r) => (r.treeOk != null ? r.treeOk : r.nodes > 0)

// 日志行去掉时间戳再比较
const norm = (l) => l.replace(/^\d{2}:\d{2}:\d{2}\.\d{3}\s*/, '')
function pix(name) {
	const a = path.join(beforeDir, name + '.png')
	const b = path.join(afterDir, name + '.png')
	if (!fs.existsSync(a) || !fs.existsSync(b)) return null
	const pa = PNG.sync.read(fs.readFileSync(a))
	const pb = PNG.sync.read(fs.readFileSync(b))
	if (pa.width !== pb.width || pa.height !== pb.height) return { pct: 100, size: `${pa.width}x${pa.height} vs ${pb.width}x${pb.height}` }
	const diff = new PNG({ width: pa.width, height: pa.height })
	const n = pixelmatch(pa.data, pb.data, diff.data, pa.width, pa.height, { threshold: 0.1 })
	const pct = (n / (pa.width * pa.height)) * 100
	if (pct >= threshold) fs.writeFileSync(path.join(outDir, name + '.diff.png'), PNG.sync.write(diff))
	return { pct: Math.round(pct * 1000) / 1000 }
}

const rows = []
for (const [page, b] of B) {
	const a = A.get(page)
	const name = page.replace(/\//g, '__')
	const row = { page, issues: [] }
	if (!a) {
		row.issues.push('基线缺少该页')
		rows.push(row)
		continue
	}
	if (a.navOk && a.routeOk && !(b.navOk && b.routeOk)) row.issues.push(`跳转失败（基线正常）route=${b.route}`)
	if (!treeRead(a) || !treeRead(b)) {
		// 没读全的树拿来比只会得出假差异：记下来，结构和文字不比，需要重跑这一页
		row.issues.push(`节点树没读全（${[!treeRead(a) ? '基线' : '', !treeRead(b) ? '这一轮' : ''].filter(Boolean).join('、')}），结构和文字未比较`)
	} else {
		if (a.nodes !== b.nodes) row.issues.push(`节点数 ${a.nodes} → ${b.nodes}`)
		const nameDiff = Object.keys({ ...a.names, ...b.names }).filter((k) => (a.names[k] ?? 0) !== (b.names[k] ?? 0)).map((k) => `${k}:${a.names[k] ?? 0}→${b.names[k] ?? 0}`)
		if (nameDiff.length) row.issues.push('节点类型 ' + nameDiff.join(' '))
		if (a.textHash !== b.textHash) {
			const sa = new Set(a.texts)
			const sb = new Set(b.texts)
			const gone = a.texts.filter((t) => !sb.has(t)).slice(0, 4)
			const added = b.texts.filter((t) => !sa.has(t)).slice(0, 4)
			row.issues.push(`文本变化 -${JSON.stringify(gone)} +${JSON.stringify(added)}`.slice(0, 300))
		}
	}
	const ea = new Set(a.errLines.map(norm))
	const newErr = b.errLines.map(norm).filter((l) => !ea.has(l))
	if (newErr.length) row.issues.push('新增错误日志 ' + JSON.stringify(newErr.slice(0, 3)).slice(0, 500))
	const p = pix(name)
	row.pixelPct = p ? p.pct : null
	if (p && p.pct >= threshold) row.pixelOver = true
	rows.push(row)
}
// 基线有、这一轮没有的页面也要报出来：页面被删或这一轮没跑到，都不能当成「没有差异」
const onlyBefore = [...A.keys()].filter((page) => !B.has(page))
for (const page of onlyBefore) rows.push({ page, issues: ['这一轮缺少该页（基线有）'] })
fs.writeFileSync(path.join(outDir, 'diff-report.json'), JSON.stringify(rows, null, 1))
const bad = rows.filter((r) => r.issues.length)
const pixOver = rows.filter((r) => r.pixelOver)
console.log(`pages=${rows.length} 有结构/日志差异=${bad.length} 首屏像素差≥${threshold}%=${pixOver.length} onlyBefore=${onlyBefore.length}`)
for (const r of bad) console.log(`- ${r.page}: ${r.issues.join('；')}`.slice(0, 600))
if (pixOver.length) console.log('像素差超阈值: ' + pixOver.map((r) => `${r.page.replace('pages/', '')}(${r.pixelPct}%)`).join(' '))
