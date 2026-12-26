#!/usr/bin/env node
/**
 * 四端录屏逐帧运动分析门禁（HarmonyOS / Android 真机 / iOS 模拟器 / 微信小程序）：
 * 依赖本机 ffmpeg，按目标 FPS 抽帧 + 原生 RGB24 像素流计算帧级硬指标，自动压印帧号/时间戳水印并输出
 * 高可读序列帧拼图（filmstrip.png）供人工与独立 Critic 通过 read_file 逐帧肉眼审查：
 *
 * 1. Route Assertion（--expected-route 与 --actual-route 强一致，防切页失败/键盘吞路由）
 * 2. Min-Frames & Corrupt-Video Guard（总帧数 >= --min-frames，默认 10，防截断坏视频/静止截图冒充）
 * 3. Blank-Frame Budget（跳转连续白帧数 <= maxBlankFrames，默认 2 帧）
 * 4. Anti-Static Real-Interaction Guard（全屏 diffPrev > 1.2 或 6×4 局部网格 maxGridDiff >= 2.5，防零交互静止录屏）
 * 5. Freeze / ANR Detector（活跃交互区间内连续冻结时长 <= maxFreezeMs，默认 400ms）
 * 6. Fling Blank-Area Detector（快滑期间视口中段空白占比 <= maxFlingBlankPct，默认 25%）
 * 7. Static-Region Jitter Detector（输入/聚焦期间静态参照条位移抖动 <= maxJitterPx，默认 1px）
 * 8. SHA-256 Evidence Binding（输出 videoSha256 / filmstripSha256 供四端台账防篡改与防跨页复用校验）
 *
 * 用法：
 *   node scripts/video-motion-gate.mjs --video <in.mp4> --out-dir <dir> --name <case> \
 *     [--platform harmony|android|ios|mp-weixin] [--expected-route /pages/...] [--actual-route /pages/...] \
 *     [--actions-count 2] [--fps 10] [--mode jump|motion|fling|jitter] [--min-frames 10] \
 *     [--max-blank-frames 2] [--max-freeze-ms 400] [--max-fling-blank-pct 25] [--max-jitter-px 1] \
 *     [--cols 6] [--rows 2] [--no-watermark] [--allow-static]
 */
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const FFMPEG = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg'

const argv = process.argv.slice(2)
function getArg(flag, fallback = '') {
	const i = argv.indexOf(flag)
	return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback
}
function hasFlag(flag) {
	return argv.includes(flag)
}
function normalizeRoute(r) {
	return String(r || '')
		.trim()
		.replace(/^\/+/, '')
		.replace(/\?.*$/, '')
		.replace(/\.uvue$/, '')
}
function sha256File(p) {
	if (!p || !fs.existsSync(p)) return ''
	return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
}

const videoPath = getArg('--video')
const framesDirArg = getArg('--frames-dir')
const outDir = getArg('--out-dir')
const caseName = getArg('--name', 'motion-case')
const platform = getArg('--platform', 'unknown')
const expectedRoute = normalizeRoute(getArg('--expected-route', ''))
const actualRoute = normalizeRoute(getArg('--actual-route', ''))
const actionsExecuted = Number(getArg('--actions-count', '-1'))
const fps = Math.max(4, Number(getArg('--fps', '12')) || 12)
const mode = getArg('--mode', 'motion') // jump | motion | fling | jitter
const minFrames = Math.max(2, Number(getArg('--min-frames', '10')) || 10)
const maxBlankFrames = Number(getArg('--max-blank-frames', '2'))
const maxFreezeMs = Number(getArg('--max-freeze-ms', '400'))
const maxFlingBlankPct = Number(getArg('--max-fling-blank-pct', '25'))
const maxFlingBandPct = Number(getArg('--max-fling-band-pct', '35'))
const maxJitterPx = Number(getArg('--max-jitter-px', '1'))
const tileCols = Number(getArg('--cols', '6'))
const tileRows = Number(getArg('--rows', '2'))
const noWatermark = hasFlag('--no-watermark')
const allowStatic = hasFlag('--allow-static')

