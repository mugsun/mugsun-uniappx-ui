// 逐文件把 uni-app x 的 UTS 脚本改成标准 TS（蒸汽模式，HBuilderX 5.33+）。
// 默认只预览（不写文件）：列出每条规则改了几处、需要人工判断的行；加 --apply 才落盘。
// 用法：node migrate-uts-to-ts.mjs [--apply] [--diff] [--renamed=icons,tree-util] <文件...>
//   --renamed  已由 .uts 改名为 .ts 的工具文件名（不带后缀，逗号分隔）；注释里提到它们时一并改成 .ts
//
// 规则（只作用于 <script> 内的代码，字符串和注释不动）：
//   lang     <script ... lang="uts"> -> lang="ts"
//   import   from './x.uts' -> from './x'
//   newObj   new UTSJSONObject() -> {}（声明处补 Record<string, any> 类型）
//   set      obj.set(k, v) -> obj[k] = v（仅当 obj 在本文件内能确认是 UTSJSONObject；Map/WeakMap 不动）
//   keys     UTSJSONObject.keys(x) -> Object.keys(x)
//   type     其余类型位置的 UTSJSONObject -> Record<string, any>
// 不自动改、只报告（FLAG）：getString 等 UTS 专有方法、接收者类型不明的 .set(、返回值可能由 null 变 undefined 的内置 API、
//   严格 null/undefined 比较、instanceof、JSON.parseObject/parseArray、注释或模板里提到的 UTSJSONObject。
import fs from 'node:fs'

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const showDiff = args.includes('--diff')
const files = args.filter((a) => !a.startsWith('--'))
if (files.length === 0) {
	console.error('usage: node migrate-uts-to-ts.mjs [--apply] [--diff] [--renamed=a,b] <file...>')
	process.exit(2)
}

const REC = 'Record<string, any>'
const renamedArg = args.find((a) => a.startsWith('--renamed='))
const RENAMED = renamedArg ? renamedArg.slice('--renamed='.length).split(',').filter((s) => /^[\w-]+$/.test(s)) : []
const RENAMED_RE = RENAMED.length > 0 ? new RegExp(`\\b(${RENAMED.join('|')})\\.uts\\b`, 'g') : /(?!)/g

// 把字符串、模板串、注释的内容替换成等长占位，便于只在代码上做匹配。kinds: c=代码 s=字符串 m=注释
function maskCode(src) {
	const out = src.split('')
	const kinds = new Array(src.length).fill('c')
	let i = 0
	const n = src.length
	const fill = (from, to, kind) => {
		for (let k = from; k < to; k++) {
			if (src[k] !== '\n') out[k] = kind === 's' ? '\u0001' : '\u0002'
			kinds[k] = kind
		}
	}
	while (i < n) {
		const ch = src[i]
		const nx = src[i + 1]
		if (ch === '/' && nx === '/') {
			let j = i
			while (j < n && src[j] !== '\n') j++
			fill(i, j, 'm')
			i = j
		} else if (ch === '/' && nx === '*') {
			let j = src.indexOf('*/', i + 2)
			j = j < 0 ? n : j + 2
			fill(i, j, 'm')
			i = j
		} else if (ch === "'" || ch === '"' || ch === '`') {
			let j = i + 1
			while (j < n) {
				if (src[j] === '\\') {
					j += 2
					continue
				}
				if (src[j] === ch) break
				if (ch !== '`' && src[j] === '\n') break
				j++
			}
			fill(i + 1, Math.min(j, n), 's')
			i = j + 1
		} else {
			i++
		}
	}
	return { mask: out.join(''), kinds }
}

function lineOf(src, pos) {
	let line = 1
	for (let i = 0; i < pos; i++) if (src[i] === '\n') line++
	return line
}

function matchParen(mask, open) {
	let depth = 0
	for (let i = open; i < mask.length; i++) {
		const c = mask[i]
		if (c === '(' || c === '[' || c === '{') depth++
		else if (c === ')' || c === ']' || c === '}') {
			depth--
			if (depth === 0) return i
		}
	}
	return -1
}

function topLevelComma(mask, from, to) {
	let depth = 0
	for (let i = from; i < to; i++) {
		const c = mask[i]
		if (c === '(' || c === '[' || c === '{') depth++
		else if (c === ')' || c === ']' || c === '}') depth--
		else if (c === ',' && depth === 0) return i
	}
	return -1
}

