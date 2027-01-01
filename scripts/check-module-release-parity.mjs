#!/usr/bin/env node
// Check each package against its own last published version, including untracked sources.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { extensionCoreImports, installedModules } from '../uni_modules/ms-ui/scripts/ms-ui-imports.mjs'

const args = process.argv.slice(2)
const release = args.includes('--release')
const root = path.resolve('uni_modules')
const packages = installedModules(root)
let errors = 0
let warnings = 0

function issue(message, fatal = true) {
	if (fatal || release) {
		errors++
		console.error('ERROR ' + message)
	} else {
		warnings++
		console.log('WARN ' + message)
	}
}

function git(...argv) {
	const result = spawnSync('git', argv, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
	return result.status === 0 ? result.stdout : null
}

function commit(ref) {
	return ref && git('rev-parse', '--verify', '--quiet', '--end-of-options', ref + '^{commit}')?.trim()
}

const baseIndex = args.indexOf('--base')
const base = baseIndex < 0 ? null : args[baseIndex + 1]
if (baseIndex >= 0 && (!base || base.startsWith('-'))) {
	console.error('Usage: node scripts/check-module-release-parity.mjs [--base <ref>] [--release]')
	process.exit(2)
}
const fallback = commit(base)

// SemVer 2.0.0: only build identifiers and non-numeric prerelease identifiers may start with 00.
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
const validVersion = value => typeof value === 'string' && semver.test(value)

// Compare decimal strings without rounding large integers. Build metadata has no precedence.
function compareVersions(a, b) {
	const [, majorA, minorA, patchA, preA] = semver.exec(a)
	const [, majorB, minorB, patchB, preB] = semver.exec(b)
	const left = [majorA, minorA, patchA, ...(preA?.split('.') ?? [])]
	const right = [majorB, minorB, patchB, ...(preB?.split('.') ?? [])]
	for (let i = 0; i < Math.min(left.length, right.length); i++) {
		const x = left[i], y = right[i]
		if (x === y) continue
		const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y)
		if (nx !== ny) return nx ? -1 : 1
		if (nx && x.length !== y.length) return x.length - y.length
		return x < y ? -1 : 1
	}
	if (!preA) return preB ? 1 : 0
	if (!preB) return -1
	return left.length - right.length
}

if (release && git('rev-parse', '--is-shallow-repository')?.trim() !== 'false') {
	issue('release parity requires complete history (shallow or unknown repository), fetch all history and tags')
}
const merged = git('for-each-ref', '--merged=HEAD',
	'--format=%(refname:strip=2) %(if)%(*objectname)%(then)%(*objectname)%(else)%(objectname)%(end)', 'refs/tags/v*')
if (merged == null) issue('cannot list published ancestor tags', false)
const candidates = (merged ?? '').trim().split('\n')
	.map(line => {
		const [label, sha] = line.split(' ')
		return { label, sha, version: label.slice(1) }
	})
	.filter(tag => validVersion(tag.version))
	.sort((a, b) => compareVersions(b.version, a.version))
if (fallback) candidates.push({ label: '--base ' + base, sha: fallback })

function baseline(name) {
	// A repository tag publishes only the packages bearing that exact version at the tag.
	for (const { label, sha, version } of candidates) {
		let pkg
		try { pkg = JSON.parse(git('show', sha + ':uni_modules/' + name + '/package.json')) } catch { continue }
		if (pkg?.id !== name || !validVersion(pkg.version)) continue
		if (version !== undefined && pkg.version !== version) continue
		return { sha, label, version: pkg.version }
	}
	return null
}

function runtimeFile(file) {
	if (!file || /\/(?:docs|scripts|tests|examples|node_modules|dist|unpackage)\//.test(file)) return false
	if (/\/(?:package|llms-index|registry|web-types)\.json$|\.d\.ts$|\.md$/i.test(file)) return false
	return /\.(?:[cm]?[jt]sx?|uts|u?vue|s?css|sass|less|json|wxs|wxss|wxml|swift|kt|java|ets)$/i.test(file) ||
		/\/(?:static|assets|utssdk|hybrid)\//.test(file)
}

function runtimeChanges(name, sha) {
	const dir = 'uni_modules/' + name
	const tracked = git('diff', '--name-only', '--no-renames', '-z', sha, '--', dir)
	const untracked = git('ls-files', '--others', '--exclude-standard', '-z', '--', dir)
	if (tracked == null || untracked == null) return null
	return [...new Set((tracked + untracked).split('\0').filter(runtimeFile))]
}

function checkModule(name) {
	const read = file => fs.readFileSync(path.join(root, name, file), 'utf8')
	const pkg = JSON.parse(read('package.json'))
	const version = pkg.version
	if (pkg.id !== name || !validVersion(version)) {
		issue(name + ' invalid package.json id or version')
		return
	}
	// Validate the first version heading, even when a later valid heading matches the package.
	const heading = read('changelog.md').match(/^#{1,3}[ \t]+(?=\[?v?\d)(\S+)/m)?.[1]
		?.replace(/^\[(.*)\]$/, '$1').replace(/^v/, '')
	if (!validVersion(heading) || heading !== version) issue(name + ' changelog.md ' + (heading ?? '(missing heading)') + ' != package.json ' + version)
	if (name === 'ms-kits') {
		const constant = read('index.ts').match(/^\s*export\s+const\s+MS_KITS_VERSION(?:\s*:\s*string)?\s*=\s*(['"])([^'"]+)\1/m)?.[2]
		if (!validVersion(constant) || constant !== version) issue(name + ' MS_KITS_VERSION ' + (constant ?? '(missing)') + ' != package.json ' + version)
	}
	const previous = baseline(name)
	if (!previous) return issue(name + ' unresolved baseline for v' + version + ', supply --base <ref> or fetch the release tag', false)
	const changed = runtimeChanges(name, previous.sha)
	if (!changed) return issue(name + ' cannot compare runtime files with ' + previous.label, false)
	const context = name + '@' + version + ' vs ' + previous.label + ' (' + previous.version + ')'
	if (changed.length && compareVersions(version, previous.version) <= 0) {
		issue(context + ' — ' + changed.length + ' runtime files changed without a version bump, e.g. ' + changed[0], false)
	} else {
		console.log('INFO ' + context + ' — ' + changed.length + ' runtime files changed')
	}
}

if (!packages.length) issue('no uni_modules/ms-* packages found')
for (const name of packages) {
	try {
		checkModule(name)
	} catch (err) {
		issue(name + ' cannot read metadata (' + (err.code ?? 'invalid JSON') + ')')
	}
}
const imports = extensionCoreImports(root)
for (const reference of imports.missing) issue('missing core import ' + reference)
for (const name of imports.inconsistent) issue(name + ' inconsistent ms-ui dependency metadata', false)
console.log('MODULE_RELEASE_PARITY: ' + packages.length + ' modules, ' + imports.count + ' core imports, ' +
	warnings + ' WARN, ' + errors + ' ERROR (' + (release ? 'release' : 'dev') + ')')
if (errors) process.exitCode = 1
