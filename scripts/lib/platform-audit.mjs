import { parseTsAst, walkBabelAst, walkTemplateAst } from './ast-loader.mjs'
import { styleKeyDiff } from './style-key-paths.mjs'
import { checkNullableProps } from './nullable-props.mjs'

const platforms = ['WEB', 'APP-ANDROID', 'APP-IOS', 'APP-HARMONY', 'MP-WEIXIN', 'MP-ALIPAY', 'MP-BAIDU', 'MP-TOUTIAO']
const symbols = new Set([...platforms, 'APP', 'MP', 'H5', 'UNI-APP-X', 'VUE3', 'VUE3-VAPOR'])
const matches = (token, target) => token === target || target.startsWith(token + '-') ||
	(token === 'H5' && target === 'WEB') || ['UNI-APP-X', 'VUE3', 'VUE3-VAPOR'].includes(token)

// A version comparison alone does not prove a platform unreachable. Keep both paths.
function condition(raw, invalid) {
	const groups = raw.split('||').map(group => group.split('&&').map(s => s.trim()))
	for (const token of groups.flat()) {
		if (!symbols.has(token) && !/^uniVersion\s*(?:<=?|>=?|==|!=)\s*\d+(?:\.\d+)*$/.test(token)) invalid(token || raw)
	}
	return target => {
		const some = groups.some(group => group.every(t => symbols.has(t) && matches(t, target)))
		const possible = groups.some(group => group.every(t => !symbols.has(t) || matches(t, target)))
		return some ? true : possible ? null : false
	}
}

// Offsets, not just line numbers: a template comment can flank a node on the same line.
export function guards(code, offset, issue, kind, comments) {
	const stack = []
	const spans = []
	const tokens = comments?.map(c => ({ index: c.start, end: c.end, text: c.value.trim() })) ??
		Array.from(code.matchAll(kind === 'template' ? /<!--([\s\S]*?)-->/g : /\/\*([\s\S]*?)\*\/|\/\/([^\n]*)/g),
			m => ({ index: m.index, end: m.index + m[0].length, text: (m[1] ?? m[2]).trim() }))
	for (const token of tokens) {
		const m = /^#(ifdef|ifndef|else|endif|if)\b(.*)$/s.exec(token.text)
		if (!m) continue
		const line = offset + code.slice(0, token.index).split('\n').length
		const invalid = text => issue('IfdefSyntaxAndPlatformGuard', line, kind + ' 条件编译无效 ' + text, '使用正确的平台名，并在同一块内闭合指令')
		const [, op, tail] = m
		const arg = tail.trim()
		if (op === 'ifdef' || op === 'ifndef' || op === 'if') {
			const test = condition(arg, invalid)
			stack.push({ line, test, arg, positive: op !== 'ifndef', seenElse: false })
		} else {
			const top = stack.at(-1)
			if (arg || !top || (op === 'else' && top.seenElse)) invalid(token.text)
			if (!top) continue
			if (op === 'endif') stack.pop()
			else {
				top.seenElse = true
				top.positive = !top.positive
			}
		}
		const active = platforms.filter(target => stack.every(frame => frame.test(target) !== !frame.positive))
		const label = stack.map(f => (f.positive ? 'ifdef:' : 'ifndef:') + f.arg).join(' > ')
		spans.push({ start: token.end, active, label, android: active.includes('APP-ANDROID'), webOnly: active.every(t => t === 'WEB') })
	}
	for (const frame of stack) issue('IfdefSyntaxAndPlatformGuard', frame.line, kind + ' 缺少 #endif', '在同一块结束前补齐 #endif')
	const unguarded = { active: platforms, label: '', android: true, webOnly: false }
	return pos => spans.findLast(s => s.start <= pos) ?? unguarded
}

const attr = (node, name) => node.props?.find(p => p.type === 6 && p.name === name)
const directive = (node, name, arg) => node.props?.find(p => p.type === 7 && p.name === name && (!arg || p.arg?.content === arg))
const isFn = n => ['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration'].includes(n?.type)
const source = node => node?.loc?.source ?? ''

function expression(raw) {
	try { return parseTsAst('(' + raw + ')').program.body[0].expression } catch { return null }
}

