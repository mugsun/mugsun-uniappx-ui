#!/usr/bin/env node
/**
 * 全页面四端实录验收台账管理 CLI（彻底杜绝漏页、漏端、靠记忆打勾）：
 * 直接从 pages.json（主包 pages + 全部分包 subPackages）自动展开 100% 页面清单，
 * 为每一页 × 每一实测端生成预置 PENDING 格子，测完一页、通过校验、标记一页，并实时渲染人类可读的 LEDGER.md 勾选清单。
 *
 * 子命令：
 *   1. init   --out <dir> [--pages-json pages.json] [--platforms harmony,android,ios,mp-weixin] [--name <label>]
 *   2. mark   --ledger <LEDGER.json> --route <route> --platform <plat> --video <mp4> --filmstrip <png> \
 *             --report <json> --notes "<F01...>" --log-capture-status captured --actions 2 --runtime-errors 0 [--verdict APPROVE|PENDING|REJECT] [--defects "..."]
 *   3. next   --ledger <LEDGER.json> [--platform harmony] [--limit 10]
 *   4. render --ledger <LEDGER.json>
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
const cmd = argv[0] || ''

function getArg(flag, fallback = '') {
	const i = argv.indexOf(flag)
	return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback
}
function readCount(flag) {
	const raw = getArg(flag, null)
	if (raw === null || raw.startsWith('--')) return null
	if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
		console.error(`FAIL: [InvalidCount] ${flag} must be a nonnegative integer`)
		process.exit(2)
	}
	return Number(raw)
}
function getMultiArg(flag) {
	const out = []
	for (let i = 0; i < argv.length; i++) {
		if (argv[i] === flag && i + 1 < argv.length) {
			out.push(argv[i + 1])
			i++
		}
	}
	return out
}
function normalizeRoute(r) {
	return String(r || '')
		.trim()
		.replace(/^\/+/, '')
		.replace(/\?.*$/, '')
		.replace(/\.uvue$/, '')
}
function sha256File(p) {
	return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
}

export function canonicalPlatform(value) {
	const name = typeof value === 'string' ? value.trim().toLowerCase() : ''
	return name === 'app-harmony' ? 'harmony' : name
}

function uniquePlatforms(names) {
	return [...new Set(names.map(canonicalPlatform).filter(Boolean))]
}

export function parsePlatforms(args) {
	const index = args.indexOf('--platforms')
	const raw = index === -1 ? 'harmony,android,ios,mp-weixin' : (args[index + 1] ?? '').trim()
	if (raw.startsWith('--')) return []
	return uniquePlatforms(raw.split(','))
}

// Old ledgers may use the compiler's app-harmony spelling. Never pick a winner
// between two spellings for the same route, even if they occur in separate rows.
export function readLedger(file) {
	const ledger = JSON.parse(fs.readFileSync(file, 'utf8'))
	if (Array.isArray(ledger.requiredPlatforms)) ledger.requiredPlatforms = uniquePlatforms(ledger.requiredPlatforms)
	const names = new Map()
	for (const tc of Array.isArray(ledger.cases) ? ledger.cases : []) {
		const entries = Object.create(null)
		const route = normalizeRoute(tc.route)
		for (const [name, entry] of Object.entries(tc.platforms ?? {})) {
			const plat = canonicalPlatform(name)
			const cell = JSON.stringify([plat, route])
			if (names.has(cell) && names.get(cell) !== name) {
				console.error(`FAIL: [DuplicatePlatformAlias] ${route} contains both "${names.get(cell)}" and "${name}"`)
				process.exit(1)
			}
			names.set(cell, name)
			entries[plat] = entry
		}
		tc.platforms = entries
	}
	return ledger
}

export function readMotionReport(file) {
	const r = JSON.parse(fs.readFileSync(file, 'utf8'))
	if (r === null || typeof r !== 'object' || Array.isArray(r)) {
		throw new TypeError('Expected motion report object')
	}
	return r
}

export function extractPagesFromPagesJson(pagesJsonPath) {
	const raw = JSON.parse(fs.readFileSync(pagesJsonPath, 'utf8'))
	const result = []
	const seen = new Set()

	function pushEntry(routeRaw, title, group) {
		const route = normalizeRoute(routeRaw)
		if (!route || seen.has(route)) return
		seen.add(route)
		const isDialogHost = route.startsWith('uni_modules/') && route.includes('/pages/')
		const segs = route.split('/')
		const id = isDialogHost
			? segs[segs.length - 1]
			: group === 'main'
				? segs[segs.length - 1]
				: `${group}/${segs[segs.length - 1]}`
		result.push({
			id,
			route,
			title: title || segs[segs.length - 1],
			group,
			kind: isDialogHost ? 'dialog-host' : 'page',
		})
	}

	if (Array.isArray(raw.pages)) {
		for (const p of raw.pages) {
			pushEntry(p.path, p.style?.navigationBarTitleText || '', 'main')
		}
	}
	for (const packages of [raw.subPackages, raw.subpackages]) {
		if (!Array.isArray(packages)) continue
		for (const sp of packages) {
			const root = normalizeRoute(sp.root || '')
			const group = sp.name || root.replace(/\//g, '-') || 'sub'
			if (!Array.isArray(sp.pages)) continue
			for (const p of sp.pages) {
				const full = root ? `${root}/${normalizeRoute(p.path)}` : normalizeRoute(p.path)
				pushEntry(full, p.style?.navigationBarTitleText || '', group)
			}
		}
	}
	return result
}

function statusMark(entry, kind) {
	if (kind === 'dialog-host') return '`[dialog]`'
	if (!entry || entry.status === 'PENDING') return '`[ ]`'
	if (entry.status === 'PASS') return '`[x]`'
	if (entry.status === 'FAIL') return '`[!]`'
	if (entry.status === 'IN_REVIEW') return '`[~]`'
	return '`[ ]`'
}

function renderLedgerMarkdown(ledger) {
	const plats = ledger.requiredPlatforms || ['harmony', 'android', 'ios', 'mp-weixin']
	const cases = Array.isArray(ledger.cases) ? ledger.cases : []
	const navCases = cases.filter((c) => c.kind !== 'dialog-host')
	const dialogCases = cases.filter((c) => c.kind === 'dialog-host')

	const lines = []
	lines.push(`# ${ledger.name || 'ms-ui 全页面四端逐帧实录验收台账'}`)
	lines.push('')
	lines.push(`- **数据源**：\`${ledger.pagesJsonPath || 'pages.json'}\`（共 **${cases.length}** 页 = **${navCases.length}** 个可独立导航页 + **${dialogCases.length}** 个内置弹窗宿主页）`)
	lines.push(`- **必测实录平台**：${plats.map((p) => `\`${p}\``).join(' · ')}（共 **${navCases.length * plats.length}** 个独立验收格）`)
	lines.push(`- **最后更新**：${ledger.updatedAt || ledger.createdAt || new Date().toISOString()}`)
	lines.push('- **图例**：`[x]` 已实录+逐帧审查+独立 Critic APPROVE · `[~]` 待独立审查 · `[!]` 发现缺陷待修重录 · `[ ]` 未测（PENDING） · `[dialog]` 内部 `openDialogPage` 宿主页（随反馈页联测）')
	lines.push('')

	// Platform summary table
	lines.push('## 一、分平台验收进度总览')
	lines.push('')
	lines.push('| 平台 | 已通过 `[x]` | 待审 `[~]` | 待修 `[!]` | 未测 `[ ]` | 总计 | 完成率 |')
	lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |')
	for (const p of plats) {
		let pass = 0
		let review = 0
		let fail = 0
		let pending = 0
		for (const c of navCases) {
			const st = c.platforms?.[p]?.status || 'PENDING'
			if (st === 'PASS') pass++
			else if (st === 'IN_REVIEW') review++
			else if (st === 'FAIL') fail++
			else pending++
		}
		const pct = navCases.length > 0 ? ((pass / navCases.length) * 100).toFixed(1) : '0.0'
		lines.push(`| \`${p}\` | ${pass} | ${review} | ${fail} | ${pending} | ${navCases.length} | **${pct}%** |`)
	}
	lines.push('')

	// Group progress table
	const groups = new Map()
	for (const c of navCases) {
		const g = c.group || 'other'
		if (!groups.has(g)) groups.set(g, [])
		groups.get(g).push(c)
	}
	lines.push('## 二、分模块（分包）完成度')
	lines.push('')
	lines.push(`| 模块分组 | 页数 | ${plats.map((p) => `\`${p}\``).join(' | ')} |`)
	lines.push(`| --- | ---: | ${plats.map(() => '---:').join(' | ')} |`)
	for (const [g, list] of groups.entries()) {
		const cells = plats.map((p) => {
			const done = list.filter((c) => c.platforms?.[p]?.status === 'PASS').length
			return `${done}/${list.length}`
		})
		lines.push(`| \`${g}\` | ${list.length} | ${cells.join(' | ')} |`)
	}
	lines.push('')

	// Next unchecked queue per platform
	lines.push('## 三、各端下一批待测队列（前 8 页）')
	lines.push('')
	for (const p of plats) {
		const todo = navCases.filter((c) => c.platforms?.[p]?.status !== 'PASS').slice(0, 8)
		if (todo.length === 0) {
			lines.push(`- **\`${p}\`**：全部 ${navCases.length}/${navCases.length} 页已通过！`)
		} else {
			lines.push(`- **\`${p}\`**（剩余 ${navCases.filter((c) => c.platforms?.[p]?.status !== 'PASS').length} 页）：${todo.map((c) => `\`${c.route}\``).join('、')}`)
		}
	}
	lines.push('')

	// Full 154-page checklist table
	lines.push(`## 四、全量 ${cases.length} 页逐页打卡清单`)
	lines.push('')
	lines.push(`| # | 分组 | 页面标题 | 路由 | ${plats.map((p) => `\`${p}\``).join(' | ')} |`)
	lines.push(`| ---: | --- | --- | --- | ${plats.map(() => ':---:').join(' | ')} |`)
	for (let i = 0; i < cases.length; i++) {
		const c = cases[i]
		const marks = plats.map((p) => statusMark(c.platforms?.[p], c.kind))
		lines.push(`| ${i + 1} | \`${c.group}\` | ${c.title} | \`${c.route}\` | ${marks.join(' | ')} |`)
	}
	lines.push('')
	return lines.join('\n')
}

function writeLedgerFiles(ledgerPath, ledger) {
	ledger.updatedAt = new Date().toISOString()
	fs.mkdirSync(path.dirname(ledgerPath), { recursive: true })
	fs.writeFileSync(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`, 'utf8')
	const mdPath = path.join(path.dirname(ledgerPath), 'LEDGER.md')
	fs.writeFileSync(mdPath, renderLedgerMarkdown(ledger), 'utf8')
	return mdPath
}

function cmdInit() {
	const outDir = getArg('--out')
	const pagesJsonPath = getArg('--pages-json', 'pages.json')
	const name = getArg('--name', 'ms-ui V16 全页面四端逐帧实录验收台账')
	const platforms = parsePlatforms(argv)

	if (platforms.length === 0) {
		console.error('FAIL: [InvalidPlatforms] --platforms requires at least one name')
		process.exit(2)
	}
	if (!outDir) {
		console.error('Usage: node scripts/qa-ledger.mjs init --out <dir> [--pages-json pages.json] [--platforms harmony,android,ios,mp-weixin]')
		process.exit(2)
	}
	if (!fs.existsSync(pagesJsonPath)) {
		console.error(`FAIL: pages.json not found: ${pagesJsonPath}`)
		process.exit(1)
	}

	const pages = extractPagesFromPagesJson(pagesJsonPath)
	const now = new Date().toISOString()
	const cases = pages.map((p) => {
		const platObj = Object.create(null)
		if (p.kind !== 'dialog-host') {
			for (const plat of platforms) {
				platObj[plat] = { status: 'PENDING' }
			}
		}
		return {
			id: p.id,
			route: p.route,
			title: p.title,
			group: p.group,
			kind: p.kind,
			...(p.kind === 'dialog-host'
				? { note: '内部 uni.openDialogPage 宿主页，随 feedback/toast、modal、action-sheet 等页面联测验证' }
				: {}),
			platforms: platObj,
		}
	})

	const navCount = cases.filter((c) => c.kind !== 'dialog-host').length
	const dialogCount = cases.length - navCount
	const ledger = {
		version: 2,
		name,
		createdAt: now,
		updatedAt: now,
		pagesJsonPath: path.resolve(pagesJsonPath),
		requiredPlatforms: platforms,
		totalPages: cases.length,
		navigablePages: navCount,
		dialogHostPages: dialogCount,
		cases,
	}

	const ledgerPath = path.join(path.resolve(outDir), 'LEDGER.json')
	const mdPath = writeLedgerFiles(ledgerPath, ledger)
	console.log(`QA_LEDGER_INITIALIZED: total=${cases.length} (navigable=${navCount}, dialogHost=${dialogCount}), platforms=${platforms.join(',')}, cells=${navCount * platforms.length}`)
	console.log(`  JSON: ${ledgerPath}`)
	console.log(`  MD:   ${mdPath}`)
}

function cmdMark() {
	const ledgerPath = getArg('--ledger')
	const route = normalizeRoute(getArg('--route'))
	const platform = canonicalPlatform(getArg('--platform'))
	const videoPath = getArg('--video')
	const filmstripPath = getArg('--filmstrip')
	const reportPath = getArg('--report')
	const notes = getMultiArg('--notes')
	const defects = getMultiArg('--defects')
	const actionsExecuted = readCount('--actions')
	const runtimeErrors = readCount('--runtime-errors')
	const logCaptureStatus = getArg('--log-capture-status', null)
	const criticVerdict = getArg('--verdict', 'PENDING').trim().toUpperCase()
	const forceStatus = getArg('--status', '').trim().toUpperCase()

	if (!ledgerPath || !route || !platform) {
		console.error('Usage: node scripts/qa-ledger.mjs mark --ledger <LEDGER.json> --route <route> --platform <plat> --log-capture-status captured --actions <n> --runtime-errors <n> --video <mp4> --filmstrip <png> --report <json> --notes "<F01...>" [--verdict APPROVE|PENDING|REJECT]')
		process.exit(2)
	}

	const ledger = readLedger(ledgerPath)
	const tc = (ledger.cases || []).find((c) => normalizeRoute(c.route) === route)
	if (!tc) {
		console.error(`FAIL: route "${route}" not found in ledger ${ledgerPath}`)
		process.exit(1)
	}
	if (tc.kind === 'dialog-host') {
		console.error(`FAIL: "${route}" is a dialog-host page; test it via feedback demos/scenes`)
		process.exit(1)
	}
	if (!ledger.requiredPlatforms.includes(platform)) {
		console.error(`FAIL: platform "${platform}" not in requiredPlatforms [${ledger.requiredPlatforms.join(', ')}]`)
		process.exit(1)
	}

	const isFailRecord = forceStatus === 'FAIL' || criticVerdict === 'REJECT' || runtimeErrors > 0
	const frameRefRe = /(?:F\d{1,3}\b|\b\d+(?:\.\d+)?s\b|第\s*\d+\s*帧)/i

	// Hard pre-check before allowing PASS or IN_REVIEW
	if (!isFailRecord) {
		if (logCaptureStatus !== 'captured' || actionsExecuted === null || actionsExecuted < 1 || runtimeErrors === null) {
			console.error('FAIL: [MissingRuntimeEvidence] require --log-capture-status captured, --actions >= 1 and explicit --runtime-errors')
			process.exit(1)
		}
		if (!videoPath || !fs.existsSync(videoPath)) {
			console.error(`FAIL: [MissingOrEmptyFile] video not found: ${videoPath}`)
			process.exit(1)
		}
		if (!filmstripPath || !fs.existsSync(filmstripPath)) {
			console.error(`FAIL: [MissingOrEmptyFile] filmstrip not found: ${filmstripPath}`)
			process.exit(1)
		}
		if (!reportPath || !fs.existsSync(reportPath)) {
			console.error(`FAIL: [MissingOrEmptyFile] report not found: ${reportPath}`)
			process.exit(1)
		}
		let rep
		try {
			rep = readMotionReport(reportPath)
		} catch {
			console.error('FAIL: [InvalidMotionReport] expected a JSON object')
			process.exit(1)
		}
		if (canonicalPlatform(rep.platform) !== platform) {
			console.error(`FAIL: [PlatformMismatch] report platform="${rep.platform ?? ''}" != expected="${platform}"`)
			process.exit(1)
		}
		const realVidSha = sha256File(videoPath)
		const realFilmSha = sha256File(filmstripPath)
		if (rep.videoSha256 !== realVidSha || rep.filmstripSha256 !== realFilmSha) {
			console.error(`FAIL: [TamperedEvidenceHash] disk SHA-256 does not match report ${reportPath}`)
			process.exit(1)
		}
		if (!rep.routeMatched || normalizeRoute(rep.actualRoute) !== route) {
			console.error(`FAIL: [RouteMismatch] report actualRoute="${rep.actualRoute}" != expected="${route}"`)
			process.exit(1)
		}
		const m = rep.metrics || {}
		const hadReal = m.hadRealInteraction === true || Number(m.motionFrameCount || 0) > 0 || Number(m.localMotionFrameCount || 0) > 0
		if (!hadReal) {
			console.error(`FAIL: [StaticVideoNoInteraction] video has no verified real interaction`)
			process.exit(1)
		}
		if (rep.watermarked !== true) {
			console.error(`FAIL: [MissingWatermark] filmstrip is not watermarked`)
			process.exit(1)
		}
		if (criticVerdict === 'APPROVE') {
			if (!notes.some((n) => frameRefRe.test(n))) {
				console.error(`FAIL: [MissingFrameByFrameReview] --notes must cite concrete frame/time (e.g. F01 0.00s) before APPROVE`)
				process.exit(1)
			}
		}
	}

	const nextStatus = isFailRecord ? 'FAIL' : criticVerdict === 'APPROVE' ? 'PASS' : 'IN_REVIEW'
	tc.platforms = tc.platforms || {}
	tc.platforms[platform] = {
		status: nextStatus,
		updatedAt: new Date().toISOString(),
		videoPath: videoPath ? path.resolve(videoPath) : '',
		filmstripPath: filmstripPath ? path.resolve(filmstripPath) : '',
		reportPath: reportPath ? path.resolve(reportPath) : '',
		actionsExecuted,
		runtimeErrors,
		logCaptureStatus,
		frameNotes: notes,
		defects,
		criticVerdict,
	}

	const mdPath = writeLedgerFiles(ledgerPath, ledger)
	const navCases = ledger.cases.filter((c) => c.kind !== 'dialog-host')
	const platPass = navCases.filter((c) => c.platforms?.[platform]?.status === 'PASS').length
	console.log(`QA_LEDGER_MARKED: ${platform}::${route} => ${nextStatus} (${platform}: ${platPass}/${navCases.length})`)
	console.log(`  MD refreshed: ${mdPath}`)
}

function cmdNext() {
	const ledgerPath = getArg('--ledger')
	const platform = canonicalPlatform(getArg('--platform'))
	const limit = Math.max(1, Number(getArg('--limit', '10')) || 10)
	if (!ledgerPath) {
		console.error('Usage: node scripts/qa-ledger.mjs next --ledger <LEDGER.json> [--platform harmony] [--limit 10]')
		process.exit(2)
	}
	const ledger = readLedger(ledgerPath)
	const plats = platform ? [platform] : ledger.requiredPlatforms || ['harmony', 'android', 'ios', 'mp-weixin']
	const navCases = (ledger.cases || []).filter((c) => c.kind !== 'dialog-host')
	for (const p of plats) {
		const remaining = navCases.filter((c) => c.platforms?.[p]?.status !== 'PASS')
		console.log(`[${p}] remaining=${remaining.length}/${navCases.length}`)
		for (const c of remaining.slice(0, limit)) {
			const st = c.platforms?.[p]?.status || 'PENDING'
			console.log(`  - [${st}] ${c.route} (${c.title})`)
		}
	}
}

function cmdRender() {
	const ledgerPath = getArg('--ledger')
	if (!ledgerPath) {
		console.error('Usage: node scripts/qa-ledger.mjs render --ledger <LEDGER.json>')
		process.exit(2)
	}
	const ledger = readLedger(ledgerPath)
	const mdPath = writeLedgerFiles(ledgerPath, ledger)
	console.log(`QA_LEDGER_RENDERED: ${mdPath}`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
	if (cmd === 'init') cmdInit()
	else if (cmd === 'mark') cmdMark()
	else if (cmd === 'next') cmdNext()
	else if (cmd === 'render') cmdRender()
	else {
		console.error('Usage: node scripts/qa-ledger.mjs <init|mark|next|render> [options]')
		process.exit(2)
	}
}
