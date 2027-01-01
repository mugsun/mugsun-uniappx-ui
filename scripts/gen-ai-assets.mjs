#!/usr/bin/env node
/**
 * ms-ui 单一事实源 AST AI-Native 资产生成器：
 * 基于 @vue/compiler-sfc + @babel/parser 解析 uni_modules/ms-* 下全部组件源码，
 * 一次性生成 6 份零漂移分发产物：
 *   1. uni_modules/ms-ui/llms-index.json   （严格 <= 30 KB 机器检索索引）
 *   2. uni_modules/ms-ui/llms.txt          （标准 llms.txt 入口与分类索引）
 *   3. uni_modules/ms-ui/llms-full.txt     （151 组件全量 API 参考手册）
 *   4. uni_modules/ms-ui/registry.json     （shadcn 风格组件依赖与文件注册表）
 *   5. uni_modules/ms-ui/types/components.d.ts （全量 props + defineExpose 类型声明）
 *   6. uni_modules/ms-ui/web-types.json    （HBuilderX / JetBrains IDE 补全描述）
 */
import fs from 'node:fs'
import path from 'node:path'
import { createExposeTypes } from './lib/expose-signatures.mjs'
import { exposedMethodNames, normalizePosix, parseTsAst, parseUvueSfc, templateDependencies, walkBabelAst, walkTemplateAst } from './lib/ast-loader.mjs'

const args = process.argv.slice(2)
const checkOnly = args.includes('--check')
const ROOT = path.resolve(args.find((arg) => arg !== '--check') ?? '.')
const UNI_MODS = path.join(ROOT, 'uni_modules')
const OUT_BASE = path.join(UNI_MODS, 'ms-ui')
const exposeTypes = createExposeTypes(path.join(OUT_BASE, 'types'), resolveRelativeTsFile)

// --check 使用与生成完全相同的内存结果，不改写工作区（包括缺失的目录）。
function emitAsset(name, expected) {
	const file = path.join(OUT_BASE, name)
	if (!checkOnly) {
		fs.mkdirSync(path.dirname(file), { recursive: true })
		fs.writeFileSync(file, expected)
		return
	}
	const actual = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : ''
	if (actual === expected) return
	const lines = actual.split('\n')
	const first = expected.split('\n').findIndex((line, i) => line !== lines[i])
	console.error(`uni_modules/ms-ui/${name}:${first < 0 ? lines.length : first + 1} 生成内容与源码不一致`)
	process.exitCode = 1
}

const pkgPath = path.join(OUT_BASE, 'package.json')
const PKG_VERSION = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version ?? '1.0.0' : '1.0.0'

function toPascal(kebab) {
	return kebab
		.split('-')
		.map((s) => (s ? s[0].toUpperCase() + s.slice(1) : ''))
		.join('')
}

function cleanDocComment(raw) {
	if (!raw) return ''
	return raw
		.replace(/^\/\*\*?|\*\/$/g, '')
		.split('\n')
		.map((l) => l.replace(/^\s*\*\s?/, '').trim())
		.filter((l) => l.length > 0 && !l.startsWith('@uniPlatform') && !l.startsWith('@'))
		.join(' ')
		.replace(/\s+/g, ' ')
		.trim()
}

function shortDesc(raw, maxLen = 28) {
	const cleaned = (raw || '').split(/[。；;！!]/)[0].trim()
	if (!cleaned) return ''
	return cleaned.length > maxLen ? cleaned.slice(0, maxLen - 1) + '…' : cleaned
}

