#!/usr/bin/env node
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./sync-ms-ui-skill.mjs', import.meta.url))
const addons = ['blur', 'camera', 'chart', 'editor', 'graph', 'kits', 'markdown', 'svg', 'webview']
const skill = 'SKILL.md'
const packages = 'references/packages-and-tokens.md'
const redlines = 'references/vapor-android16-redlines.md'
const files = [skill, packages, redlines]
const template = [
	'---', 'name: ms-ui', 'metadata:', '  version: "2.0.0"',
	'  ms_ui_version: "0.0.1"', '  addon_version: "0.0.2"', '---',
	'[a](' + packages + ')', '[b](' + redlines + ')', '',
].join('\n')
const inventory = '核心 ms-ui 0.0.1 提供 137 个组件。九个 0.0.2 扩展提供 14 个组件，合计 151 个。v1\n'

function write(file, value) {
	fs.mkdirSync(path.dirname(file), { recursive: true })
	fs.writeFileSync(file, value)
}
const read = file => fs.readFileSync(file, 'utf8')
const manifest = version => JSON.stringify({ version })
let passed = 0
function test(label, run) {
	const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-ui-sync-'))
	const tmp = path.join(sandbox, 'work')
	try {
		const root = path.join(tmp, 'ui')
		const source = file => path.join(root, 'skills/ms-ui', file)
		const target = file => path.join(root, 'uni_modules/ms-ui', file)
		const pkg = name => path.join(root, 'uni_modules/ms-' + name, 'package.json')
		const extra = file => path.join(tmp, 'extra', 'skills/mugsun-ui', file)
		const external = ['--mugsun-skills', path.join(tmp, 'extra')]
		write(source(skill), template)
		write(source(packages), inventory)
		write(source(redlines), 'v1\n')
		write(pkg('ui'), manifest('0.0.1'))
		for (const name of addons) write(pkg(name), manifest('0.0.2'))
		function cliAt(dir, status, ...args) {
			const r = spawnSync(process.execPath, [script, '--root', dir, ...args], { cwd: tmp, encoding: 'utf8' })
			assert.ifError(r.error)
			assert.equal(r.status, status, r.stdout + r.stderr)
			return r.stdout + r.stderr
		}
		const cli = (status, ...args) => cliAt(root, status, ...args)
		run({ cli, cliAt, source, target, pkg, extra, external, tmp })
		console.log('PASS ' + label)
		passed++
	} finally {
		fs.rmSync(sandbox, { recursive: true, force: true })
	}
}

test('raw temporary roots and aliases above existing and missing roots', ({ cli, cliAt, tmp, external }) => {
	cli(0, '--apply', ...external)
	cli(0, '--check', ...external)

	// Exercise the macOS /var or /tmp layout even when the system temp path has no links.
	const alias = path.join(path.dirname(tmp), 'alias')
	fs.symlinkSync(tmp, alias, 'dir')
	const root = path.join(alias, 'ui')
	const nested = path.join(alias, 'new', 'extra')
	const args = ['--mugsun-skills', nested]
	assert.match(cliAt(root, 1, '--check', ...args), /changed=3/)
	assert.equal(fs.existsSync(path.join(tmp, 'new')), false)
	cliAt(root, 0, '--apply', ...args)
	cliAt(root, 0, '--check', ...args)
	assert.match(read(path.join(tmp, 'new/extra/skills/mugsun-ui', skill)), /name: mugsun-ui/)
})

test('check is read-only, apply is idempotent', ({ cli, target, source }) => {
	assert.match(cli(1, '--check'), /changed=3/)
	assert.equal(fs.existsSync(target('references')), false)
	assert.match(cli(0, '--apply'), /changed=3/)
	for (const file of files) assert.equal(read(target(file)), read(source(file)))
	assert.match(cli(0, '--check'), /changed=0/)
	assert.match(cli(0, '--apply'), /changed=0/)
})

test('target drift and LF normalization', ({ cli, source, target }) => {
	cli(0, '--apply')
	for (const file of files) {
		write(target(file), 'v2')
		assert.match(cli(1, '--check'), /DRIFT /)
		assert.equal(read(target(file)), 'v2')
		cli(0, '--apply')
		assert.equal(read(target(file)), read(source(file)))
	}
	write(source(skill), template.replaceAll('\n', '\r\n'))
	write(target(redlines), 'v1\r\n')
	assert.match(cli(1, '--check'), /changed=2/)
	cli(0, '--apply')
	assert.equal(read(source(skill)), template)
	assert.equal(read(target(redlines)), 'v1\n')
})

