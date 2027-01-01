#!/usr/bin/env node
// Edit skills/ms-ui/, then run npm run sync:skill. The external checkout is opt-in.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const defaultRoot = fileURLToPath(new URL('../', import.meta.url))
const files = ['SKILL.md', 'references/packages-and-tokens.md', 'references/vapor-android16-redlines.md']
const addons = [
	'ms-blur', 'ms-camera', 'ms-chart', 'ms-editor', 'ms-graph',
	'ms-kits', 'ms-markdown', 'ms-svg', 'ms-webview',
]
const forbidden = new Set(['node_modules', 'unpackage', '.git', 'variants', 'dist', '.venv-ci'])
const usage = 'Use --apply or --check [--root <dir>] [--mugsun-skills <dir>]'

function fail(message) {
	throw new Error(message)
}

function options(args) {
	const opts = {}
	for (let i = 0; i < args.length; i++) {
		const flag = args[i]
		if (flag === '--check' || flag === '--apply') {
			if (opts.mode) fail(usage)
			opts.mode = flag
		} else if (flag === '--root' || flag === '--mugsun-skills') {
			const value = args[++i]
			if (opts[flag] || !value || value.startsWith('-')) fail(usage)
			opts[flag] = value
		} else fail(usage)
	}
	if (!opts.mode) fail(usage)
	return opts
}

function validateSegment(part) {
	if (!part || part === '.' || part === '..' || part.includes(':') || forbidden.has(part.toLowerCase())) {
		fail('Unsafe path segment: ' + part)
	}
}

// lstat also sees dangling links. Never follow a link at or below a managed root.
function inspect(file, directory) {
	const info = fs.lstatSync(file, { throwIfNoEntry: false })
	if (!info) return false
	if (info.isSymbolicLink()) fail('Symbolic link on managed path: ' + file)
	if (directory ? !info.isDirectory() : !info.isFile() || info.nlink !== 1) {
		fail('Expected ' + (directory ? 'directory' : 'single regular file') + ': ' + file)
	}
	return true
}

function validateRootSegments(input) {
	for (const part of input.slice(path.parse(input).root.length).split(/[\\/]/)) {
		if (part && part !== '.') validateSegment(part)
	}
}

function rootPath(input) {
	// Check traversal before normalization, including relative roots under a forbidden cwd.
	validateRootSegments(input)
	const absolute = path.resolve(input)
	validateRootSegments(absolute)

	// Only ancestors may be aliases (e.g. /tmp on macOS). Leave the root itself
	// and any missing directories for managed() to check without following links.
	let parent = path.dirname(absolute)
	while (!fs.lstatSync(parent, { throwIfNoEntry: false })) {
		const next = path.dirname(parent)
		if (next === parent) fail('Missing root ancestor: ' + parent)
		parent = next
	}
	const physical = fs.realpathSync(parent)
	validateRootSegments(physical)
	inspect(physical, true)
	return managed(physical, path.relative(parent, absolute), true)
}

function managed(base, relative, directory = false) {
	if (path.posix.isAbsolute(relative) || path.win32.isAbsolute(relative)) fail('Expected relative path')
	let current = base
	const parts = relative.split(/[\\/]/)
	for (const [index, part] of parts.entries()) {
		validateSegment(part)
		current = path.join(current, part)
		inspect(current, directory || index < parts.length - 1)
	}
	return current
}

function checkReferences(dir) {
	const refs = managed(dir, 'references', true)
	if (!inspect(refs, true)) return
	for (const name of fs.readdirSync(refs)) {
		if (!files.includes('references/' + name)) fail('Unmanaged reference: ' + name)
	}
}

// SemVer 2.0.0: numeric prerelease identifiers cannot have leading zeros.
const semver = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
function version(root, name) {
	const file = managed(root, 'uni_modules/' + name + '/package.json')
	const value = JSON.parse(fs.readFileSync(file, 'utf8')).version
	const match = typeof value === 'string' && semver.exec(value)
	if (!match || match[1]?.split('.').some(id => /^0\d+$/.test(id))) {
		fail('Invalid SemVer for ' + name)
	}
	return value
}

function componentCount(root, name) {
	const dir = managed(root, 'uni_modules/' + name + '/components', true)
	if (!inspect(dir, true)) return 0
	let count = 0
	// Same entry points as gen-ai-assets: components/ms-X/ms-X.uvue, excluding helpers.
	for (const tag of fs.readdirSync(dir)) {
		if (!/^ms-.+/.test(tag)) continue
		const file = managed(dir, tag + '/' + tag + '.uvue')
		if (inspect(file, false)) count++
	}
	return count
}

function checkPackageTable(text, counts) {
	const remaining = new Map(counts)
	const rows = text.matchAll(/^[ \t]*\|[ \t]*(ms-[\w-]+)[ \t]*\|([^|\n]*)\|/gm)
	for (const [, name, cell] of rows) {
		if (!remaining.has(name)) fail('Unexpected or duplicate package table row: ' + name)
		const count = remaining.get(name)
		if (cell.trim() !== String(count)) {
			fail('Package table mismatch for ' + name + ': expected ' + count + ', found ' + cell.trim())
		}
		remaining.delete(name)
	}
	if (remaining.size) fail('Missing package table rows: ' + [...remaining.keys()].join(', '))
}

