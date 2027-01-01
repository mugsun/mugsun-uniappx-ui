// Each key has two bits: it can occur on a path (may), or it occurs on every path (must).
// Join immediately after an if, rather than enumerating exponentially many combinations.
const shape = (keys = []) => ({ may: new Set(keys), must: new Set(keys) })
const join = (a, b) => a && b && ({
	may: new Set([...a.may, ...b.may]),
	must: new Set([...a.must].filter(k => b.must.has(k))),
})
const merge = (a, b) => a && b && ({
	may: new Set([...a.may, ...b.may]),
	must: new Set([...a.must, ...b.must]),
})
const unwrap = n => ['TSAsExpression', 'TSTypeAssertion', 'TSNonNullExpression', 'TSSatisfiesExpression'].includes(n?.type) ? unwrap(n.expression) : n
const literal = (n, computed, vars) => {
	if (!computed && n?.type === 'Identifier') return n.name
	if (n?.type === 'StringLiteral') return n.value
	if (computed && n?.type === 'Identifier') return vars.get(n.name)?.value
}

export function styleKeyDiff(expr, bindings, active, tree) {
	const visiting = new Set()
	const guards = tree.flatMap(n => n.props.filter(p => p.name === 'if' || p.name === 'else-if' ||
		(p.name === 'bind' && p.arg?.content === 'key')).map(p => p.exp?.content ?? ''))
	function resolve(node, vars = bindings) {
		const n = unwrap(node)
		if (!n || !active(n) || visiting.has(n)) return null
		visiting.add(n)
		try {
			switch (n.type) {
				case 'Identifier': {
					const v = vars.get(n.name)
					return v?.may ? v : resolve(v, vars)
				}
				case 'MemberExpression': return n.property.name === 'value' ? resolve(n.object, vars) : null
				case 'ObjectExpression': {
					let result = shape()
					for (const p of n.properties) {
						if (!active(p)) continue
						if (p.type === 'SpreadElement') result = merge(result, resolve(p.argument, vars))
						else {
							const key = literal(p.key, p.computed, vars)
							if (!key) return null
							result = merge(result, shape([key]))
						}
					}
					return result
				}
				case 'ConditionalExpression': {
					// A controlling v-if or key replaces this subtree on mode changes.
					const id = n.test.name
					if (id && guards.some(g => new RegExp('(?:^|[^\\w$])' + id + '(?![\\w$])').test(g))) return null
					return join(resolve(n.consequent, vars), resolve(n.alternate, vars))
				}
				case 'CallExpression':
					return resolve(n.callee.name === 'computed' ? n.arguments[0] : n.callee, vars)
				case 'ArrowFunctionExpression':
				case 'FunctionExpression':
				case 'FunctionDeclaration':
					if (n.body.type !== 'BlockStatement') return resolve(n.body, vars)
					const outputs = flow(n.body.body, new Map(vars)).returns
					return outputs.length ? outputs.reduce(join) : null
			}
			return null
		} finally { visiting.delete(n) }
	}

	function flow(statements, vars) {
		const returns = []
		for (const s of statements) {
			if (!active(s) || !vars) continue
			if (s.type === 'ReturnStatement') {
				returns.push(resolve(s.argument, vars))
				vars = null
			} else if (s.type === 'VariableDeclaration') {
				for (const d of s.declarations) {
					if (!active(d) || !d.id.name) continue
					const v = unwrap(d.init)
					vars.set(d.id.name, v?.type === 'StringLiteral' ? v : resolve(v, vars))
				}
			} else if (s.type === 'IfStatement') {
				const branch = b => flow(!b ? [] : b.type === 'BlockStatement' ? b.body : [b], new Map(vars))
				const a = branch(s.consequent), b = branch(s.alternate)
				returns.push(...a.returns, ...b.returns)
				if (!a.vars || !b.vars) vars = a.vars ?? b.vars
				else for (const [k, v] of vars) if (v?.may) vars.set(k, join(a.vars.get(k), b.vars.get(k)))
			} else if (s.type === 'ExpressionStatement' && s.expression.type === 'AssignmentExpression') {
				const { left, right } = s.expression
				if (left.type === 'Identifier') vars.set(left.name, resolve(right, vars))
				if (left.type !== 'MemberExpression' || !vars.get(left.object.name)?.may) continue
				const name = left.object.name
				const key = literal(left.property, left.computed, vars)
					?? (left.computed && left.property.type === 'Identifier' ? '[' + left.property.name + ']' : null)
				if (key) vars.set(name, merge(vars.get(name), shape([key])))
			}
		}
		return { vars, returns }
	}

	const result = resolve(expr)
	return result ? [...result.may].filter(k => !result.must.has(k)).sort() : []
}