if ((!videoPath && !framesDirArg) || !outDir) {
	console.error(
		'Usage: node scripts/video-motion-gate.mjs (--video in.mp4 | --frames-dir dir) --out-dir out --name case [--platform android|ios|mp-weixin|harmony] [--expected-route /pages/...] [--actual-route /pages/...]',
	)
	process.exit(2)
}

fs.mkdirSync(outDir, { recursive: true })
const framesDir = framesDirArg ? path.resolve(framesDirArg) : path.join(outDir, `${caseName}-frames`)
fs.mkdirSync(framesDir, { recursive: true })

if (videoPath) {
	if (!fs.existsSync(videoPath) || fs.statSync(videoPath).size === 0) {
		console.error(`FAIL [VideoMotionGate] ${caseName}: video missing or empty (${videoPath})`)
		process.exit(1)
	}
	for (const f of fs.readdirSync(framesDir)) {
		if (f.endsWith('.png')) fs.unlinkSync(path.join(framesDir, f))
	}
	execFileSync(
		FFMPEG,
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-y',
			'-i',
			videoPath,
			'-vf',
			`fps=${fps},scale=360:-2`,
			path.join(framesDir, 'frame_%04d.png'),
		],
		{ stdio: 'inherit' },
	)
}

const frameFiles = fs
	.readdirSync(framesDir)
	.filter((f) => f.endsWith('.png'))
	.sort()
	.map((f) => path.join(framesDir, f))

if (frameFiles.length === 0) {
	console.error(`FAIL [VideoMotionGate] ${caseName}: no frames extracted`)
	process.exit(1)
}

// Decode each frame to uniform 180x320 RGB24 via ffmpeg for zero-dependency fast pixel math
const W = 180
const H = 320

function decodeFrameRgb(pngPath, w = W, h = H) {
	return execFileSync(
		FFMPEG,
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-i',
			pngPath,
			'-vf',
			`scale=${w}:${h}:flags=bilinear`,
			'-f',
			'rawvideo',
			'-pix_fmt',
			'rgb24',
			'pipe:1',
		],
		{ maxBuffer: 8 * 1024 * 1024 },
	)
}

function probePngSize(pngPath) {
	// Read PNG IHDR width/height directly from bytes 16..23 (zero subprocess overhead)
	const fd = fs.openSync(pngPath, 'r')
	const header = Buffer.alloc(24)
	fs.readSync(fd, header, 0, 24, 0)
	fs.closeSync(fd)
	const w = header.readUInt32BE(16)
	const h = header.readUInt32BE(20)
	return { w: w > 0 ? w : 360, h: h > 0 ? h : 640 }
}

// Minimal 5x7 crisp bitmap pixel font for frame/time watermark (0..9, F, ., s, space)
const FONT_5X7 = {
	'0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
	'1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
	'2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
	'3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
	'4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
	'5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
	'6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
	'7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
	'8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
	'9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
	F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
	'.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
	s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
	' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
}