function loadCatalogMeta() {
	const meta = new Map()
	const catFile = path.join(ROOT, 'common/demo-catalog.ts')
	if (!fs.existsSync(catFile)) return meta
	const src = fs.readFileSync(catFile, 'utf8')
	const ast = parseTsAst(src)

	function recordEntryCall(callNode, fallbackCategory) {
		if (callNode?.type !== 'CallExpression') return
		if (callNode.callee?.type !== 'Identifier' || callNode.callee.name !== 'entry') return
		const args = callNode.arguments ?? []
		if (args.length < 5) return
		const strs = args.slice(0, 5).map((a) => (a?.type === 'StringLiteral' ? a.value : ''))
		const [pack, name, zh, _en, desc] = strs
		if (!name) return
		meta.set('ms-' + name, {
			title: zh || 'ms-' + name,
			desc: desc || zh || '',
			category: fallbackCategory || pack || 'basic',
		})
	}

	walkBabelAst(ast, (node) => {
		if (node.type === 'ObjectExpression') {
			let groupKey = ''
			let itemsNode = null
			for (const p of node.properties ?? []) {
				if (p.type !== 'ObjectProperty' || p.key?.type !== 'Identifier') continue
				if (p.key.name === 'key' && p.value?.type === 'StringLiteral') groupKey = p.value.value
				else if (p.key.name === 'items' && p.value?.type === 'ArrayExpression') itemsNode = p.value
			}
			if (groupKey && itemsNode) {
				for (const el of itemsNode.elements ?? []) {
					recordEntryCall(el, groupKey)
				}
				return false
			}
		} else if (node.type === 'CallExpression') {
			recordEntryCall(node, '')
		}
	})

	// 配套子组件（不在首页主目录单独展示）显式归入所属分类
	const subComponentMeta = {
		'ms-cell-group': { title: '单元格组', desc: '将多个单元格收纳为统一分组卡片与标题栏', category: 'basic' },
		'ms-col': { title: '栅格列', desc: '配合 ms-row 实现 24 列响应式栅格布局', category: 'basic' },
		'ms-form-item': { title: '表单项', desc: '配合 ms-form 管理标签、必填星号、校验提示与联动状态', category: 'form' },
		'ms-checkbox-group': { title: '复选框组', desc: '统一管理多选值绑定、禁用态与最大勾选数量', category: 'form' },
		'ms-radio-group': { title: '单选框组', desc: '统一管理单选值绑定、排列方向与表单联动', category: 'form' },
		'ms-grid-item': { title: '宫格项', desc: '配合 ms-grid 展示图标、文字、徽标与跳转入口', category: 'nav' },
		'ms-drag-item': { title: '拖拽项', desc: '配合 ms-drag 实现可重排列表项', category: 'display' },
		'ms-feedback-host': { title: '页内反馈宿主', desc: '按需挂载页内轻提示/弹窗/动作面板，供无 openDialogPage 端降级', category: 'feedback' },
	}
	for (const [k, v] of Object.entries(subComponentMeta)) {
		if (!meta.has(k)) meta.set(k, v)
	}
	return meta
}

function discoverComponents() {
	const list = []
	if (!fs.existsSync(UNI_MODS)) return list
	for (const modEntry of fs.readdirSync(UNI_MODS, { withFileTypes: true })) {
		if (!modEntry.isDirectory() || !modEntry.name.startsWith('ms-')) continue
		const compsDir = path.join(UNI_MODS, modEntry.name, 'components')
		if (!fs.existsSync(compsDir)) continue
		for (const compEntry of fs.readdirSync(compsDir, { withFileTypes: true })) {
			if (!compEntry.isDirectory() || !compEntry.name.startsWith('ms-')) continue
			const uvuePath = path.join(compsDir, compEntry.name, `${compEntry.name}.uvue`)
			if (!fs.existsSync(uvuePath)) continue
			list.push({
				name: compEntry.name,
				pascal: toPascal(compEntry.name),
				module: modEntry.name,
				dir: path.join(compsDir, compEntry.name),
				uvuePath,
				relPath: normalizePosix(path.relative(ROOT, uvuePath)),
			})
		}
	}
	// Compare ASCII package and component names independently of the build host's locale.
	const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0
	list.sort((a, b) => compare(a.module, b.module) || compare(a.name, b.name))
	return list
}

const importedFileTypeCache = new Map()

function resolveRelativeTsFile(fromFile, specifier) {
	if (!specifier || !specifier.startsWith('.')) return null
	const base = path.resolve(path.dirname(fromFile), specifier)
	const candidates = [base, base + '.ts', base + '.uvue', path.join(base, 'index.ts')]
	for (const c of candidates) {
		if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
	}
	return null
}

