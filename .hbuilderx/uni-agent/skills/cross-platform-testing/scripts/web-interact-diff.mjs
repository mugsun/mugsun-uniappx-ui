// 对比两轮真实交互测试（web-interact.mjs 的输出目录）：逐页逐步比较目标、是否点中、探针状态、页面文字增减、
// 输入值、跳转、节点增减和脚本报错。
// 同一版本连跑两遍的自对比表明有两类差异来自测试本身而非代码：节点数的小幅波动（过渡动画按真实时间收尾）和计时类文字的数字
// （挂载时刻有毫秒级抖动）。这两类单独统计为「软差异」，不计入行为差异；加 --strict 可以把它们也算进来。
// 用法：node web-interact-diff.mjs <beforeDir> <afterDir> [--ignore-keys getNow,getTick] [--out diff.json] [--strict]
import fs from 'node:fs'
import path from 'node:path'

const [beforeDir, afterDir, ...rest] = process.argv.slice(2)
if (!beforeDir || !afterDir) {
	console.error('usage: node web-interact-diff.mjs <beforeDir> <afterDir> [--ignore-keys a,b] [--out file]')
	process.exit(2)
}
const knownOpts = ['ignore-keys', 'out', 'strict']
const unknownOpt = rest.find((a) => a.startsWith('--') && !knownOpts.includes(a.slice(2)))
if (unknownOpt != null) {
	console.error('不认识的参数：' + unknownOpt + '（可用：' + knownOpts.map((k) => '--' + k).join(' ') + '）')
	process.exit(2)
}
const opt = (k, d) => {
	const i = rest.indexOf('--' + k)
	return i >= 0 ? rest[i + 1] : d
}
const ignore = new Set(opt('ignore-keys', '').split(',').filter(Boolean))
const outFile = opt('out', '')
const strict = rest.includes('--strict')
const noDigits = (s) => s.replace(/\d+/g, '#')
const soft = { 节点增减: 0, 仅数字不同: 0 }
const softPages = new Set()
const load = (d) => new Map(JSON.parse(fs.readFileSync(path.join(d, 'interact-report.json'), 'utf8')).map((r) => [r.page, r]))
const A = load(beforeDir)
const B = load(afterDir)
const scriptErrs = (s) => (s.errors ?? []).filter((e) => e.type !== 'resource').map((e) => e.text)
const stateOf = (s) => {
	const o = {}
	for (const [k, v] of Object.entries(s.state ?? {})) if (!ignore.has(k)) o[k] = v
	return o
}

