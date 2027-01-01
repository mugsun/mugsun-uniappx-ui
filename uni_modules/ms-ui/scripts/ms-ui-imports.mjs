// Shared by the distributed doctor and the repository release gate. No compiler required.
import fs from 'node:fs'
import path from 'node:path'

export const ignoredDirs = new Set(['node_modules', 'unpackage', 'dist', 'target', 'uni_modules'])

export function walkFiles(dir, exts, out = []) {
	if (!fs.existsSync(dir) || fs.lstatSync(dir).isSymbolicLink()) return out
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		if (e.name.startsWith('.') || ignoredDirs.has(e.name)) continue
		const full = path.join(dir, e.name)
		if (e.isDirectory()) walkFiles(full, exts, out)
		else if (e.isFile() && exts.some((ext) => e.name.endsWith(ext))) out.push(full)
	}
	return out
}

// A slash can open a regexp and a parenthesis can group a value in these positions.
const prefixes = new Set([
	'(', '{', '[', '${', '=', ',', ':', '!', '?', ';', '~', '&', '|', '+', '*', '/', '%', '^', '<', '>', '-',
	'&&', '||', '??', '=>', '...', 'return', 'throw', 'case', 'typeof', 'void', 'delete', 'in', 'instanceof', 'await', 'yield',
])
export function startsExpression(previous) {
	return previous === undefined || prefixes.has(previous)
}

function regexEnd(code, start) {
	let inClass = false
	for (let i = start + 1; i < code.length; i++) {
		const c = code[i]
		if (/[\r\n\u2028\u2029]/.test(c)) break
		if (c === '\\') i++
		else if (c === '[') inClass = true
		else if (c === ']') inClass = false
		else if (c === '/' && !inClass) {
			i++
			while (i < code.length && /[a-z]/i.test(code[i])) i++
			return i
		}
	}
	return start + 1
}

// Script consumers need intact literals. Class bindings also need the expressions inside templates.
export function tokensOf(code, expand = false) {
	const lexeme = /\s+|\/\/[^\r\n\u2028\u2029]*|\/\*.*?(?:\*\/|$)|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|[\w$]+|\.\.\.|\?\.|=>|&&|\|\||\?\?|\+\+|--|./sy
	const tokens = []
	let pos = 0
	function scan(interpolation) {
		let depth = 0, previous
		while (pos < code.length) {
			const start = pos
			lexeme.lastIndex = pos
			let token = lexeme.exec(code)[0]
			pos = lexeme.lastIndex
			if (/^\s|^\/[/*]/.test(token)) continue
			if (token === '}' && interpolation && depth === 0) return
			if (token === '{') depth++
			if (token === '}') depth--
			if (token === '/' && startsExpression(previous)) {
				pos = regexEnd(code, start)
				token = code.slice(start, pos)
			} else if (token === '`') {
				while (pos < code.length) {
					const c = code[pos++]
					if (c === '\\') pos++
					else if (c === '`') break
					else if (c === '$' && code[pos] === '{') {
						pos++
						if (expand) tokens.push('${')
						scan(true)
						if (expand) tokens.push('}')
					}
				}
				if (!expand) token = code.slice(start, pos)
			}
			// An expanded template still ends an expression for slash disambiguation.
			if (expand ? token !== '`' : !interpolation) tokens.push(token)
			previous = token
		}
	}
	scan(false)
	return tokens
}

export function scriptBlocks(source, isSfc) {
	if (!isSfc) return [source]
	return [...source.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map(m => m[1])
}

export function* scriptImports(source, isSfc) {
	for (const code of scriptBlocks(source, isSfc)) {
		const tokens = tokensOf(code)
		for (let i = 0; i < tokens.length; i++) {
			const keyword = tokens[i]
			if (!['import', 'export', 'require'].includes(keyword) || ['.', '?.'].includes(tokens[i - 1])) continue
			let j = i + 1
			let bindings = []
			if (tokens[j] === '(' && keyword !== 'export') {
				const literal = tokens[j + 1]
				if (![')', ','].includes(tokens[j + 2])) continue
				if (/^['"]/.test(literal) || (literal.startsWith('`') && literal.endsWith('`') && !literal.includes('${'))) {
					yield { spec: literal.slice(1, -1), bindings }
				}
				continue
			} else if (keyword === 'require') continue
			else if (!/^['"]/.test(tokens[j])) {
				while (j < tokens.length && /^[\w$*,{}]+$/.test(tokens[j]) && tokens[j] !== 'from') j++
				if (tokens[j] !== 'from') continue
				if (keyword === 'import' && tokens[i + 1] !== 'type') bindings = tokens.slice(i + 1, j)
				j++
			} else if (keyword !== 'import') continue
			if (/^['"]/.test(tokens[j])) yield { spec: tokens[j].slice(1, -1), bindings }
		}
	}
}

export function installedModules(dir) {
	if (!fs.existsSync(dir) || fs.lstatSync(dir).isSymbolicLink()) return []
	return fs.readdirSync(dir, { withFileTypes: true })
		.filter(e => e.isDirectory() && e.name.startsWith('ms-')).map(e => e.name).sort()
}

export function extensionCoreImports(dir) {
	const extensions = installedModules(dir).filter(name => name !== 'ms-ui')
	const common = path.join(dir, 'ms-ui', 'common')
	const missing = new Set()
	const inconsistent = []
	let count = 0
	for (const name of extensions) {
		const root = path.join(dir, name)
		const before = count
		for (const file of walkFiles(root, ['.uvue', '.ts', '.uts'])) {
			const source = fs.readFileSync(file, 'utf8')
			if (!source.includes('ms-ui')) continue
			for (const { spec } of scriptImports(source, file.endsWith('.uvue'))) {
				if (!/(?:^|\/)ms-ui\/common\//.test(spec.replace(/\\+/g, '/'))) continue
				count++
				if (spec.includes('\\')) {
					missing.add(path.relative(dir, file) + ' → ' + spec)
					continue
				}
				const target = spec.startsWith('.') ? path.resolve(path.dirname(file), spec)
					: path.resolve(path.dirname(dir), spec.replace(/^@?\//, ''))
				const rel = path.relative(common, target)
				const inside = !path.isAbsolute(rel) && rel.split(path.sep).every(p => !p.startsWith('.') && !ignoredDirs.has(p))
				const candidates = path.extname(target) ? [target] :
					[target, ...['.ts', '.uts', '.uvue'].flatMap(ext => [target + ext, path.join(target, 'index' + ext)])]
				if (!inside || !candidates.some(f => fs.statSync(f, { throwIfNoEntry: false })?.isFile())) {
					missing.add(path.relative(dir, file) + ' → ' + spec)
				}
			}
		}
		if (before === count) continue
		let pkg
		try { pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) } catch {}
		const deps = pkg?.uni_modules?.dependencies
		if (!Array.isArray(deps) || !deps.includes('ms-ui') || (pkg.id != null && pkg.id !== name)) inconsistent.push(name)
	}
	return { extensions, count, missing: [...missing], inconsistent }
}