function stampInventory(text, root, core, addon) {
	const pattern = /^核心 ms-ui \S+ 提供 (\d+) 个组件。九个 \S+ 扩展提供 (\d+) 个组件，合计 (\d+) 个。/gm
	const matches = [...text.matchAll(pattern)]
	if (matches.length !== 1 || text.match(/^核心 ms-ui /gm)?.length !== 1) {
		fail('Missing or duplicate inventory stamp')
	}
	const [, coreCount, addonCount, total] = matches[0]
	if (+coreCount + +addonCount !== +total) fail('Inventory total mismatch')
	if (inspect(managed(root, 'uni_modules/ms-ui/components', true), true)) {
		const counts = new Map(['ms-ui', ...addons].map(name => [name, componentCount(root, name)]))
		const actualCore = counts.get('ms-ui')
		const actualAddons = addons.reduce((sum, name) => sum + counts.get(name), 0)
		if (actualCore !== +coreCount || actualAddons !== +addonCount) {
			fail('Inventory mismatch: core=' + actualCore + ' addons=' + actualAddons)
		}
		checkPackageTable(text, counts)
	}
	return text.replace(pattern, () =>
		`核心 ms-ui ${core} 提供 ${coreCount} 个组件。九个 ${addon} 扩展提供 ${addonCount} 个组件，合计 ${total} 个。`)
}

function renderSkill(text, name, core, addon) {
	const match = /^---\n([\s\S]*?)\n---\n/.exec(text)
	if (!match) fail('Expected canonical frontmatter')
	const lines = match[1].split('\n')
	function field(key) {
		const pattern = new RegExp('^\\s*["\']?' + key + '["\']?\\s*:')
		const found = lines.filter(line => pattern.test(line))
		if (found.length !== 1) fail('Missing or duplicate frontmatter field: ' + key)
		return lines.indexOf(found[0])
	}
	const title = field('name')
	const metadata = field('metadata')
	if (lines[title] !== 'name: ms-ui' || lines[metadata] !== 'metadata:') fail('Expected canonical ms-ui frontmatter')
	lines[title] = 'name: ' + name
	for (const [key, value] of [['ms_ui_version', core], ['addon_version', addon]]) {
		const index = field(key)
		if (index <= metadata || lines.slice(metadata + 1, index).some(line => /^\S/.test(line)) ||
			!lines[index].startsWith('  ' + key + ': ') || !lines[index].split(': ')[1].trim()) {
			fail('Invalid metadata field: ' + key)
		}
		lines[index] = '  ' + key + ': "' + value + '"'
	}
	const body = text.slice(match[0].length)
	for (const ref of files.slice(1)) {
		if (!new RegExp('\\[[^\\]\\n]+\\]\\(' + ref.replaceAll('.', '\\.') + '\\)').test(body)) {
			fail('Missing reference link: ' + ref)
		}
	}
	const rendered = '---\n' + lines.join('\n') + '\n---\n' + body
	// Match splitlines() on normalized LF text. A final LF terminates the last line.
	const lineCount = rendered === '' ? 0 : (rendered.endsWith('\n') ? rendered.slice(0, -1) : rendered).split('\n').length
	const bytes = Buffer.byteLength(rendered, 'utf8')
	if (lineCount > 80 || bytes > 6000) {
		fail(name + ' SKILL.md exceeds the 80-line / 6000-byte budget: ' + lineCount + ' lines, ' + bytes + ' UTF-8 bytes')
	}
	return rendered
}

function main() {
	const opts = options(process.argv.slice(2))
	const apply = opts.mode === '--apply'
	const root = rootPath(opts['--root'] ?? defaultRoot)
	const core = version(root, 'ms-ui')
	const versions = new Set(addons.map(name => version(root, name)))
	if (versions.size !== 1) fail('Mixed addon versions')
	const [addon] = versions

	const source = managed(root, 'skills/ms-ui', true)
	const targets = [
		[source, 'ms-ui'],
		[managed(root, 'uni_modules/ms-ui', true), 'ms-ui'],
	]
	if (opts['--mugsun-skills']) {
		targets.push([managed(rootPath(opts['--mugsun-skills']), 'skills/mugsun-ui', true), 'mugsun-ui'])
	}
	for (const [dir] of targets) checkReferences(dir)
	const decoder = new TextDecoder('utf-8', { fatal: true })
	const [skill, packages, redlines] = files.map(file =>
		decoder.decode(fs.readFileSync(managed(source, file))).replace(/\r\n?/g, '\n'))
	const inventory = stampInventory(packages, root, core, addon)

	// Include the source so package bumps and CRLF drift are visible before publishing.
	const changes = new Map()
	for (const [dir, name] of targets) {
		const rendered = [renderSkill(skill, name, core, addon), inventory, redlines]
		for (const [index, relative] of files.entries()) {
			const file = managed(dir, relative)
			const bytes = Buffer.from(rendered[index])
			if (!inspect(file, false) || !fs.readFileSync(file).equals(bytes)) changes.set(file, bytes)
		}
	}
	for (const [file, bytes] of changes) {
		console.log((apply ? 'WRITE ' : 'DRIFT ') + path.relative(root, file))
		if (!apply) continue
		fs.mkdirSync(path.dirname(file), { recursive: true })
		fs.writeFileSync(file, bytes)
		if (!fs.readFileSync(file).equals(bytes)) fail('Write verification failed: ' + file)
	}
	console.log(opts.mode + ' ms-ui=' + core + ' addons=' + addon + ' files=' + targets.length * files.length + ' changed=' + changes.size)
	if (!apply && changes.size) process.exitCode = 1
}

try {
	main()
} catch (error) {
	console.error('SYNC ERROR ' + error.message)
	process.exitCode = 1
}