function bindingsOf(ast, reachable) {
	const bindings = new Map()
	for (const n of ast.program.body) {
		if (!reachable(n)) continue
		if (n.type === 'FunctionDeclaration') bindings.set(n.id.name, n)
		if (n.type === 'VariableDeclaration') {
			for (const d of n.declarations) if (reachable(d) && d.id.name && d.init) bindings.set(d.id.name, d.init)
		}
	}
	return bindings
}

function watchers(sc, flags, issue) {
	const bindings = bindingsOf(sc.ast, () => true)
	function dedicated(fn, seen = new Set()) {
		if (fn?.type === 'Identifier' && ['syncMsA11y', 'bindMsA11y'].includes(fn.name)) return true
		if (fn?.type === 'Identifier') fn = bindings.get(fn.name)
		if (!isFn(fn) || seen.has(fn)) return false
		let sync = false, other = false
		const next = new Set([...seen, fn])
		walkBabelAst(fn.body, n => {
			if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') other = true
			if (n.type !== 'CallExpression' && n.type !== 'OptionalCallExpression') return
			const name = n.callee.name ?? n.callee.property?.name
			if (['syncMsA11y', 'bindMsA11y'].includes(name)) sync = true
			else if (dedicated(bindings.get(name), next)) sync = true
			else if (!['nextTick', 'msNextTick', 'String', 'Number', 'Boolean', 'toString', 't', 'trim', 'join'].includes(name)) other = true
		})
		return sync && !other
	}
	walkBabelAst(sc.ast, n => {
		if (n.type !== 'CallExpression') return
		const name = n.callee.name ?? n.callee.property?.name
		const scope = flags(n.start)
		if (scope.webOnly) return
		const cb = name === 'watch' ? n.arguments[1] : name === 'watchEffect' ? n.arguments[0] : null
		if (cb && dedicated(cb)) {
			issue('WebOnlyA11yWatcher', sc.offset + n.loc.start.line, name + ' 仅服务于 Web 无障碍交互', '将注册与对应清理放进 #ifdef WEB', sc.code.slice(n.start, n.end))
		}
	})
}

function fadingClasses(css, active, out) {
	const visible = css.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, s => ' '.repeat(s.length))
	for (const m of visible.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		const from = m.index + m[1].length + 1
		if (!active(from - 1)) continue
		const properties = [...m[2].matchAll(/\btransition-property\s*:\s*([^;}]+)/g)].filter(p => active(from + p.index))
		if (!properties.at(-1)?.[1].split(',').some(p => /^(opacity|all)$/.test(p.trim()))) continue
		for (const selector of m[1].split(',')) {
			const match = /^\.([\w-]+)$/.exec(selector.trim())
			if (match) out.add(match[1])
		}
	}
}

function slotGuard(test, name, bindings, active, visited = new Set()) {
	let found = false
	if (!test || visited.has(test)) return false
	visited.add(test)
	walkBabelAst(test, (n, parent) => {
		if (!active(n)) return false
		if (n.type === 'Identifier' && parent?.property !== n && slotGuard(bindings.get(n.name), name, bindings, active, visited)) found = true
		if (n.type !== 'MemberExpression' && n.type !== 'OptionalMemberExpression') return
		const obj = bindings.get(n.object.name) ?? n.object
		if ((n.property.name ?? n.property.value) === name && obj.callee?.name === 'useSlots') found = true
	})
	return found
}

export function auditPlatforms(item, enabled, report) {
	const issue = (id, line, reason, fix, evidence = reason) => {
		if (enabled.has(id)) report(id, item.rel, line, reason, fix, evidence)
	}
	// Parse directives and run the platform-independent checks just once.
	const scripts = item.scripts.map(sc => {
		const flags = guards(sc.code, sc.offset, issue, 'script', sc.ast.comments)
		if (enabled.has('NullablePropDereference')) checkNullableProps(sc, issue)
		if (enabled.has('WebOnlyA11yWatcher')) watchers(sc, flags, issue)
		return { sc, flags }
	})
	const styles = item.styles.map(st => ({
		css: st.content, flags: guards(st.content, st.offset, issue, 'style'),
	}))
	const tpl = item.template
	const flags = tpl?.ast && guards(tpl.content, tpl.loc.start.line - 1, issue, 'template')
	if (![...enabled].some(id => id !== 'NullablePropDereference' && id !== 'IfdefSyntaxAndPlatformGuard')) return

	// Merge only the same site with the same evidence before consuming any baseline.
	// Columns distinguish even identical adjacent nodes on a single line.
	const findings = new Map()
	for (const target of ['APP-ANDROID', 'APP-HARMONY']) {
		const record = (id, node, reason, fix, evidence, offset = 0) => {
			if (!enabled.has(id)) return
			const line = node.loc.start.line + offset
			const key = JSON.stringify([id, item.rel, line, node.loc.start.column, evidence])
			if (!findings.has(key)) findings.set(key, { id, line, reason, fix, evidence, target })
		}
		auditNative({ scripts, styles, tpl, flags }, target, enabled, record)
	}
	for (const { id, line, reason, fix, evidence, target } of findings.values()) {
		report(id, item.rel, line, reason, fix, evidence, target)
	}
}