function loadExportedSimpleTypes(filePath) {
	if (importedFileTypeCache.has(filePath)) return importedFileTypeCache.get(filePath)
	const map = new Map()
	importedFileTypeCache.set(filePath, map)
	let code = fs.readFileSync(filePath, 'utf8')
	if (filePath.endsWith('.uvue')) {
		const { descriptor } = parseUvueSfc(code, filePath)
		code = [descriptor.script?.content ?? '', descriptor.scriptSetup?.content ?? ''].join('\n')
	}
	const ast = parseTsAst(code)
	for (const stmt of ast.program.body) {
		const decl = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt
		if (decl?.type === 'TSTypeAliasDeclaration' && decl.id?.type === 'Identifier') {
			const name = decl.id.name
			if (name !== 'Props' && !decl.typeParameters && decl.typeAnnotation?.type !== 'TSTypeLiteral') {
				const raw = code
					.slice(decl.typeAnnotation.start, decl.typeAnnotation.end)
					.replace(/\s+/g, ' ')
					.replace(/^\|\s*/, '')
					.trim()
				if (raw.length <= 260 && !raw.includes('{')) {
					map.set(name, raw)
				}
			}
		}
	}
	return map
}

function sanitizeTypeStr(raw, localTypes) {
	let t = (raw || 'any').replace(/\s+/g, ' ').replace(/^\|\s*/, '').trim()
	// Replace local & imported simple type aliases (up to 3 passes; parenthesize union before [])
	for (let pass = 0; pass < 3; pass++) {
		let changed = false
		t = t.replace(/\b([A-Z][A-Za-z0-9_]*)\b(\s*\[\])?/g, (full, m, arr) => {
			if (localTypes.has(m)) {
				changed = true
				const exp = localTypes.get(m)
				if (arr) {
					return exp.includes('|') || exp.includes('&') ? `(${exp})${arr}` : `${exp}${arr}`
				}
				return exp
			}
			return full
		})
		if (!changed) break
	}
	t = t
		.replace(/^\|\s*/, '')
		.replace(/\bUTSJSONObject\b/g, 'Record<string, any>')
		.replace(/\bUniPointerEvent\b/g, 'any')
		.replace(/\bUniElement\b/g, 'any')
	const known = new Set([
		'MsChatMessageInput',
		'MsFormRule',
		'Record',
		'Array',
		'Promise',
		'Partial',
		'Readonly',
		'Pick',
		'Omit',
		'Set',
		'Map',
		'Date',
		'RegExp',
		'Function',
		'Object',
		'Error',
	])
	// 对仍未解析的外部类型保守回落为 any（严禁误替换为 Record<string, any> 导致合法字符串/数字入参报错）
	t = t.replace(/\b([A-Z][A-Za-z0-9_]*)\b/g, (m) => {
		if (known.has(m)) return m
		return 'any'
	})
	return t
}

