/**
 * 官方 AST 解析器加载与共用遍历工具：
 * 优先加载工程本地 node_modules，其次复用本机 HBuilderX 5.39 内置的 @vue/compiler-sfc 与 @babel/parser，
 * 零外部运行依赖污染 uni_modules/，供 systemic-audit.mjs 与 gen-ai-assets.mjs 共用。
 */
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const SEARCH_PATHS = [
	process.cwd(),
	REPO_ROOT,
	'/Applications/HBuilderX.app/Contents/HBuilderX/plugins/uniapp-cli-vite',
	'/Applications/HBuilderX.app/Contents/HBuilderX/plugins/uniapp-cli-vite/node_modules',
]

function resolvePkg(pkgName) {
	for (const base of SEARCH_PATHS) {
		try {
			return require.resolve(pkgName, { paths: [base] })
		} catch {
			// continue
		}
	}
	throw new Error(
		`[ast-loader] 无法加载 ${pkgName}。请确认本机已安装 HBuilderX 5.39+ 或在根目录 devDependencies 安装 ${pkgName}。`,
	)
}

const sfcMod = require(resolvePkg('@vue/compiler-sfc'))
const babelParser = require(resolvePkg('@babel/parser'))
export const { walkIdentifiers, extractIdentifiers } = sfcMod

export function parseUvueSfc(source, filename = 'anonymous.uvue') {
	return sfcMod.parse(source, { filename })
}

export function parseTsAst(code) {
	return babelParser.parse(code, {
		sourceType: 'module',
		plugins: ['typescript'],
		errorRecovery: true,
	})
}

/** 遍历 Vue Template AST 节点，传入 (node, parent, siblings) */
export function walkTemplateAst(node, visitor, parent = null, siblings = []) {
	if (!node || typeof node !== 'object') return
	visitor(node, parent, siblings)
	const kids = Array.isArray(node.children) ? node.children : []
	for (const child of kids) {
		walkTemplateAst(child, visitor, node, kids)
	}
	if (Array.isArray(node.branches)) {
		for (const br of node.branches) {
			walkTemplateAst(br, visitor, node, node.branches)
		}
	}
}

/** 通用 Babel TypeScript AST 遍历（visitor 返回 false 可剪枝跳过子树） */
export function walkBabelAst(node, visitor, parent = null) {
	if (!node || typeof node !== 'object') return
	if (visitor(node, parent) === false) return
	for (const key of Object.keys(node)) {
		if (
			key === 'loc' ||
			key === 'start' ||
			key === 'end' ||
			key === 'extra' ||
			key === 'leadingComments' ||
			key === 'trailingComments' ||
			key === 'innerComments'
		) {
			continue
		}
		const val = node[key]
		if (Array.isArray(val)) {
			for (const item of val) {
				if (item && typeof item.type === 'string') {
					walkBabelAst(item, visitor, node)
				}
			}
		} else if (val && typeof val.type === 'string') {
			walkBabelAst(val, visitor, node)
		}
	}
}

/**
 * 扫描脚本中的 // #ifdef / // #ifndef / // #endif，返回每一行（1-based）的精确条件栈数组副本。
 * 例如 [] 表示顶层无条件，['ifdef:WEB'] 表示位于 // #ifdef WEB 内。
 */
export function buildIfdefLineStacks(code) {
	const lines = code.split('\n')
	const stacks = new Array(lines.length + 2)
	const cur = []
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i]
		const mOpen =
			line.match(/^\s*\/\/\s*#(ifdef|ifndef)\s+(.+?)\s*$/) ||
			line.match(/^\s*\/\*\s*#(ifdef|ifndef)\s+(.+?)\s*\*\/\s*$/)
		if (mOpen) {
			const expr = mOpen[2].replace(/\s+/g, ' ').trim()
			cur.push(`${mOpen[1]}:${expr}`)
			stacks[i + 1] = cur.slice()
		} else if (/^\s*\/\/\s*#endif\b/.test(line) || /^\s*\/\*\s*#endif\b/.test(line)) {
			stacks[i + 1] = cur.slice()
			if (cur.length > 0) cur.pop()
		} else {
			stacks[i + 1] = cur.slice()
		}
	}
	return stacks
}

/** 判断 import 所在条件栈是否覆盖 call 所在条件栈（顶层导入覆盖一切；条件导入仅覆盖同前缀嵌套调用） */
export function ifdefStackCovers(importStack, callStack) {
	if (!importStack || importStack.length === 0) return true
	if (!callStack || callStack.length < importStack.length) return false
	for (let i = 0; i < importStack.length; i++) {
		if (importStack[i] !== callStack[i]) return false
	}
	return true
}

export function normalizePosix(p) {
	return p.split(path.sep).join('/')
}

/** 提取组件入口 defineExpose 对象的公开名称，生成器与源码同步门禁共用。 */
export function exposedMembers(scripts) {
	const members = new Map()
	for (const { ast } of scripts) {
		walkBabelAst(ast, (node) => {
			if (node.type !== 'CallExpression' || node.callee?.name !== 'defineExpose') return
			const obj = node.arguments[0]
			if (obj?.type !== 'ObjectExpression') return
			for (const prop of obj.properties) {
				if (prop.type !== 'ObjectProperty' && prop.type !== 'ObjectMethod') continue
				const name = prop.key.type === 'Identifier' ? prop.key.name : prop.key.value
				if (name) members.set(name, prop)
			}
		})
	}
	return members
}

export function exposedMethodNames(scripts) {
	return [...exposedMembers(scripts).keys()].sort()
}

/** 递归展开本组件中实际使用的子模板，跨目录的引用由目标组件包提供。 */
export function templateDependencies(entry, getParsed) {
	const root = path.dirname(entry) + path.sep
	// uni_modules/<包>/components/<组件>/，同时覆盖同包和跨包相对导入。
	const modules = path.resolve(root, '../../..')
	const self = path.basename(entry, '.uvue')
	const seen = new Set()
	const deps = new Set()
	function visit(file) {
		if (seen.has(file)) return
		seen.add(file)
		const { scripts, template } = getParsed(file)
		const local = new Map()
		for (const { ast } of scripts) {
			for (const stmt of ast.program.body) {
				if (stmt.type !== 'ImportDeclaration' || stmt.importKind === 'type') continue
				const src = stmt.source.value
				if (!src.startsWith('.') || !src.endsWith('.uvue')) continue
				const child = path.resolve(path.dirname(file), src)
				for (const spec of stmt.specifiers) {
					if (spec.importKind === 'type') continue
					const name = spec.local.name
					local.set(name, child)
					local.set(name.replace(/\B([A-Z])/g, '-$1').toLowerCase(), child)
				}
			}
		}
		walkTemplateAst(template?.ast, (node) => {
			if (node.type !== 1) return
			const child = local.get(node.tag)
			if (!child) {
				if (node.tag.startsWith('ms-') && node.tag !== self) deps.add(node.tag)
			} else if (child.startsWith(root)) {
				visit(child)
			} else {
				const rel = normalizePosix(path.relative(modules, child))
				const owner = rel.match(/^ms-[^/]+\/components\/(ms-[^/]+)\//)?.[1]
				if (owner && owner !== self) deps.add(owner)
			}
		})
	}
	visit(entry)
	return {
		registryDependencies: [...deps].sort(),
		// 纯文本聊天无需安装扩展。可选依赖仍保留在完整模板边集中。
		optionalDependencies: self === 'ms-chat' && deps.has('ms-markdown') ? ['ms-markdown'] : undefined,
	}
}
