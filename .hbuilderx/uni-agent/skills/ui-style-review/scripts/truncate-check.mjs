// 检查文字截断的写法是不是在各端都生效（只读）。
// 背景：CSS 属性 lines 在四端都不截断（官方 css/lines.md：已废弃；iOS、Android、Chrome、小程序实测）；
//       只写 text-overflow: ellipsis 不会截断，文字照常换行或者撑出容器。
// 规则：
//   1. 不写 CSS 属性 lines。
//   2. 写了 text-overflow: ellipsis 的规则必须同时写 overflow: hidden。
//   3. 单行截断：同一条规则里还要有 white-space: nowrap（各端通用，纯样式）。
//   4. 多行截断：模板里用 text 的 max-lines 属性（只有 App 蒸汽模式认），
//      同时文件里有 -webkit-line-clamp（非 App 端用）。缺一边就只在一部分端生效。
// 只看写法，不看布局：文字在横向排列的容器里时还要能收缩（flex-shrink: 1 或 flex: 1），
// 这一点要在四端换成长文字实测。
// 用法：node truncate-check.mjs [仓库根目录] [--dirs pages,uni_modules/ms-ui,...]
// 有不合规的写法时退出码 1。
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const di = args.indexOf('--dirs')
const root = path.resolve(args.find((a, i) => !a.startsWith('--') && (di < 0 || i != di + 1)) ?? '.')
const dirs = di >= 0 ? args[di + 1].split(',') : null

const walk = (dir, out = []) => {
	if (!fs.existsSync(dir)) return out
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		if (e.name == 'node_modules' || e.name == 'unpackage' || e.name.startsWith('.')) continue
		const p = path.join(dir, e.name)
		if (e.isDirectory()) walk(p, out)
		else if (e.name.endsWith('.uvue') || e.name.endsWith('.scss')) out.push(p)
	}
	return out
}

const targets = []
if (dirs) {
	for (const d of dirs) walk(path.join(root, d), targets)
} else {
	walk(path.join(root, 'pages'), targets)
	const um = path.join(root, 'uni_modules')
	if (fs.existsSync(um)) for (const d of fs.readdirSync(um)) if (d.startsWith('ms-')) walk(path.join(um, d), targets)
}

// 把一段内容换成等长的空白，换行保留，这样后面算出来的行号还是原文件的行号
const blank = (s) => s.replace(/[^\n]/g, ' ')

const findings = []
let rules = 0
let single = 0
let multi = 0
let nested = 0

for (const file of targets) {
	const src = fs.readFileSync(file, 'utf8')
	const rel = path.relative(root, file)
	const isUvue = file.endsWith('.uvue')
	let style = src
	let template = ''
	if (isUvue) {
		style = blank(src)
		for (const m of src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
			const at = m.index + m[0].indexOf(m[1])
			style = style.slice(0, at) + m[1] + style.slice(at + m[1].length)
		}
		const t = src.match(/<template>[\s\S]*<\/template>/)
		template = t ? t[0] : ''
	}
	const hasMaxLines = /[\s:]max-lines=/.test(template)
	const hasClamp = /-webkit-line-clamp/.test(src)
	const clean = style
		.replace(/\/\*[\s\S]*?\*\//g, blank)
		.replace(/^[ \t]*\/\/.*$/gm, blank)
		.replace(/#\{[^{}]*\}/g, (s) => 'X'.repeat(s.length))
	if (/&[\w\s:.-]*\{/.test(clean)) nested++
	const lineOf = (i) => clean.slice(0, i).split('\n').length
	for (const m of clean.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
		const body = m[2]
		const sel = m[1].trim().split('\n').pop().trim()
		const at = m.index + m[1].length
		const lines = body.match(/(^|[;\s])lines\s*:\s*\d+/)
		const ellipsis = /text-overflow\s*:\s*ellipsis/.test(body)
		if (ellipsis) rules++
		if (lines) {
			const ln = lineOf(at + body.indexOf(lines[0]) + lines[0].length)
			findings.push({ kind: 'lines', file: rel, line: ln, sel, note: 'CSS 属性 lines 在四端都不截断' })
			continue
		}
		if (!ellipsis) continue
		const hidden = /(^|[;\s])overflow\s*:\s*hidden/.test(body)
		const nowrap = /white-space\s*:\s*nowrap/.test(body)
		const line = lineOf(at)
		if (nowrap) single++
		else if (hasMaxLines || hasClamp) multi++
		if (!hidden) {
			findings.push({ kind: 'hidden', file: rel, line, sel, note: '有 text-overflow: ellipsis，缺 overflow: hidden' })
			continue
		}
		if (nowrap) continue
		if (hasMaxLines && hasClamp) continue
		if (hasMaxLines) findings.push({ kind: 'half', file: rel, line, sel, note: '只有 max-lines（App 蒸汽模式），非 App 端缺 -webkit-line-clamp' })
		else if (hasClamp) findings.push({ kind: 'half', file: rel, line, sel, note: '只有 -webkit-line-clamp（非 App 端），App 端缺 text 的 max-lines 属性' })
		else findings.push({ kind: 'none', file: rel, line, sel, note: '单行缺 white-space: nowrap；多行缺 max-lines 和 -webkit-line-clamp' })
	}
}

const cnt = (k) => findings.filter((f) => f.kind == k).length
console.log(
	`文件 ${targets.length} 个，带省略号的规则 ${rules} 条（单行写法 ${single}，多行写法 ${multi}）；不合规 ${findings.length} 处（用了 lines 样式 ${cnt('lines')}，缺 overflow: hidden ${cnt('hidden')}，只在一部分端生效 ${cnt('half')}，截断条件不全 ${cnt('none')}）`,
)
if (nested > 0) console.log(`注意：${nested} 个文件用了 & 嵌套写法，嵌套块里的规则本脚本可能漏看`)
for (const f of findings) console.log(`  ${f.file}:${f.line}  ${f.sel}  ${f.note}`)
process.exit(findings.length > 0 ? 1 : 0)
