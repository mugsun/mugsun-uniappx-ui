import path from 'node:path'
import { exposedMembers, normalizePosix, walkBabelAst } from './ast-loader.mjs'

// Only copy type syntax, never function bodies, defaults or runtime imports into the declaration.
export function createExposeTypes(outputDir, resolveFile) {
	const imports = new Map()
	const aliases = new Map()
	const names = new Map()

	function unique(name, owner) {
		let candidate = name
		for (let i = 2; names.has(candidate) && names.get(candidate) !== owner; i++) candidate = name + i
		names.set(candidate, owner)
		return candidate
	}

	function importType(source, name) {
		const local = unique(name, source)
		if (!imports.has(source)) imports.set(source, new Set())
		imports.get(source).add(local === name ? name : name + ' as ' + local)
		return local
	}
	importType('./index', 'MsChatMessageInput')
	importType('./index', 'MsFormRule')

	function declarations() {
		const lines = [...imports.keys()].sort().map(source => {
			const types = [...imports.get(source)].sort().join(', ')
			return "import type { " + types + " } from '" + source + "'"
		})
		return [...lines, ...aliases.values()]
	}

	function extract(entry, ast, code, simpleTypes) {
		const members = exposedMembers([{ ast }])
		if (!members.size) return []
		const bindings = new Map()
		const local = new Map()
		const refs = new Map()
		for (const stmt of ast.program.body) {
			const d = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt
			if (!d) continue
			if (d.type === 'ImportDeclaration') {
				const file = resolveFile(entry.uvuePath, d.source.value)
				let source = d.source.value
				if (file) {
					source = normalizePosix(path.relative(outputDir, file)).replace(/\.ts$/, '')
					if (!source.startsWith('.')) source = './' + source
				}
				for (const spec of d.specifiers) {
					if (spec.type !== 'ImportSpecifier') continue
					refs.set(spec.local.name, { source, name: spec.imported.name ?? spec.imported.value })
				}
			} else if (d.type === 'TSTypeAliasDeclaration' || d.type === 'TSInterfaceDeclaration') {
				local.set(d.id.name, d)
			} else if (d.type === 'FunctionDeclaration') {
				bindings.set(d.id.name, d)
			} else if (d.type === 'VariableDeclaration') {
				for (const v of d.declarations) {
					if (v.id.type === 'Identifier') bindings.set(v.id.name, v.id.typeAnnotation?.typeAnnotation ?? v.init)
					// A composable can expose both methods and refs, e.g. useSafeArea().
					if (v.id.type !== 'ObjectPattern' || v.init?.type !== 'CallExpression') continue
					const ref = refs.get(v.init.callee.name)
					if (!ref) continue
					for (const p of v.id.properties) {
						if (p.type !== 'ObjectProperty' || !p.value.name) continue
						const result = "ReturnType<typeof import('" + ref.source + "')." + ref.name + ">['" + p.key.name + "']"
						const helper = unique('MsExposedValue', 'vue')
						aliases.set(helper, "type " + helper + "<T> = T extends import('vue').Ref<infer V> ? V : T")
						bindings.set(p.value.name, helper + '<' + result + '>')
					}
				}
			}
		}

		// Rebind references by AST span, so string literals, property names and nested unions stay intact.
		function typeName(name) {
			const ref = refs.get(name)
			if (ref && !ref.source.endsWith('.uvue')) return importType(ref.source, ref.name)
			const d = local.get(name)
			if (!d) return simpleTypes.has(name) ? '(' + simpleTypes.get(name) + ')' : name
			const id = unique(name, entry.relPath)
			if (!aliases.has(id)) {
				aliases.set(id, '') // reserve the name before expanding recursive types
				const params = render(d.typeParameters)
				const body = d.type === 'TSInterfaceDeclaration'
					? 'interface ' + id + params + (d.extends?.length ? ' extends ' + d.extends.map(render).join(', ') : '') + ' ' + render(d.body)
					: 'type ' + id + params + ' = ' + render(d.typeAnnotation)
				aliases.set(id, body)
			}
			return id
		}

		function render(node) {
			if (!node) return ''
			let text = code.slice(node.start, node.end)
			const edits = []
			walkBabelAst(node, n => {
				const id = n.type === 'TSTypeReference' ? n.typeName : n.type === 'TSExpressionWithTypeArguments' ? n.expression : null
				if (id?.type === 'Identifier') edits.push([id, typeName(id.name)])
			})
			for (const [id, value] of edits.sort(([a], [b]) => b.start - a.start)) {
				text = text.slice(0, id.start - node.start) + value + text.slice(id.end - node.start)
			}
			return text
		}

		function resolve(n) {
			const seen = new Set()
			while (n?.type === 'Identifier' && !seen.has(n.name)) {
				seen.add(n.name)
				const ref = refs.get(n.name)
				if (ref && !ref.source.endsWith('.uvue')) return "typeof import('" + ref.source + "')." + ref.name
				n = bindings.get(n.name)
			}
			return n
		}

		function inferred(n) {
			const literal = { StringLiteral: 'string', NumericLiteral: 'number', BooleanLiteral: 'boolean', NullLiteral: 'null' }
			if (n?.type === 'CallExpression') return render(resolve(n.callee)?.returnType?.typeAnnotation) || 'unknown'
			return literal[n?.type] ?? 'unknown'
		}

		function signature(node) {
			const fn = resolve(node)
			if (typeof fn === 'string') return fn
			if (fn?.type === 'CallExpression' && ['computed', 'ref'].includes(fn.callee.name)) {
				return render((fn.typeParameters ?? fn.typeArguments)?.params[0] ?? fn.arguments[0]?.returnType?.typeAnnotation) || inferred(fn.arguments[0])
			}
			if (fn?.type === 'TSAsExpression' || fn?.type === 'TSTypeAssertion') return render(fn.typeAnnotation)
			if (fn?.type === 'TSSatisfiesExpression') return signature(fn.expression)
			if (!fn?.params) return fn?.type?.startsWith('TS') ? render(fn) : 'unknown'
			const params = fn.params.map((p, i) => {
				const arg = p.type === 'AssignmentPattern' ? p.left : p
				const rest = arg.type === 'RestElement'
				const name = (rest ? arg.argument : arg).name ?? 'arg' + i
				const optional = arg.optional || (p.right && fn.params.slice(i + 1).every(x => x.optional || x.right || x.type === 'RestElement'))
				let type = render(arg.typeAnnotation?.typeAnnotation) || (rest ? 'unknown[]' : inferred(p.right))
				if (p.right && !optional) type += ' | undefined'
				return (rest ? '...' : '') + name + (optional ? '?' : '') + ': ' + type
			})
			let result = render(fn.returnType?.typeAnnotation)
			if (!result) {
				const body = fn.body
				result = body.type === 'BlockStatement' && !body.body.length ? 'void' : inferred(body)
				if (fn.async) result = 'Promise<' + result + '>'
			}
			return render(fn.typeParameters) + '(' + params.join(', ') + ') => ' + result
		}
		return [...members.keys()].sort().map(name => {
			const prop = members.get(name)
			const key = /^[\w$]+$/.test(name) ? name : JSON.stringify(name)
			return key + ': ' + signature(prop.type === 'ObjectMethod' ? prop : prop.value)
		})
	}
	return { extract, declarations }
}
