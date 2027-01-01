#!/usr/bin/env node
/**
 * 四端录屏与逐帧审查门禁的原子 Base-Fail → Head-Pass 负样本自测套件：
 * 使用 ffmpeg 在临时目录合成确定性真实 .mp4 测试视频（0 污染仓库），验证以下全部作弊与失效场景 100% 被拦截：
 *
 * 1. [Base-Fail] 静止录屏（无任何点击/滑动像素变化）→ video-motion-gate 必须报 StaticVideoNoInteraction
 * 2. [Base-Fail] 连续 4 帧纯白屏视频 → video-motion-gate 必须报 BlankFrames
 * 3. [Base-Fail] 切页失败路由不匹配（expected != actual）→ video-motion-gate 必须报 RouteMismatch
 * 4. [Base-Fail] 截断短视频（总帧数 < minFrames）→ video-motion-gate 必须报 InsufficientFrames
 * 5. [Head-Pass] 真实局部交互动画视频 + 匹配路由 → video-motion-gate 必须 PASS 并产出带水印帧图与 SHA-256
 * 6. [Base-Fail] 四端台账缺 mp-weixin（只编译不录屏）→ verify-four-platform-video-qa 必须报 MissingPlatformEvidence
 * 7. [Base-Fail] 同一平台不同路由复用同一段 .mp4 → verify-four-platform-video-qa 必须报 DuplicateEvidenceHash
 * 8. [Base-Fail] 缺少带帧号的逐帧审查记录或 Critic 未 APPROVE → verify-four-platform-video-qa 必须报 MissingFrameByFrameReview
 * 9. [Base-Fail] 事后篡改视频字节（SHA-256 不匹配）→ verify-four-platform-video-qa 必须报 TamperedEvidenceHash
 * 10.[Head-Pass] 完整合法四端台账（harmony/android/ios/mp-weixin 4 端 × 2 路由全真交互+独立哈希+逐帧结论+APPROVE）→ 必须 PASS
 * 11.[Base-Fail] 指定 --pages-json 时台账漏掉其中 1 页 → verify-four-platform-video-qa 必须报 MissingPageFromPagesJson
 * 12.[Head-Pass] qa-ledger.mjs init（全量 PENDING 必拦）→ mark 全部页×4端 → LEDGER.md 生成 `[x]` 且门禁 PASS
 */
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const FFMPEG = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg'
const ROOT = process.cwd()
const MOTION_GATE = path.join(ROOT, 'scripts/video-motion-gate.mjs')
const FOUR_PLAT_GATE = path.join(ROOT, 'scripts/verify-four-platform-video-qa.mjs')
const QA_LEDGER = path.join(ROOT, 'scripts/qa-ledger.mjs')

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-ui-4plat-qa-test-'))
let passed = 0
let failed = 0

function assertCase(name, ok, detail) {
	if (ok) {
		passed++
		console.log(`PASS ${name}`)
	} else {
		failed++
		console.error(`FAIL ${name}: ${detail}`)
	}
}

function genVideo(outMp4, vfExpr, durationSec = 1.6, fps = 10) {
	execFileSync(
		FFMPEG,
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-y',
			'-f',
			'lavfi',
			'-i',
			vfExpr,
			'-t',
			String(durationSec),
			'-r',
			String(fps),
			'-c:v',
			'libx264',
			'-pix_fmt',
			'yuv420p',
			'-movflags',
			'+faststart',
			outMp4,
		],
		{ stdio: 'inherit' },
	)
}

function runNode(script, args) {
	const r = spawnSync('node', [script, ...args], { cwd: ROOT, encoding: 'utf8' })
	return { status: r.status, combined: `${r.stdout || ''}\n${r.stderr || ''}` }
}