function extractComponentInfo(entry, catalogMeta) {
	const src = fs.readFileSync(entry.uvuePath, 'utf8')
	const { descriptor } = parseUvueSfc(src, entry.relPath)
	const scriptCode = descriptor.scriptSetup?.content ?? descriptor.script?.content ?? ''
	const ast = parseTsAst(scriptCode)

	// 1. Header doc comment（严格限定在 Props / defineProps / withDefaults 声明之前，绝不误吞 prop 注释）
	let propsBoundaryLine = 15
	for (const stmt of ast.program.body) {
		const decl = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt
		if (
			(decl?.type === 'TSTypeAliasDeclaration' || decl?.type === 'TSInterfaceDeclaration') &&
			decl.id?.name === 'Props' &&
			decl.loc?.start.line
		) {
			propsBoundaryLine = Math.min(propsBoundaryLine, decl.loc.start.line)
		} else if (stmt.type === 'VariableDeclaration' && stmt.loc?.start.line) {
			const raw = scriptCode.slice(stmt.start, stmt.end)
			if (raw.includes('defineProps')) {
				propsBoundaryLine = Math.min(propsBoundaryLine, stmt.loc.start.line)
			}
		}
	}
	let headerDesc = ''
	const topComments = ast.comments ?? []
	for (const c of topComments) {
		if (c.type === 'CommentBlock' && c.loc?.end.line < propsBoundaryLine) {
			const txt = cleanDocComment(c.value)
			if (txt) {
				headerDesc = txt
				break
			}
		}
	}

	// 2. Local + relative-imported type aliases (simple union/primitive aliases)
	const localTypes = new Map()
	const typeNodeByName = new Map()
	for (const stmt of ast.program.body) {
		if (stmt.type === 'ImportDeclaration' && typeof stmt.source?.value === 'string') {
			const resolved = resolveRelativeTsFile(entry.uvuePath, stmt.source.value)
			if (resolved) {
				const extTypes = loadExportedSimpleTypes(resolved)
				for (const sp of stmt.specifiers ?? []) {
					if (sp.type === 'ImportSpecifier') {
						const impName = sp.imported?.type === 'Identifier' ? sp.imported.name : sp.imported?.value
						const locName = sp.local?.name
						if (impName && locName && extTypes.has(impName)) {
							localTypes.set(locName, extTypes.get(impName))
						}
					}
				}
			}
		}
		const decl = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt
		if (decl?.type === 'TSTypeAliasDeclaration' && decl.id?.type === 'Identifier') {
			const name = decl.id.name
			typeNodeByName.set(name, decl.typeAnnotation)
			if (name !== 'Props' && !decl.typeParameters && decl.typeAnnotation?.type !== 'TSTypeLiteral') {
				const raw = scriptCode
					.slice(decl.typeAnnotation.start, decl.typeAnnotation.end)
					.replace(/\s+/g, ' ')
					.replace(/^\|\s*/, '')
					.trim()
				if (raw.length <= 260 && !raw.includes('{')) {
					localTypes.set(name, raw)
				}
			}
		} else if (decl?.type === 'TSInterfaceDeclaration' && decl.id?.type === 'Identifier') {
			typeNodeByName.set(decl.id.name, decl.body)
		}
	}

	// 3. Props from defineProps<Props>() / defineProps<{...}>() + withDefaults()
	const props = []
	const defaultsMap = new Map()
	const events = new Set()
	const commonDeps = new Set()

	walkBabelAst(ast, (node) => {
		// Imports for registry commonDeps
		if (node.type === 'ImportDeclaration' && typeof node.source?.value === 'string') {
			const s = node.source.value
			if (s.includes('/common/') || s.startsWith('./')) {
				commonDeps.add(s)
			}
		}
		if (node.type !== 'CallExpression') return
		const calleeName = node.callee?.type === 'Identifier' ? node.callee.name : ''

		if (calleeName === 'withDefaults' && node.arguments.length >= 2 && node.arguments[1]?.type === 'ObjectExpression') {
			for (const p of node.arguments[1].properties ?? []) {
				if (p.type === 'ObjectProperty' && p.key) {
					const k = p.key.type === 'Identifier' ? p.key.name : p.key.value
					if (k) {
						const raw = scriptCode.slice(p.value.start, p.value.end).replace(/\s+/g, ' ').trim()
						defaultsMap.set(k, raw.length > 48 ? raw.slice(0, 45) + '...' : raw)
					}
				}
			}
		}

		if (calleeName === 'defineProps') {
			const typeParam = (node.typeParameters ?? node.typeArguments)?.params?.[0]
			let members = null
			if (typeParam?.type === 'TSTypeLiteral') {
				members = typeParam.members
			} else if (typeParam?.type === 'TSTypeReference' && typeParam.typeName?.type === 'Identifier') {
				const target = typeNodeByName.get(typeParam.typeName.name)
				if (target?.type === 'TSTypeLiteral') members = target.members
				else if (target?.type === 'TSInterfaceBody') members = target.body
			}
			if (Array.isArray(members)) {
				for (const m of members) {
					if (m.type !== 'TSPropertySignature' || !m.key) continue
					const name = m.key.type === 'Identifier' ? m.key.name : m.key.value
					if (!name) continue
					const rawType = m.typeAnnotation?.typeAnnotation
						? scriptCode.slice(m.typeAnnotation.typeAnnotation.start, m.typeAnnotation.typeAnnotation.end)
						: 'any'
					const lead = (m.leadingComments ?? [])
						.map((c) => cleanDocComment(c.value))
						.filter(Boolean)
						.join(' ')
					props.push({
						name,
						optional: Boolean(m.optional),
						type: sanitizeTypeStr(rawType, localTypes),
						desc: lead,
					})
				}
			}
		}

		if (calleeName === 'defineEmits') {
			if (node.arguments[0]?.type === 'ArrayExpression') {
				for (const el of node.arguments[0].elements ?? []) {
					if (el?.type === 'StringLiteral') events.add(el.value)
				}
			}
			const tp = (node.typeParameters ?? node.typeArguments)?.params?.[0]
			if (tp?.type === 'TSTypeLiteral') {
				for (const m of tp.members ?? []) {
					if (m.type === 'TSCallSignatureDeclaration') {
						const p0 = m.parameters?.[0]?.typeAnnotation?.typeAnnotation
						if (p0?.type === 'TSLiteralType' && p0.literal?.type === 'StringLiteral') {
							events.add(p0.literal.value)
						}
					} else if (m.type === 'TSPropertySignature' && m.key) {
						const k = m.key.type === 'Identifier' ? m.key.name : m.key.value
						if (k) events.add(k)
					}
				}
			}
		}
	})

	for (const p of props) {
		if (defaultsMap.has(p.name)) p.default = defaultsMap.get(p.name)
	}

	// 4. 插槽只看入口，依赖则包含已渲染的内部模板。
	const slots = new Set()
	walkTemplateAst(descriptor.template?.ast, (node) => {
		if (node.type !== 1 || node.tag !== 'slot') return
		const nameProp = node.props.find((p) => p.type === 6 && p.name === 'name')
		slots.add(nameProp?.value?.content || 'default')
	})
	const dependencies = templateDependencies(entry.uvuePath, (file) => {
		if (file === entry.uvuePath) return { template: descriptor.template, scripts: [{ ast }] }
		const { descriptor: child } = parseUvueSfc(fs.readFileSync(file, 'utf8'), file)
		const scripts = [child.script, child.scriptSetup].filter(Boolean).map((s) => ({ ast: parseTsAst(s.content) }))
		return { template: child.template, scripts }
	})

	// 5. Files inside component folder
	const files = fs
		.readdirSync(entry.dir)
		.filter((f) => !f.startsWith('.'))
		.sort()
		.map((f) => normalizePosix(path.relative(ROOT, path.join(entry.dir, f))))

	const cat = catalogMeta.get(entry.name)
	const category =
		cat?.category ||
		(entry.module === 'ms-kits'
			? 'kits'
			: entry.module === 'ms-markdown'
				? 'ai'
				: entry.module !== 'ms-ui'
					? 'media'
					: 'basic')

	const description = cat?.desc || headerDesc || cat?.title || entry.name

	return {
		name: entry.name,
		pascal: entry.pascal,
		module: entry.module,
		category,
		title: cat?.title || entry.name,
		description,
		relPath: entry.relPath,
		files,
		props,
		events: [...events].sort(),
		slots: [...slots].sort(),
		expose: exposedMethodNames([{ ast }]),
		signatures: exposeTypes.extract(entry, ast, scriptCode, localTypes),
		...dependencies,
		commonDeps: [...commonDeps].sort(),
	}
}

