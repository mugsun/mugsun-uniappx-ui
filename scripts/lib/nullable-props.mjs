import { walkBabelAst } from './ast-loader.mjs'

const unwrap = n => ['TSAsExpression', 'TSNonNullExpression', 'TSTypeAssertion', 'TSParenthesizedType'].includes(n?.type) ? unwrap(n.expression ?? n.typeAnnotation) : n
const key = n => n?.name ?? n?.value
const prop = n => n?.computed ? n.property.value : key(n?.property)
const isNull = n => n?.type === 'NullLiteral' || n?.name === 'undefined'
const isFn = n => n?.type?.includes('Function')
const terminal = n => ['ReturnStatement', 'ThrowStatement'].includes(n?.type) ||
	(n?.type === 'BlockStatement' && terminal(n.body.at(-1)))

// Only infer facts on a dominating path. A guard in a sibling block cannot protect a read.
export function checkNullableProps(sc, issue) {
	const types = new Map(), parent = new Map(), scopes = new Map()
	walkBabelAst(sc.ast, (n, p) => {
		parent.set(n, p)
		if (n.type === 'TSInterfaceDeclaration') types.set(n.id.name, n.body)
		if (n.type === 'TSTypeAliasDeclaration') types.set(n.id.name, n.typeAnnotation)
		if (isFn(n) || n.type === 'BlockStatement' || n.type === 'Program') scopes.set(n, new Map())
	})
	function *enclosing(node) {
		for (let p = node; p; p = parent.get(p)) if (scopes.has(p)) yield scopes.get(p)
	}
	function lookup(n) {
		for (const scope of enclosing(n)) if (scope.has(n.name)) return scope.get(n.name)
	}
	function members(t, visited = new Set()) {
		t = unwrap(t)
		if (!t || visited.has(t)) return []
		visited.add(t)
		if (t.type === 'TSTypeReference' && types.has(t.typeName.name)) return members(types.get(t.typeName.name), visited)
		return t.types?.flatMap(v => members(v, visited)) ?? [t]
	}
	function propsOf(init) {
		const defaults = init?.callee?.name === 'withDefaults' ? init.arguments[1] : null
		const call = defaults ? init.arguments[0] : init
		if (call?.callee?.name !== 'defineProps') return
		const fields = new Map()
		for (const type of members(call.typeParameters?.params[0] ?? call.typeArguments?.params[0])) {
			for (const field of type.members ?? type.body ?? []) {
				if (field.type !== 'TSPropertySignature') continue
				const name = key(field.key)
				const ts = members(field.typeAnnotation?.typeAnnotation)
				const nullable = ts.some(t => t.type === 'TSNullKeyword')
				const optional = field.optional || ts.some(t => t.type === 'TSUndefinedKeyword')
				if (!(nullable || optional)) continue
				if (!ts.some(t => ['TSArrayType', 'TSStringKeyword', 'TSTupleType'].includes(t.type) ||
					['Array', 'ReadonlyArray'].includes(t.typeName?.name) || t.typeAnnotation?.type === 'TSArrayType')) continue
				const def = defaults?.properties?.find(p => key(p.key) === name)?.value
				if (!nullable && def && !isNull(def) && !isNull(def.body)) continue
				fields.set(name, { name })
			}
		}
		for (const p of call.arguments[0]?.properties ?? []) {
			const option = k => p.value?.properties?.find(v => key(v.key) === k)?.value
			const kind = unwrap(option('type') ?? p.value)
			if (!['Array', 'String'].includes(kind?.name) || option('required')?.value === true) continue
			if (!option('default') || isNull(option('default'))) fields.set(key(p.key), { name: key(p.key) })
		}
		return fields
	}
	// Follow pass-through helpers, but do not taint results whose type is unrelated
	// to the input. A safe-looking name alone is not evidence of normalization.
	const passthrough = new Map()
	const runtimeSafe = new Set()
	for (const n of sc.ast.program.body) {
		if (n.type === 'ImportDeclaration' && /(?:^|\/)runtime-safe(?:\.ts)?$/.test(n.source.value)) {
			for (const spec of n.specifiers) if (/^msSafe/.test(spec.imported?.name)) runtimeSafe.add(spec.local.name)
		}
		const fns = n.type === 'VariableDeclaration' ? n.declarations.map(d => [d.id.name, d.init]) : [[n.id?.name, n]]
		for (const [name, fn] of fns) {
			if (!name || !isFn(fn) || !fn.params?.length) continue
			const body = fn.body
			const result = body?.type === 'BlockStatement' ? (body.body.length === 1 ? body.body[0].argument : null) : body
			const input = fn.params.findIndex(p => p.name && p.name === unwrap(result)?.name)
			if (input >= 0) passthrough.set(name, input)
		}
	}
	function value(node) {
		const n = unwrap(node)
		if (!n) return
		if (n.type === 'Identifier') return lookup(n)
		if (n.type === 'MemberExpression') return value(n.object)?.get?.(prop(n))
		if (n.type === 'CallExpression') {
			const name = n.callee?.name
			if (runtimeSafe.has(name)) return
			if (passthrough.has(name)) return value(n.arguments[passthrough.get(name)])
			return propsOf(n)
		}
		// A coalesced, normalized or optional-chain result is no longer a direct prop alias.
	}
	function establishes(test, truth, field) {
		if (!test) return false
		if (test.type === 'UnaryExpression' && test.operator === '!') return establishes(test.argument, !truth, field)
		if (test.type === 'LogicalExpression') {
			const a = establishes(test.left, truth, field), b = establishes(test.right, truth, field)
			return (test.operator === '&&') === truth ? a || b : a && b
		}
		if (test.type === 'BinaryExpression' && ['==', '!=', '===', '!=='].includes(test.operator)) {
			const target = isNull(test.left) ? test.right : isNull(test.right) ? test.left : null
			if (target) return value(target) === field && truth === test.operator.startsWith('!')
			return test.left.operator === 'typeof' && value(test.left.argument) === field &&
				test.right.value === 'string' && truth !== test.operator.startsWith('!')
		}
		if (test.callee?.object?.name === 'Array' && prop(test.callee) === 'isArray') return truth && value(test.arguments[0]) === field
		return truth && (value(test) === field || (test.type === 'OptionalMemberExpression' && value(test.object) === field))
	}
	function guarded(node, field) {
		for (let child = node, p = parent.get(node); p; child = p, p = parent.get(p)) {
			if (p.type === 'LogicalExpression' && child === p.right && p.operator !== '??' && establishes(p.left, p.operator === '&&', field)) return true
			if ((child === p.consequent || child === p.alternate) && establishes(p.test, child === p.consequent, field)) return true
			if (p.type !== 'BlockStatement' && p.type !== 'Program') continue
			for (const prev of p.body) {
				if (prev === child) break
				if (prev.type === 'IfStatement' && terminal(prev.consequent) && establishes(prev.test, false, field)) return true
			}
		}
		return false
	}
	walkBabelAst(sc.ast, n => {
		if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier' && n.operator === '=') {
			for (const scope of enclosing(n)) {
				if (!scope.has(n.left.name)) continue
				scope.set(n.left.name, value(n.right))
				break
			}
		}
		if (isFn(n)) for (const p of n.params ?? []) if (p.name) scopes.get(n).set(p.name, null)
		if (n.type === 'VariableDeclarator') {
			const scope = enclosing(n).next().value
			const alias = value(n.init)
			if (n.id.name) scope.set(n.id.name, alias)
			if (n.id.type === 'ObjectPattern') {
				for (const p of n.id.properties) if (p.value?.name) scope.set(p.value.name, alias?.get?.(key(p.key)))
			}
		}
		if (n.type !== 'MemberExpression' && n.type !== 'OptionalMemberExpression') return
		if (n.optional || (!n.computed && !['length', 'map', 'filter', 'slice', 'join', 'trim'].includes(prop(n)))) return
		const field = value(n.object)
		if (field?.name && !guarded(n, field)) {
			issue('NullablePropDereference', sc.offset + n.loc.start.line, '可空属性 ' + field.name + ' 未守卫即解引用',
				'先判空、Array.isArray 或 ?. / ??，也可用 runtime-safe 的 msSafe 系列归一化',
				sc.code.slice(n.start, n.end))
		}
	})
}
