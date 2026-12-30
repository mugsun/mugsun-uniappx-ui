#!/usr/bin/env node
/**
 * ms-ui 一键全量质量门禁（串联全部 12 项静态、架构、状态机与录屏门禁自测，任意一项失败即非零退出）：
 * 用法：node scripts/verify-all.mjs [--base <sha|ref>] [--ci]
 */
import { execFileSync, spawnSync } from 'node:child_process'

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
const args = process.argv.slice(2)
const isCi = args.includes('--ci')
const baseIdx = args.indexOf('--base')
const ROOT = process.cwd()

function gitVerify(rev) {
	try {
		return execFileSync('git', ['rev-parse', '-q', '--verify', `${rev}^{commit}`], {
			cwd: ROOT,
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore'],
		}).trim()
	} catch {
		return ''
	}
}

function resolveDefaultBase() {
	if (baseIdx >= 0 && args[baseIdx + 1]) return args[baseIdx + 1]
	const head = gitVerify('HEAD')
	const originMain = gitVerify('origin/main')
	if (originMain && originMain !== head) return originMain
	const prev = gitVerify('HEAD~1')
	if (prev) return prev
	return EMPTY_TREE
}

const changelogBase = resolveDefaultBase()

const gates = [
	{
		name: '1. systemic-audit (AST 51-check)',
		cmd: 'node',
		args: ['scripts/systemic-audit.mjs'],
	},
	{
		name: '1b. test-systemic-audit (Base-Fail self-test)',
		cmd: 'node',
		args: ['scripts/test-systemic-audit.mjs'],
	},
	{
		name: '2. theme-check',
		cmd: 'node',
		args: ['.hbuilderx/uni-agent/skills/ui-style-review/scripts/theme-check.mjs'],
	},
	{
		name: '3. truncate-check',
		cmd: 'node',
		args: ['.hbuilderx/uni-agent/skills/ui-style-review/scripts/truncate-check.mjs'],
	},
	{
		name: '4. lifecycle-audit --strict',
		cmd: 'node',
		args: ['.hbuilderx/uni-agent/skills/performance-optimization/scripts/lifecycle-audit.mjs', '--strict'],
	},
	{
		name: '5. demo-audit',
		cmd: 'node',
		args: ['.hbuilderx/uni-agent/skills/demo-quality/scripts/demo-audit.mjs'],
	},
	{
		name: '5b. undefined-classes (Vapor style skill)',
		cmd: 'node',
		args: ['.hbuilderx/uni-agent/skills/ui-style-review/scripts/undefined-classes.mjs'],
	},
	{
		name: '5c. ref-in-for (Vapor component skill)',
		cmd: 'node',
		args: ['.hbuilderx/uni-agent/skills/ui-component-review/scripts/ref-in-for.mjs'],
	},
	{
		name: '6. peer-copy-check',
		cmd: 'node',
		args: ['.hbuilderx/uni-agent/skills/peer-reference/scripts/peer-copy-check.mjs'],
		allowSkipInCiOnCode2: true,
	},
	{
		name: '7. check-changelog',
		cmd: 'python3',
		args: ['scripts/check-changelog.py', changelogBase],
	},
	{
		name: '8. test-four-platform-video-qa (4-platform video gate self-test)',
		cmd: 'node',
		args: ['scripts/test-four-platform-video-qa.mjs'],
	},
	{
		name: '9. state-machine-properties (state-machine & hidden-assumption proofs)',
		cmd: 'node',
		args: ['tests/contracts/state-machine-properties.mjs'],
	},
	{
		name: '9b. android-audit-regressions (Android 16 real-device 53-contract suite)',
		cmd: 'node',
		args: ['tests/contracts/android-audit-regressions.mjs'],
	},
	{
		name: '10. tsc-contracts (TypeScript strict public API contracts)',
		cmd: process.platform === 'win32' ? 'node_modules/.bin/tsc.cmd' : 'node_modules/.bin/tsc',
		args: ['--noEmit', '-p', 'tsconfig.contracts.json'],
	},
]

let failed = 0
let skipped = 0
for (const g of gates) {
	const t0 = Date.now()
	const r = spawnSync(g.cmd, g.args, { cwd: ROOT, encoding: 'utf8' })
	const ms = Date.now() - t0
	const ok = r.status === 0
	const summaryLine = (r.stdout || '')
		.split('\n')
		.map((l) => l.trim())
		.filter((l) => l.length > 0)
		.slice(-1)[0] || ''
	if (ok) {
		console.log(`PASS [${ms}ms] ${g.name}${summaryLine ? ' — ' + summaryLine.slice(0, 96) : ''}`)
	} else if (isCi && g.allowSkipInCiOnCode2 && r.status === 2) {
		skipped++
		console.log(`SKIP [${ms}ms] ${g.name} — CI 无本机对标目录（MS_PEER_DIR 未配置）`)
	} else {
		failed++
		console.error(`FAIL [${ms}ms] ${g.name} (exit ${r.status})`)
		if (r.stdout) console.error(r.stdout.trim().slice(0, 1200))
		if (r.stderr) console.error(r.stderr.trim().slice(0, 1200))
	}
}

if (failed > 0) {
	console.error(`\nVERIFY_ALL_FAILED: ${failed}/${gates.length} gates failed`)
	process.exit(1)
}
const ran = gates.length - skipped
console.log(`\nVERIFY_ALL_PASS: ${ran}/${gates.length} gates passed${skipped > 0 ? ` (${skipped} skipped in CI)` : ''}`)