const catalogMeta = loadCatalogMeta()
const rawEntries = discoverComponents()
const all = rawEntries.map((e) => extractComponentInfo(e, catalogMeta))

// 1. uni_modules/ms-ui/llms-index.json (strictly <= 30 KB!)
const modules = [...new Set(all.map((c) => c.module))].sort()
const indexPayload = {
	name: 'ms-ui',
	version: PKG_VERSION,
	count: all.length,
	packages: modules,
	setup: "import { setupMsUI, grantMsConsent, revokeMsConsent } from '@/uni_modules/ms-ui'",
	fields: { p: 'up to 6 props', e: 'up to 5 events', x: 'all exposed method names (registry.json items[].expose)' },
	docs: {
		llms: 'uni_modules/ms-ui/llms.txt',
		full: 'uni_modules/ms-ui/llms-full.txt',
		skill: 'uni_modules/ms-ui/SKILL.md',
		registry: 'uni_modules/ms-ui/registry.json',
		types: 'uni_modules/ms-ui/types/components.d.ts',
	},
	components: all.map((c) => {
		const row = {
			n: c.name,
			c: c.category,
			d: shortDesc(c.title !== c.name ? c.title : c.description, 16),
			p: c.props
				.filter((x) => x.name !== 'customClass' && x.name !== 'haptic')
				.slice(0, 6)
				.map((x) => x.name)
				.join(','),
		}
		if (c.module !== 'ms-ui') row.m = c.module
		if (c.events.length > 0) row.e = c.events.slice(0, 5).join(',')
		if (c.expose.length > 0) row.x = c.expose.join(',')
		return row
	}),
}
const llmsIndexJson = JSON.stringify(indexPayload) + '\n'
emitAsset('llms-index.json', llmsIndexJson)
const indexBytes = Buffer.byteLength(llmsIndexJson, 'utf8')
if (indexBytes > 30 * 1024) {
	console.error(`ERROR: llms-index.json exceeded 30 KB (${indexBytes} B > 30720 B)`)
	process.exit(1)
}