function writeWatermarkedTile(srcPng, dstPng, label) {
	const { w: rawW, h: rawH } = probePngSize(srcPng)
	const tw = 240
	const th = Math.max(120, Math.round((rawH * tw) / rawW / 2) * 2)
	const buf = decodeFrameRgb(srcPng, tw, th)
	const scale = 2
	const charW = 6 * scale
	const textW = label.length * charW
	const padX = 6
	const padY = 5
	const boxW = Math.min(tw - 4, textW + padX * 2)
	const boxH = Math.min(th - 4, 7 * scale + padY * 2)
	// Draw dark badge background at (4, 4)
	for (let y = 4; y < 4 + boxH; y++) {
		for (let x = 4; x < 4 + boxW; x++) {
			const i = (y * tw + x) * 3
			buf[i] = Math.round(buf[i] * 0.16 + 15 * 0.84)
			buf[i + 1] = Math.round(buf[i + 1] * 0.16 + 16 * 0.84)
			buf[i + 2] = Math.round(buf[i + 2] * 0.16 + 22 * 0.84)
		}
	}
	// Draw crisp white bitmap glyphs
	for (let c = 0; c < label.length; c++) {
		const glyph = FONT_5X7[label[c]] || FONT_5X7[' ']
		const gx0 = 4 + padX + c * charW
		const gy0 = 4 + padY
		for (let gy = 0; gy < 7; gy++) {
			for (let gx = 0; gx < 5; gx++) {
				if (glyph[gy][gx] !== '1') continue
				for (let sy = 0; sy < scale; sy++) {
					for (let sx = 0; sx < scale; sx++) {
						const px = gx0 + gx * scale + sx
						const py = gy0 + gy * scale + sy
						if (px >= 0 && px < tw && py >= 0 && py < th) {
							const i = (py * tw + px) * 3
							buf[i] = 255
							buf[i + 1] = 255
							buf[i + 2] = 255
						}
					}
				}
			}
		}
	}
	execFileSync(
		FFMPEG,
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-y',
			'-f',
			'rawvideo',
			'-pix_fmt',
			'rgb24',
			'-s',
			`${tw}x${th}`,
			'-i',
			'pipe:0',
			'-frames:v',
			'1',
			dstPng,
		],
		{ input: buf, stdio: ['pipe', 'ignore', 'inherit'] },
	)
}

const rgbFrames = frameFiles.map((p) => decodeFrameRgb(p, W, H))

// Region helpers (ignore top 10% status/nav bar and bottom 6% home indicator)
const contentY0 = Math.floor(H * 0.14)
const contentY1 = Math.floor(H * 0.92)
const midY0 = Math.floor(H * 0.25)
const midY1 = Math.floor(H * 0.8)

function analyzeContentFrame(buf) {
	let sum = 0
	let sumSq = 0
	let count = 0
	const sampleIdx = (midY0 * W + 4) * 3
	const bgR = buf[sampleIdx]
	const bgG = buf[sampleIdx + 1]
	const bgB = buf[sampleIdx + 2]
	let midSameBg = 0
	let midTotal = 0
	let maxBlankRun = 0
	let curBlankRun = 0
	let midScanRows = 0

	for (let y = contentY0; y < contentY1; y += 2) {
		const inMid = y >= midY0 && y < midY1
		let rowTotal = 0
		let rowSameBg = 0
		let rowMinLum = 255
		let rowMaxLum = 0
		const rowEdgeIdx = (y * W + 10) * 3
		const rowBgR = buf[rowEdgeIdx]
		const rowBgG = buf[rowEdgeIdx + 1]
		const rowBgB = buf[rowEdgeIdx + 2]
		for (let x = 6; x < W - 6; x += 2) {
			const i = (y * W + x) * 3
			const r = buf[i]
			const g = buf[i + 1]
			const b = buf[i + 2]
			const lum = 0.299 * r + 0.587 * g + 0.114 * b
			sum += lum
			sumSq += lum * lum
			count++
			if (inMid) {
				midTotal++
				if (Math.abs(r - bgR) <= 6 && Math.abs(g - bgG) <= 6 && Math.abs(b - bgB) <= 6) {
					midSameBg++
				}
				if (x >= 14 && x < W - 14) {
					rowTotal++
					if (lum < rowMinLum) rowMinLum = lum
					if (lum > rowMaxLum) rowMaxLum = lum
					if (Math.abs(r - rowBgR) <= 6 && Math.abs(g - rowBgG) <= 6 && Math.abs(b - rowBgB) <= 6) {
						rowSameBg++
					}
				}
			}
		}
		if (inMid) {
			midScanRows++
			const isBlankRow = rowTotal > 0 && (rowSameBg / rowTotal >= 0.97 || rowMaxLum - rowMinLum < 12)
			if (isBlankRow) {
				curBlankRun++
				if (curBlankRun > maxBlankRun) maxBlankRun = curBlankRun
			} else {
				curBlankRun = 0
			}
		}
	}
	const mean = count > 0 ? sum / count : 0
	const variance = count > 0 ? Math.max(0, sumSq / count - mean * mean) : 0
	const stdDev = Math.sqrt(variance)
	const midBlankPct = midTotal > 0 ? (midSameBg / midTotal) * 100 : 100
	const blankBandPct = midScanRows > 0 ? (maxBlankRun / midScanRows) * 100 : 100
	return { stdDev, midBlankPct, blankBandPct, isBlank: stdDev < 6.5 }
}

