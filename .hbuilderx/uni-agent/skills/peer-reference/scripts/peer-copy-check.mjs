#!/usr/bin/env node
// 用法：node peer-copy-check.mjs [仓库根目录] [--peer <目录>[:<目录2>]] [--files a,b] [--changed <git 基准>]
//                               [--min-run 5] [--struct 80] [--allow 豁免清单.json] [--json 输出文件]
// 对标库目录也可以用环境变量 MS_PEER_DIR 或技能目录下的 peer-dir.local 给（见 peer-dir.mjs）。本机路径不要写进仓库。
//
// 做什么：检查本库代码里有没有和对标库相同的大段代码。
//   一、原样相同：去掉注释和空白后，连续 N 行（默认 5，琐碎行不算）和对标库某个文件完全一样。
//   二、改名后相同（只看脚本）：把变量名、数字、字符串都抹掉，let/const/var 视为同一种声明，再比结构；
//       连续 80 个以上词法单元结构一样就列出。成排的 if 链、数据列表这类重复样板只计数、不列出。
// 列出的每一处都要打开两边看一眼：确实太像就独立重写；确认是官方模板或公认的通用写法，就在豁免清单里登记并写明理由。
// 豁免清单格式：[{ "file": "相对路径", "kind": "exact" | "struct", "max": 最多允许的行数或词法单元数, "reason": "理由" }]
//   默认读脚本旁边的 ../peer-copy-allow.json。超过 max 仍然会报。
// 输出只给两边的文件和行号，不打印对标库的代码。
// 退出码：有未豁免的命中为 1；没给对标库目录为 2；其余为 0。
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { peerDirs as resolvePeerDirs, skillDir } from './peer-dir.mjs'

const args = process.argv.slice(2)
function opt(name, dflt) {
	const i = args.indexOf('--' + name)
	return i >= 0 && i + 1 < args.length ? args[i + 1] : dflt
}
const valueFlags = new Set(['--peer', '--files', '--changed', '--min-run', '--struct', '--json', '--allow'])
const positional = []
for (let i = 0; i < args.length; i++) {
	if (valueFlags.has(args[i])) {
		i++
		continue
	}
	if (!args[i].startsWith('--')) positional.push(args[i])
}
const root = path.resolve(positional[0] ?? '.')
const peerList = resolvePeerDirs(args.includes('--peer') ? opt('peer', '') : undefined)
const minRun = Number(opt('min-run', '5'))
const structMin = Number(opt('struct', '80'))
const allowFile = opt('allow', path.join(skillDir, 'peer-copy-allow.json'))
let allow = []
if (fs.existsSync(allowFile)) {
	allow = JSON.parse(fs.readFileSync(allowFile, 'utf8'))
	for (const a of allow) {
		if (!a.file || !a.kind || !a.reason || !(a.max > 0)) {
			console.error('豁免清单条目不完整（需要 file、kind、max、reason）：' + JSON.stringify(a))
			process.exit(2)
		}
	}
}
function allowed(kind, file, size) {
	const rel = file.split(path.sep).join('/')
	return allow.find((a) => a.kind === kind && a.file === rel && size <= a.max) ?? null
}
const jsonOut = opt('json', '')
const K = 40

if (peerList.length === 0) {
	console.error('没有对标库目录：用 --peer <目录>、环境变量 MS_PEER_DIR 或技能目录下的 peer-dir.local 指定（本机路径，不要写进仓库）。本次没有检查。')
	process.exit(2)
}
const peerDirs = peerList.map((s) => path.resolve(s))
for (const d of peerDirs) {
	if (!fs.existsSync(d)) {
		console.error('对标库目录不存在：' + d)
		process.exit(2)
	}
}

