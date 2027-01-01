#!/usr/bin/env node
/**
 * 四端真机/模拟器交互录屏与逐帧审查防漏门禁（HarmonyOS / Android 真机 / iOS 模拟器 / 微信小程序）：
 * 从机制上彻底杜绝「只测一端其余走过场」「只编译不跑」「静止录屏充数」「切页失败停在旧页」「复用同图/同视频」「未逐帧肉眼审图」：
 *
 * 硬核验 9 项防作弊约束（任意一项不通过即 exit 1）：
 * 0. [MissingPageFromPagesJson] 指定 --pages-json 时，pages.json 主包与全部分包的每一个页面都必须在台账中完整登记，漏 1 页直接 FAIL；
 * 1. [MissingPlatformEvidence]  每个必测端（--platforms）均须覆盖全部必测用例且不得为 PENDING/FAIL，禁止任何一端只编译不录屏或抽查几页充数；
 * 2. [MissingOrEmptyFile]       videoPath（>= minVideoBytes）、filmstripPath（>= minFilmstripBytes）、reportPath 必须真实存在且非空；
 * 3. [TamperedEvidenceHash]     磁盘实算 SHA-256 必须与 motion-report.json 中的 videoSha256 / filmstripSha256 完全一致；
 * 4. [DuplicateEvidenceHash]    同一平台下禁止不同路由共用相同的 videoSha256 或 filmstripSha256（拦截切页卡死复用旧画面或复制文件作弊）；
 * 5. [RouteMismatch]            motion-report.json 必须记录 routeMatched === true 且 actualRoute === expectedRoute；
 * 6. [StaticVideoNoInteraction] totalFrames >= minFrames、hadRealInteraction === true（真交互动帧）、actionsExecuted >= 1、maxConsecutiveBlank <= 2；
 * 7. [RuntimeErrorsDetected]    每条实录 runtimeErrors 必须严格为 0；
 * 8. [MissingFrameByFrameReview] 每条实录必须具备带具体帧号/时间戳的逐帧审查记录（frameNotes 含 F01/1.20s 等）且独立 Critic criticVerdict === 'APPROVE'。
 *
 * 用法：
 *   node scripts/verify-four-platform-video-qa.mjs --ledger <LEDGER.json> [--pages-json pages.json] \
 *     [--platforms harmony,android,ios,mp-weixin] [--min-frames 10] [--min-video-bytes 4096] [--min-filmstrip-bytes 4096]
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
function getArg(flag, fallback = '') {
	const i = argv.indexOf(flag)
	return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback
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

import { extractPagesFromPagesJson, parsePlatforms, readMotionReport } from './qa-ledger.mjs'

const ledgerPath = getArg('--ledger')
const pagesJsonPath = getArg('--pages-json', '')
const platforms = parsePlatforms(argv)
if (platforms.length === 0) {
	console.error('FAIL: [InvalidPlatforms] --platforms requires at least one name')
	process.exit(2)
}
const minFrames = Math.max(2, Number(getArg('--min-frames', '10')) || 10)
const minVideoBytes = Math.max(256, Number(getArg('--min-video-bytes', '4096')) || 4096)
const minFilmstripBytes = Math.max(256, Number(getArg('--min-filmstrip-bytes', '4096')) || 4096)
const maxBlankFrames = Number(getArg('--max-blank-frames', '2'))

if (!ledgerPath) {
	console.error(
		'Usage: node scripts/verify-four-platform-video-qa.mjs --ledger <LEDGER.json> [--platforms harmony,android,ios,mp-weixin]',
	)
	process.exit(2)
}

if (!fs.existsSync(ledgerPath)) {
	console.error(`FAIL: [MissingLedger] ${ledgerPath} — 原因：四端录屏台账不存在`)
	console.error(`      修复：创建四端逐帧录屏台账并完成全部必测端实录后再运行门禁`)
	process.exit(1)
}

const ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'))
const failures = []
function fail(ruleId, loc, reason, fix) {
	failures.push({ ruleId, loc, reason, fix })
}

// Required cases array: [{ id, route, kind?, platforms: { harmony: {...}, android: {...}, ios: {...}, 'mp-weixin': {...} } }]
const allCases = Array.isArray(ledger.cases) ? ledger.cases : []
if (allCases.length === 0) {
	fail(
		'MissingPlatformEvidence',
		ledgerPath,
		'台账缺少标准四端 cases[] 结构（例如仅记录了单端鸿蒙台账，未按四端统一登记每项组件的真交互录屏与逐帧审查）',
		'使用 node scripts/qa-ledger.mjs init --out <dir> --pages-json pages.json 生成全量四端台账并补齐每端录屏证据',
	)
}

// 0. If --pages-json is provided, assert 100% of pages.json pages are present (zero silent omissions!)
if (pagesJsonPath) {
	if (!fs.existsSync(pagesJsonPath)) {
		fail('MissingPageFromPagesJson', pagesJsonPath, `指定的 pages.json 不存在：${pagesJsonPath}`, '传入正确的 --pages-json pages.json 路径')
	} else {
		const expectedPages = extractPagesFromPagesJson(pagesJsonPath)
		const ledgerRoutes = new Set(allCases.map((c) => normalizeRoute(c.route)))
		for (const ep of expectedPages) {
			if (!ledgerRoutes.has(ep.route)) {
				fail(
					'MissingPageFromPagesJson',
					ep.route,
					`pages.json 中的页面 "${ep.route}"（${ep.title}）未出现在台账 cases[] 中（禁止漏页或擅自裁剪页面清单）`,
					`使用 node scripts/qa-ledger.mjs init --out <dir> --pages-json ${pagesJsonPath} 重新生成全量台账并补测该页`,
				)
			}
		}
	}
}

const cases = allCases.filter((c) => !(c.kind === 'dialog-host' && normalizeRoute(c.route).startsWith('uni_modules/')))

const platformStats = {}
for (const plat of platforms) {
	platformStats[plat] = { total: cases.length, passed: 0, failed: 0 }
}

const frameRefRe = /(?:F\d{1,3}\b|\b\d+(?:\.\d+)?s\b|第\s*\d+\s*帧)/i

for (const plat of platforms) {
	const seenVideoHashes = new Map() // sha256 -> route
	const seenFilmHashes = new Map() // sha256 -> route

	for (const tc of cases) {
		const id = tc.id || tc.route || 'unknown'
		const expectedRoute = normalizeRoute(tc.route || '')
		const entry = tc.platforms?.[plat]
		const loc = `${plat}::${id}`
		const beforeFailCount = failures.length

		if (!entry || typeof entry !== 'object' || entry.status === 'PENDING') {
			fail(
				'MissingPlatformEvidence',
				loc,
				`平台 ${plat} 尚未完成用例 "${id}"（${expectedRoute}）的真实录屏与逐帧审查（状态=${entry?.status || 'MISSING'}，禁止只编译不跑或跳页）`,
				`在 ${plat} 真实运行态打开 /${expectedRoute} 执行真实交互录屏、经 video-motion-gate.mjs 抽帧并执行 qa-ledger.mjs mark 打卡`,
			)
			platformStats[plat].failed++
			continue
		}
		if (entry.status === 'FAIL') {
			fail(
				'FailedCaseUnresolved',
				loc,
				`平台 ${plat} 用例 "${id}"（${expectedRoute}）处于 FAIL 状态且尚未修复复测通过`,
				`按 component-first 修复缺陷后在 ${plat} 重新录屏抽帧并通过 Critic APPROVE`,
			)
			platformStats[plat].failed++
			continue
		}

		const actionsCount = entry.actionsExecuted
		if (typeof actionsCount !== 'number' || !Number.isSafeInteger(actionsCount) || actionsCount < 1) {
			fail('StaticVideoNoInteraction', loc, 'actionsExecuted 必须是正安全整数', '记录真实交互次数并重新打卡')
		}

		// 2. Files must exist and meet size floor
		const { videoPath, filmstripPath, reportPath } = entry
		let filesOk = true
		if (!videoPath || !fs.existsSync(videoPath) || fs.statSync(videoPath).size < minVideoBytes) {
			fail(
				'MissingOrEmptyFile',
				loc,
				`录屏视频缺失或小于 ${minVideoBytes} 字节：${videoPath || '<empty>'}`,
				`在 ${plat} 重新录制有效可播放 H.264 .mp4 视频`,
			)
			filesOk = false
		}
		if (!filmstripPath || !fs.existsSync(filmstripPath) || fs.statSync(filmstripPath).size < minFilmstripBytes) {
			fail(
				'MissingOrEmptyFile',
				loc,
				`序列帧联系图缺失或小于 ${minFilmstripBytes} 字节：${filmstripPath || '<empty>'}`,
				`通过 scripts/video-motion-gate.mjs 重新抽取带帧号水印的序列帧联系图 PNG`,
			)
			filesOk = false
		}
		if (!reportPath || !fs.existsSync(reportPath)) {
			fail(
				'MissingOrEmptyFile',
				loc,
				`运动分析报告缺失：${reportPath || '<empty>'}`,
				`运行 scripts/video-motion-gate.mjs 生成对应 *-motion-report.json`,
			)
			filesOk = false
		}

		if (filesOk) {
			let rep = null
			try {
				rep = readMotionReport(reportPath)
			} catch (_e) {
				fail('MissingOrEmptyFile', loc, `运动分析报告 JSON 损坏：${reportPath}`, '重新运行 video-motion-gate.mjs')
			}

			if (rep) {
				// 3. Cryptographic hash binding
				const realVideoSha = sha256File(videoPath)
				const realFilmSha = sha256File(filmstripPath)
				if (!rep.videoSha256 || rep.videoSha256 !== realVideoSha) {
					fail(
						'TamperedEvidenceHash',
						loc,
						`视频 SHA-256 与 motion-report.json 不一致（report=${rep.videoSha256 || '<missing>'}, disk=${realVideoSha.slice(0, 12)}...）`,
						'严禁事后替换或伪造视频文件，请用实际视频重新运行 video-motion-gate.mjs',
					)
				}
				if (!rep.filmstripSha256 || rep.filmstripSha256 !== realFilmSha) {
					fail(
						'TamperedEvidenceHash',
						loc,
						`序列帧联系图 SHA-256 与 motion-report.json 不一致`,
						'请用实际视频重新运行 video-motion-gate.mjs 生成绑定哈希的联系图',
					)
				}

				// 4. Duplicate video / filmstrip across distinct routes on same platform
				if (expectedRoute) {
					if (seenVideoHashes.has(realVideoSha) && seenVideoHashes.get(realVideoSha) !== expectedRoute) {
						fail(
							'DuplicateEvidenceHash',
							loc,
							`与路由 "${seenVideoHashes.get(realVideoSha)}" 复用了完全相同的视频文件（疑似切页失败停在旧页或复制文件充数）`,
							`核查 ${plat} 路由导航并重新录制 /${expectedRoute} 的独立交互视频`,
						)
					} else {
						seenVideoHashes.set(realVideoSha, expectedRoute)
					}
					if (seenFilmHashes.has(realFilmSha) && seenFilmHashes.get(realFilmSha) !== expectedRoute) {
						fail(
							'DuplicateEvidenceHash',
							loc,
							`与路由 "${seenFilmHashes.get(realFilmSha)}" 复用了完全相同的序列帧联系图`,
							`核查 ${plat} 路由导航并重新抽帧生成独立联系图`,
						)
					} else {
						seenFilmHashes.set(realFilmSha, expectedRoute)
					}
				}

				// 5. Route assertion
				const repExpected = normalizeRoute(rep.expectedRoute)
				const repActual = normalizeRoute(rep.actualRoute)
				if (!rep.routeMatched || !repActual || (expectedRoute && (repExpected !== expectedRoute || repActual !== expectedRoute))) {
					fail(
						'RouteMismatch',
						loc,
						`目标路由校验未通过（期望="${expectedRoute}", report.expected="${repExpected}", report.actual="${repActual}", routeMatched=${rep.routeMatched}）`,
						`录屏脚本必须在开始录制前通过 DevTools/automator 核验当前活跃路由 === "${expectedRoute}" 并传入 --expected-route / --actual-route`,
					)
				}

				// 6. Real interaction & frame budget
				const totalFrames = Number(rep.totalFrames || 0)
				const m = rep.metrics || {}
				const hadReal = m.hadRealInteraction === true || Number(m.motionFrameCount || 0) > 0 || Number(m.localMotionFrameCount || 0) > 0
				if (totalFrames < minFrames) {
					fail(
						'StaticVideoNoInteraction',
						loc,
						`抽帧数不足（totalFrames=${totalFrames} < ${minFrames}）`,
						`延长真实交互录制时长并按 8–12 fps 完整抽帧`,
					)
				}
				if (!hadReal) {
					fail(
						'StaticVideoNoInteraction',
						loc,
						`未检测到真实交互响应（hadRealInteraction=${hadReal}, actionsExecuted=${actionsCount}, motion=${m.motionFrameCount || 0}, localMotion=${m.localMotionFrameCount || 0}），疑似静止录屏充数`,
						`在 ${plat} 上对组件执行真实点击/输入/滑动/展开/关闭等交互并重录`,
					)
				}
				if (Number(m.maxConsecutiveBlank || 0) > maxBlankFrames) {
					fail(
						'BlankFrameExceeded',
						loc,
						`连续白帧超标（maxConsecutiveBlank=${m.maxConsecutiveBlank} > ${maxBlankFrames}）`,
						`定位对应白屏帧号并按 component-first 修复组件后重录`,
					)
				}
				if (rep.watermarked !== true) {
					fail(
						'MissingWatermark',
						loc,
						`序列帧联系图未压印帧号与时间刻度水印（watermarked=${rep.watermarked}）`,
						`去掉 --no-watermark 重新运行 video-motion-gate.mjs 压印 F01 0.00s 水印`,
					)
				}
			}
		}

		// 7. Zero runtime errors
		if (entry.logCaptureStatus !== 'captured') {
			fail('MissingLogCapture', loc, '缺少成功的运行日志采集记录', '重新采集日志，成功后传入 --log-capture-status captured')
		}
		if (entry.runtimeErrors !== 0) {
			fail(
				'RuntimeErrorsDetected',
				loc,
				`运行时异常数不为 0（runtimeErrors=${entry.runtimeErrors}）`,
				`排查日志清零全部 JS/Vue/原生异常后重录`,
			)
		}

		// 8. Frame-by-frame human/critic visual inspection proof
		const notes = Array.isArray(entry.frameNotes) ? entry.frameNotes : []
		const hasConcreteFrameCitation = notes.some((line) => typeof line === 'string' && frameRefRe.test(line))
		if (notes.length === 0 || !hasConcreteFrameCitation) {
			fail(
				'MissingFrameByFrameReview',
				loc,
				`缺少带具体帧号/时间刻度的逐帧肉眼审查记录（frameNotes 必须引用如 F01 / F24 / 2.40s）`,
				`用 read_file 逐张肉眼审阅 ${filmstripPath || 'filmstrip.png'} 后将逐帧观察写入 frameNotes`,
			)
		}
		if (entry.criticVerdict !== 'APPROVE') {
			fail(
				'MissingFrameByFrameReview',
				loc,
				`独立 Critic 未签发 APPROVE（criticVerdict="${entry.criticVerdict || '<missing>'}"）`,
				`拉起独立上下文 Critic 逐张审图与核验源码，拿到 VERDICT: APPROVE 后再登记`,
			)
		}

		if (failures.length === beforeFailCount) platformStats[plat].passed++
		else platformStats[plat].failed++
	}
}

const summaryStr = platforms
	.map((p) => `${p}=${platformStats[p].passed}/${platformStats[p].total}`)
	.join(', ')
console.log(`four-platform-video-qa: ${summaryStr} (failures=${failures.length})`)

if (failures.length > 0) {
	for (const f of failures.slice(0, 40)) {
		console.error(`FAIL: [${f.ruleId}] ${f.loc} — 原因：${f.reason}`)
		console.error(`      修复：${f.fix}`)
	}
	if (failures.length > 40) {
		console.error(`... 其余 ${failures.length - 40} 条违例已省略`)
	}
	process.exit(1)
}
console.log('FOUR_PLATFORM_VIDEO_QA_PASS')
