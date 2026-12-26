#!/usr/bin/env node
// 静态检查：组件里申请的定时器，卸载时有没有清掉。
// 用法：node lifecycle-audit.mjs [仓库根目录] [--json 输出文件] [--strict] [--all]
//   --strict  有「没清」或「卸载时走不到」的句柄时退出码为 1
//   --all     连没有问题的文件也列出来
// 句柄存进集合也算存了：xxx.set(键, setTimeout(...))、xxx.push(setTimeout(...))、xxx.add(setTimeout(...))。
// 集合要整个清才算清：xxx.forEach(...) 或 for (... of xxx) 的循环体里有清除调用；只按键清一个的不算。
// 句柄存在对象的字段里（job.timer = setTimeout(...)）按整条路径认：清的时候也要写成 clearTimeout(job.timer)。
// 共用定时器：没有卸载钩子的 .ts 文件里，一个导出函数起定时器、另一个导出函数清它，记成「交给调用方清」；
//   再查每个具名导入并调用「起」的文件，卸载钩子里走不走得到「停」。句柄挂在参数上的，两边传的要是同一个对象。
// 只读源码，不改任何文件。结果是候选，逐条看过再定性，见 SKILL.md。改了这个脚本跑 lifecycle-audit.test.mjs。
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const jsonAt = args.indexOf('--json')
const jsonOut = jsonAt >= 0 ? args[jsonAt + 1] : ''
const root = args.find((a, i) => !a.startsWith('--') && (jsonAt < 0 || i !== jsonAt + 1)) ?? '.'

function walk(dir, out) {
	for (const name of readdirSync(dir)) {
		if (name === 'node_modules' || name.startsWith('.')) continue
		const p = join(dir, name)
		const st = statSync(p)
		if (st.isDirectory()) walk(p, out)
		else if (/\.(uvue|ts)$/.test(name)) out.push(p)
	}
	return out
}

function componentFiles() {
	const base = join(root, 'uni_modules')
	const out = []
	for (const mod of readdirSync(base)) {
		if (!mod.startsWith('ms-')) continue
		const dir = join(base, mod, 'components')
		try {
			if (statSync(dir).isDirectory()) walk(dir, out)
		} catch {
			// 这个模块没有 components 目录
		}
	}
	return out.sort()
}

// 把注释和字符串内容换成空格，保持下标和行号不变，避免在注释或字符串里误匹配。
function blank(src) {
	const out = src.split('')
	let i = 0
	const n = src.length
	const fill = (from, to) => {
		for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' '
	}
	while (i < n) {
		const c = src[i]
		const d = src[i + 1]
		if (c === '/' && d === '/') {
			let j = i
			while (j < n && src[j] !== '\n') j++
			fill(i, j)
			i = j
		} else if (c === '/' && d === '*') {
			let j = src.indexOf('*/', i + 2)
			j = j < 0 ? n : j + 2
			fill(i, j)
			i = j
		} else if (c === "'" || c === '"' || c === '`') {
			let j = i + 1
			while (j < n && src[j] !== c) {
				if (src[j] === '\\') j++
				j++
			}
			fill(i + 1, j)
			i = j + 1
		} else {
			i++
		}
	}
	return out.join('')
}

function scriptOf(file, src) {
	if (!file.endsWith('.uvue')) return { code: src, offset: 0 }
	const m = /<script\b[^>]*>/.exec(src)
	if (m == null) return { code: '', offset: 0 }
	const start = m.index + m[0].length
	const end = src.indexOf('</script>', start)
	return { code: src.slice(start, end < 0 ? src.length : end), offset: start }
}

// 从 open（左括号的下标）找到配对的右括号。
function matchParen(code, open) {
	const pairs = { '(': ')', '{': '}', '[': ']' }
	const stack = []
	for (let i = open; i < code.length; i++) {
		const c = code[i]
		if (pairs[c] != null) stack.push(pairs[c])
		else if (c === ')' || c === '}' || c === ']') {
			if (stack.pop() !== c) return -1
			if (stack.length === 0) return i
		}
	}
	return -1
}

function lineOf(text, index) {
	let line = 1
	for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++
	return line
}