test('accept 80 lines and reject 81 with or without a final LF', ({ cli, source, target }) => {
	const lines = template.trimEnd().split('\n')
	const limit = template + 'v1\n'.repeat(80 - lines.length)
	for (const [valid, invalid] of [[limit, limit + '\n'], [limit.slice(0, -1), limit + 'v2']]) {
		write(source(skill), valid)
		cli(0, '--apply')
		cli(0, '--check')
		assert.equal(read(target(skill)), valid)
		write(source(skill), invalid)
		for (const mode of ['--check', '--apply']) {
			assert.match(cli(1, mode), /80-line \/ 6000-byte budget.*81 lines/)
			assert.equal(read(target(skill)), valid)
		}
	}
})

function skillBytes(size) {
	const padding = size - Buffer.byteLength(template)
	const text = template + '字'.repeat(Math.floor(padding / 3)) + 'v'.repeat(padding % 3)
	assert.equal(Buffer.byteLength(text), size)
	return text
}

test('measure normalized UTF-8 bytes at 6000 and 6001', ({ cli, source, target }) => {
	const valid = skillBytes(6000)
	write(source(skill), valid.replaceAll('\n', '\r\n'))
	cli(0, '--apply')
	cli(0, '--check')
	assert.equal(read(target(skill)), valid)
	write(source(skill), skillBytes(6001))
	for (const mode of ['--check', '--apply']) {
		assert.match(cli(1, mode), /ms-ui.*80-line \/ 6000-byte budget.*6001 UTF-8 bytes/)
		assert.equal(read(target(skill)), valid)
	}
})

test('measure the four extra bytes of mugsun-ui before writing any file', ({ cli, source, target, extra, external }) => {
	write(source(skill), skillBytes(5996))
	cli(0, '--apply', ...external)
	cli(0, '--check', ...external)
	assert.equal(fs.statSync(extra(skill)).size, 6000)

	// Queue changes to the canonical source, module and optional target.
	write(source(skill), skillBytes(5997).replaceAll('\n', '\r\n'))
	write(source(redlines), 'v2\n')
	const snapshot = () => [source, target, extra].flatMap(dir => files.map(file => read(dir(file))))
	const before = snapshot()
	for (const mode of ['--check', '--apply']) {
		assert.match(cli(1, mode, ...external), /mugsun-ui.*80-line \/ 6000-byte budget.*6001 UTF-8 bytes/)
		assert.deepEqual(snapshot(), before)
	}
})

test('budget includes rendered package versions before creating targets', ({ cli, source, pkg, target }) => {
	const valid = skillBytes(6000)
	write(source(skill), valid)
	write(pkg('ui'), manifest('10.0.1'))
	assert.match(cli(1, '--apply'), /ms-ui.*6001 UTF-8 bytes/)
	assert.equal(read(source(skill)), valid)
	assert.equal(fs.existsSync(target(skill)), false)
	assert.equal(fs.existsSync(target('references')), false)
})

test('stamp both versions from manifests, preserving surrounding text', ({ cli, pkg, source, target }) => {
	write(pkg('ui'), manifest('1.0.0-a.1+b'))
	for (const name of addons) write(pkg(name), manifest('0.1.0'))
	assert.match(cli(1, '--check'), /DRIFT skills/)
	assert.equal(read(source(skill)), template)
	cli(0, '--apply')
	for (const dir of [source, target]) {
		assert.equal(read(dir(skill)), template.replace('0.0.1', '1.0.0-a.1+b').replace('0.0.2', '0.1.0'))
		assert.equal(read(dir(packages)), inventory.replace('0.0.1', '1.0.0-a.1+b').replace('0.0.2', '0.1.0'))
	}
	cli(0, '--check')
})

