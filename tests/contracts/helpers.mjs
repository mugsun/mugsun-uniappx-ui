/**
 * Playwright 真实运行态契约回归辅助库（严禁 mock 组件逻辑）
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

export function comparePngFiles(actualPath, goldenPath, diffOutPath, maxDiffPct = 0.15) {
	if (!Number.isFinite(maxDiffPct) || maxDiffPct < 0 || maxDiffPct > 100) {
		throw new RangeError(`invalid maxDiffPct: ${maxDiffPct} (expected finite number in [0, 100])`)
	}
	const actual = PNG.sync.read(fs.readFileSync(actualPath))
	const golden = PNG.sync.read(fs.readFileSync(goldenPath))
	if (actual.width !== golden.width || actual.height !== golden.height) {
		if (diffOutPath && fs.existsSync(diffOutPath)) {
			fs.rmSync(diffOutPath, { force: true })
		}
		return {
			pass: false,
			reason: `dimension mismatch: actual=${actual.width}x${actual.height}, golden=${golden.width}x${golden.height}`,
			width: actual.width,
			height: actual.height,
			diffPixels: actual.width * actual.height,
			diffPct: 100,
			diffPath: null,
		}
	}
	const { width, height } = actual
	const totalPixels = width * height
	if (totalPixels <= 0) {
		if (diffOutPath && fs.existsSync(diffOutPath)) {
			fs.rmSync(diffOutPath, { force: true })
		}
		return {
			pass: false,
			reason: `invalid image dimensions: ${width}x${height}`,
			width,
			height,
			diffPixels: 0,
			diffPct: 100,
			diffPath: null,
		}
	}
	const diff = new PNG({ width, height })
	const diffPixels = pixelmatch(golden.data, actual.data, diff.data, width, height, {
		threshold: 0.1,
		includeAA: false,
	})
	const rawDiffPct = (diffPixels / totalPixels) * 100
	const diffPct = Number(rawDiffPct.toFixed(4))
	const pass = maxDiffPct === 0 ? diffPixels === 0 : rawDiffPct <= maxDiffPct
	let writtenDiff = null
	if (!pass && diffOutPath) {
		fs.mkdirSync(path.dirname(diffOutPath), { recursive: true })
		fs.writeFileSync(diffOutPath, PNG.sync.write(diff))
		writtenDiff = diffOutPath
	} else if (diffOutPath && fs.existsSync(diffOutPath)) {
		fs.rmSync(diffOutPath, { force: true })
	}
	return {
		pass,
		reason: pass ? '' : `pixel diff ${rawDiffPct.toFixed(6)}% (${diffPixels}/${totalPixels} px) > ${maxDiffPct}%`,
		width,
		height,
		diffPixels,
		diffPct,
		diffPath: writtenDiff,
	}
}

export function parseRgb(raw) {
	if (!raw || typeof raw !== 'string') return null
	const m = raw.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/)
	if (!m) return null
	return {
		r: Number(m[1]),
		g: Number(m[2]),
		b: Number(m[3]),
		a: m[4] != null ? Number(m[4]) : 1,
	}
}

export function relLuminance(rgb) {
	const toLinear = (c) => {
		const s = c / 255
		return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
	}
	return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b)
}

export function contrastRatio(fg, bg) {
	const l1 = relLuminance(fg)
	const l2 = relLuminance(bg)
	const hi = Math.max(l1, l2)
	const lo = Math.min(l1, l2)
	return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2))
}

export function assert(cond, msg) {
	if (!cond) {
		throw new Error('ASSERTION_FAILED: ' + msg)
	}
}

export async function setAppStorage(page, baseUrl, entries) {
	await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
	await page.evaluate((map) => {
		for (const [k, v] of Object.entries(map)) {
			if (v == null) {
				localStorage.removeItem(k)
			} else {
				localStorage.setItem(k, JSON.stringify({ type: 'string', data: String(v) }))
			}
		}
	}, entries)
}

export async function openHashPage(page, baseUrl, hashRoute, waitSelector, waitMs = 450) {
	await page.goto('about:blank')
	const url = baseUrl.replace(/\/$/, '') + '/#/' + hashRoute.replace(/^\/+/, '')
	await page.goto(url, { waitUntil: 'domcontentloaded' })
	if (waitSelector) {
		await page.waitForSelector(waitSelector, { timeout: 15000 })
	}
	if (waitMs > 0) {
		await page.waitForTimeout(waitMs)
	}
}

/** 运行真实源码级 TS 模块隔离测试（仅替换 vue ref / uni 宿主接口以做 spy，不 mock 组件库业务源码） */
export async function loadCommonModules(repoRoot, fileSpecs) {
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-contract-mod-'))
	const vueStub = `export function ref(v) { return { value: v } }
export function nextTick(fn) { if (fn) fn(); return Promise.resolve() }
export function getCurrentInstance() { return null }
export function onMounted() {}
export function onUnmounted() {}
`
	fs.writeFileSync(path.join(tmp, 'vue-stub.mjs'), vueStub)
	const copied = new Set()
	const queue = [...fileSpecs]
	while (queue.length > 0) {
		const [srcRel, dstName] = queue.shift()
		if (copied.has(dstName)) continue
		copied.add(dstName)
		const absSrc = path.resolve(repoRoot, srcRel)
		let code = fs.readFileSync(absSrc, 'utf8')
		const localRe = /from '\.\/([a-z0-9-]+)'/g
		let m
		while ((m = localRe.exec(code)) !== null) {
			const sibling = m[1] + '.ts'
			if (!copied.has(sibling)) {
				const sibSrc = path.join(path.dirname(absSrc), sibling)
				if (fs.existsSync(sibSrc)) {
					queue.push([path.relative(repoRoot, sibSrc), sibling])
				}
			}
		}
		code = code.replace(/from 'vue'/g, "from './vue-stub.mjs'")
		code = code.replace(/from '\.\.\/\.\.\/common\/i18n'/g, "from './i18n.ts'")
		code = code.replace(/from '\.\.\/ms-ui\/common\/i18n'/g, "from './i18n.ts'")
		code = code.replace(/from '\.\/([a-z0-9-]+)'/g, "from './$1.ts'")
		fs.writeFileSync(path.join(tmp, dstName), code)
	}
	return {
		dir: tmp,
		importMod: (name) => import(path.join(tmp, name)),
		cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }),
	}
}
