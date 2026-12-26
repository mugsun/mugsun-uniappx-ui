// 找出模板里写死的 class / hover-class 中，在本文件样式、它 @import 的样式、以及 App.uvue 全局样式里都没有定义的类名（只读）。
// 没定义的类名 = 这个元素按平台默认样式显示（文字是黑色），暗色主题下就看不见。
// 只检查写死的属性值；:class 里拼出来的类名不在范围内。
// 分三级：
//   A 文字没有样式：text / input / textarea / button / rich-text 上写的类名一个都没定义
//   B 按下态没有样式：hover-class 指向的类名没定义，按下去没有反馈
//   C 仅供参考：容器上的类名、或同一属性里还有别的类名有定义（多半是标记用的类名）
// 用法：node undefined-classes.mjs [仓库根目录] [--dirs pages,uni_modules/ms-ui,...]
// 有 A 或 B 时退出码 1。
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
		else if (e.name.endsWith('.uvue')) out.push(p)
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

const styleCache = new Map()
function selectorsOfScss(file, seen = new Set()) {
	if (seen.has(file)) return new Set()
	seen.add(file)
	if (styleCache.has(file)) return styleCache.get(file)
	const set = new Set()
	if (fs.existsSync(file)) collect(fs.readFileSync(file, 'utf8'), path.dirname(file), set, seen)
	styleCache.set(file, set)
	return set
}
function collect(css, baseDir, set, seen) {
	const clean = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
	for (const m of clean.matchAll(/@import\s+(?:url\()?['"]([^'"]+)['"]/g)) {
		let p = m[1]
		if (p.startsWith('@/')) p = path.join(root, p.slice(2))
		else p = path.resolve(baseDir, p)
		const cands = [p, p + '.scss', p + '.css', path.join(path.dirname(p), '_' + path.basename(p) + '.scss')]
		const hit = cands.find((c) => fs.existsSync(c) && fs.statSync(c).isFile())
		if (hit) for (const s of selectorsOfScss(hit, seen)) set.add(s)
	}
	// 只看花括号前的选择器部分，避开声明里的小数和文件名
	for (const m of clean.matchAll(/(^|[{};])([^{};]*)\{/g)) {
		for (const c of m[2].matchAll(/\.([A-Za-z_][\w-]*)/g)) set.add(c[1])
	}
}
const blocks = (text, tag) => [...text.matchAll(new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)</' + tag + '>', 'g'))].map((m) => ({ body: m[1], index: m.index }))

const appFile = path.join(root, 'App.uvue')
const globalSet = new Set()
if (fs.existsSync(appFile)) for (const b of blocks(fs.readFileSync(appFile, 'utf8'), 'style')) collect(b.body, root, globalSet, new Set())

const TEXT_TAGS = new Set(['text', 'input', 'textarea', 'button', 'rich-text'])
function tagBefore(s, end) {
	for (let i = end - 1; i >= 0; i--) {
		if (s[i] == '<' && /[a-zA-Z]/.test(s[i + 1] ?? '')) {
			const m = /^<([a-zA-Z][\w-]*)/.exec(s.slice(i, i + 48))
			return m ? m[1] : ''
		}
	}
	return ''
}
let total = 0
let nested = 0
const findings = []
for (const file of targets) {
	const text = fs.readFileSync(file, 'utf8')
	const own = new Set(globalSet)
	for (const b of blocks(text, 'style')) {
		if (/&[_-]/.test(b.body)) nested++
		collect(b.body, path.dirname(file), own, new Set())
	}
	const ti = text.search(/<template\b/)
	if (ti < 0) continue
	const te = text.lastIndexOf('</template>')
	const tpl = text.slice(ti, te < 0 ? undefined : te)
	for (const m of tpl.matchAll(/(?<![:\w-])(class|hover-class)="([^"]*)"/g)) {
		const line = text.slice(0, ti + m.index).split('\n').length
		const tag = tagBefore(tpl, m.index)
		const names = m[2].split(/\s+/).filter(Boolean)
		const anyDefined = names.some((n) => own.has(n))
		for (const name of names) {
			if (m[1] == 'hover-class' && name == 'none') continue
			total++
			if (own.has(name)) continue
			let level = 'C'
			if (m[1] == 'hover-class') level = 'B'
			else if (!anyDefined && TEXT_TAGS.has(tag)) level = 'A'
			findings.push({ file: path.relative(root, file), line, attr: m[1], name, tag, level })
		}
	}
}
const cnt = (lv) => findings.filter((f) => f.level == lv).length
console.log(`文件 ${targets.length} 个，写死的类名引用 ${total} 处，全局样式类 ${globalSet.size} 个；没有定义的 ${findings.length} 处（A 文字没有样式 ${cnt('A')}，B 按下态没有样式 ${cnt('B')}，C 仅供参考 ${cnt('C')}）`)
if (nested > 0) console.log(`注意：${nested} 个样式块用了 & 嵌套写法，这部分类名本脚本算不出来，可能误报`)
const TITLE = { A: 'A 文字没有样式（暗色下是黑字，必须改）', B: 'B 按下态没有样式（按下无反馈，应补上）', C: 'C 仅供参考（多半是标记用的类名）' }
for (const lv of ['A', 'B', 'C']) {
	const byName = new Map()
	for (const f of findings.filter((x) => x.level == lv)) {
		if (!byName.has(f.name)) byName.set(f.name, [])
		byName.get(f.name).push(f)
	}
	if (byName.size == 0) continue
	console.log(TITLE[lv])
	for (const [name, list] of [...byName].sort((a, b) => b[1].length - a[1].length)) {
		console.log(`  .${name}（${list.length} 处）`)
		for (const f of list.slice(0, 3)) console.log(`      ${f.file}:${f.line}  <${f.tag}> ${f.attr}`)
		if (list.length > 3) console.log(`      ……另有 ${list.length - 3} 处`)
	}
}
process.exit(cnt('A') + cnt('B') > 0 ? 1 : 0)