test('reject mixed addon versions and invalid SemVer', ({ cli, pkg, target }) => {
	write(pkg('webview'), manifest('0.0.3'))
	assert.match(cli(1, '--apply'), /Mixed addon/)
	write(pkg('webview'), manifest('0.0.2'))
	for (const value of ['01.0.0', '0.0.1-01', '0.0.1+a..b', '0.0.1-a_b', 1]) {
		write(pkg('ui'), manifest(value))
		assert.match(cli(1, '--apply'), /Invalid SemVer/)
	}
	assert.equal(fs.existsSync(target(skill)), false)
})

test('validate canonical frontmatter, links and unique inventory', ({ cli, source }) => {
	for (const bad of [
		template.replace('name: ms-ui', 'name: v1'),
		template.replace('metadata:', 'name: ms-ui\nmetadata:'),
		template.replace('addon_version', 'ms_ui_version'),
		template.replace('ms_ui_version', 'addon_version'),
		template.replace(redlines, 'v1'), template.replace(packages, 'v1'),
	]) {
		write(source(skill), bad)
		assert.match(cli(1, '--apply'), /frontmatter|reference link/)
	}
	write(source(skill), template)
	for (const value of ['v1', inventory.repeat(2), inventory.replace('151', '152')]) {
		write(source(packages), value)
		assert.match(cli(1, '--apply'), /inventory/i)
	}
})

test('reject unmanaged references in every location before writing', ({ cli, source, target, extra, external }) => {
	for (const dir of [source, target, extra]) {
		const file = dir('references/v1.md')
		write(file, 'v1')
		assert.match(cli(1, '--apply', ...external), /Unmanaged reference/)
		assert.equal(fs.existsSync(target(skill)), false)
		assert.equal(read(file), 'v1')
		fs.unlinkSync(file)
	}
})

test('reject dangling links, linked ancestors and package links', ({ cli, tmp, source, target, pkg, external }) => {
	const dest = path.join(tmp, 'v1')
	fs.mkdirSync(target('references'))
	fs.symlinkSync(dest, target(redlines), 'file')
	assert.match(cli(1, '--apply'), /Symbolic link/)
	assert.equal(fs.existsSync(dest), false)
	fs.unlinkSync(target(redlines))
	fs.symlinkSync(source(''), path.join(tmp, 'extra'), 'dir')
	assert.match(cli(1, '--apply', ...external), /Symbolic link/)
	assert.equal(fs.existsSync(target(skill)), false)
	fs.renameSync(pkg('kits'), dest)
	fs.symlinkSync(dest, pkg('kits'), 'file')
	assert.match(cli(1, '--check'), /Symbolic link/)
})

test('reject linked roots and non-directory checkout leaves', ({ cli, cliAt, tmp, external, target }) => {
	const alias = path.join(tmp, 'alias')
	fs.symlinkSync(path.join(tmp, 'ui'), alias, 'dir')
	assert.match(cliAt(alias, 1, '--apply'), /Symbolic link/)
	write(external[1], 'v1')
	assert.match(cli(1, '--apply', ...external), /Expected directory/)
	assert.equal(fs.existsSync(target(skill)), false)
})

test('reject forbidden resolved parents and links below the checkout', ({ cli, tmp, external, source, target }) => {
	const blocked = path.join(tmp, 'variants')
	const alias = path.join(tmp, 'alias')
	fs.mkdirSync(blocked)
	fs.symlinkSync(blocked, alias, 'dir')
	assert.match(cli(1, '--apply', '--mugsun-skills', path.join(alias, 'v1')), /Unsafe path/)
	assert.deepEqual(fs.readdirSync(blocked), [])

	fs.mkdirSync(external[1])
	fs.symlinkSync(source(''), path.join(external[1], 'skills'), 'dir')
	assert.match(cli(1, '--apply', ...external), /Symbolic link/)
	assert.equal(fs.existsSync(target(skill)), false)
})

test('reject managed hardlinks before changing either file', ({ cli, tmp, target }) => {
	const original = path.join(tmp, 'v1')
	write(original, 'v1')
	fs.linkSync(original, target(skill))
	assert.match(cli(1, '--apply'), /single regular file/)
	assert.equal(read(original), 'v1')
	assert.equal(read(target(skill)), 'v1')
})

test('reject invalid UTF-8 in the source', ({ cli, source, target }) => {
	const bytes = Buffer.from([0xc3, 0x28])
	write(source(redlines), bytes)
	assert.match(cli(1, '--apply'), /utf-8/i)
	assert.deepEqual(fs.readFileSync(source(redlines)), bytes)
	assert.equal(fs.existsSync(target(skill)), false)
})