// 2. uni_modules/ms-ui/llms.txt
const byCat = new Map()
for (const c of all) {
	if (!byCat.has(c.category)) byCat.set(c.category, [])
	byCat.get(c.category).push(c)
}
const llmsTxtLines = [
	`# ms-ui v${PKG_VERSION}`,
	'',
	`> uni-app x Vapor mode UI component library (${all.length} components across ${modules.length} packages, HBuilderX >= 5.38, standard TypeScript, pure CSS variable tokens, zero sensitive-permission pollution).`,
	'',
	'## Quickstart',
	'',
	'1. Import styles in `App.uvue`: `@import "./uni_modules/ms-ui/styles/index.scss";`',
	'2. Call `setupMsUI()` once in `onLaunch` or `main.ts`. Match `app.defaultAppTheme` to `themeMode` (default `auto`).',
	'3. `<ms-page>` enables `autoTheme` by default. For a custom root use `:class="msThemeClass(\'page\')"`. Call `syncMsNavBar()` in `onPageShow`.',
	'   Use `#overlay` for an optional `<ms-feedback-host />`. For v1.1.5+ diagnostics see [LLM.md](./LLM.md).',
	'4. Run doctor in downstream app: `node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs .`',
	'',
	'## Machine-Readable Docs',
	'',
	'- [AI Skill Guide](./SKILL.md): Consumer setup, Vapor redlines, privacy consent, and migration checklist',
	'- [Compact JSON Index](./llms-index.json): <= 30 KB for ' + all.length + ' components. Partial props/events (p/e), all exposed method names (x).',
	'- [Full API Reference](./llms-full.txt): Complete props, events, slots, and exposed methods',
	'- [Component Registry](./registry.json): Files, exposed methods and template dependencies (including owners of imported subcomponents). optionalDependencies is a subset of registryDependencies.',
	'- [TypeScript Declarations](./types/components.d.ts): GlobalComponents props and defineExpose methods',
	'- [IDE Web-Types](./web-types.json): HBuilderX / JetBrains template completion',
	'',
	'## Components (' + all.length + ')',
	'',
]
for (const [cat, items] of byCat) {
	llmsTxtLines.push(`### ${cat} (${items.length})`)
	for (const c of items) {
		const modTag = c.module === 'ms-ui' ? '' : ` [${c.module}]`
		const desc = shortDesc(c.description, 44)
		llmsTxtLines.push(`- \`${c.name}\`${modTag}: ${desc}`)
	}
	llmsTxtLines.push('')
}
emitAsset('llms.txt', llmsTxtLines.join('\n'))