const SKIP_DIRS = new Set(['node_modules', 'unpackage', '.git', 'static', 'dist', '.hbuilderx'])
function walk(dir, exts, out, filter) {
	let entries
	try {
		entries = fs.readdirSync(dir, { withFileTypes: true })
	} catch {
		return out
	}
	for (const e of entries) {
		const full = path.join(dir, e.name)
		if (e.isDirectory()) {
			if (SKIP_DIRS.has(e.name)) continue
			if (filter && !filter(full, true)) continue
			walk(full, exts, out, filter)
		} else if (e.isFile()) {
			if (!exts.has(path.extname(e.name))) continue
			if (e.name.endsWith('.d.ts') || /\.min\./.test(e.name)) continue
			if (filter && !filter(full, false)) continue
			out.push(full)
		}
	}
	return out
}

// ---------- 本库要检查的文件 ----------
const OUR_EXTS = new Set(['.uvue', '.ts', '.uts', '.scss'])
let ourFiles = []
const filesArg = opt('files', '')
const changedBase = opt('changed', '')
if (filesArg) {
	ourFiles = filesArg.split(',').map((f) => path.resolve(root, f))
} else if (changedBase) {
	const names = new Set()
	for (const cmd of [['diff', '--name-only', changedBase + '...HEAD'], ['diff', '--name-only', 'HEAD'], ['ls-files', '--others', '--exclude-standard']]) {
		const out = execFileSync('git', cmd, { cwd: root, encoding: 'utf8' })
		for (const n of out.split('\n')) if (n.trim()) names.add(n.trim())
	}
	ourFiles = [...names].filter((n) => OUR_EXTS.has(path.extname(n))).map((n) => path.resolve(root, n)).filter((f) => fs.existsSync(f))
} else {
	const um = path.join(root, 'uni_modules')
	if (fs.existsSync(um)) {
		for (const e of fs.readdirSync(um, { withFileTypes: true })) {
			if (e.isDirectory() && e.name.startsWith('ms-')) walk(path.join(um, e.name), OUR_EXTS, ourFiles)
		}
	}
	walk(path.join(root, 'pages'), OUR_EXTS, ourFiles)
	for (const f of ['App.uvue', 'main.ts', 'uni.scss']) {
		if (fs.existsSync(path.join(root, f))) ourFiles.push(path.join(root, f))
	}
}
ourFiles = ourFiles.filter((f) => !/[\\/]uni_modules[\\/]uni-/.test(f))

// ---------- 对标库文件 ----------
const PEER_EXTS = new Set(['.uvue', '.vue', '.ts', '.uts', '.scss', '.js'])
const peerFiles = []
for (const d of peerDirs) walk(d, PEER_EXTS, peerFiles)
function peerRel(f) {
	for (const d of peerDirs) {
		if (f.startsWith(d + path.sep)) return path.join(path.basename(d), path.relative(d, f))
	}
	return f
}