function auditNative({ scripts, styles, tpl, flags }, target, enabled, issue) {
	const bindings = new Map()
	const inactive = new WeakSet()
	const active = node => !inactive.has(node)
	for (const { sc, flags } of scripts) {
		const reachable = n => flags(n.start).active.includes(target)
		for (const [name, value] of bindingsOf(sc.ast, reachable)) bindings.set(name, value)
		walkBabelAst(sc.ast, n => {
			if (n.start != null && !reachable(n)) {
				inactive.add(n)
				return
			}
			if (n.type === 'CallExpression' && (n.callee.name ?? n.callee.property?.name) === 'pushMsWebEsc') {
				issue('WebOnlyA11yWatcher', n, 'pushMsWebEsc 仅服务于 Web 无障碍交互', '将注册与对应清理放进 #ifdef WEB', sc.code.slice(n.start, n.end), sc.offset)
			}
		})
	}
	if (!tpl?.ast) return
	const fades = new Set()
	if (enabled.has('FlattenContextRedline')) {
		for (const { css, flags } of styles) fadingClasses(css, pos => flags(pos).active.includes(target), fades)
	}
	const parents = new Map(), seen = new Set()
	const flatten = n => !!attr(n, 'flatten')
	const fading = n => attr(n, 'class')?.value?.content.split(/\s+/).some(c => fades.has(c))
	walkTemplateAst(tpl.ast, (n, parent) => {
		if (n.type !== 1) return
		parents.set(n, parent)
		if (!flags(n.loc.start.offset - tpl.loc.start.offset).active.includes(target)) {
			inactive.add(n)
			return
		}
		const ancestors = []
		for (let p = parent; p?.type === 1; p = parents.get(p)) {
			if (active(p)) ancestors.push(p)
		}
		if (enabled.has('FlattenContextRedline') && flatten(n)) {
			const bad = ancestors.find(p => p.tag === 'slot' || flatten(p) || fading(p))
			if (bad) issue('FlattenContextRedline', n, 'flatten 位于插槽、折叠或透明度过渡祖先下', '移除后代的 flatten 或拆分过渡容器', source(bad).split('>')[0] + source(n))
		}
		if (enabled.has('ComplexNativeSlotFallback') && (n.tag === 'image' || n.tag === 'slot' || directive(n, 'for'))) {
			const slot = ancestors.find(p => p.tag === 'slot')
			if (slot && !seen.has(slot)) {
				seen.add(slot)
				const name = attr(slot, 'name')?.value?.content ?? 'default'
				const guarded = [slot, ...ancestors.slice(ancestors.indexOf(slot) + 1)].some(p => {
					const raw = directive(p, 'if')?.exp?.content
					return raw && slotGuard(expression(raw), name, bindings, active)
				})
				if (!guarded) issue('ComplexNativeSlotFallback', slot, '复杂 slot 回退包含 ' + n.tag, '用 useSlots() 判断同名插槽，将回退移到独立分支', source(slot))
			}
		}
		const style = directive(n, 'bind', 'style')?.exp?.content
		if (!style || !enabled.has('NativeStyleKeyReset')) return
		const tree = [n, ...ancestors]
		const keys = styleKeyDiff(expression(style), bindings, active, tree)
		if (keys.length) issue('NativeStyleKeyReset', n, '持久节点 :style 分支缺少键 ' + keys.join(', '), '各分支显式恢复旧样式键', n.loc.source.split('>')[0] + style + ' ' + keys.join(','))
	})
}