// 本文件里定义的函数：名字 → 函数体。
function functionBodies(code) {
	const bodies = new Map()
	const fnRe = /function\s+([A-Za-z_$][\w$]*)\s*\(/g
	for (let m = fnRe.exec(code); m != null; m = fnRe.exec(code)) {
		const closeParams = matchParen(code, m.index + m[0].length - 1)
		if (closeParams < 0) continue
		const open = code.indexOf('{', closeParams)
		const close = open < 0 ? -1 : matchParen(code, open)
		if (close > 0) bodies.set(m[1], code.slice(open, close + 1))
	}
	const arrowRe = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::\s*[\w<>\[\]| ]+)?\s*=>\s*\{/g
	for (let m = arrowRe.exec(code); m != null; m = arrowRe.exec(code)) {
		const open = m.index + m[0].length - 1
		const close = matchParen(code, open)
		if (close > 0) bodies.set(m[1], code.slice(open, close + 1))
	}
	return bodies
}

// 一段代码加上它调用的本文件函数（最多往下追 maxDepth 层）。
function expand(chunks, bodies, maxDepth) {
	let text = chunks.join('\n')
	const seen = new Set()
	let frontier = chunks
	for (let depth = 0; depth < maxDepth && frontier.length > 0; depth++) {
		const next = []
		for (const chunk of frontier) {
			for (const m of chunk.matchAll(/\b([A-Za-z_$][\w$]*)\b/g)) {
				const name = m[1]
				if (seen.has(name) || !bodies.has(name)) continue
				seen.add(name)
				next.push(bodies.get(name))
			}
		}
		text += '\n' + next.join('\n')
		frontier = next
	}
	return text
}

// 卸载钩子能走到的代码：钩子本身，加上它调用的本文件函数。
function unmountReach(code, bodies) {
	const hooks = []
	const hookRe = /\b(onBeforeUnmount|onUnmounted|onUnload)\s*\(/g
	for (let m = hookRe.exec(code); m != null; m = hookRe.exec(code)) {
		const open = m.index + m[0].length - 1
		const close = matchParen(code, open)
		if (close > 0) hooks.push(code.slice(open, close + 1))
	}
	if (hooks.length === 0) return { has: false, text: '' }
	return { has: true, text: expand(hooks, bodies, 5) }
}

function escapeRe(s) {
	return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// 按最外层的逗号切开（括号里的逗号不算），末尾的空段丢掉。
function splitTop(text) {
	const out = []
	let depth = 0
	let from = 0
	for (let i = 0; i < text.length; i++) {
		const c = text[i]
		if (c === '(' || c === '{' || c === '[') depth++
		else if (c === ')' || c === '}' || c === ']') depth--
		else if (c === ',' && depth === 0) {
			out.push(text.slice(from, i))
			from = i + 1
		}
	}
	if (text.slice(from).trim() !== '') out.push(text.slice(from))
	return out
}

// 函数 name 的形参名，按顺序。
function paramsOf(code, name) {
	const m = new RegExp('\\bfunction\\s+' + escapeRe(name) + '\\s*\\(').exec(code)
	if (m == null) return []
	const open = m.index + m[0].length - 1
	const close = matchParen(code, open)
	if (close < 0) return []
	return splitTop(code.slice(open + 1, close)).map((p) => /^\s*([A-Za-z_$][\w$]*)/.exec(p)?.[1] ?? '')
}

// 一段代码里对 name 的调用：下标和按最外层逗号切开的实参。函数定义不算。
function callsOf(text, name) {
	const out = []
	const re = new RegExp('(?<![\\w$.])' + escapeRe(name) + '\\s*\\(', 'g')
	for (let m = re.exec(text); m != null; m = re.exec(text)) {
		if (/\bfunction\s+$/.test(text.slice(Math.max(0, m.index - 16), m.index))) continue
		const open = m.index + m[0].length - 1
		const close = matchParen(text, open)
		if (close < 0) continue
		out.push({ index: m.index, args: splitTop(text.slice(open + 1, close)).map((a) => a.trim()) })
	}
	return out
}

// 这个文件里调用共用定时器「起」函数的地方，以及卸载时走不走得到对应的「停」。
// 只认具名导入（import { 起 } from ...）；句柄挂在参数上的，「停」传的要和「起」传的是同一个名字。
function sharedCallsOf(r, shared) {
	const out = []
	const { code, src, offset, reachText } = r.scan
	for (const s of shared) {
		for (const st of s.starters) {
			if (!new RegExp('\\bimport\\s*\\{[^}]*\\b' + escapeRe(st.name) + '\\b').test(code)) continue
			for (const call of callsOf(code, st.name)) {
				const key = st.arg < 0 ? '' : (call.args[st.arg] ?? '')
				const stopped =
					r.hasUnmountHook &&
					s.stoppers.some((sp) => callsOf(reachText, sp.name).some((c) => sp.arg < 0 || key === '' || (c.args[sp.arg] ?? '') === key))
				out.push({
					starter: st.name,
					key,
					line: lineOf(src, offset + call.index),
					stoppers: s.stoppers.map((x) => x.name),
					stoppedOnUnmount: stopped,
				})
			}
		}
	}
	return out
}

// 定时器调用（下标 at）如果是 xxx.set / push / add 的最后一个参数，返回 xxx；否则返回空串。
function collectionOf(code, at) {
	let depth = 0
	let i = at - 1
	for (; i >= 0; i--) {
		const c = code[i]
		if (c === ')' || c === ']' || c === '}') depth++
		else if (c === '(' || c === '[' || c === '{') {
			if (depth === 0) break
			depth--
		}
	}
	if (i < 0 || code[i] !== '(') return ''
	// 左括号到定时器调用之间只能是空白，或者以逗号结尾的前几个参数
	if (!/(^|,)\s*$/.test(code.slice(i + 1, at))) return ''
	const m = /([A-Za-z_$][\w$]*)\.(?:set|push|add)\s*$/.exec(code.slice(Math.max(0, i - 80), i))
	return m != null ? m[1] : ''
}

// 集合里的句柄有没有被逐个清掉：xxx.forEach(...) 或 for (... of xxx) 的循环体里有清除调用。
function clearsCollection(text, name) {
	const clear = /\bclear(Timeout|Interval)\s*\(/
	const eachRe = new RegExp('\\b' + escapeRe(name) + '\\.forEach\\s*\\(', 'g')
	for (let m = eachRe.exec(text); m != null; m = eachRe.exec(text)) {
		const open = m.index + m[0].length - 1
		const close = matchParen(text, open)
		if (close > 0 && clear.test(text.slice(open, close + 1))) return true
	}
	const forRe = new RegExp('\\bfor\\s*\\([^()]*\\bof\\s+' + escapeRe(name) + '\\b', 'g')
	for (let m = forRe.exec(text); m != null; m = forRe.exec(text)) {
		const close = matchParen(text, text.indexOf('(', m.index))
		if (close < 0) continue
		let start = close + 1
		while (start < text.length && /\s/.test(text[start])) start++
		// 循环体：有花括号就取到配对的右括号，没有就取到行尾
		let end = text[start] === '{' ? matchParen(text, start) : text.indexOf('\n', start)
		if (end < 0) end = text.length
		if (clear.test(text.slice(start, end + 1))) return true
	}
	return false
}

// 回调（连同它调用的本文件函数）做了什么：组件卸载后还会不会碰元素、发事件。
function touches(callback, bodies) {
	const body = expand([callback], bodies, 3)
	const out = []
	if (/\bemit\s*\(/.test(body)) out.push('发事件')
	if (/\.animate\s*\(|\.style\b|getBoundingClientRect|\.focus\s*\(|\.blur\s*\(|\bscrollTo\s*\(|createSelectorQuery|getElementById/.test(body)) out.push('碰元素')
	if (/\buni\.(?!getElementById\b)[a-zA-Z]+\s*\(/.test(body)) out.push('调 uni 接口')
	if (/\bset(Timeout|Interval)\s*\(/.test(callback)) out.push('再开定时器')
	if (out.length === 0 && /\.value\s*=[^=]/.test(body)) out.push('只改响应式状态')
	return out
}

function audit(file) {
	const src = readFileSync(file, 'utf8')
	const { code: raw, offset } = scriptOf(file, src)
	if (raw === '') return null
	const code = blank(raw)
	const bodies = functionBodies(code)
	const timers = []
	const re = /\b(setTimeout|setInterval)\s*\(/g
	for (let m = re.exec(code); m != null; m = re.exec(code)) {
		const open = m.index + m[0].length - 1
		const close = matchParen(code, open)
		const call = close > 0 ? code.slice(open + 1, close) : ''
		// 延时：最后一个顶层逗号之后的部分
		let depth = 0
		let lastComma = -1
		for (let i = 0; i < call.length; i++) {
			const c = call[i]
			if (c === '(' || c === '{' || c === '[') depth++
			else if (c === ')' || c === '}' || c === ']') depth--
			else if (c === ',' && depth === 0) lastComma = i
		}
		const delay = lastComma >= 0 ? call.slice(lastComma + 1).trim() : ''
		const before = code.slice(Math.max(0, m.index - 80), m.index)
		const assign = /([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*=\s*$/.exec(before)
		const into = assign == null ? collectionOf(code, m.index) : ''
		timers.push({
			kind: m[1],
			line: lineOf(src, offset + m.index),
			handle: assign != null ? assign[1].replace(/\.value$/, '') : into,
			collection: into !== '',
			delay: delay === '' ? '（没写）' : delay.replace(/\s+/g, ' ').slice(0, 40),
			touches: touches(lastComma >= 0 ? call.slice(0, lastComma) : call, bodies),
		})
	}

	const reach = unmountReach(code, bodies)
	// 共用定时器只在没有卸载钩子的 .ts 文件里找：导出函数 → 它连同调用的本文件函数
	const exported = !reach.has && file.endsWith('.ts') ? [...code.matchAll(/\bexport\s+function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map((m) => m[1]) : []
	const exportedReach = new Map(exported.map((name) => [name, expand([bodies.get(name) ?? ''], bodies, 5)]))
	const handles = new Map()
	for (const t of timers) {
		if (t.handle === '') continue
		if (!handles.has(t.handle)) handles.set(t.handle, { name: t.handle, kind: t.kind, collection: t.collection, lines: [], touches: new Set() })
		const h = handles.get(t.handle)
		h.lines.push(t.line)
		for (const x of t.touches) h.touches.add(x)
	}
	const handleList = []
	for (const h of handles.values()) {
		const clearRe = new RegExp('\\bclear(Timeout|Interval)\\s*\\(\\s*' + escapeRe(h.name) + '(\\.value)?\\b')
		const clears = (text) => (h.collection ? clearsCollection(text, h.name) : clearRe.test(text))
		const cleared = clears(code)
		// 一个导出函数起、另一个导出函数清：清理交给调用方。起的函数开头先清一次的，不算「停」
		let shared = null
		if (cleared && !h.collection && exported.length > 0) {
			const startRe = new RegExp('(?<![\\w$.])' + escapeRe(h.name) + '(\\.value)?\\s*=\\s*set(Timeout|Interval)\\s*\\(')
			const starters = exported.filter((name) => startRe.test(exportedReach.get(name)))
			const stoppers = exported.filter((name) => !starters.includes(name) && clearRe.test(exportedReach.get(name)))
			if (starters.length > 0 && stoppers.length > 0) {
				// 句柄挂在哪个参数上：job.timer → job 是第几个形参；不在形参里记 -1
				const owner = h.name.includes('.') ? h.name.slice(0, h.name.indexOf('.')) : ''
				const withArg = (name) => ({ name, arg: owner === '' ? -1 : paramsOf(code, name).indexOf(owner) })
				shared = { starters: starters.map(withArg), stoppers: stoppers.map(withArg) }
			}
		}
		handleList.push({
			name: h.name,
			kind: h.kind,
			collection: h.collection,
			lines: h.lines,
			touches: [...h.touches],
			cleared,
			clearedOnUnmount: reach.has && clears(reach.text),
			shared,
		})
	}
	return {
		file: relative(root, file),
		hasUnmountHook: reach.has,
		handles: handleList,
		discarded: timers.filter((t) => t.handle === '').map(({ kind, line, delay, touches: tc }) => ({ kind, line, delay, touches: tc })),
		sharedCalls: [],
		scan: { src, offset, code, reachText: reach.text, timers: timers.length },
	}
}

const scans = componentFiles().map(audit).filter((r) => r != null)
const sharedList = []
for (const r of scans) for (const h of r.handles) if (h.shared != null) sharedList.push({ file: r.file, ...h.shared })
for (const r of scans) r.sharedCalls = sharedCallsOf(r, sharedList.filter((s) => s.file !== r.file))
const results = scans.filter((r) => r.scan.timers > 0 || r.sharedCalls.length > 0)

let neverCleared = 0
let notOnUnmount = 0
let okHandles = 0
let handedOver = 0
let sharedCalls = 0
let sharedMissing = 0
let discarded = 0
let discardedRisky = 0
const lines = []
for (const r of results) {
	const part = []
	for (const h of r.handles) {
		const where = `${h.kind} → ${h.name}${h.collection ? '（集合）' : ''}（第 ${h.lines.join('、')} 行）`
		const what = h.touches.length > 0 ? `；回调：${h.touches.join('、')}` : ''
		if (!h.cleared) {
			neverCleared++
			part.push(`  没清   ${where}：${h.collection ? '整个文件没有把它逐个清掉的循环' : '整个文件没有清除它的调用'}${what}`)
		} else if (h.shared != null) {
			handedOver++
			if (flags.has('--all')) {
				const names = (list) => list.map((x) => x.name).join('、')
				part.push(`  交给调用方清   ${where}：起 ${names(h.shared.starters)}，停 ${names(h.shared.stoppers)}`)
			}
		} else if (!h.clearedOnUnmount) {
			notOnUnmount++
			const missing = h.collection ? '卸载钩子及其调用的函数里没有把它逐个清掉' : '卸载钩子及其调用的函数里没有清除它'
			part.push(`  卸载时走不到   ${where}：${r.hasUnmountHook ? missing : '文件里没有卸载钩子'}${what}`)
		} else {
			okHandles++
			if (flags.has('--all')) part.push(`  正常   ${where}`)
		}
	}
	for (const c of r.sharedCalls) {
		sharedCalls++
		const on = c.key === '' ? '' : `（${c.key}）`
		const where = `共用定时器 ${c.starter}${on}（第 ${c.line} 行）`
		if (!c.stoppedOnUnmount) {
			sharedMissing++
			const missing = `卸载钩子及其调用的函数里没有调 ${c.stoppers.join(' 或 ')}${on}`
			part.push(`  卸载时走不到   ${where}：${r.hasUnmountHook ? missing : '文件里没有卸载钩子'}`)
		} else if (flags.has('--all')) {
			part.push(`  正常   ${where}`)
		}
	}
	for (const t of r.discarded) {
		discarded++
		const risky = t.touches.some((x) => x !== '只改响应式状态')
		if (risky) discardedRisky++
		if (risky || flags.has('--all')) {
			part.push(`  没存句柄   ${t.kind}（第 ${t.line} 行，延时 ${t.delay}）；回调：${t.touches.join('、') || '没有碰元素或发事件'}`)
		}
	}
	if (part.length > 0) lines.push(r.file, ...part)
}

console.log(
	`有定时器的文件 ${scans.filter((r) => r.scan.timers > 0).length} 个；存了句柄的 ${neverCleared + notOnUnmount + okHandles + handedOver} 个：` +
		`卸载时会清 ${okHandles}，卸载时走不到 ${notOnUnmount}，全文件没清 ${neverCleared}${handedOver > 0 ? `，交给调用方清 ${handedOver}` : ''}；` +
		`没存句柄的 ${discarded} 处，其中回调会碰元素、发事件或调接口的 ${discardedRisky} 处`,
)
if (handedOver > 0) console.log(`共用定时器 ${handedOver} 个（交给调用方清）：调用的地方 ${sharedCalls} 处，卸载时停不到的 ${sharedMissing} 处`)
for (const l of lines) console.log(l)
if (jsonOut !== '') writeFileSync(jsonOut, JSON.stringify(results.map(({ scan, ...rest }) => rest), null, 2))
if (flags.has('--strict') && neverCleared + notOnUnmount + sharedMissing > 0) process.exit(1)