// ---------- 预处理 ----------
function stripComments(text) {
	// 保留行数：注释换成等量的换行
	const keepLines = (m) => m.replace(/[^\n]/g, '')
	text = text.replace(/\/\*[\s\S]*?\*\//g, keepLines)
	text = text.replace(/<!--[\s\S]*?-->/g, keepLines)
	text = text.replace(/(^|[^:"'`\\])\/\/[^\n]*/g, '$1')
	return text
}

const SCAFFOLD = new Set([
	'<scriptsetuplang="ts">',
	'<scriptsetuplang="uts">',
	'<scriptlang="ts"setup>',
	'<scriptlang="uts"setup>',
	'<stylelang="scss">',
	'<stylelang="scss"scoped>',
	'exportdefault{',
])
function trivial(s) {
	if (s.length < 14) return true
	if (SCAFFOLD.has(s)) return true
	if (/^[a-z-]+:[^;{}]+;?$/.test(s)) return true // 单条样式声明，天然通用
	if (/^<\/?[a-zA-Z-]+\/?>$/.test(s)) return true
	return false
}

function lineItems(text) {
	const lines = stripComments(text).split('\n')
	const out = []
	for (let i = 0; i < lines.length; i++) {
		const s = lines[i].replace(/\s+/g, '')
		if (trivial(s)) continue
		out.push({ s, line: i + 1 })
	}
	return out
}

function read(f) {
	try {
		const st = fs.statSync(f)
		if (st.size > 400 * 1024) return null
		return fs.readFileSync(f, 'utf8')
	} catch {
		return null
	}
}

// ---------- 一、逐行比对 ----------
const peerLines = [] // 每个对标文件的非琐碎行
const lineFiles = new Map() // 行内容 -> 出现在多少个对标文件里
const peerText = []
for (let fi = 0; fi < peerFiles.length; fi++) {
	const text = read(peerFiles[fi])
	peerText.push(text)
	if (text == null) {
		peerLines.push([])
		continue
	}
	const items = lineItems(text)
	peerLines.push(items)
	const seen = new Set()
	for (const it of items) {
		if (seen.has(it.s)) continue
		seen.add(it.s)
		lineFiles.set(it.s, (lineFiles.get(it.s) ?? 0) + 1)
	}
}
// 在 15 个以上对标文件里都出现的行是惯用写法，不计入
const IDIOM_FILES = 15
const index = new Map() // 行内容 -> [[文件序号, 位置], ...]
const peerSeq = []
for (let fi = 0; fi < peerFiles.length; fi++) {
	const items = peerLines[fi].filter((it) => (lineFiles.get(it.s) ?? 0) < IDIOM_FILES)
	peerSeq.push(items)
	for (let p = 0; p < items.length; p++) {
		let arr = index.get(items[p].s)
		if (!arr) {
			arr = []
			index.set(items[p].s, arr)
		}
		if (arr.length < 60) arr.push([fi, p])
	}
}

const exact = []
for (const f of ourFiles) {
	const text = read(f)
	if (text == null) continue
	const items = lineItems(text).filter((it) => (lineFiles.get(it.s) ?? 0) < IDIOM_FILES)
	const best = new Map() // 起始位置 -> 最长的一段
	for (let i = 0; i < items.length; i++) {
		const occ = index.get(items[i].s)
		if (!occ) continue
		for (const [fi, p] of occ) {
			const seq = peerSeq[fi]
			if (i > 0 && p > 0 && items[i - 1].s === seq[p - 1].s) continue // 不是这一段的开头
			let len = 1
			while (i + len < items.length && p + len < seq.length && items[i + len].s === seq[p + len].s) len++
			if (len < minRun) continue
			const prev = best.get(i)
			if (!prev || prev.len < len) {
				best.set(i, {
					len,
					ours: path.relative(root, f),
					ourFrom: items[i].line,
					ourTo: items[i + len - 1].line,
					peer: peerRel(peerFiles[fi]),
					peerFrom: seq[p].line,
					peerTo: seq[p + len - 1].line,
				})
			}
		}
	}
	let coveredTo = -1
	for (const i of [...best.keys()].sort((a, b) => a - b)) {
		const r = best.get(i)
		if (r.ourTo <= coveredTo) continue
		coveredTo = r.ourTo
		exact.push(r)
	}
}

// ---------- 二、结构比对（脚本） ----------
const KEYWORDS = new Set(
	'if else for while do return const let var function type interface class new as import export from switch case break continue null true false typeof instanceof in of try catch finally throw default extends void this async await delete undefined'.split(' '),
)
// let / const / var 算同一种声明：只把 let 换成 const 不算改写
const DECL = new Set(['let', 'const', 'var'])
const TOKEN = /[A-Za-z_$][\w$]*|\d[\w.]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|[^\s\w]/g
const kindIds = new Map()
function kindId(k) {
	let id = kindIds.get(k)
	if (id == null) {
		id = kindIds.size + 1
		kindIds.set(k, id)
	}
	return id
}
function scriptOf(file, text) {
	const ext = path.extname(file)
	if (ext === '.ts' || ext === '.uts' || ext === '.js') return [{ text, lineOffset: 0 }]
	if (ext !== '.uvue' && ext !== '.vue') return []
	const out = []
	const re = /<script\b[^>]*>([\s\S]*?)<\/script>/g
	let m
	while ((m = re.exec(text))) {
		const before = text.slice(0, m.index + m[0].indexOf('>') + 1)
		out.push({ text: m[1], lineOffset: before.split('\n').length - 1 })
	}
	return out
}
function tokens(file, text) {
	const ids = []
	const lines = []
	for (const part of scriptOf(file, text)) {
		const src = stripComments(part.text)
		let line = 1
		let last = 0
		TOKEN.lastIndex = 0
		let m
		while ((m = TOKEN.exec(src))) {
			for (let i = last; i < m.index; i++) if (src.charCodeAt(i) === 10) line++
			last = m.index
			const t = m[0]
			const c = t.charCodeAt(0)
			let kind
			if (c === 34 || c === 39 || c === 96) kind = 'S'
			else if (c >= 48 && c <= 57) kind = 'N'
			else if (/[A-Za-z_$]/.test(t[0])) kind = DECL.has(t) ? 'D' : KEYWORDS.has(t) ? t : 'I'
			else kind = t
			ids.push(kindId(kind))
			lines.push(part.lineOffset + line)
		}
		ids.push(0) // 块之间断开
		lines.push(part.lineOffset + line)
	}
	return { ids, lines }
}
const B1 = 1000003
const B2 = 998244353
let P1 = 1
let P2 = 1
for (let i = 0; i < K - 1; i++) {
	P1 = Math.imul(P1, B1) >>> 0
	P2 = Math.imul(P2, B2) >>> 0
}
// 遍历所有长度为 K 的窗口；窗口里词法种类太少（成排的属性声明、默认值列表）不算
function windows(ids, cb) {
	if (ids.length < K) return
	let h1 = 0
	let h2 = 0
	const count = new Map()
	let zero = 0
	const add = (id) => {
		count.set(id, (count.get(id) ?? 0) + 1)
		if (id === 0) zero++
	}
	const del = (id) => {
		const n = count.get(id) - 1
		if (n === 0) count.delete(id)
		else count.set(id, n)
		if (id === 0) zero--
	}
	for (let i = 0; i < ids.length; i++) {
		if (i >= K) {
			const out = ids[i - K]
			h1 = (h1 - Math.imul(out, P1)) >>> 0
			h2 = (h2 - Math.imul(out, P2)) >>> 0
			del(out)
		}
		h1 = (Math.imul(h1, B1) + ids[i]) >>> 0
		h2 = (Math.imul(h2, B2) + ids[i]) >>> 0
		add(ids[i])
		if (i >= K - 1 && zero === 0 && count.size >= 9) {
			cb(i - K + 1, h1 * 2097152 + (h2 >>> 11))
		}
	}
}
const peerWin = new Map() // 窗口哈希 -> 文件序号 * 1e6 + 行号
let peerTokens = 0
for (let fi = 0; fi < peerFiles.length; fi++) {
	const text = peerText[fi]
	if (text == null) continue
	const tk = tokens(peerFiles[fi], text)
	peerTokens += tk.ids.length
	windows(tk.ids, (start, h) => {
		if (!peerWin.has(h)) peerWin.set(h, fi * 1000000 + tk.lines[start])
	})
}
const structural = []
let repetitive = 0
let ourTokens = 0
// 一段命中里不同的 8 连词占比很低，说明是同一种写法的成排重复（if 链、数据列表、成排的 computed），不是抄来的实现
function isRepetitive(ids, from, len) {
	const seen = new Set()
	let total = 0
	for (let i = from; i + 8 <= from + len; i++) {
		let h = 0
		for (let k = 0; k < 8; k++) h = (Math.imul(h, 131) + ids[i + k]) >>> 0
		seen.add(h)
		total++
	}
	return total > 0 && seen.size / total < 0.5
}
for (const f of ourFiles) {
	const text = read(f)
	if (text == null) continue
	const tk = tokens(f, text)
	ourTokens += tk.ids.length
	const hit = new Map()
	windows(tk.ids, (start, h) => {
		const loc = peerWin.get(h)
		if (loc != null) hit.set(start, loc)
	})
	const starts = [...hit.keys()].sort((a, b) => a - b)
	let i = 0
	while (i < starts.length) {
		let j = i
		while (j + 1 < starts.length && starts[j + 1] === starts[j] + 1) j++
		const len = starts[j] - starts[i] + K
		if (len >= structMin && isRepetitive(tk.ids, starts[i], len)) {
			repetitive++
		} else if (len >= structMin) {
			const loc = hit.get(starts[i])
			structural.push({
				tokens: len,
				ours: path.relative(root, f),
				ourFrom: tk.lines[starts[i]],
				ourTo: tk.lines[Math.min(tk.lines.length - 1, starts[j] + K - 1)],
				peer: peerRel(peerFiles[Math.floor(loc / 1000000)]),
				peerFrom: loc % 1000000,
			})
		}
		i = j + 1
	}
}

// ---------- 输出 ----------
exact.sort((a, b) => b.len - a.len)
structural.sort((a, b) => b.tokens - a.tokens)
console.log(`对标库 ${peerDirs.length} 个目录、${peerFiles.length} 个文件（脚本词法单元 ${peerTokens}）；本库检查 ${ourFiles.length} 个文件（脚本词法单元 ${ourTokens}）`)
const waived = []
const exactOpen = []
for (const r of exact) {
	const a = allowed('exact', r.ours, r.len)
	if (a) waived.push({ ...r, kind: 'exact', size: r.len, reason: a.reason })
	else exactOpen.push(r)
}
const structOpen = []
for (const r of structural) {
	const a = allowed('struct', r.ours, r.tokens)
	if (a) waived.push({ ...r, kind: 'struct', size: r.tokens, reason: a.reason })
	else structOpen.push(r)
}
console.log(`一、原样相同（连续 ≥${minRun} 行）：${exactOpen.length} 处需要处理`)
for (const r of exactOpen.slice(0, 40)) {
	console.log(`  ${r.ours}:${r.ourFrom}-${r.ourTo}  =  ${r.peer}:${r.peerFrom}-${r.peerTo}  （${r.len} 行）`)
}
if (exactOpen.length > 40) console.log(`  ……另有 ${exactOpen.length - 40} 处`)
const byFile = new Map()
for (const r of structOpen) {
	const cur = byFile.get(r.ours) ?? { hits: 0, tokens: 0, longest: 0 }
	cur.hits++
	cur.tokens += r.tokens
	cur.longest = Math.max(cur.longest, r.tokens)
	byFile.set(r.ours, cur)
}
console.log(`二、改名后结构相同（脚本，连续 ≥${structMin} 个词法单元）：${structOpen.length} 处需要处理，涉及 ${byFile.size} 个文件；另有重复样板 ${repetitive} 处不计`)
for (const [f, v] of [...byFile.entries()].sort((a, b) => b[1].tokens - a[1].tokens).slice(0, 25)) {
	console.log(`  [按文件] ${f}  ${v.hits} 处，共 ${v.tokens} 个词法单元，最长 ${v.longest}`)
}
for (const r of structOpen.slice(0, 40)) {
	console.log(`  ${r.ours}:${r.ourFrom}-${r.ourTo}  ≈  ${r.peer}:${r.peerFrom} 起  （${r.tokens} 个词法单元）`)
}
if (structOpen.length > 40) console.log(`  ……另有 ${structOpen.length - 40} 处`)
console.log(`三、已登记为可接受（豁免清单）：${waived.length} 处`)
for (const r of waived) {
	console.log(`  ${r.ours}:${r.ourFrom}-${r.ourTo}  （${r.kind === 'exact' ? r.size + ' 行' : r.size + ' 个词法单元'}）理由：${r.reason}`)
}
if (jsonOut) {
	fs.writeFileSync(jsonOut, JSON.stringify({ peerFiles: peerFiles.length, ourFiles: ourFiles.length, exact: exactOpen, structural: structOpen, waived, repetitive }, null, 2))
}
const open = exactOpen.length + structOpen.length
console.log(open > 0 ? `结论：有 ${open} 处需要逐处打开两边核对。` : '结论：没有未处理的相同代码。')
process.exit(open > 0 ? 1 : 0)