function checkPlatformEvidence(markArgs, validCase) {
	const dir = path.join(tmpDir, 'platform-evidence')
	fs.mkdirSync(dir)
	const file = path.join(dir, 'LEDGER.json')
	const read = p => JSON.parse(fs.readFileSync(p, 'utf8'))
	const write = fixture => fs.writeFileSync(file, JSON.stringify({ requiredPlatforms: ['app-harmony', 'android'], cases: [fixture] }))
	const verify = () => runNode(FOUR_PLAT_GATE, ['--ledger', file, '--platforms', 'android, APP-HARMONY ,harmony',
		'--min-video-bytes', '512', '--min-filmstrip-bytes', '512'])
	const reportPath = path.join(dir, 'motion-report.json')
	const mark = markArgs.slice()
	mark[mark.indexOf('--ledger') + 1] = file
	mark[mark.indexOf('--platform') + 1] = ' App-Harmony '
	mark[mark.indexOf('--report') + 1] = reportPath
	const { android, harmony } = validCase.platforms
	const report = read(harmony.reportPath)
	const fixture = { ...validCase, platforms: { android, 'app-harmony': { ...harmony, reportPath } } }
	// Keep the other artifact independent and the hash valid, even when the file has a different path.
	for (const kind of ['video', 'filmstrip']) {
		const key = kind + 'Path', hash = kind + 'Sha256'
		const copy = path.join(dir, 'copy' + path.extname(android[key]))
		fs.copyFileSync(android[key], copy)
		const duplicate = structuredClone(fixture)
		duplicate.platforms['app-harmony'][key] = copy
		fs.writeFileSync(reportPath, JSON.stringify({ ...report, [hash]: read(android.reportPath)[hash] }))
		write(duplicate)
		const result = verify()
		assertCase('[Base-Fail] Harmony rejects Android ' + kind + ' reuse on the same route',
			result.status === 1 && result.combined.includes('[DuplicateEvidenceHash]') &&
			result.combined.includes('failures=1'), result.combined)
	}
	write(fixture)
	for (const platform of [undefined, 'android']) {
		fs.writeFileSync(reportPath, JSON.stringify({ ...report, platform }))
		const result = verify()
		assertCase('[Base-Fail] verifier rejects report platform=' + platform,
			result.status === 1 && result.combined.includes('[PlatformMismatch]'), result.combined)
		const original = fs.readFileSync(file, 'utf8')
		const rejected = runNode(QA_LEDGER, mark)
		assertCase('[Base-Fail] mark rejects report platform=' + platform + ' without writing',
			rejected.status === 1 && rejected.combined.includes('[PlatformMismatch]') &&
			fs.readFileSync(file, 'utf8') === original, rejected.combined)
	}

	fs.writeFileSync(reportPath, JSON.stringify({ ...report, platform: ' APP-Harmony ' }))
	const distinct = verify()
	assertCase('[Head-Pass] legacy app-harmony key, CLI aliases and separate Android evidence',
		distinct.status === 0 && distinct.combined.includes('android=1/1, harmony=1/1 (failures=0)'), distinct.combined)
	const marked = runNode(QA_LEDGER, mark)
	const ledger = read(file)
	const next = runNode(QA_LEDGER, ['next', '--ledger', file, '--platform', 'APP-HARMONY'])
	assertCase('[Head-Pass] mark, next, JSON and Markdown agree on one Harmony cell',
		marked.status === 0 && ledger.requiredPlatforms.join() === 'harmony,android' &&
		ledger.cases[0].platforms.harmony?.status === 'PASS' && !ledger.cases[0].platforms['app-harmony'] &&
		next.status === 0 && next.combined.includes('[harmony] remaining=0/1') &&
		fs.readFileSync(path.join(dir, 'LEDGER.md'), 'utf8').includes('| `harmony` | 1 |'), marked.combined + next.combined)

	fixture.platforms.harmony = { status: 'PENDING' }
	write(fixture)
	const conflict = verify()
	assertCase('[Base-Fail] verifier rejects conflicting Harmony aliases',
		conflict.status === 1 && conflict.combined.includes('[DuplicatePlatformAlias]'), conflict.combined)
	const original = fs.readFileSync(file, 'utf8')
	const rejected = runNode(QA_LEDGER, mark)
	assertCase('[Base-Fail] mark cannot overwrite conflicting Harmony aliases',
		rejected.status === 1 && rejected.combined.includes('[DuplicatePlatformAlias]') &&
		fs.readFileSync(file, 'utf8') === original, rejected.combined)
	fs.writeFileSync(file, JSON.stringify({ cases: [
		{ route: validCase.route, platforms: { android, harmony } },
		{ route: '/' + validCase.route + '?v=1', platforms: { android, 'app-harmony': harmony } },
	] }))
	const split = verify()
	assertCase('[Base-Fail] aliases in separate rows cannot claim the same normalized route',
		split.status === 1 && split.combined.includes('[DuplicatePlatformAlias]'), split.combined)
}

