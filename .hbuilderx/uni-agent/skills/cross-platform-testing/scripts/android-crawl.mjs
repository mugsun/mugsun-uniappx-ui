#!/usr/bin/env node
// Run after launching the project on a real device and starting Vapor DevTools.
// node android-crawl.mjs --project . --out /tmp/android-qa [--port 1234] [--resume]
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { PNG } from 'pngjs'
import { readRoutes } from './routes.mjs'
import { ADB, androidDevices, androidSessionPort, createAndroidDriver, attr, findAll, sleep } from './android-driver.mjs'
import { readCrawlTree } from './crawl-tree.mjs'

const tailOrder = ['pages/demo/media/webview', 'pages/demo/media/camera', 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog']
export function selectRoutes(routes, only, skip) {
	const exclude = skip.split(',').map(s => s.trim()).filter(Boolean)
	return [...new Set(routes)].filter(route => route.includes(only) && !exclude.some(s => route.includes(s)))
		.sort((a, b) => tailOrder.indexOf(a) - tailOrder.indexOf(b))
}

const strict = /\b(?:FATAL EXCEPTION|Fatal signal|AndroidRuntimeException|TypeError|RangeError|ReferenceError|SyntaxError|NullPointerException|IllegalStateException|StackOverflowError|OutOfMemoryError|UnsatisfiedLinkError|UnhandledPromiseRejection|Uncaught|ANR in|WindowLeaked|onReceivedSslError)\b|Cannot read propert|is not a function|Maximum call stack size exceeded|运行时异常/i
const vendor = /^(?:Adreno\w*|libEGL|gralloc\w*|OpenGLRenderer|SurfaceFlinger|BufferQueueProducer|qdgralloc|EGL_emulation|MIUI\w*|Oplus\w*|Hw\w*|Vivo\w*)$/i
const runtimeFailure = /\b(?:[A-Z]\w*Error|JSException|JavaScriptException|JavascriptException|SIGABRT|SIGSEGV|SIGBUS)\b|\bError:/
const javaException = /\b(?!FileNotFoundException\b)[A-Z]\w*Exception\b|\bException:/
const runtimeMessage = /\b(?:native|js|runtime) (?:crash|exception|error)\b/i
const crash = /\b(?:crash(?:ed)?|fatal|abort(?:ed)?|ANR)\b/i
const avatarPage = 'pages/demo/display/avatar'

function unavailableGms(tag, message) {
	if (tag === 'cr_PlatformSer-Internal' && message === 'UsageReporting query failed') return true
	const prefix = tag === 'cr_PlatformSer-Internal'
		? 'Unable to determine Safe Browsing user opt-in preference.'
		: tag === 'cr_AwSupervisedUserDel' ? 'Unable to determine if restricted content blocking is required.' : null
	if (!prefix || !message.startsWith(prefix)) return false
	const api = tag === 'cr_PlatformSer-Internal' ? 'SafetyNet' : 'SafeBrowsing'
	const reason = prefix + ' Exception: com.google.android.gms.common.api.ApiException: 17: API: ' +
		api + '.API is not available on this device. Connection failed with: '
	if (!message.startsWith(reason)) return false
	const result = message.slice(reason.length)
	return !javaException.test(result) && /^ConnectionResult\{statusCode=API_UNAVAILABLE(?:,[^{}]*)?\}$/.test(result)
}

function knownDeviceNoise(tag, message, page) {
	if (crash.test(message) || /\bexception\b/i.test(message)) return false
	if (tag === 'IJankManager' && message === 'slideSceneEnd unknown scene 1000 mScene:-1') return true
	// Only failed service lookups are expected on devices without Play services.
	if (tag === 'cr_PlatformSer-Internal' || tag === 'cr_AwSupervisedUserDel') {
		return /\b(?:GMS(?:Core)?|Google Play services|com\.google\.android\.gms|supervis(?:ed|ion))\b/i.test(message) &&
			/\b(?:failed|missing|unavailable|not (?:available|installed|found|supported)|unable|cannot|could not|error checking)\b/i.test(message)
	}
	if (/^(?:ActivityThread|ActivityManager|ContentResolver|FontsContract)$/.test(tag) &&
		/\b(?:failed to find provider(?: info)? for|no provider found for)\s+com\.google\.android\.gms\.fonts\b/i.test(message)) return true

	// The avatar fallback demo deliberately requests one absent local image.
	if (page !== avatarPage) return false
	if (/\bhttps?:\/\//i.test(message) || /^(?:AndroidRuntime|libc|DEBUG|js|JSCore|uni-app)$/i.test(tag)) return false
	if (/open failed:/i.test(message) && !/open failed: ENOENT\b/.test(message)) return false
	if (tag === 'UniImageImpl') {
		return /^loadImage error,\s*url\s*=\s*file:\/\/\/[^,]*\/static\/not-exist\.png,\s*errMsg\s*=\s*(?:.*\/static\/not-exist\.png:\s*)?open failed: ENOENT\b/.test(message)
	}
	if (/\/static\/not-exist\.png(?=$|[\s:,'")\]])/.test(message)) {
		return /(?:FileNotFoundException|ENOENT|no such file|not found|failed to (?:load|open|decode)|load (?:failed|failure))/i.test(message)
	}
	// Some image decoders omit the path. Never extend this case to other pages or assets.
	return tag === 'unknown:f8' &&
		!message.includes('/') && /\blocal image\b/i.test(message) && /ENOENT|no such file/i.test(message)
}

function parseLog(line, pid) {
	// Strip only the logcat separator space. Fresco indents stack continuations.
	const match = /^\s*(?:\d{4}-)?\d\d-\d\d\s+[\d:.]+\s+(\d+)\s+\d+\s+([VDIWEF])\s+(unknown:f8|[^:]+)\s*: ?(.*)$/.exec(line)
	if (!match || match[1] !== String(pid)) return null
	return { level: match[2], tag: match[3].trim(), raw: match[4], message: match[4].trim() }
}

function classifyEntry(entry, page) {
	if (!entry) return null
	const { level, tag, message } = entry
	if (/WindowLeaked/i.test(tag + ' ' + message)) return 'windowLeaks'
	if (/onReceivedSslError/i.test(tag + ' ' + message)) return 'sslErrors'
	// Never ignore a runtime failure merely because it also names a demo asset.
	if (strict.test(message) || runtimeFailure.test(message) || runtimeMessage.test(message)) return 'strict'
	// OEM reflection probes and these two unavailable APIs can include Java exception names.
	if (level !== 'F' && vendor.test(tag) && !crash.test(message)) return null
	if (level === 'E' && !crash.test(message) && unavailableGms(tag, message)) return null
	if ((level === 'E' || level === 'F') && javaException.test(message)) return 'strict'
	if (level === 'W' && /StyleTransferManager/.test(tag + ' ' + message)) return 'styleWarnings'
	if (level !== 'E' && level !== 'F') return null
	if (level === 'E' && ((tag === 'UniPage' && /^calculateLayout\b/.test(message)) ||
		(tag === 'test' && /^onReady\b/.test(message)) || knownDeviceNoise(tag, message, page))) return null
	return 'appErrors'
}

export function classifyLog(line, pid, page) {
	return classifyEntry(parseLog(line, pid), page)
}

const missingAvatar = /^java\.io\.FileNotFoundException:\s+(?:file:\/\/)?(?:\/[^:\r\n]*)?\/static\/not-exist\.png: open failed: ENOENT(?: \(No such file or directory\))?$/
const missingCause = /^Caused by: android\.system\.ErrnoException: open failed: ENOENT(?: \(No such file or directory\))?$/

// One input may resolve a previous header and report a new error. Keep no raw logs.
export function createLogClassifier(pid, page) {
	let pending = false, inStack = false
	function flush() {
		const kinds = pending ? ['appErrors'] : []
		pending = inStack = false
		return kinds
	}
	function push(line) {
		const entry = parseLog(line, pid)
		const kind = classifyEntry(entry, page)
		const fresco = page === avatarPage && entry?.level === 'E' && entry.tag === 'unknown:f8'
		if (pending && fresco && !kind && missingAvatar.test(entry.message)) {
			pending = false
			inStack = true
			return []
		}
		if (inStack && fresco && !crash.test(entry.message) && (missingCause.test(entry.message) ||
			(kind === 'appErrors' && /^\s+(?:at |\.\.\. \d+ more$)/.test(entry.raw)))) return []
		const kinds = flush()
		if (fresco && /^Error loading \d+$/.test(entry.message)) pending = true
		else if (kind) kinds.push(kind)
		return kinds
	}
	return { push, flush }
}

// Start before navigation, keep stderr separate, and never persist raw device messages.
async function logcat(serial, pid, page) {
	const child = spawn(ADB, ['-s', serial, 'logcat', '-v', 'threadtime', '-T', '1', '--pid=' + pid], { stdio: ['ignore', 'pipe', 'pipe'] })
	const counts = { strict: 0, appErrors: 0, windowLeaks: 0, sslErrors: 0, styleWarnings: 0 }
	const classifier = createLogClassifier(pid, page)
	let partial = '', broken = false, collecting = false, lines = 0
	const closed = once(child, 'close').catch(() => { broken = true })
	const countLine = line => {
		for (const kind of classifier.push(line)) counts[kind]++
		lines++
	}
	child.stderr.on('data', () => { broken = true })
	child.stdout.setEncoding('utf8').on('data', data => {
		const entries = (partial + data).split(/\r?\n/)
		partial = entries.pop()
		if (collecting) entries.forEach(countLine)
	})
	await sleep(200) // drain the pre-navigation line sent by -T 1
	partial = ''
	collecting = true
	return async () => {
		await sleep(200)
		if (child.exitCode != null || child.signalCode != null) broken = true
		child.kill()
		const timer = setTimeout(() => child.kill('SIGKILL'), 1500)
		await closed
		clearTimeout(timer)
		if (partial) countLine(partial)
		for (const kind of classifier.flush()) counts[kind]++
		return { logCaptureStatus: broken ? 'failed' : 'captured', logLines: lines, ...counts }
	}
}

function launchErrors(file, offset) {
	if (!file) return 0
	const fd = fs.openSync(file, 'r')
	try {
		const size = fs.fstatSync(fd).size
		if (size < offset) offset = 0
		const bytes = Buffer.alloc(size - offset)
		fs.readSync(fd, bytes, 0, bytes.length, offset)
		return bytes.toString().split('\n').filter(line => strict.test(line)).length
	} finally { fs.closeSync(fd) }
}

// Quantize RGB to discount small rasterization differences. Avoid the status and
// navigation bars. A blank lower half by itself is normal for short pages.
function region(png, x, y, w, h) {
	const right = Math.min(png.width, Math.floor(x + w))
	const bottom = Math.min(png.height, Math.floor(y + h))
	const bins = new Map()
	let total = 0, max = 0
	for (let j = Math.max(0, Math.ceil(y)); j < bottom; j += 2) {
		for (let i = Math.max(0, Math.ceil(x)); i < right; i += 2) {
			const k = 4 * (j * png.width + i)
			const color = (png.data[k] >> 4) * 256 + (png.data[k + 1] >> 4) * 16 + (png.data[k + 2] >> 4)
			const count = (bins.get(color) ?? 0) + 1
			bins.set(color, count)
			max = Math.max(max, count)
			total++
		}
	}
	return total < 64 ? null : { dominant: max / total, colors: bins.size, uniform: max / total >= 0.999 }
}

export function inspectPixels(png, box) {
	const { width: w, height: h } = png
	const content = region(png, w * .03, h * .13, w * .94, h * .78)
	const lower = region(png, w * .03, h * .45, w * .94, h * .46)
	const component = box && region(png, box.x, box.y, box.w, box.h)
	const gray = !content || !lower || (content.uniform && lower.uniform) || (lower.uniform && !!component?.uniform)
	return { content, lower, component, gray }
}

async function componentBox(driver, root, page) {
	const name = 'ms-' + page.split('/').at(-1)
	const target = findAll(root, n => attr(n, 'class').split(/\s+/).includes(name) || attr(n, 'id') === 'probe-' + name.slice(3))[0]
	if (!target) return null
	const box = driver.box(target.nodeId) // DevTools box-model, in CSS pixels
	if (!box || box.w < 32 || box.h < 24) return null
	const { scale, offsetY } = await driver.measure()
	return { x: box.x * scale, y: (box.y + offsetY) * scale, w: box.w * scale, h: box.h * scale }
}

function readDocument(driver, port, stat) {
	return readCrawlTree((node, depth) => {
		const action = node == null ? ['--action', 'get-document'] : ['--action', 'describe-node', '--node', String(node)]
		const result = driver.dev(['--command', 'dom', '--port', String(port), ...action, '--depth', String(depth)], 60000)
		return (node == null ? result.data?.root : result.data?.node) ?? null
	}, stat)
}

function options() {
	const strings = ['project', 'pages-json', 'out', 'serial', 'package', 'port', 'launch-log', 'only', 'skip', 'settle', 'theme', 'limit']
	const flags = ['resume', 'merge', 'help']
	const { values } = parseArgs({ options: Object.fromEntries([...strings, ...flags].map(k => [k, { type: flags.includes(k) ? 'boolean' : 'string' }])) })
	if (values.help) {
		console.log('node android-crawl.mjs ' + strings.map(k => '[--' + k + ' <value>]').join(' ') + ' [--resume] [--merge]')
		return null
	}
	for (const name of ['port', 'settle', 'limit']) {
		const v = values[name]
		if (v == null) continue
		if (!/^\d+$/.test(v) || !Number.isSafeInteger(+v) || (+v < 1 && name !== 'settle') || (name === 'port' && +v > 65535)) throw new Error('invalid --' + name)
	}
	if (values.theme && !['light', 'dark'].includes(values.theme)) throw new Error('invalid --theme')
	return values
}

async function main() {
	const args = options()
	if (!args) return
	const project = path.resolve(args.project ?? '.')
	const pkg = args.package ?? process.env.ANDROID_PKG ?? 'io.dcloud.uniappx'
	if (!/^[A-Za-z][\w]*(?:\.[\w]+)+$/.test(pkg)) throw new Error('invalid --package')
	const routes = readRoutes(args['pages-json'] ?? path.join(project, 'pages.json'))
	const pages = selectRoutes(routes, args.only ?? '', args.skip ?? '')
	if (!pages.length) throw new Error('no matching pages')
	const out = path.resolve(args.out ?? 'android-crawl')
	const file = path.join(out, 'report.json')
	const previous = (args.resume || args.merge) && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []
	const byPage = new Map(previous.map(r => [r.page, r]))
	const theme = args.theme ?? 'system'
	const shotPath = page => path.join(out, encodeURIComponent(page).replaceAll('%2F', '__') + '.png')
	const todo = pages.filter(page => {
		const old = byPage.get(page)
		return !(args.resume && old?.ok && old.theme === theme && old.package === pkg && fs.existsSync(shotPath(page)))
	}).slice(0, Number(args.limit ?? pages.length))
	if (!todo.length) return console.log('RESUME complete, no pending pages')
	const devices = args.serial ? [args.serial] : androidDevices()
	if (devices.length !== 1) throw new Error('connect one authorized device or specify --serial')
	const serial = devices[0]
	const port = Number(args.port ?? androidSessionPort(project, serial))
	if (!port) throw new Error('start Android Vapor DevTools for this project/device or pass --port')
	const driver = createAndroidDriver({ serial, port, home: routes[0] })
	const log = args['launch-log']
	if (log) fs.accessSync(log, fs.constants.R_OK)
	fs.mkdirSync(out, { recursive: true })
	const shell = (...cmd) => execFileSync(ADB, ['-s', serial, 'shell', ...cmd], { encoding: 'utf8', timeout: 15000, maxBuffer: 8 * 1024 * 1024, stdio: 'pipe' })
	const pidOf = () => {
		try { return shell('pidof', pkg).trim().split(/\s+/)[0] } catch { return '' }
	}
	let original
	let failed = 0
	try {
		if (args.theme) {
			original = /Night mode:\s*(yes|no|auto)\b/i.exec(shell('cmd', 'uimode', 'night'))?.[1]?.toLowerCase()
			if (!original) throw new Error('cannot safely restore device theme')
			shell('cmd', 'uimode', 'night', theme === 'dark' ? 'yes' : 'no')
			await sleep(1000)
		}
		for (const page of todo) {
			const pid = pidOf()
			if (!/^\d+$/.test(pid)) throw new Error('app is not running, relaunch before --resume')
			const rec = { page, package: pkg, theme, failures: [], navOk: false, routeOk: false, shotOk: false, treeOk: false }
			const started = Date.now()
			const off = log ? fs.statSync(log).size : 0
			const stop = await logcat(serial, pid, page)
			let phase = 'NAVIGATION'
			try {
				await driver.open(page, Number(args.settle ?? 1200))
				rec.navOk = true
				rec.route = driver.route()
				rec.routeOk = rec.route === page
				if (!rec.routeOk) rec.failures.push('ROUTE_MISMATCH')
				phase = 'DOM'
				const stat = { chunks: 0, lost: 0 }
				const root = readDocument(driver, port, stat)
				rec.nodes = findAll(root, () => true).length
				rec.treeOk = rec.nodes > 0 && !stat.lost
				rec.treeChunks = stat.chunks
				rec.treeLost = stat.lost
				if (!rec.treeOk) rec.failures.push('DOM_INCOMPLETE')
				phase = 'SCREENSHOT'
				const png = PNG.sync.read(await driver.shot(shotPath(page)))
				rec.shotOk = true
				const box = await componentBox(driver, root, page).catch(() => null)
				rec.pixels = inspectPixels(png, box)
				if (rec.pixels.gray) rec.failures.push('GRAY_SCREEN')
			} catch {
				rec.failures.push(phase + '_FAILED')
			} finally {
				Object.assign(rec, await stop())
			}
			if (pidOf() !== pid) rec.failures.push('PID_CHANGED')
			try {
				const focus = shell('dumpsys', 'window').split('\n').find(l => l.includes('mCurrentFocus='))
				if (!focus?.includes(' ' + pkg + '/')) rec.failures.push('FOCUS_LOST')
			} catch { rec.failures.push('FOCUS_UNKNOWN') }
			try { rec.launchErrors = launchErrors(log, off) } catch { rec.logCaptureStatus = 'failed' }
			if (rec.logCaptureStatus !== 'captured') rec.failures.push('LOG_CAPTURE_FAILED')
			rec.runtimeErrors = rec.strict + rec.appErrors + rec.windowLeaks + rec.sslErrors + (rec.launchErrors ?? 0)
			if (rec.runtimeErrors) rec.failures.push('RUNTIME_ERRORS')
			rec.ms = Date.now() - started
			rec.ok = !rec.failures.length
			if (!rec.ok) failed++
			byPage.set(page, rec)
			fs.writeFileSync(file + '.tmp', JSON.stringify([...byPage.values()], null, 2))
			fs.renameSync(file + '.tmp', file)
			console.log(rec.ok ? 'PASS' : 'FAIL', page, rec.failures.join(','), 'nodes=' + (rec.nodes ?? 0), 'styleWarnings=' + rec.styleWarnings)
		}
	} finally {
		if (original) {
			try {
				shell('cmd', 'uimode', 'night', original)
			} catch {
				console.error('ANDROID_THEME_RESTORE_FAILED: could not restore device theme')
				process.exitCode = 1
			}
		}
	}
	console.log('ANDROID_CRAWL', todo.length, 'pages,', failed, 'failed')
	if (failed) process.exitCode = 1
}

function isCliEntry() {
	if (!process.argv[1]) return false
	try {
		return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))
	} catch {
		return false
	}
}

if (isCliEntry()) {
	main().catch(e => {
		console.error('ANDROID_CRAWL_FAILED', e.cmd ? 'device command failed' : e.message)
		process.exitCode = 2
	})
}