test('reject a file in place of the target references directory', ({ cli, target }) => {
	write(target('references'), 'v1')
	assert.match(cli(1, '--apply'), /Expected directory/)
	assert.equal(read(target('references')), 'v1')
	assert.equal(fs.existsSync(target(skill)), false)
})

test('optional checkout is independent and uses mugsun-ui', ({ cli, source, target, extra, external }) => {
	cli(0, '--apply')
	assert.equal(fs.existsSync(extra(skill)), false)
	assert.match(cli(1, '--check', ...external), /changed=3/)
	assert.equal(fs.existsSync(extra(skill)), false)
	cli(0, '--apply', ...external)
	assert.equal(read(extra(skill)), template.replace('name: ms-ui', 'name: mugsun-ui'))
	assert.equal(read(target(skill)), template)
	for (const file of [packages, redlines]) assert.equal(read(extra(file)), read(source(file)))
	cli(0, '--check', ...external)
	write(extra(packages), 'v2')
	cli(1, '--check', ...external)
	cli(0, '--check')
})

test('strict options and unsafe roots', ({ cli, tmp }) => {
	for (const args of [[], ['--apply', '--check'], ['--check', '--check'], ['--root', tmp, '--apply'],
		['--apply', '--mugsun-skills'], ['--unknown', '--check']]) {
		assert.match(cli(1, ...args), /Use --apply/)
	}
	for (const part of ['..', 'v:1', 'variants', 'node_modules', 'unpackage', '.git', 'dist', '.venv-ci', 'DIST']) {
		assert.match(cli(1, '--apply', '--mugsun-skills', tmp + '/' + part + '/v1'), /Unsafe path/)
	}
})

function installComponents({ source, target, pkg }) {
	function component(name, i) {
		const tag = 'ms-v' + i
		return path.join(path.dirname(pkg(name)), 'components', tag, tag + '.uvue')
	}
	for (let i = 0; i < 137; i++) write(component('ui', i), 'v1')
	for (const name of addons) {
		for (let i = 0; i < (name === 'kits' ? 6 : 1); i++) write(component(name, i), 'v1')
	}
	write(target('components/ms-v0/helper.uvue'), 'v1')
	const table = ['| 包 | 数量 |', '|---|---:|', '| ms-ui | 137 |']
	for (const name of addons) table.push('| ms-' + name + ' | ' + (name === 'kits' ? 6 : 1) + ' |')
	write(source(packages), inventory + '\n' + table.join('\n') + '\n')
	return component
}

test('validate package table counts and require one row per package', fixture => {
	installComponents(fixture)
	const { cli, source, target } = fixture
	cli(0, '--apply')
	const text = read(source(packages))
	for (const [row, replacement] of [
		['| ms-kits | 6 |', '| ms-kits | 7 |'],
		['| ms-ui | 137 |', '| ms-ui | 136 |'],
		['| ms-svg | 1 |', ''],
		['| ms-svg | 1 |', '| ms-svg | 1 |\n| ms-v1 | 1 |'],
		['| ms-graph | 1 |', '| ms-graph | 1 |\n| ms-graph | 1 |'],
	]) {
		write(source(packages), text.replace(row, replacement))
		assert.match(cli(1, '--apply'), /package table/i)
		assert.equal(read(target(packages)), text)
	}
})

test('catch components moving between addons even when totals stay unchanged', fixture => {
	const component = installComponents(fixture)
	fixture.cli(0, '--apply')
	fs.unlinkSync(component('kits', 5))
	write(component('svg', 1), 'v1')
	assert.match(fixture.cli(1, '--check'), /Package table mismatch for ms-kits: expected 5, found 6/)
})

test('count component entry points, ignoring helpers', fixture => {
	const component = installComponents(fixture)
	const { cli } = fixture
	cli(0, '--apply')
	fs.unlinkSync(component('kits', 5))
	assert.match(cli(1, '--check'), /core=137 addons=13/)
	write(component('ui', 137), 'v1')
	assert.match(cli(1, '--apply'), /core=138 addons=13/)
})

console.log('SYNC_SKILL_PASS: ' + passed + ' tests, 0 failed')