function frameDiffStats(a, b) {
	// Whole-screen mean diff + 6x4 local grid max cell diff (catches small-widget clicks while rejecting static videos)
	const GRID_R = 6
	const GRID_C = 4
	const cellSum = new Float64Array(GRID_R * GRID_C)
	const cellN = new Uint32Array(GRID_R * GRID_C)
	const spanY = Math.max(1, contentY1 - contentY0)
	const spanX = Math.max(1, W - 12)
	let diff = 0
	let n = 0
	for (let y = contentY0; y < contentY1; y += 2) {
		const gr = Math.min(GRID_R - 1, Math.floor(((y - contentY0) * GRID_R) / spanY))
		for (let x = 6; x < W - 6; x += 2) {
			const gc = Math.min(GRID_C - 1, Math.floor(((x - 6) * GRID_C) / spanX))
			const i = (y * W + x) * 3
			const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
			diff += d
			n += 3
			const ci = gr * GRID_C + gc
			cellSum[ci] += d
			cellN[ci] += 3
		}
	}
	let maxGridDiff = 0
	for (let k = 0; k < cellSum.length; k++) {
		if (cellN[k] > 0) {
			const m = cellSum[k] / cellN[k]
			if (m > maxGridDiff) maxGridDiff = m
		}
	}
	return { meanDiff: n > 0 ? diff / n : 0, maxGridDiff }
}

function staticStripCentroidY(buf) {
	const y0 = Math.floor(H * 0.12)
	const y1 = Math.floor(H * 0.22)
	let weighted = 0
	let total = 0
	for (let y = y0; y < y1; y++) {
		let rowEdge = 0
		for (let x = 10; x < W - 10; x++) {
			const i = (y * W + x) * 3
			const j = (y * W + (x - 1)) * 3
			rowEdge += Math.abs(buf[i] - buf[j]) + Math.abs(buf[i + 1] - buf[j + 1]) + Math.abs(buf[i + 2] - buf[j + 2])
		}
		weighted += y * rowEdge
		total += rowEdge
	}
	return total > 100 ? weighted / total : 0
}

const frameStats = rgbFrames.map((buf, idx) => {
	const st = analyzeContentFrame(buf)
	const df = idx > 0 ? frameDiffStats(rgbFrames[idx - 1], buf) : { meanDiff: 0, maxGridDiff: 0 }
	const refY = staticStripCentroidY(buf)
	return {
		frame: idx + 1,
		timeMs: Math.round((idx * 1000) / fps),
		stdDev: Math.round(st.stdDev * 100) / 100,
		midBlankPct: Math.round(st.midBlankPct * 10) / 10,
		blankBandPct: Math.round(st.blankBandPct * 10) / 10,
		isBlank: st.isBlank,
		diffPrev: Math.round(df.meanDiff * 100) / 100,
		maxGridDiff: Math.round(df.maxGridDiff * 100) / 100,
		refY: Math.round(refY * 100) / 100,
	}
})

// Metric 1: Max consecutive blank frames
let maxConsecutiveBlank = 0
let curBlank = 0
for (const s of frameStats) {
	if (s.isBlank) {
		curBlank++
		if (curBlank > maxConsecutiveBlank) maxConsecutiveBlank = curBlank
	} else {
		curBlank = 0
	}
}

