// 对比两轮 ios-touch 的结果（基线 / 改动后），只读。逐步比较：有没有点中、没点成的原因、反应类型、改点的内部元素、
// 新增文字、输入值、跳转、系统弹窗、新增报错行。
// 默认把「只有数字不同」的文字当成一样（倒计时、计数器）；--strict 按原文比较。
// 用法：node ios-touch-diff.mjs <beforeDir> <afterDir> [--strict]
// 退出码：0 没有差异；1 有差异；2 参数或目录不对
import fs from 'node:fs'
import path from 'node:path'

const [beforeDir, afterDir, ...rest] = process.argv.slice(2)
const unknown = rest.find((a) => a !== '--strict')
if (!beforeDir || !afterDir || unknown != null) {
	console.error(unknown != null ? '不认识的参数：' + unknown + '（可用：--strict）' : 'usage: node ios-touch-diff.mjs <beforeDir> <afterDir> [--strict]')
	process.exit(2)
}
const strict = rest.includes('--strict')
const load = (dir) => {
	const f = path.join(dir, 'touch-report.json')
	if (!fs.existsSync(f)) {
		console.error('这个目录里没有 touch-report.json（要的是 ios-touch 的输出目录）：' + dir)
		process.exit(2)
	}
	return JSON.parse(fs.readFileSync(f, 'utf8'))
}
const before = load(beforeDir)
const after = load(afterDir)

const norm = (s) => (strict ? s : s.replace(/\d+/g, '#'))
const textKey = (s) => (s.text?.add ?? []).map(norm).sort().join(' | ')

/** 同一页里目标名相同的步骤按出现顺序编号，保证两轮能一一对上 */
function keyed(rec) {
	const seen = new Map()
	const out = new Map()
	for (const s of rec.steps ?? []) {
		const base = s.kind + ' ' + s.target
		const n = seen.get(base) ?? 0
		seen.set(base, n + 1)
		out.set(n == 0 ? base : `${base} (${n + 1})`, s)
	}
	return out
}

const fields = [
	['点中', (s) => String(!!s.hit)],
	['没点成的原因', (s) => s.skip ?? (s.error ? '出错' : '')],
	['反应', (s) => s.reacted ?? ''],
	['改点', (s) => s.via ?? ''],
	['新增文字', textKey],
	['输入值', (s) => (s.kind === 'input' ? String(s.value ?? '') : '')],
	['跳转', (s) => s.routeTo ?? ''],
	['系统弹窗', (s) => s.alert ?? ''],
	['切到别的应用', (s) => s.leftApp ?? ''],
	['报错行数', (s) => String(s.errLines?.length ?? 0)],
]

const afterByPage = new Map(after.map((r) => [r.page, r]))
const beforePages = new Set(before.map((r) => r.page))
let steps = 0
let differing = 0
let onlyBefore = 0
let onlyAfter = 0
const byField = {}
for (const b of before) {
	const a = afterByPage.get(b.page)
	if (a == null) continue
	const lines = []
	if (!!b.ok !== !!a.ok) lines.push(`  页面是否跑完：${b.ok} → ${a.ok}${a.error ? '（' + a.error.slice(0, 120) + '）' : ''}`)
	const kb = keyed(b)
	const ka = keyed(a)
	for (const [key, sb] of kb) {
		const sa = ka.get(key)
		if (sa == null) {
			onlyBefore++
			lines.push(`  ${key}：这一轮没有这一步（基线有）`)
			continue
		}
		steps++
		const diffs = []
		for (const [name, get] of fields) {
			const x = get(sb)
			const y = get(sa)
			if (x === y) continue
			diffs.push(`${name}：${x || '（无）'} → ${y || '（无）'}`)
			byField[name] = (byField[name] ?? 0) + 1
		}
		if (diffs.length > 0) {
			differing++
			lines.push(`  ${key}\n      ${diffs.join('\n      ').slice(0, 600)}`)
			for (const l of (sa.errLines ?? []).slice(0, 2)) lines.push('      报错：' + l.slice(0, 160))
		}
	}
	for (const key of ka.keys()) {
		if (kb.has(key)) continue
		onlyAfter++
		lines.push(`  ${key}：基线没有这一步（这一轮新增）`)
	}
	if (lines.length > 0) console.log(b.page + '\n' + lines.join('\n'))
}
const pagesOnlyBefore = before.filter((r) => !afterByPage.has(r.page)).map((r) => r.page)
const pagesOnlyAfter = after.filter((r) => !beforePages.has(r.page)).map((r) => r.page)
if (pagesOnlyBefore.length) console.log('这一轮缺少的页面（基线有）：' + pagesOnlyBefore.join(' '))
if (pagesOnlyAfter.length) console.log('这一轮新增的页面：' + pagesOnlyAfter.join(' '))
console.log(
	`\nSUMMARY pages=${before.filter((r) => afterByPage.has(r.page)).length} steps=${steps} 有差异的步=${differing} 只在基线的步=${onlyBefore} 只在这一轮的步=${onlyAfter}` +
		` 缺少的页=${pagesOnlyBefore.length} 新增的页=${pagesOnlyAfter.length} 按项=${JSON.stringify(byField)}`,
)
process.exit(differing + onlyBefore + onlyAfter + pagesOnlyBefore.length > 0 ? 1 : 0)