let pages = 0
let steps = 0
let same = 0
const issues = []
const cats = {}
const bump = (c) => (cats[c] = (cats[c] ?? 0) + 1)
const pagesWithDiff = new Set()
for (const [page, b] of B) {
	const a = A.get(page)
	pages++
	const pageIssue = (cat, msg) => {
		issues.push({ page, step: 0, cat: [cat], msg })
		bump(cat)
		pagesWithDiff.add(page)
	}
	if (!a) {
		pageIssue('基线缺页', '基线缺少该页')
		continue
	}
	if (a.ok !== b.ok) pageIssue('加载结果', `加载结果 ${a.ok} → ${b.ok} ${b.error ?? ''}`)
	const la = (a.loadErrors ?? []).filter((e) => e.type !== 'resource').map((e) => e.text)
	const lb = (b.loadErrors ?? []).filter((e) => e.type !== 'resource').map((e) => e.text)
	const newLoad = lb.filter((t) => !la.includes(t))
	if (newLoad.length) pageIssue('加载报错', `加载时新增报错 ${JSON.stringify(newLoad.slice(0, 2)).slice(0, 300)}`)
	if (JSON.stringify(a.probeKeys) !== JSON.stringify(b.probeKeys)) pageIssue('探针接口', '探针接口变化')
	if (JSON.stringify(a.initial ?? {}) !== JSON.stringify(b.initial ?? {})) pageIssue('初始状态', `初始状态 ${JSON.stringify(a.initial).slice(0, 200)} → ${JSON.stringify(b.initial).slice(0, 200)}`)
	if ((a.clickables ?? -1) !== (b.clickables ?? -1)) pageIssue('可点击元素数', `可点击元素数 ${a.clickables} → ${b.clickables}`)
	if (a.steps.length !== b.steps.length) pageIssue('步数', `步数 ${a.steps.length} → ${b.steps.length}`)
	const n = Math.min(a.steps.length, b.steps.length)
	for (let i = 0; i < n; i++) {
		const sa = a.steps[i]
		const sb = b.steps[i]
		steps++
		const d = []
		const c = []
		const add = (cat, msg) => {
			c.push(cat)
			d.push(msg)
		}
		if (sa.target !== sb.target) add('目标', `目标 ${sa.target} → ${sb.target}`)
		if (sa.hit !== sb.hit || (sa.skip ?? '') !== (sb.skip ?? '')) add('点中', `点中 ${sa.hit}${sa.skip ? '（' + sa.skip + '）' : ''} → ${sb.hit}${sb.skip ? '（' + sb.skip + '）' : ''}`)
		const ja = JSON.stringify(stateOf(sa))
		const jb = JSON.stringify(stateOf(sb))
		if (ja !== jb) add('探针状态', `状态 ${ja.slice(0, 160)} → ${jb.slice(0, 160)}`)
		const ta = JSON.stringify(sa.text ?? null)
		const tb = JSON.stringify(sb.text ?? null)
		if (ta !== tb) {
			if (!strict && noDigits(ta) === noDigits(tb)) {
				soft.仅数字不同++
				softPages.add(page)
			} else add('页面文字', `文字变化 ${ta.slice(0, 200)} → ${tb.slice(0, 200)}`)
		}
		if ((sa.value ?? null) !== (sb.value ?? null)) add('输入值', `输入值 ${sa.value} → ${sb.value}`)
		if ((sa.navigatedTo ?? '') !== (sb.navigatedTo ?? '')) add('跳转', `跳转 ${sa.navigatedTo ?? '无'} → ${sb.navigatedTo ?? '无'}`)
		if ((sa.nodeDelta ?? 0) !== (sb.nodeDelta ?? 0)) {
			if (strict) add('节点增减', `节点增减 ${sa.nodeDelta} → ${sb.nodeDelta}`)
			else soft.节点增减++
		}
		const ea = scriptErrs(sa)
		const eb = scriptErrs(sb)
		const newErr = eb.filter((t) => !ea.includes(t))
		const goneErr = ea.filter((t) => !eb.includes(t))
		if (newErr.length) add('新增报错', `新增脚本报错 ${JSON.stringify(newErr.slice(0, 2)).slice(0, 300)}`)
		if (goneErr.length) add('消失报错', `基线有、现在没有的报错 ${JSON.stringify(goneErr.slice(0, 2)).slice(0, 300)}`)
		if ((sa.error ?? '') !== (sb.error ?? '')) add('步骤异常', `步骤异常 ${sa.error ?? '无'} → ${sb.error ?? '无'}`)
		if (d.length) {
			issues.push({ page, step: i + 1, target: sb.target, cat: c, msg: d.join('；') })
			for (const x of c) bump(x)
			pagesWithDiff.add(page)
		} else same++
	}
}
console.log(`pages=${pages} steps=${steps} 一致=${same} 有差异的步=${issues.filter((x) => x.step > 0).length} 有差异的页=${pagesWithDiff.size} 分类=${JSON.stringify(cats)} 软差异=${JSON.stringify(soft)} 仅数字不同的页=${JSON.stringify([...softPages])}`)
for (const s of issues) console.log(`- ${s.page}${s.step ? ' 第' + s.step + '步 ' + s.target : ''}: ${s.msg}`.slice(0, 700))
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ pages, steps, same, cats, soft, softPages: [...softPages], pagesWithDiff: [...pagesWithDiff], issues }, null, 1))