// 3. uni_modules/ms-ui/llms-full.txt
const fullLines = [
	`# ms-ui v${PKG_VERSION} — Full Component API Reference (${all.length} Components)`,
	'',
	'> Auto-generated from component AST via `node scripts/gen-ai-assets.mjs`. Do not edit manually.',
	'',
]
for (const c of all) {
	fullLines.push(`## ${c.name} (${c.pascal})`)
	fullLines.push(`- Package: \`${c.module}\` | Category: \`${c.category}\` | Path: \`${c.relPath}\``)
	if (c.description) fullLines.push(`- Description: ${c.description}`)
	if (c.props.length > 0) {
		fullLines.push('- Props:')
		for (const p of c.props) {
			const defStr = p.default != null ? ` = \`${p.default}\`` : ''
			const descStr = p.desc ? ` — ${p.desc}` : ''
			fullLines.push(`  - \`${p.name}${p.optional ? '?' : ''}: ${p.type}\`${defStr}${descStr}`)
		}
	}
	if (c.events.length > 0) fullLines.push(`- Events: ${c.events.map((e) => `\`@${e}\``).join(', ')}`)
	if (c.slots.length > 0) fullLines.push(`- Slots: ${c.slots.map((s) => `\`#${s}\``).join(', ')}`)
	if (c.expose.length > 0) fullLines.push(`- Expose: ${c.expose.map((x) => `\`${x}()\``).join(', ')}`)
	fullLines.push('')
}
emitAsset('llms-full.txt', fullLines.join('\n'))

// 4. uni_modules/ms-ui/registry.json
const registry = {
	$schema: 'https://ui.shadcn.com/schema/registry.json',
	name: 'ms-ui',
	version: PKG_VERSION,
	homepage: 'https://github.com/mugsun/mugsun-uniappx-ui',
	count: all.length,
	items: all.map((c) => ({
		name: c.name,
		type: 'registry:component',
		module: c.module,
		category: c.category,
		title: c.title,
		description: c.description,
		files: c.files,
		registryDependencies: c.registryDependencies,
		optionalDependencies: c.optionalDependencies,
		events: c.events,
		slots: c.slots,
		expose: c.expose,
	})),
}
emitAsset('registry.json', JSON.stringify(registry, null, 2) + '\n')

// 5. uni_modules/ms-ui/types/components.d.ts
function toEventPropKey(ev) {
	if (ev.includes(':')) {
		const idx = ev.indexOf(':')
		const head = ev.slice(0, idx)
		const tail = ev.slice(idx + 1)
		const h = head.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
		return `'on${h.charAt(0).toUpperCase()}${h.slice(1)}:${tail}'`
	}
	const camel = ev.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
	return `on${camel.charAt(0).toUpperCase()}${camel.slice(1)}`
}

function toKebabCase(name) {
	return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

const dtsLines = [
	'/**',
	' * ms-ui 全局组件类型声明（由 scripts/gen-ai-assets.mjs 从 AST 自动生成，严禁手改）。',
	` * 覆盖全部 ${all.length} 个组件（ms-ui 及可选 ms-* 套件），含完整 props、emits、slots 与 defineExpose 实例方法。`,
	' */',
	"import type { DefineComponent } from 'vue'",
	...exposeTypes.declarations(),
	'',
	"declare module 'vue' {",
	'  export interface GlobalComponents {',
]
for (const c of all) {
	const propMembers = c.props.map((p) => `${p.name}?: ${p.type}`)
	const eventMembers = c.events.map((ev) => `${toEventPropKey(ev)}?: (...args: any[]) => any`)
	const allProps = [...propMembers, ...eventMembers].join('; ')
	const propsObj = allProps ? `{ ${allProps} }` : '{}'
	const instMembers = [...c.signatures]
	if (c.slots.length > 0) {
		const slotMap = c.slots.map((s) => `'${s}'?: (props?: any) => any`).join('; ')
		instMembers.push(`$slots?: { ${slotMap} }`)
	}
	if (instMembers.length > 0) {
		dtsLines.push(`    ${c.pascal}: DefineComponent<${propsObj}, { ${instMembers.join('; ')} }>`)
	} else {
		dtsLines.push(`    ${c.pascal}: DefineComponent<${propsObj}>`)
	}
}
dtsLines.push('  }', '}', '')
emitAsset('types/components.d.ts', dtsLines.join('\n'))

// 6. uni_modules/ms-ui/web-types.json
const webTypes = {
	$schema: 'https://raw.githubusercontent.com/JetBrains/web-types/master/schema/web-types.json',
	framework: 'vue',
	name: 'ms-ui',
	version: PKG_VERSION,
	'js-types-syntax': 'typescript',
	'description-markup': 'markdown',
	contributions: {
		html: {
			elements: all.map((c) => {
				const extTag = c.module !== 'ms-ui' ? `[扩展包 ${c.module}，需单独安装] ` : ''
				const attrs = []
				const seenAttr = new Set()
				for (const p of c.props) {
					const kebab = toKebabCase(p.name)
					if (!seenAttr.has(kebab)) {
						seenAttr.add(kebab)
						attrs.push({
							name: kebab,
							description: p.desc || '',
							value: { kind: 'expression', type: p.type },
						})
					}
					if (p.name !== kebab && !seenAttr.has(p.name)) {
						seenAttr.add(p.name)
						attrs.push({
							name: p.name,
							description: p.desc || '',
							value: { kind: 'expression', type: p.type },
						})
					}
				}
				return {
					name: c.name,
					description: `${extTag}${c.description}`,
					source: { module: c.module, symbol: c.pascal },
					attributes: attrs,
					js: {
						events: c.events.map((ev) => ({
							name: ev,
							description: `事件 @${ev}`,
						})),
					},
					slots: c.slots.map((sl) => ({
						name: sl,
						description: sl === 'default' ? '默认插槽' : `具名插槽 #${sl}`,
					})),
				}
			}),
		},
	},
}
emitAsset('web-types.json', JSON.stringify(webTypes, null, 2) + '\n')

if (!process.exitCode) console.log(
	`GEN_AI_ASSETS_PASS: ${all.length} components -> llms-index.json (${indexBytes} B), llms.txt, llms-full.txt, registry.json, components.d.ts, web-types.json`,
)