function checkInvalidReports(markArgs, ledgerPath, validCase, plat) {
	const original = fs.readFileSync(ledgerPath, 'utf8')
	const mdPath = path.join(path.dirname(ledgerPath), 'LEDGER.md')
	const originalMd = fs.readFileSync(mdPath, 'utf8')
	const reportPath = path.join(tmpDir, 'invalid-report.json')
	const file = path.join(tmpDir, 'invalid-report-ledger.json')
	const fixture = structuredClone(validCase)
	fixture.platforms[plat].reportPath = reportPath
	const verifyArgs = ['--ledger', file, '--platforms', plat, '--min-video-bytes', '512', '--min-filmstrip-bytes', '512']
	const badArgs = markArgs.slice()
	badArgs[badArgs.indexOf('--report') + 1] = reportPath
	fs.writeFileSync(file, JSON.stringify({ cases: [fixture] }))
	for (const raw of ['null', 'false', '0', '""', '[]', '{']) {
		fs.writeFileSync(reportPath, raw)
		const verify = runNode(FOUR_PLAT_GATE, verifyArgs)
		assertCase(`[Base-Fail] verifier rejects report ${raw}`,
			verify.status === 1 && verify.combined.includes('[MissingOrEmptyFile]'), verify.combined)
		const mark = runNode(QA_LEDGER, badArgs)
		assertCase(`[Base-Fail] mark rejects report ${raw} without changing ledger`,
			mark.status === 1 && mark.combined.includes('[InvalidMotionReport]') &&
			fs.readFileSync(ledgerPath, 'utf8') === original && fs.readFileSync(mdPath, 'utf8') === originalMd, mark.combined)
	}
	delete fixture.platforms[plat].actionsExecuted
	fs.writeFileSync(file, JSON.stringify({ cases: [fixture] }))
	const both = runNode(FOUR_PLAT_GATE, verifyArgs)
	assertCase('[Base-Fail] malformed report does not hide missing actions',
		both.status === 1 && both.combined.includes('[MissingOrEmptyFile]') && both.combined.includes('[StaticVideoNoInteraction]'), both.combined)
}