// Metric 2: Motion & local-motion detection + mid-motion freeze
const motionIndices = frameStats.filter((s) => s.diffPrev > 1.2).map((s) => s.frame - 1)
const localMotionIndices = frameStats.filter((s) => s.maxGridDiff >= 2.5).map((s) => s.frame - 1)
let maxMidFreezeFrames = 0
if (motionIndices.length >= 2) {
	const firstM = motionIndices[0]
	const lastM = motionIndices[motionIndices.length - 1]
	let curFreeze = 0
	for (let i = firstM; i <= lastM; i++) {
		if (frameStats[i].diffPrev < 0.35 && frameStats[i].maxGridDiff < 3.0) {
			curFreeze++
			if (curFreeze > maxMidFreezeFrames) maxMidFreezeFrames = curFreeze
		} else {
			curFreeze = 0
		}
	}
}
const maxMidFreezeMs = Math.round((maxMidFreezeFrames * 1000) / fps)
const hadAnyMotion = motionIndices.length > 0
const hadRealInteraction = motionIndices.length > 0 || localMotionIndices.length > 0

// Metric 3: Mid-viewport fling blank surge over static baseline + largest contiguous empty horizontal band
const baselineBlankPct = frameStats.length > 0 ? frameStats[0].midBlankPct : 0
let peakFlingBlankPct = 0
let peakFlingBlankDeltaPct = 0
let peakBlankBandPct = 0
for (const s of frameStats) {
	if (s.midBlankPct > peakFlingBlankPct) peakFlingBlankPct = s.midBlankPct
	const delta = Math.max(0, Math.round((s.midBlankPct - baselineBlankPct) * 10) / 10)
	if (delta > peakFlingBlankDeltaPct) peakFlingBlankDeltaPct = delta
	if (s.blankBandPct > peakBlankBandPct) peakBlankBandPct = s.blankBandPct
}

// Metric 4: Static reference jitter in px
const refYs = frameStats.map((s) => s.refY).filter((v) => v > 0)
const maxJitterAnalysisPx = refYs.length > 1 ? Math.max(...refYs) - Math.min(...refYs) : 0
const estimatedJitterPx = Math.round(maxJitterAnalysisPx * (844 / H) * 100) / 100

// Generate watermarked keyframe filmstrip PNG (evenly sampled across 100% of duration)
const maxTiles = Math.min(frameFiles.length, tileCols * tileRows)
const sampledDir = path.join(outDir, `${caseName}-sampled`)
fs.rmSync(sampledDir, { recursive: true, force: true })
fs.mkdirSync(sampledDir, { recursive: true })
let sampledCount = 0
for (let k = 0; k < maxTiles; k++) {
	const idx = maxTiles == 1 ? 0 : Math.round((k * (frameFiles.length - 1)) / (maxTiles - 1))
	sampledCount++
	const dst = path.join(sampledDir, `s_${String(sampledCount).padStart(3, '0')}.png`)
	if (noWatermark) {
		fs.copyFileSync(frameFiles[idx], dst)
	} else {
		const fNum = String(idx + 1).padStart(2, '0')
		const tSec = (idx / fps).toFixed(2)
		writeWatermarkedTile(frameFiles[idx], dst, `F${fNum} ${tSec}s`)
	}
}
const actualRows = Math.max(1, Math.ceil(sampledCount / tileCols))
const filmstripPath = path.join(outDir, `${caseName}-filmstrip.png`)
execFileSync(
	FFMPEG,
	[
		'-hide_banner',
		'-loglevel',
		'error',
		'-y',
		'-framerate',
		'1',
		'-i',
		path.join(sampledDir, 's_%03d.png'),
		'-vf',
		`${noWatermark ? 'scale=240:-2,' : ''}tile=${tileCols}x${actualRows}:padding=4:margin=4:color=0x222226`,
		'-frames:v',
		'1',
		filmstripPath,
	],
	{ stdio: 'inherit' },
)
fs.rmSync(sampledDir, { recursive: true, force: true })