function collectReceivers(mask) {
	const obj = new Set()
	const map = new Set()
	let m
	const reNew = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*UTSJSONObject\s*)?=\s*new\s+UTSJSONObject\s*\(\s*\)/g
	while ((m = reNew.exec(mask))) obj.add(m[1])
	const reRef = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*ref\s*(?:<\s*UTSJSONObject\s*>)?\s*\(\s*new\s+UTSJSONObject\s*\(\s*\)\s*\)/g
	while ((m = reRef.exec(mask))) obj.add(m[1] + '.value')
	const reAnn = /\b([A-Za-z_$][\w$]*)\s*\??\s*:\s*UTSJSONObject\b(?!\s*\[)/g
	while ((m = reAnn.exec(mask))) obj.add(m[1])
	const reMap = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*new\s+(?:Map|WeakMap|Set|WeakSet)\b/g
	while ((m = reMap.exec(mask))) map.add(m[1])
	const reMapAnn = /\b([A-Za-z_$][\w$]*)\s*\??\s*:\s*(?:Map|WeakMap|Set)\s*</g
	while ((m = reMapAnn.exec(mask))) map.add(m[1])
	return { obj, map }
}

function transformScript(code, report, baseLine) {
	const flag = (pos, msg, src = code) => report.flags.push(`L${baseLine + lineOf(src, pos) - 1}: ${msg}`)

	// import 路径去掉 .uts 后缀
	code = code.replace(/(\bfrom\s+|\bimport\s+)(['"])([^'"\n]+)\.uts\2/g, (all, kw, q, p) => {
		report.counts.import++
		return `${kw}${q}${p}${q}`
	})

	// 注释等处提到的已改名工具文件（只认明确列出的文件名）
	code = code.replace(RENAMED_RE, (all, n) => {
		report.counts.renameRef++
		return n + '.ts'
	})

	let { mask } = maskCode(code)
	const recv = collectReceivers(mask)
	for (const name of recv.obj) {
		if (recv.map.has(name)) report.flags.push(`变量 ${name} 在本文件里既有 Map 声明又有 UTSJSONObject 声明，.set( 需人工判断`)
	}

	// obj.set(k, v) -> obj[k] = v
	for (let guard = 0; guard < 2000; guard++) {
		mask = maskCode(code).mask
		const re = /([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\.set\s*\(/g
		let m
		let changed = false
		while ((m = re.exec(mask))) {
			const recvText = m[1]
			const root = recvText.split('.')[0]
			if (recv.map.has(recvText) || recv.map.has(root)) {
				if (recv.obj.has(recvText)) continue
				continue
			}
			if (!recv.obj.has(recvText)) continue
			const open = m.index + m[0].length - 1
			const close = matchParen(mask, open)
			if (close < 0) continue
			const comma = topLevelComma(mask, open + 1, close)
			if (comma < 0) continue
			let b = m.index - 1
			while (b >= 0 && (mask[b] === ' ' || mask[b] === '\t')) b--
			const before = b < 0 ? '\n' : mask[b]
			let a = close + 1
			while (a < mask.length && (mask[a] === ' ' || mask[a] === '\t' || mask[a] === '\r')) a++
			const after = a >= mask.length ? '\n' : mask[a]
			const stmtStart = before === '\n' || before === ';' || before === '{' || before === '}' || before === ')' || before === '\u0002'
			const stmtEnd = after === '\n' || after === ';' || after === '}' || after === '/'
			if (!stmtStart || !stmtEnd) continue
			const key = code.slice(open + 1, comma).trim()
			const value = code.slice(comma + 1, close).trim()
			code = code.slice(0, m.index) + `${recvText}[${key}] = ${value}` + code.slice(close + 1)
			report.counts.set++
			changed = true
			break
		}
		if (!changed) break
	}

	// 剩下的 .set( ：不是 Map 也没能确认是 UTSJSONObject 的，报告
	mask = maskCode(code).mask
	{
		const re = /([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\.set\s*\(/g
		let m
		while ((m = re.exec(mask))) {
			const root = m[1].split('.')[0]
			if (recv.map.has(m[1]) || recv.map.has(root)) continue
			flag(m.index, `.set( 接收者 ${m[1]} 类型未能确认或不在语句位置，需人工处理`)
		}
	}

	// new UTSJSONObject()
	const replaceAllMasked = (re, fn) => {
		for (let guard = 0; guard < 5000; guard++) {
			const mk = maskCode(code).mask
			re.lastIndex = 0
			const m = re.exec(mk)
			if (!m) break
			const real = code.slice(m.index, m.index + m[0].length)
			const rep = fn(m, real)
			if (rep === null) break
			code = code.slice(0, m.index) + rep + code.slice(m.index + m[0].length)
		}
	}
	replaceAllMasked(/\b(const|let|var)(\s+)([A-Za-z_$][\w$]*)\s*(?::\s*UTSJSONObject\s*)?=\s*new\s+UTSJSONObject\s*\(\s*\)/g, (m) => {
		report.counts.newObj++
		return `${m[1]}${m[2]}${m[3]}: ${REC} = {}`
	})
	replaceAllMasked(/\bref\s*(?:<\s*UTSJSONObject\s*>)?\s*\(\s*new\s+UTSJSONObject\s*\(\s*\)\s*\)/g, () => {
		report.counts.newObj++
		return `ref<${REC}>({})`
	})
	replaceAllMasked(/\bnew\s+UTSJSONObject\s*\(\s*\)/g, (m) => {
		report.counts.newObj++
		report.flags.push(`L${baseLine + lineOf(code, m.index) - 1}: new UTSJSONObject() 不在声明处，已改成 {}，请复核`)
		return '{}'
	})
	mask = maskCode(code).mask
	{
		const re = /\bnew\s+UTSJSONObject\s*\(/g
		let m
		while ((m = re.exec(mask))) flag(m.index, 'new UTSJSONObject(带参数) 需人工处理')
	}

	// UTSJSONObject.keys -> Object.keys
	replaceAllMasked(/\bUTSJSONObject\s*\.\s*keys\s*\(/g, () => {
		report.counts.keys++
		return 'Object.keys('
	})

	// 其余类型位置
	replaceAllMasked(/\bUTSJSONObject\b(?!\s*\.)/g, () => {
		report.counts.type++
		return REC
	})

	// 只报告的项
	const fin = maskCode(code)
	const scan = (re, msg) => {
		let m
		while ((m = re.exec(fin.mask))) flag(m.index, msg + '：' + code.slice(m.index, m.index + m[0].length).trim())
	}
	scan(/\bUTSJSONObject\b/g, '仍有 UTSJSONObject')
	scan(/\.(?:getString|getNumber|getBoolean|getArray|getJSON|getAny|toMap)\s*\(/g, 'UTS 专有方法')
	scan(/\bJSON\s*\.\s*(?:parseObject|parseArray)\b|\bJSON\s*\.\s*parse\s*</g, 'UTS 专有 JSON 解析')
	scan(/\binstanceof\b/g, 'instanceof（type 在 TS 下会被擦除）')
	scan(/[!=]==\s*(?:null|undefined)\b/g, '严格 null/undefined 比较')
	scan(/\.(?:pop|shift|find|findLast|at|codePointAt)\s*\(/g, '返回值由 null 变 undefined 的内置 API')
	{
		const re = /UTSJSONObject/g
		let m
		while ((m = re.exec(code))) if (fin.kinds[m.index] !== 'c') flag(m.index, '注释或字符串里提到 UTSJSONObject（未改）')
	}
	return code
}

function migrateFile(file) {
	const src = fs.readFileSync(file, 'utf8')
	const report = { file, counts: { lang: 0, import: 0, renameRef: 0, newObj: 0, set: 0, keys: 0, type: 0 }, flags: [] }
	let out = src
	if (file.endsWith('.uvue') || file.endsWith('.vue')) {
		const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/g
		let m
		let result = ''
		let last = 0
		let found = 0
		while ((m = re.exec(src))) {
			found++
			let attrs = m[1]
			if (/\blang\s*=\s*(['"])uts\1/.test(attrs)) {
				attrs = attrs.replace(/\blang\s*=\s*(['"])uts\1/, 'lang="ts"')
				report.counts.lang++
			} else if (!/\blang\s*=/.test(attrs)) {
				report.flags.push('script 没有 lang 属性（将按 manifest 默认值 ts 编译）')
			}
			const bodyStart = m.index + m[0].indexOf('>') + 1
			const baseLine = lineOf(src, bodyStart)
			const body = transformScript(m[2], report, baseLine)
			result += src.slice(last, m.index) + `<script${attrs}>` + body + '</script>'
			last = m.index + m[0].length
		}
		result += src.slice(last)
		out = result
		if (found === 0) report.flags.push('没有 <script> 块')
		const outside = src.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
		if (/UTSJSONObject/.test(outside)) report.flags.push('模板或样式里出现 UTSJSONObject，需人工处理')
	} else {
		out = transformScript(src, report, 1)
	}
	const changed = out !== src
	if (showDiff && changed) {
		const a = src.split('\n')
		const b = out.split('\n')
		if (a.length === b.length) {
			for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) console.log(`  ${i + 1}- ${a[i].trim().slice(0, 150)}\n  ${i + 1}+ ${b[i].trim().slice(0, 150)}`)
		} else {
			console.log(`  (行数变化 ${a.length} -> ${b.length}，请用 git diff 查看)`)
		}
	}
	if (apply && changed) fs.writeFileSync(file, out)
	const c = report.counts
	console.log(`${apply ? (changed ? 'APPLIED' : 'NOCHANGE') : changed ? 'PLAN' : 'NOCHANGE'} ${file} lang=${c.lang} import=${c.import} renameRef=${c.renameRef} newObj=${c.newObj} set=${c.set} keys=${c.keys} type=${c.type} flags=${report.flags.length}`)
	for (const f of report.flags) console.log('  FLAG ' + f)
	return report
}

let total = { lang: 0, import: 0, renameRef: 0, newObj: 0, set: 0, keys: 0, type: 0, flags: 0 }
for (const f of files) {
	const r = migrateFile(f)
	for (const k of Object.keys(r.counts)) total[k] += r.counts[k]
	total.flags += r.flags.length
}
if (files.length > 1) console.log(`TOTAL files=${files.length} ` + Object.entries(total).map(([k, v]) => `${k}=${v}`).join(' '))
