// 页面节点数：排行、预算检查、改动前后对比（只读）。
// 数据来自 cross-platform-testing 的巡检报告：web-crawl 的 <输出>/light/report.json，或 ios-crawl 的 <输出>/pages/report.json。
// 用法：
//   node node-budget.mjs <report.json> [--top 15] [--budget 1000]        列排行；有页面超过预算时退出码 1
//   node node-budget.mjs <改前 report.json> <改后 report.json> [--min-delta 5]   逐页对比
import fs from 'node:fs'

const args = process.argv.slice(2)
const files = []
const opts = {}
for (let i = 0; i < args.length; i++) {
	if (args[i].startsWith('--')) opts[args[i].slice(2)] = args[++i]
	else files.push(args[i])
}
const knownOpts = ['top', 'budget', 'min-delta']
const unknownOpt = Object.keys(opts).find((k) => !knownOpts.includes(k))
if (unknownOpt != null) {
	console.error('不认识的参数：--' + unknownOpt + '（可用：' + knownOpts.map((k) => '--' + k).join(' ') + '）')
	process.exit(2)
}
if (files.length == 0 || files.length > 2) {
	console.error('usage: node node-budget.mjs <report.json> [--top n] [--budget n] | <before.json> <after.json> [--min-delta n]')
	process.exit(2)
}
const load = (f) => {
	const rows = JSON.parse(fs.readFileSync(f, 'utf8'))
	const m = new Map()
	for (const r of rows) if (typeof r.nodes == 'number' && r.nodes > 0) m.set(r.page, r)
	return m
}
const short = (p) => p.replace(/^pages\/(demo\/)?/, '')
const median = (xs) => {
	const s = [...xs].sort((a, b) => a - b)
	return s.length ? s[Math.floor(s.length / 2)] : 0
}

if (files.length == 1) {
	const m = load(files[0])
	const top = parseInt(opts.top ?? '15', 10)
	const budget = parseInt(opts.budget ?? '1000', 10)
	const rows = [...m.values()].sort((a, b) => b.nodes - a.nodes)
	const counts = rows.map((r) => r.nodes)
	const total = counts.reduce((a, b) => a + b, 0)
	console.log(`页面 ${rows.length}，节点合计 ${total}，中位数 ${median(counts)}，最大 ${counts[0] ?? 0}`)
	console.log(`节点最多的 ${Math.min(top, rows.length)} 页：`)
	for (const r of rows.slice(0, top)) {
		const names = r.names ? '  ' + Object.entries(r.names).filter(([k]) => !k.startsWith('#')).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + '×' + v).join(' ') : ''
		console.log(`  ${String(r.nodes).padStart(6)}  ${short(r.page)}${names}${r.nodes > budget ? '   ← 超过预算 ' + budget : ''}`)
	}
	const over = rows.filter((r) => r.nodes > budget)
	console.log(`超过预算（${budget}）的页面 ${over.length} 个`)
	process.exit(over.length > 0 ? 1 : 0)
}

const before = load(files[0])
const after = load(files[1])
const minDelta = parseInt(opts['min-delta'] ?? '5', 10)
const rows = []
for (const [page, a] of after) {
	const b = before.get(page)
	if (!b) continue
	rows.push({ page, before: b.nodes, after: a.nodes, delta: a.nodes - b.nodes })
}
const changed = rows.filter((r) => Math.abs(r.delta) >= minDelta).sort((x, y) => x.delta - y.delta)
const sum = (k) => rows.reduce((n, r) => n + r[k], 0)
console.log(`共同页面 ${rows.length}；节点合计 ${sum('before')} → ${sum('after')}（${sum('after') - sum('before') >= 0 ? '+' : ''}${sum('after') - sum('before')}）`)
console.log(`节点数变化不小于 ${minDelta} 的页面 ${changed.length} 个${changed.length ? '：' : ''}`)
for (const r of changed) {
	const pct = r.before > 0 ? Math.round((r.delta / r.before) * 1000) / 10 : 0
	console.log(`  ${short(r.page).padEnd(28)} ${String(r.before).padStart(6)} → ${String(r.after).padStart(6)}  ${r.delta > 0 ? '+' : ''}${r.delta}（${pct > 0 ? '+' : ''}${pct}%）`)
}
const worse = changed.filter((r) => r.delta > 0)
console.log(`变多的页面 ${worse.length} 个，变少的 ${changed.length - worse.length} 个`)