// Evaluate hard gate assertions
const failures = []
const routeChecked = expectedRoute.length > 0
const routeMatched = !routeChecked || (actualRoute.length > 0 && actualRoute === expectedRoute)
if (routeChecked && !routeMatched) {
	failures.push(`RouteMismatch: expected="${expectedRoute}" actual="${actualRoute || '<missing>'}"`)
}
if (frameFiles.length < minFrames) {
	failures.push(`InsufficientFrames: ${frameFiles.length} < minFrames ${minFrames}`)
}
if (maxConsecutiveBlank > maxBlankFrames) {
	failures.push(`BlankFrames=${maxConsecutiveBlank} > budget ${maxBlankFrames}`)
}
if (!allowStatic && (mode === 'motion' || mode === 'jump' || mode === 'fling') && !hadRealInteraction) {
	failures.push(
		`StaticVideoNoInteraction: 0 global motion frames and 0 local-grid motion frames across ${frameFiles.length} frames`,
	)
}
if (mode === 'motion' && maxMidFreezeMs > maxFreezeMs) {
	failures.push(`MidMotionFreeze=${maxMidFreezeMs}ms > budget ${maxFreezeMs}ms`)
}
if (mode === 'fling' && peakFlingBlankDeltaPct > maxFlingBlankPct) {
	failures.push(
		`FlingBlankDelta=+${peakFlingBlankDeltaPct}% > budget +${maxFlingBlankPct}% (baseline=${baselineBlankPct}%, peak=${peakFlingBlankPct}%)`,
	)
}
if (mode === 'fling' && peakBlankBandPct > maxFlingBandPct) {
	failures.push(`FlingBlankBand=${peakBlankBandPct}% > budget ${maxFlingBandPct}%`)
}
if (mode === 'jitter' && estimatedJitterPx > maxJitterPx) {
	failures.push(`StaticRefJitter=${estimatedJitterPx}px > budget ${maxJitterPx}px`)
}

const videoSha256 = videoPath ? sha256File(videoPath) : ''
const videoBytes = videoPath && fs.existsSync(videoPath) ? fs.statSync(videoPath).size : 0
const filmstripSha256 = sha256File(filmstripPath)
const filmstripBytes = fs.existsSync(filmstripPath) ? fs.statSync(filmstripPath).size : 0

const report = {
	caseName,
	platform,
	mode,
	fps,
	expectedRoute,
	actualRoute,
	routeMatched,
	actionsExecuted: actionsExecuted >= 0 ? actionsExecuted : null,
	watermarked: !noWatermark,
	totalFrames: frameFiles.length,
	videoPath: videoPath ? path.resolve(videoPath) : '',
	videoBytes,
	videoSha256,
	filmstripPath: path.resolve(filmstripPath),
	filmstripBytes,
	filmstripSha256,
	metrics: {
		maxConsecutiveBlank,
		hadAnyMotion,
		hadRealInteraction,
		motionFrameCount: motionIndices.length,
		localMotionFrameCount: localMotionIndices.length,
		maxMidFreezeMs,
		baselineBlankPct,
		peakFlingBlankPct,
		peakFlingBlankDeltaPct,
		peakBlankBandPct,
		estimatedJitterPx,
	},
	thresholds: { minFrames, maxBlankFrames, maxFreezeMs, maxFlingBlankPct, maxFlingBandPct, maxJitterPx },
	verdict: failures.length === 0 ? 'PASS' : 'FAIL',
	failures,
	frames: frameStats,
}

const reportPath = path.join(outDir, `${caseName}-motion-report.json`)
fs.writeFileSync(reportPath, JSON.stringify(report, null, '\t') + '\n')

console.log(
	`VIDEO_MOTION_GATE [${report.verdict}] ${caseName} (platform=${platform}, mode=${mode}, frames=${frameFiles.length}, routeOk=${routeMatched}): blank=${maxConsecutiveBlank}, motion=${motionIndices.length}, localMotion=${localMotionIndices.length}, freeze=${maxMidFreezeMs}ms, flingDelta=+${peakFlingBlankDeltaPct}% (band=${peakBlankBandPct}%), jitter=${estimatedJitterPx}px -> ${filmstripPath}`,
)
if (failures.length > 0) {
	for (const f of failures) console.error(`  FAIL: ${f}`)
	process.exit(1)
}