try {
	// Synthetic videos:
	// A: Truly static patterned frame (looks like real UI with colored blocks, zero change over 1.6s)
	const staticMp4 = path.join(tmpDir, 'static.mp4')
	genVideo(
		staticMp4,
		'color=c=0xf5f6f8:s=240x480:r=10,drawbox=x=20:y=80:w=200:h=60:color=0x006ee6:t=fill,drawbox=x=20:y=160:w=200:h=120:color=0x222226:t=fill',
		1.6,
		10,
	)

	// B: Pure blank white video (triggers BlankFrames)
	const blankMp4 = path.join(tmpDir, 'blank.mp4')
	genVideo(blankMp4, 'color=c=white:s=240x480:r=10', 1.4, 10)

	// C: Truncated ultra-short video (only 4 frames < minFrames 10)
	const shortMp4 = path.join(tmpDir, 'short.mp4')
	genVideo(shortMp4, 'testsrc2=size=240x480:rate=10', 0.4, 10)

	// D1 & D2: Real local-interaction videos (static UI background + a button/card appearing/sliding at t>=0.5s, distinct colors/positions for unique SHA-256)
	function makeInteractiveMp4(name, accentColor, yOffset) {
		const p = path.join(tmpDir, `${name}.mp4`)
		genVideo(
			p,
			`color=c=0xf5f6f8:s=240x480:r=10,drawbox=x=16:y=70:w=208:h=44:color=0x1c1c1e:t=fill,drawbox=x=20:y=${yOffset}:w=200:h=88:color=${accentColor}:t=fill:enable='gte(t,0.5)'`,
			1.5,
			10,
		)
		return p
	}

	// 1. Base-Fail: static video must be rejected
	const r1 = runNode(MOTION_GATE, [
		'--video',
		staticMp4,
		'--out-dir',
		path.join(tmpDir, 'out1'),
		'--name',
		'static-case',
		'--platform',
		'ios',
		'--expected-route',
		'/pages/demo/basic/badge',
		'--actual-route',
		'/pages/demo/basic/badge',
		'--fps',
		'10',
		'--mode',
		'motion',
	])
	assertCase(
		'[Base-Fail] video-motion-gate rejects truly static video (StaticVideoNoInteraction)',
		r1.status !== 0 && r1.combined.includes('StaticVideoNoInteraction'),
		r1.combined.trim(),
	)

	// 2. Base-Fail: blank white video must be rejected
	const r2 = runNode(MOTION_GATE, [
		'--video',
		blankMp4,
		'--out-dir',
		path.join(tmpDir, 'out2'),
		'--name',
		'blank-case',
		'--platform',
		'android',
		'--fps',
		'10',
		'--mode',
		'jump',
	])
	assertCase(
		'[Base-Fail] video-motion-gate rejects consecutive blank white frames (BlankFrames)',
		r2.status !== 0 && r2.combined.includes('BlankFrames='),
		r2.combined.trim(),
	)

	// 3. Base-Fail: route mismatch must be rejected
	const interactiveSample = makeInteractiveMp4('sample-route', '0x006ee6', 180)
	const r3 = runNode(MOTION_GATE, [
		'--video',
		interactiveSample,
		'--out-dir',
		path.join(tmpDir, 'out3'),
		'--name',
		'route-mismatch',
		'--platform',
		'android',
		'--expected-route',
		'/pages/demo/feedback/transition',
		'--actual-route',
		'/pages/demo/media/chat-composer',
		'--fps',
		'10',
		'--mode',
		'motion',
	])
	assertCase(
		'[Base-Fail] video-motion-gate rejects route mismatch (RouteMismatch)',
		r3.status !== 0 && r3.combined.includes('RouteMismatch'),
		r3.combined.trim(),
	)

	// 4. Base-Fail: truncated short video must be rejected
	const r4 = runNode(MOTION_GATE, [
		'--video',
		shortMp4,
		'--out-dir',
		path.join(tmpDir, 'out4'),
		'--name',
		'short-case',
		'--platform',
		'android',
		'--fps',
		'10',
		'--min-frames',
		'10',
		'--mode',
		'motion',
	])
	assertCase(
		'[Base-Fail] video-motion-gate rejects truncated video < minFrames (InsufficientFrames)',
		r4.status !== 0 && r4.combined.includes('InsufficientFrames'),
		r4.combined.trim(),
	)

	// 5. Head-Pass: real local-interaction video + matching route + watermark + SHA-256
	const out5 = path.join(tmpDir, 'out5')
	const r5 = runNode(MOTION_GATE, [
		'--video',
		interactiveSample,
		'--out-dir',
		out5,
		'--name',
		'valid-interactive',
		'--platform',
		'ios',
		'--expected-route',
		'/pages/demo/basic/badge',
		'--actual-route',
		'/pages/demo/basic/badge',
		'--actions-count',
		'2',
		'--fps',
		'10',
		'--mode',
		'motion',
	])
	const rep5 = JSON.parse(fs.readFileSync(path.join(out5, 'valid-interactive-motion-report.json'), 'utf8'))
	assertCase('[Head-Pass] motion report records --platform', rep5.platform === 'ios', r5.combined)
	assertCase(
		'[Head-Pass] video-motion-gate passes real local-motion video with watermark & SHA-256',
		r5.status === 0 &&
			rep5.routeMatched === true &&
			rep5.watermarked === true &&
			rep5.metrics.hadRealInteraction === true &&
			rep5.videoSha256.length === 64 &&
			fs.existsSync(rep5.filmstripPath),
		r5.combined.trim(),
	)

	// Build full synthetic 4-platform valid evidence (4 platforms x 2 routes = 8 distinct interactive videos)
	const platforms = ['harmony', 'android', 'ios', 'mp-weixin']
	const routes = [
		{ id: 'ms-badge', route: 'pages/demo/basic/badge', colorBase: ['0x006ee6', '0x16a34a', '0xd97706', '0xdc2626'], yBase: 160 },
		{ id: 'ms-fab', route: 'pages/demo/nav/fab', colorBase: ['0x7c3aed', '0x0284c7', '0xdb2777', '0x0d9488'], yBase: 240 },
	]
	const validCases = routes.map((rt) => ({ id: rt.id, route: rt.route, platforms: {} }))
	for (let pi = 0; pi < platforms.length; pi++) {
		const plat = platforms[pi]
		for (let ri = 0; ri < routes.length; ri++) {
			const rt = routes[ri]
			const vid = makeInteractiveMp4(`${plat}-${rt.id}`, rt.colorBase[pi], rt.yBase + pi * 8)
			const caseOut = path.join(tmpDir, 'valid4', plat)
			const caseName = `${plat}-${rt.id}`
			const run = runNode(MOTION_GATE, [
				'--video',
				vid,
				'--out-dir',
				caseOut,
				'--name',
				caseName,
				'--platform',
				plat,
				'--expected-route',
				`/${rt.route}`,
				'--actual-route',
				`/${rt.route}`,
				'--actions-count',
				'2',
				'--fps',
				'10',
				'--mode',
				'motion',
			])
			if (run.status !== 0) throw new Error(`Synthetic valid fixture failed for ${caseName}: ${run.combined}`)
			validCases[ri].platforms[plat] = {
				videoPath: vid,
				filmstripPath: path.join(caseOut, `${caseName}-filmstrip.png`),
				reportPath: path.join(caseOut, `${caseName}-motion-report.json`),
				actionsExecuted: 2,
				runtimeErrors: 0,
				logCaptureStatus: 'captured',
				frameNotes: [`F01 0.00s 初始态渲染正常；F06 0.50s 触发交互状态切换无裁切无回弹`],
				criticVerdict: 'APPROVE',
			}
		}
	}

	for (const [key, value, expected] of [
		['actionsExecuted', undefined, 'StaticVideoNoInteraction'],
		['actionsExecuted', '2', 'StaticVideoNoInteraction'],
		['actionsExecuted', 0, 'StaticVideoNoInteraction'],
		['actionsExecuted', 1.5, 'StaticVideoNoInteraction'],
		['actionsExecuted', Number.MAX_SAFE_INTEGER + 1, 'StaticVideoNoInteraction'],
		['runtimeErrors', undefined, 'RuntimeErrorsDetected'],
		['logCaptureStatus', undefined, 'MissingLogCapture'],
		['logCaptureStatus', 'failed', 'MissingLogCapture'],
	]) {
		const bad = structuredClone(validCases)
		bad[0].platforms.ios[key] = value
		const file = path.join(tmpDir, 'invalid-record.json')
		fs.writeFileSync(file, JSON.stringify({ cases: bad }))
		const result = runNode(FOUR_PLAT_GATE, ['--ledger', file, '--min-video-bytes', '512', '--min-filmstrip-bytes', '512'])
		assertCase(`[Base-Fail] verifier rejects ${key}=${value}`, result.status === 1 && result.combined.includes('[' + expected + ']'), result.combined)
	}

	// 6. Base-Fail: 4-platform ledger missing mp-weixin (compile-only shortcut)
	const missingMpPath = path.join(tmpDir, 'ledger-missing-mp.json')
	const missingMpCases = JSON.parse(JSON.stringify(validCases))
	delete missingMpCases[0].platforms['mp-weixin']
	delete missingMpCases[1].platforms['mp-weixin']
	fs.writeFileSync(missingMpPath, JSON.stringify({ cases: missingMpCases }, null, 2))
	const r6 = runNode(FOUR_PLAT_GATE, ['--ledger', missingMpPath, '--min-video-bytes', '512', '--min-filmstrip-bytes', '512'])
	assertCase(
		'[Base-Fail] verify-four-platform-video-qa rejects missing mp-weixin evidence (MissingPlatformEvidence)',
		r6.status !== 0 && r6.combined.includes('[MissingPlatformEvidence]') && r6.combined.includes('mp-weixin'),
		r6.combined.trim(),
	)

	// 7. Base-Fail: duplicate video hash reused across two routes on iOS (ios-fab stuck on ios-badge)
	const dupPath = path.join(tmpDir, 'ledger-dup.json')
	const dupCases = JSON.parse(JSON.stringify(validCases))
	// Reuse badge video for fab with matching route report pointing to same video
	const dupOut = path.join(tmpDir, 'dup-ios')
	const badgeVid = validCases[0].platforms.ios.videoPath
	runNode(MOTION_GATE, [
		'--video',
		badgeVid,
		'--out-dir',
		dupOut,
		'--name',
		'ios-fab-dup',
		'--platform',
		'ios',
		'--expected-route',
		'/pages/demo/nav/fab',
		'--actual-route',
		'/pages/demo/nav/fab',
		'--actions-count',
		'2',
		'--fps',
		'10',
		'--mode',
		'motion',
	])
	dupCases[1].platforms.ios = {
		videoPath: badgeVid,
		filmstripPath: path.join(dupOut, 'ios-fab-dup-filmstrip.png'),
		reportPath: path.join(dupOut, 'ios-fab-dup-motion-report.json'),
		actionsExecuted: 2,
		runtimeErrors: 0,
		logCaptureStatus: 'captured',
		frameNotes: ['F01 0.00s 假装看图'],
		criticVerdict: 'APPROVE',
	}
	fs.writeFileSync(dupPath, JSON.stringify({ cases: dupCases }, null, 2))
	const r7 = runNode(FOUR_PLAT_GATE, ['--ledger', dupPath, '--min-video-bytes', '512', '--min-filmstrip-bytes', '512'])
	assertCase(
		'[Base-Fail] verify-four-platform-video-qa rejects recycled video across routes (DuplicateEvidenceHash)',
		r7.status !== 0 && r7.combined.includes('[DuplicateEvidenceHash]'),
		r7.combined.trim(),
	)

	// 8. Base-Fail: missing frame-by-frame notes / Critic not APPROVE
	const noReviewPath = path.join(tmpDir, 'ledger-no-review.json')
	const noReviewCases = JSON.parse(JSON.stringify(validCases))
	noReviewCases[0].platforms.android.frameNotes = ['looks fine']
	noReviewCases[0].platforms.android.criticVerdict = 'PENDING'
	fs.writeFileSync(noReviewPath, JSON.stringify({ cases: noReviewCases }, null, 2))
	const r8 = runNode(FOUR_PLAT_GATE, ['--ledger', noReviewPath, '--min-video-bytes', '512', '--min-filmstrip-bytes', '512'])
	assertCase(
		'[Base-Fail] verify-four-platform-video-qa rejects missing frame citations & Critic APPROVE (MissingFrameByFrameReview)',
		r8.status !== 0 && r8.combined.includes('[MissingFrameByFrameReview]'),
		r8.combined.trim(),
	)

	// 9. Base-Fail: tampered video file after motion report generation
	const tamperPath = path.join(tmpDir, 'ledger-tamper.json')
	const tamperCases = JSON.parse(JSON.stringify(validCases))
	const tamperedMp4 = path.join(tmpDir, 'tampered.mp4')
	fs.copyFileSync(validCases[0].platforms.harmony.videoPath, tamperedMp4)
	fs.appendFileSync(tamperedMp4, Buffer.from('tamper'))
	tamperCases[0].platforms.harmony.videoPath = tamperedMp4
	fs.writeFileSync(tamperPath, JSON.stringify({ cases: tamperCases }, null, 2))
	const r9 = runNode(FOUR_PLAT_GATE, ['--ledger', tamperPath, '--min-video-bytes', '512', '--min-filmstrip-bytes', '512'])
	assertCase(
		'[Base-Fail] verify-four-platform-video-qa rejects post-hoc tampered video bytes (TamperedEvidenceHash)',
		r9.status !== 0 && r9.combined.includes('[TamperedEvidenceHash]'),
		r9.combined.trim(),
	)

	// 10. Head-Pass: complete valid 4-platform ledger
	const validLedgerPath = path.join(tmpDir, 'ledger-valid.json')
	fs.writeFileSync(validLedgerPath, JSON.stringify({ cases: validCases }, null, 2))
	const r10 = runNode(FOUR_PLAT_GATE, ['--ledger', validLedgerPath, '--min-video-bytes', '512', '--min-filmstrip-bytes', '512'])
	assertCase(
		'[Head-Pass] verify-four-platform-video-qa passes complete 4-platform real-interaction ledger',
		r10.status === 0 && r10.combined.includes('FOUR_PLATFORM_VIDEO_QA_PASS'),
		r10.combined.trim(),
	)

	// 11. Base-Fail: --pages-json catches omitted page from pages.json
	const miniPagesJson = path.join(tmpDir, 'mini-pages.json')
	fs.writeFileSync(
		miniPagesJson,
		JSON.stringify(
			{
				pages: [
					{ path: 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog', style: { navigationStyle: 'custom' } },
				],
				subpackages: [
					{
						root: 'pages/demo/basic',
						name: 'demo-basic',
						pages: [
							{ path: 'badge', style: { navigationBarTitleText: '徽标' } },
							{ path: 'button', style: { navigationBarTitleText: '按钮' } },
						],
					},
					{
						root: 'pages/demo/nav',
						name: 'demo-nav',
						pages: [{ path: 'fab', style: { navigationBarTitleText: '悬浮按钮' } }],
					},
				],
			},
			null,
			2,
		),
	)
	const r11 = runNode(FOUR_PLAT_GATE, [
		'--ledger',
		validLedgerPath,
		'--pages-json',
		miniPagesJson,
		'--min-video-bytes',
		'512',
		'--min-filmstrip-bytes',
		'512',
	])
	assertCase(
		'[Base-Fail] verify-four-platform-video-qa rejects omitted pages.json route (MissingPageFromPagesJson)',
		r11.status !== 0 && r11.combined.includes('[MissingPageFromPagesJson]') && r11.combined.includes('pages/demo/basic/button'),
		r11.combined.trim(),
	)

	// 12. Head-Pass: qa-ledger init -> PENDING blocked -> mark all 2 routes x 4 platforms -> PASS + LEDGER.md [x]
	const twoPagesJson = path.join(tmpDir, 'two-pages.json')
	fs.writeFileSync(
		twoPagesJson,
		JSON.stringify(
			{
				pages: [
					{ path: 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog', style: { navigationStyle: 'custom' } },
				],
				subPackages: [
					{
						root: 'pages/demo/basic',
						name: 'demo-basic',
						pages: [{ path: 'badge', style: { navigationBarTitleText: '徽标' } }],
					},
					{
						root: 'pages/demo/nav',
						name: 'demo-nav',
						pages: [{ path: 'fab', style: { navigationBarTitleText: '悬浮按钮' } }],
					},
				],
			},
			null,
			2,
		),
	)
	const ledgerOutDir = path.join(tmpDir, 'qa-ledger-e2e')
	const initRes = runNode(QA_LEDGER, ['init', '--out', ledgerOutDir, '--pages-json', twoPagesJson])
	const e2eLedgerPath = path.join(ledgerOutDir, 'LEDGER.json')
	const aliasOut = path.join(tmpDir, 'alias-platforms')
	const aliasInit = runNode(QA_LEDGER, ['init', '--out', aliasOut, '--pages-json', twoPagesJson,
		'--platforms', ' APP-Harmony,custom-foo,harmony '])
	const alias = JSON.parse(fs.readFileSync(path.join(aliasOut, 'LEDGER.json'), 'utf8'))
	assertCase('[Head-Pass] init folds Harmony aliases while preserving custom platforms',
		aliasInit.status === 0 && alias.requiredPlatforms.join() === 'harmony,custom-foo' &&
		alias.cases.filter(c => c.kind === 'page').every(c => Object.keys(c.platforms).join() === 'harmony,custom-foo'),
		aliasInit.combined)
	const uniqueOut = path.join(tmpDir, 'unique-platforms')
	const uniqueInit = runNode(QA_LEDGER, ['init', '--out', uniqueOut, '--pages-json', twoPagesJson,
		'--platforms', ' ios,custom-os, ios ,android,custom-os, '])
	const unique = JSON.parse(fs.readFileSync(path.join(uniqueOut, 'LEDGER.json'), 'utf8'))
	assertCase('[Head-Pass] init deduplicates platforms in first-seen order and keeps custom names',
		uniqueInit.status === 0 && unique.requiredPlatforms.join() === 'ios,custom-os,android' &&
		uniqueInit.combined.includes('cells=' + unique.navigablePages * 3), uniqueInit.combined)
	for (const raw of ['', ',', '  ,  ', '   ']) {
		const out = path.join(tmpDir, 'empty-platforms')
		const init = runNode(QA_LEDGER, ['init', '--out', out, '--pages-json', twoPagesJson, '--platforms', raw])
		assertCase(`[Base-Fail] init rejects --platforms "${raw}"`,
			init.status === 2 && init.combined.includes('[InvalidPlatforms]') && !fs.existsSync(path.join(out, 'LEDGER.json')), init.combined)
		const verify = runNode(FOUR_PLAT_GATE, ['--ledger', e2eLedgerPath, '--platforms', raw])
		assertCase(`[Base-Fail] verifier rejects --platforms "${raw}"`,
			verify.status === 2 && verify.combined.includes('[InvalidPlatforms]'), verify.combined)
	}
	for (const position of ['at end', 'before next flag']) {
		const dangling = args => position === 'at end' ? [...args, '--platforms'] : ['--platforms', ...args]
		const out = path.join(tmpDir, 'missing-platforms-' + position)
		const init = runNode(QA_LEDGER, ['init', ...dangling(['--out', out, '--pages-json', twoPagesJson])])
		assertCase(`[Base-Fail] init rejects --platforms ${position}`,
			init.status === 2 && init.combined.includes('[InvalidPlatforms]') && !fs.existsSync(path.join(out, 'LEDGER.json')), init.combined)
		const verify = runNode(FOUR_PLAT_GATE, dangling(['--ledger', e2eLedgerPath]))
		assertCase(`[Base-Fail] verifier rejects --platforms ${position}`,
			verify.status === 2 && verify.combined.includes('[InvalidPlatforms]'), verify.combined)
	}
	const singleOut = path.join(tmpDir, 'single-platform')
	const singlePath = path.join(singleOut, 'LEDGER.json')
	const singleInit = runNode(QA_LEDGER, ['init', '--out', singleOut, '--pages-json', twoPagesJson, '--platforms', ' ios, '])
	const pendingCheck = runNode(FOUR_PLAT_GATE, [
		'--ledger',
		e2eLedgerPath,
		'--pages-json',
		twoPagesJson,
		'--min-video-bytes',
		'512',
		'--min-filmstrip-bytes',
		'512',
	])
	for (let ri = 0; ri < routes.length; ri++) {
		for (const plat of platforms) {
			const e = validCases[ri].platforms[plat]
			const markArgs = [
				'mark',
				'--ledger',
				e2eLedgerPath,
				'--route',
				routes[ri].route,
				'--platform',
				plat,
				'--video',
				e.videoPath,
				'--filmstrip',
				e.filmstripPath,
				'--report',
				e.reportPath,
				'--log-capture-status',
				'captured',
				'--actions',
				'2',
				'--runtime-errors',
				'0',
				'--notes',
				e.frameNotes[0],
				'--verdict',
				'APPROVE',
			]
			if (ri === 0 && plat === platforms[0]) {
				checkPlatformEvidence(markArgs, validCases[ri])
				checkInvalidReports(markArgs, e2eLedgerPath, validCases[ri], plat)
				for (const [flag, replacement] of [
					['--actions'], ['--runtime-errors'], ['--log-capture-status'], ['--log-capture-status', 'failed'], ['--actions', '0'],
				]) {
					const bad = markArgs.slice()
					bad.splice(bad.indexOf(flag), 2, ...(replacement ? [flag, replacement] : []))
					const result = runNode(QA_LEDGER, bad)
					assertCase(`[Base-Fail] mark rejects ${flag}=${replacement}`, result.status === 1 && result.combined.includes('[MissingRuntimeEvidence]'), result.combined)
				}
				const fail = runNode(QA_LEDGER, [...markArgs.slice(0, 7), '--status', 'FAIL', '--log-capture-status', 'failed'])
				const record = JSON.parse(fs.readFileSync(e2eLedgerPath, 'utf8')).cases.find(c => c.route === routes[ri].route).platforms[plat]
				assertCase('[Head-Pass] failed capture can record explicit FAIL without invented counts',
					fail.status === 0 && record.status === 'FAIL' && record.logCaptureStatus === 'failed' &&
					record.actionsExecuted === null && record.runtimeErrors === null, fail.combined)
			}
			const markRes = runNode(QA_LEDGER, markArgs)
			if (markRes.status !== 0) throw new Error(`qa-ledger mark failed: ${markRes.combined}`)
			if (plat === 'ios') {
				const single = runNode(QA_LEDGER, markArgs.map(arg => arg === e2eLedgerPath ? singlePath : arg))
				if (single.status !== 0) throw new Error(`single-platform mark failed: ${single.combined}`)
			}
		}
	}
	const singleCheck = runNode(FOUR_PLAT_GATE, ['--ledger', singlePath, '--pages-json', twoPagesJson, '--platforms', 'ios',
		'--min-video-bytes', '512', '--min-filmstrip-bytes', '512'])
	assertCase('[Head-Pass] single-platform init, mark and verification',
		singleInit.status === 0 && singleCheck.status === 0 && singleCheck.combined.includes('FOUR_PLATFORM_VIDEO_QA_PASS'), singleCheck.combined)
	const finalCheck = runNode(FOUR_PLAT_GATE, [
		'--ledger',
		e2eLedgerPath,
		'--pages-json',
		twoPagesJson,
		'--min-video-bytes',
		'512',
		'--min-filmstrip-bytes',
		'512',
	])
	const mdText = fs.readFileSync(path.join(ledgerOutDir, 'LEDGER.md'), 'utf8')
	assertCase(
		'[Head-Pass] qa-ledger init (PENDING fails) -> mark all cells -> verify-four-platform-video-qa --pages-json PASS & LEDGER.md 100%',
		initRes.status === 0 &&
			pendingCheck.status !== 0 &&
			pendingCheck.combined.includes('[MissingPlatformEvidence]') &&
			finalCheck.status === 0 &&
			finalCheck.combined.includes('FOUR_PLATFORM_VIDEO_QA_PASS') &&
			mdText.includes('`[x]`') &&
			mdText.includes('`[dialog]`') &&
			!mdText.includes('| `[ ]`'),
		`init=${initRes.status}, pending=${pendingCheck.status}, final=${finalCheck.status}\n${finalCheck.combined.trim()}`,
	)
} finally {
	fs.rmSync(tmpDir, { recursive: true, force: true })
}

if (failed > 0) {
	console.error(`TEST_FOUR_PLATFORM_VIDEO_QA_FAILED: ${failed} failed, ${passed} passed`)
	process.exit(1)
}
console.log(`TEST_FOUR_PLATFORM_VIDEO_QA_PASS: ${passed}/${passed} atomic negative+positive video QA gate fixtures verified`)
