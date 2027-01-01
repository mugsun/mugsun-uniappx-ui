#!/usr/bin/env node
/**
 * ms-ui 一键全量质量门禁（串联全部静态、架构、状态机与录屏门禁自测，任意一项失败即非零退出）：
 * 用法：node scripts/verify-all.mjs [--base <sha|ref>] [--ci] [--release]
 */
import { execFileSync } from 'node:child_process'
import { resolveTsc, runGate } from './lib/verify-gate.mjs'

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
const args = process.argv.slice(2)
const isCi = args.includes('--ci')
const baseIdx = args.indexOf('--base')
const explicitBase = baseIdx >= 0 && args[baseIdx + 1] && !args[baseIdx + 1].startsWith('-') ? args[baseIdx + 1] : null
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
	if (explicitBase) return explicitBase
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
		name: '1. systemic-audit',
		cmd: 'node',
		args: ['scripts/systemic-audit.mjs'],
	},
	{
		name: '1b. test-systemic-audit (positive & negative self-test)',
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
		name: '7b. module-release-parity',
		cmd: 'node',
		args: ['scripts/check-module-release-parity.mjs',
			...(explicitBase ? ['--base', explicitBase] : []),
			...(args.includes('--release') ? ['--release'] : [])],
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
		name: '9b. android-audit-regressions',
		cmd: 'node',
		args: ['tests/contracts/android-audit-regressions.mjs'],
	},
	{
		name: '9c. crawl-tooling (offline Android/iOS/Web)',
		cmd: 'node',
		args: ['tests/contracts/crawl-tooling.mjs'],
	},
	{
		name: '10. tsc-contracts (TypeScript strict public API contracts)',
		...resolveTsc(ROOT),
	},
	{
		name: '11. sync-ms-ui-skill --check',
		cmd: 'node',
		args: ['scripts/sync-ms-ui-skill.mjs', '--check'],
	},
	{
		name: '12. test-sync-ms-ui-skill',
		cmd: 'node',
		args: ['scripts/test-sync-ms-ui-skill.mjs'],
	},
]

console.log(`VERIFY_ALL: ${gates.length} gates`)
let failed = 0
let skipped = 0
for (const g of gates) {
	const t0 = Date.now()
	const r = runGate(g, ROOT, isCi)
	const ms = Date.now() - t0
	const summaryLine = (r.stdout || '')
		.split('\n')
		.map((l) => l.trim())
		.filter((l) => l.length > 0)
		.slice(-1)[0] || ''
	if (!r.failure && !r.skipped) {
		console.log(`PASS [${ms}ms] ${g.name}${summaryLine ? ' — ' + summaryLine.slice(0, 96) : ''}`)
	} else if (r.skipped) {
		skipped++
		console.log(`SKIP [${ms}ms] ${g.name} — CI 无本机对标目录（MS_PEER_DIR 未配置）`)
	} else {
		failed++
		console.error(`FAIL [${ms}ms] ${r.failure}`)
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
