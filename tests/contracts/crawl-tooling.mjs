// Offline protocol fixtures. No real device or production QA records.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { classifyLog, createLogClassifier, selectRoutes, inspectPixels } from '../../.hbuilderx/uni-agent/skills/cross-platform-testing/scripts/android-crawl.mjs'
import { readCrawlTree } from '../../.hbuilderx/uni-agent/skills/cross-platform-testing/scripts/crawl-tree.mjs'
import { drainExternalReactions, installProtocolGuard } from '../../.hbuilderx/uni-agent/skills/cross-platform-testing/scripts/web-protocols.mjs'

const tools = fileURLToPath(new URL('../../.hbuilderx/uni-agent/skills/cross-platform-testing/scripts/', import.meta.url))
const route = 'pages/demo/basic/text', camera = 'pages/demo/media/camera', web = 'pages/demo/media/webview'
const dialog = 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog'
assert.deepEqual(selectRoutes([dialog, camera, route, web], '', ''), [route, web, camera, dialog])
assert.deepEqual(selectRoutes([route, web, camera], 'demo', 'camera,text'), [web])
const avatar = 'pages/demo/display/avatar'
const platformApi = 'E cr_PlatformSer-Internal: Unable to determine Safe Browsing user opt-in preference. Exception: com.google.android.gms.common.api.ApiException: 17: API: SafetyNet.API is not available on this device. Connection failed with: ConnectionResult{statusCode=API_UNAVAILABLE, ...}'
const supervisedApi = 'E cr_AwSupervisedUserDel: Unable to determine if restricted content blocking is required. Exception: com.google.android.gms.common.api.ApiException: 17: API: SafeBrowsing.API is not available on this device. Connection failed with: ConnectionResult{statusCode=API_UNAVAILABLE, ...}'
const usage = 'E cr_PlatformSer-Internal: UsageReporting query failed'
const predictiveBack = 'E OplusPredictiveBackController:  NoSuchMethodException '
const missingImage = 'E unknown:f8: java.io.FileNotFoundException: /data/data/.../www/static/not-exist.png: open failed: ENOENT (No such file or directory)'
const uniImage = 'E UniImageImpl: loadImage error,url = file:///data/data/.../www/static/not-exist.png,errMsg = .../static/not-exist.png: open failed: ENOENT (No such file or directory)'
const frescoStack = [
	'E unknown:f8: \tat libcore.io.IoBridge.open(IoBridge.java:574)',
	'E unknown:f8: \tat java.io.FileInputStream.<init>(FileInputStream.java:160)',
	'E unknown:f8: \tat com.facebook.imagepipeline.producers.LocalFileFetchProducer.getEncodedImage(LocalFileFetchProducer.java:42)',
	'E unknown:f8: Caused by: android.system.ErrnoException: open failed: ENOENT (No such file or directory)',
	'E unknown:f8: \tat libcore.io.Linux.open(Native Method)',
	'E unknown:f8: \t... 11 more',
]
const logLine = msg => '01-02 03:04:05.000 12 34 ' + msg
const frescoDemo = ['E unknown:f8: Error loading 48', missingImage, ...frescoStack, uniImage]
for (const [msg, expected, page] of [
	[predictiveBack, null, route], [usage, null, web], [platformApi, null, web], [supervisedApi, null, web],
	[predictiveBack.replace(/^E /, 'W '), null, route],
	['E OplusPredictiveBackController: NullPointerException', 'strict', route],
	['E OplusPredictiveBackController: FATAL EXCEPTION: main', 'strict', route],
	['E OplusPredictiveBackController: JSException: v1', 'strict', route],
	['E app: NoSuchMethodException', 'strict', route],
	['E IJankManager: slideSceneEnd unknown scene 1000 mScene:-1', null],
	['E IJankManager: slideSceneEnd unknown scene 1001 mScene:-1', 'appErrors'],
	['E IJankManager: slideSceneEnd unknown scene 1000 mScene:-1 TypeError', 'strict'],
	['E app: slideSceneEnd unknown scene 1000 mScene:-1', 'appErrors'],
	['W ServiceBindIntentUtils: Dynamic intent resolution failed: android.os.RemoteException: Failed to acquire ContentProviderClient', null, web],
	['D ExifInterface: java.io.IOException: Invalid byte order: 3c73', null],
	['E ExifInterface: java.io.IOException: Invalid byte order: 3c73', 'strict'],
	['I console: ReferenceError', 'strict'], ['D js: JSException: v1', 'strict'],
	[platformApi.replace('17:', '10:'), 'strict', web],
	[platformApi.replace('...', 'RuntimeException: v1'), 'strict', web],
	[supervisedApi.replace('API_UNAVAILABLE', 'INTERNAL_ERROR'), 'strict', web],
	[usage + ' NullPointerException', 'strict', web],
	[supervisedApi + ' TypeError', 'strict', web],
	[platformApi + ' FATAL EXCEPTION', 'strict', web],
	['E cr_AwSupervisedUserDel: render process crashed', 'appErrors', web],
	[missingImage, null, avatar], [uniImage, null, avatar],
	[uniImage + ' NullPointerException', 'strict', avatar],
	[uniImage.replace('.../static/not-exist.png: ', ''), null, avatar],
	[uniImage.replace('not-exist.png', 'real.png'), 'appErrors', avatar],
	[uniImage, 'appErrors', route], [frescoDemo[0], 'appErrors', avatar],
	[frescoStack[0], 'appErrors', avatar], [frescoStack[3], 'strict', avatar],
	['E UniPage : calculateLayout 1', null], ['E test : onReady', null],
	['E AdrenoGLES : driver', null], ['E AdrenoGLES : TypeError', 'strict'],
	['E test : crash', 'appErrors'], ['F app : stopped', 'appErrors'],
	['I js : RangeError', 'strict'], ['W StyleTransferManager : color', 'styleWarnings'],
	['E WindowManager: WindowLeaked', 'windowLeaks'], ['W client: onReceivedSslError', 'sslErrors'],
	['E cr_PlatformSer-Internal: Google Play services not available', null],
	['E cr_AwSupervisedUserDel: Failed to check if user is supervised', null],
	['E ActivityThread: Failed to find provider info for com.google.android.gms.fonts', null],
	['E ImageLoader: Failed to load /static/not-exist.png', null, avatar],
	['E unknown:f8: java.io.FileNotFoundException: /data/app/www/static/not-exist.png', null, avatar],
	['E unknown:f8: local image open failed: ENOENT', null, avatar],
	['E unknown:f8: local image open failed: ENOENT', 'appErrors', route],
	['E unknown:f8: local image /static/real.png open failed: ENOENT', 'appErrors', avatar],
	['E unknown:f8: unexpected pipeline failure', 'appErrors', avatar],
	['E ImageLoader: Failed to load https://example.test/static/not-exist.png', 'appErrors', avatar],
	['E ImageLoader: Failed to load /static/not-exist.png.bak', 'appErrors', avatar],
	['E ImageLoader: Failed to load /static/not-exist.png', 'appErrors', route],
	['E cr_PlatformSer-Internal: render process crashed', 'appErrors'],
	['E app: com.google.android.gms.fonts failed', 'appErrors'],
	['F cr_AwSupervisedUserDel: Failed to check if user is supervised', 'appErrors'],
	['E cr_AwSupervisedUserDel: TypeError: failed to check if user is supervised', 'strict'],
	['E cr_PlatformSer-Internal: FATAL EXCEPTION: missing GMS', 'strict'],
	['E ActivityThread: ReferenceError: Failed to find provider info for com.google.android.gms.fonts', 'strict'],
	['E unknown:f8: Uncaught Error: /static/not-exist.png', 'strict', avatar],
	['E unknown:f8: java.lang.IllegalStateException: /static/not-exist.png', 'strict', avatar],
	['E ImageLoader: JSException: Failed to load /static/not-exist.png', 'strict', avatar],
	['E unknown:f8: java.lang.UnsupportedOperationException: Failed to load /static/not-exist.png', 'strict', avatar],
	['E ImageLoader: native crash while loading /static/not-exist.png', 'strict', avatar],
	['E cr_PlatformSer-Internal: GMS missing, crashed with native exception', 'strict'],
	['E unknown:f8: URIError: Failed to load /static/not-exist.png', 'strict', avatar],
	['E AndroidRuntime: Failed to load /static/not-exist.png', 'appErrors', avatar],
]) {
	const line = logLine(msg)
	assert.equal(classifyLog(line, 12, page), expected, msg)
	assert.equal(classifyLog(line, 34, page), null)
	const stream = createLogClassifier(12, page)
	assert.deepEqual([...stream.push(line), ...stream.flush()], expected ? [expected] : [], msg)
}

function replay(messages, page = avatar) {
	const stream = createLogClassifier(12, page)
	return [...messages.flatMap(msg => stream.push(logLine(msg))), ...stream.flush()]
}
assert.deepEqual(replay(frescoDemo), [])
assert.deepEqual(replay(frescoDemo.slice(0, 3), route), ['appErrors', 'appErrors', 'appErrors'])
const header = 'E unknown:f8: Error loading 50'
assert.deepEqual(replay([header, missingImage.replace('not-exist.png', 'real.png')]), ['appErrors', 'appErrors'])
assert.deepEqual(replay([header, 'E unknown:f8: NullPointerException']), ['appErrors', 'strict'])
assert.deepEqual(replay([header, 'I app: v1', missingImage, frescoStack[0]]), ['appErrors', 'appErrors'])
assert.deepEqual(replay([header, header, missingImage]), ['appErrors'])
assert.deepEqual(replay([header, missingImage, 'E app: crash', frescoStack[0]]), ['appErrors', 'appErrors'])
assert.deepEqual(replay([header, missingImage, 'E unknown:f8: Caused by: java.lang.NullPointerException']), ['strict'])
assert.deepEqual(replay([header, missingImage, 'E unknown:f8: \tat libcore.io.Foo TypeError']), ['strict'])
assert.deepEqual(replay([header, missingImage, 'E other: \tat libcore.io.Linux.open(Native Method)']), ['appErrors'])
assert.deepEqual(replay([header, missingImage, 'I app: v1', frescoStack[0]]), ['appErrors'])
const denied = missingImage.replace('ENOENT (No such file or directory)', 'EACCES (Permission denied)')
assert.deepEqual(replay([header, denied, frescoStack[0]]), ['appErrors', 'appErrors', 'appErrors'])
assert.deepEqual(replay([header, missingImage, 'E unknown:f8: Caused by: android.system.ErrnoException: open failed: EACCES']), ['strict'])
{
	const stream = createLogClassifier(12, avatar)
	assert.deepEqual(stream.push(logLine(header)), [])
	assert.deepEqual(stream.flush(), ['appErrors'])
	assert.deepEqual(stream.flush(), [])
	assert.deepEqual(stream.push(logLine(header)), [])
	assert.deepEqual(stream.push(logLine('E AdrenoGLES : TypeError')), ['appErrors', 'strict'])
}
const depths = [], stat = { chunks: 0, lost: 0 }
const tree = readCrawlTree((id, depth) => {
	if (id != null) return id === 1 ? { children: [{ nodeId: 3 }] } : null
	depths.push(depth)
	if (depth !== 1) return null
	return { children: [{ nodeId: 1, childNodeCount: 1 }, { nodeId: 2, childNodeCount: 1 }] }
}, stat)
assert.deepEqual(depths, [-1, 8, 4, 2, 1])
assert.equal(stat.lost, 1)
assert.equal(tree.children[0].children[0].nodeId, 3)
for (const children of [[{ nodeId: 2 }, { nodeId: 3 }], [], [{ nodeId: 2 }]]) {
	const stats = { chunks: 0, lost: 0 }
	const reads = []
	const partial = readCrawlTree(id => {
		reads.push(id)
		if (id === null) return { children: [{ nodeId: 1, childNodeCount: 2, children: [{ nodeId: 2 }] }] }
		return { children }
	}, stats)
	assert.deepEqual(reads, [null, 1])
	assert.equal(stats.lost, children.length === 2 ? 0 : 1)
	assert.deepEqual(partial.children[0].children, children.length ? children : [{ nodeId: 2 }])
}
for (const refetch of [{ children: [] }, null]) {
	const stats = { chunks: 0, lost: 0 }
	const partial = readCrawlTree(id => {
		if (id === null) return { children: [{ nodeId: 1, childNodeCount: 2, children: [{ nodeId: 2, childNodeCount: 1 }] }] }
		if (id === 1) return refetch
		assert.equal(id, 2)
		return { children: [{ nodeId: 3 }] }
	}, stats)
	assert.equal(stats.lost, 1)
	assert.deepEqual(partial.children[0].children[0].children, [{ nodeId: 3 }], 'expand surviving child after incomplete refetch')
}
{
	const stats = { chunks: 0, lost: 0 }
	const reads = []
	const partial = readCrawlTree((id, depth) => {
		if (depth === -1) reads.push(id)
		if (id === null) return { children: [{ nodeId: 1, childNodeCount: 3, children: [
			{ nodeId: 2, childNodeCount: 1 }, { nodeId: 3, childNodeCount: 1 },
		] }] }
		if (id === 1) return { children: [{ nodeId: 2, childNodeCount: 1 }] }
		if (id === 2) return null
		return { children: [{ nodeId: 4 }] }
	}, stats)
	assert.equal(stats.lost, 2, 'one loss for the shrinking parent and one for the unreadable child')
	assert.deepEqual(reads.sort(), [1, 2, 3, null], 'traverse only the retained children')
	assert.equal(partial.children[0].children[1].children[0].nodeId, 4)
}
const image = new PNG({ width: 100, height: 100 })
image.data.fill(255)
assert.equal(inspectPixels(image).gray, true)
const blank = PNG.sync.write(image)
image.data.fill(0, 400 * 22, 400 * 32)
assert.equal(inspectPixels(image).gray, false)
assert.equal(inspectPixels(image, { x: 20, y: 33, w: 60, h: 30 }).gray, true)

// Exercise the same guard installed before Web navigation, including clicks
// on detached anchors that never reach document.
{
	const events = {}
	const listen = (name, handler) => { events[name] = handler }
	let clicks = 0, prevented = 0
	class Anchor {
		click() { clicks++ }
	}
	const browser = {
		HTMLAnchorElement: Anchor, document: { addEventListener: listen },
		navigation: { addEventListener: listen }, open: url => url,
	}
	installProtocolGuard(browser)
	const anchor = new Anchor()
	anchor.href = 'tel:v1'
	anchor.click()
	anchor.href = 'MAILTO:tok-a'
	const preventDefault = () => { prevented++ }
	events.click({ composedPath: () => [anchor], preventDefault })
	events.navigate({ cancelable: true, destination: { url: 'tel:v1' }, preventDefault })
	assert.equal(browser.open('mailto:tok-a'), null)
	assert.equal(prevented, 2)
	assert.equal(clicks, 0)
	anchor.href = 'https://api.example.test'
	anchor.click()
	assert.equal(clicks, 1)
	assert.equal(browser.open(anchor.href), anchor.href)
	assert.deepEqual(browser.__msExternalReactions, ['tel:', 'mailto:', 'tel:', 'mailto:'])
	assert.equal(browser.open('t\te\nL :v1'), null)
	anchor.href = '\u0000ma\ril\u001fto:tok-a'
	anchor.click()
	assert.equal(clicks, 1)
	assert.deepEqual(drainExternalReactions(browser), ['tel:', 'mailto:', 'tel:', 'mailto:', 'tel:', 'mailto:'])
	assert.deepEqual(drainExternalReactions(browser), [])
	assert.equal(browser.open('tel:v1'), null)
	assert.deepEqual(drainExternalReactions(browser), ['tel:'])
	const interact = fs.readFileSync(path.join(tools, 'web-interact.mjs'), 'utf8')
	assert.match(interact, /const tapAt = async \(x, y\) => \{\s*await page\.evaluate\(drainExternalReactions\)/)
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-crawl-'))
const file = name => path.join(tmp, name)
function run(platform, args, mode = 'ok', status = 0) {
	const result = spawnSync(process.execPath, [path.join(tools, platform + '-crawl.mjs'), ...args], {
		cwd: tmp, encoding: 'utf8', timeout: 25000,
		env: { ...process.env, PATH: tmp + path.delimiter + process.env.PATH, HX_CLI: file('cli'), ADB: file('adb'), MODE: mode },
	})
	assert.equal(result.status, status, result.stdout + result.stderr)
	return result
}
const report = name => JSON.parse(fs.readFileSync(file(name + '/report.json'), 'utf8'))
function checkCompileTools() {
	const cli = file('compile-cli')
	const log = file('compile.log')
	const generated = '已从 uni-app x 项目编译生成鸿蒙项目'
	const packaged = '运行包制作成功'
	const success = generated + '\r\n' + packaged
	function shell(script, args, status) {
		const result = spawnSync('bash', [path.join(tools, script), ...args], {
			cwd: tmp, encoding: 'utf8', timeout: 10000, env: { ...process.env, HX_CLI: cli },
		})
		assert.equal(result.status, status, result.stdout + result.stderr)
		return result.stdout
	}
	function summary(text, status, ...args) {
		fs.writeFileSync(log, text)
		return shell('compile-summary.sh', [log, ...args], status)
	}
	const noisy = '\ufeff蒸汽模式 字节码 script lang: ts 当前工程12个页面\r\n' +
		'\x1b[32m已从uni-app x项目编译生\u200b成鸿蒙项目\x1b[0m\r\n运\u200c行包制作成\u200d功'
	assert.match(summary(noisy, 0), /蒸汽模式 字节码 script lang[:：]ts 当前工程12个页面 .*编译成功标记=1 编译错误=0/)
	assert.match(summary('script lang：ts\nbuild COMPLETE', 0), /script lang[:：]ts .*编译成功标记=1/)
	assert.match(summary('src/app-harmony/demo.ts\n编译成功', 0, 'android'), /编译成功标记=1/)
	const legacyTitle = 'app-harmony rc=0 用时=5s'
	assert.match(summary(success, 0, legacyTitle), /app-harmony rc=0 用时=5s \| .*编译成功标记=1/)
	assert.match(summary('编译成功', 1, legacyTitle), /编译成功标记=0/)
	for (const rc of ['bad', '', '  ', 'Infinity']) {
		assert.match(summary('编译成功', 1, 'android', rc), /编译成功标记=1 编译错误=0/)
	}
	assert.match(summary('编译成功\n' + generated, 1), /编译成功标记=0/)
	assert.match(summary('编译成功', 1, 'app-harmony'), /编译成功标记=0/)
	assert.match(summary(packaged + '\n' + generated, 1, 'app-harmony'), /编译成功标记=0/)
	assert.match(summary(success, 1, 'app-harmony', '7'), /编译成功标记=1 编译错误=0/)
	const debug = summary(success + '\n未正确配置鸿蒙应用的包名，没有配置签名证书', 0, 'app-harmony', '0')
	assert.match(debug, /鸿蒙调试提示=2/)
	assert.match(debug, /没有配置签名证书/)
	for (const problem of ['hvigor ERROR', 'hvigor FATAL', 'ArkTS:ERROR', 'ArkTS： FATAL', 'BUILD FAILED',
		'ERROR TS123', 'ERROR ArkTS', '编译失败', '运行包制作失败', '生成鸿蒙项目失败', '安装鸿蒙工程依赖失败',
		'[plugin:uni:app-uvue-css] ERROR: invalid', 'SyntaxError: v1']) {
		const out = summary(success + '\n编译成功\n' + problem, 1, 'app-harmony')
		assert.match(out, /编译成功标记=1 编译错误=1 样式告警=0/, problem)
	}
	const warning = "[plugin:uni:app-uvue-css] WARNING: Property 'x' is not supported on '<view>'"
	assert.match(summary('编译成功\n' + warning, 0, 'app-android'), /编译错误=0 样式告警=1 属性告警=1/)

	fs.writeFileSync(cli, `#!/bin/sh
case "$2" in
  app-ios) echo 'Build complete'; exit 7 ;;
  app-harmony) echo '编译成功' ;;
  app-android) echo '编译成功' ;;
  *) exit 2 ;;
esac`, { mode: 0o700 })
	for (const bad of ['app-ios', 'app-harmony']) {
		const out = shell('compile.sh', [tmp, file('logs'), bad, 'app-android'], 1)
		assert.match(out, bad === 'app-ios' ? /app-ios rc=7 .*编译成功标记=1/ : /app-harmony rc=0 .*编译成功标记=0/)
		assert.match(out, /app-android rc=0 .*编译成功标记=1/)
	}
	shell('compile.sh', [tmp, file('logs'), 'app-android'], 0)
}

try {
	checkCompileTools()
	const link = file('android-entry.mjs')
	fs.symlinkSync(path.join(tools, 'android-crawl.mjs'), link)
	const help = spawnSync(process.execPath, [link, '--help'], { encoding: 'utf8' })
	assert.equal(help.status, 0, help.stderr)
	assert.match(help.stdout, /node android-crawl\.mjs/, 'symlinked CLI silently skipped main')
	const ready = path.join(tools, 'android-ready.sh')
	const syntax = spawnSync('bash', ['-n', ready], { encoding: 'utf8' })
	assert.equal(syntax.status, 0, syntax.stderr)
	// Run only the directory selection against a fake adb. No device or compiled files needed.
	const lookup = fs.readFileSync(ready, 'utf8').match(/^APPID=[\s\S]*?(?=^if \[ -z "\$APPDIR")/m)
	assert.ok(lookup, 'missing appid lookup')
	const adb = file('mock-ls')
	fs.writeFileSync(adb, `#!/bin/sh
case "$*" in
  *"ls -d /data/data/app.test/apps/v2"*) echo v2 ;;
  *"ls /data/data/app.test/apps") printf 'v1\\r\\nv2\\r\\n' ;;
  *) exit 1 ;;
esac`, { mode: 0o700 })
	for (const [appid, expected] of [['v2', 'v2'], ['v3', 'v1'], [undefined, 'v1']]) {
		fs.writeFileSync(file('manifest.json'), JSON.stringify({ appid }))
		const result = spawnSync('bash', ['-uc', lookup[0] + 'printf %s "$APPDIR"'], {
			encoding: 'utf8', env: { ...process.env, ADB: adb, SERIAL: 'a', REPO: tmp, PKG: 'app.test' },
		})
		assert.equal(result.status, 0, result.stderr)
		assert.equal(result.stdout, expected)
	}
	fs.writeFileSync(file('package.json'), JSON.stringify({ type: 'commonjs' }))
	fs.writeFileSync(file('pages.json'), JSON.stringify({ pages: [{ path: route }, { path: camera }] }))
	fs.writeFileSync(file('launch.log'), '')
	fs.writeFileSync(file('ok.png'), PNG.sync.write(image))
	fs.writeFileSync(file('bad.png'), blank)
	const mock = `#!/usr/bin/env node
const fs = require('node:fs')
const args = process.argv.slice(2)
const mode = process.env.MODE
const bad = mode === 'bad'
const arg = name => args[args.indexOf(name) + 1]
const ok = data => console.log(JSON.stringify({ ok: true, data }))
const fail = message => console.log(JSON.stringify({ ok: false, error: { message } }))
if (args[0] === 'devices') console.log('device-a device')
else if (args.includes('uimode')) {
	if (args.at(-1) === 'night') console.log('Night mode: auto')
	if (args.at(-1) === 'auto') process.exit(1)
} else if (args.includes('pidof')) {
	if (mode === 'primary') process.exit(1)
	console.log(bad && fs.existsSync('seen') ? '13' : '12')
	if (bad) fs.writeFileSync('seen', 'v1')
} else if (args.includes('logcat')) {
	if (!args.includes('--pid=12') || !args.includes('threadtime') || !args.includes('-T')) process.exit(2)
	setInterval(() => {}, 1000)
	process.on('SIGTERM', () => {
		console.log('01-02 03:04:05.000 12 34 W StyleTransferManager : v1')
		if (mode === 'fresco') fs.writeSync(1, fs.readFileSync('fresco.log'))
		if (bad) fs.writeSync(1, '01-02 03:04:05.000 12 34 E app : WindowLeaked')
		process.exit(0)
	})
} else if (args.includes('screencap')) process.stdout.write(fs.readFileSync(bad ? 'bad.png' : 'ok.png'))
else if (args.includes('dumpsys')) console.log('mCurrentFocus=Window{v1 u0 ' + (bad ? 'other' : 'app.test') + '/.Main}')
else if (arg('--command') === 'list') ok({ sessions: [{ projectPath: process.cwd(), deviceId: 'device-a', platform: 'app-android', port: 1234, runtimeState: 'connected' }] })
else if (arg('--command') === 'status') ok({ runtimeState: 'connected' })
else if (arg('--action') === 'navigate') {
	fs.writeFileSync('route', arg('--url').slice(1))
	if (mode === 'log') fs.appendFileSync('launch.log', 'Error: v1\\n')
	if (mode === 'nav') fail('v1')
	else ok({})
} else if (arg('--action') === 'capture-screenshot') {
	if (mode === 'redirect') fs.writeFileSync('route', 'pages/other')
	if (mode === 'missing-route') fs.writeFileSync('captured', 'v1')
	fail(mode === 'shot' ? 'v1' : 'Maximum call stack size exceeded')
}
else if (arg('--action') === 'get-document') {
	if (!['1','2'].includes(arg('--depth'))) fail('element.ext.get')
	else {
		const missing = mode === 'missing-route' && fs.existsSync('captured')
		const attributes = missing ? [] : ['route',fs.readFileSync('route','utf8')]
		ok({root:{children:[{nodeId:2,nodeName:'PAGE',attributes,childNodeCount:1}]}})
	}
} else if (arg('--action') === 'describe-node') ok({node:{children:mode === 'tree' ? [] : [{nodeId:3,nodeName:'VIEW'}]}})
else if (args[1] === 'list') console.log(JSON.stringify({ devices: { ios: [{udid:'sim-a',state:'Booted'}] } }))
else if (args[1] === 'io' && args[2] === 'sim-a' && args[3] === 'screenshot') fs.copyFileSync('ok.png',args[4])
else process.exit(2)`
	for (const name of ['adb', 'cli', 'xcrun']) fs.writeFileSync(file(name), mock, { mode: 0o700 })
	const output = 'artifacts/nested/android'
	assert.equal(fs.existsSync(file(output)), false)
	const android = ['--package', 'app.test', '--settle', '0', '--out', output, '--launch-log', 'launch.log', '--limit', '1']
	run('android', android)
	const shot = file(output + '/pages__demo__basic__text.png')
	assert.ok(fs.statSync(shot).size > 0, 'missing screenshot in newly created output directory')
	assert.equal(report(output)[0].nodes, 3)
	assert.equal(report(output)[0].styleWarnings, 1)
	run('android', [...android, '--resume'], 'bad', 1)
	const results = report(output)
	assert.equal(results.length, 2)
	assert.equal(results[0].ok, true)
	assert.equal(results[1].page, camera)
	assert.equal(results[1].logLines, 2)
	assert.equal(results[1].windowLeaks, 1)
	assert.deepEqual(results[1].failures, ['GRAY_SCREEN', 'PID_CHANGED', 'FOCUS_LOST', 'RUNTIME_ERRORS'])
	run('android', [...android, '--only', 'camera', '--merge', '--port', '1234'])
	assert.equal(report(output).filter(item => item.ok).length, 2)
	const themed = [...android, '--theme', 'dark']
	const primary = run('android', themed, 'primary', 2)
	assert.match(primary.stderr, /ANDROID_CRAWL_FAILED app is not running/)
	assert.match(primary.stderr, /ANDROID_THEME_RESTORE_FAILED/)
	const restore = run('android', themed, 'restore', 1)
	assert.match(restore.stderr, /ANDROID_THEME_RESTORE_FAILED/)
	assert.equal(report(output)[0].ok, true)
	// Exercise the actual logcat reader, including its unterminated final line at process exit.
	fs.writeFileSync(file('avatar.json'), JSON.stringify({ pages: [{ path: avatar }] }))
	const avatarArgs = [...android, '--pages-json', 'avatar.json']
	for (const [messages, errors] of [[frescoDemo, 0], [[header], 1]]) {
		fs.writeFileSync(file('fresco.log'), messages.map(logLine).join('\n'))
		run('android', avatarArgs, 'fresco', errors)
		const [record] = report(output)
		assert.equal(record.page, avatar)
		assert.equal(record.logLines, messages.length + 1)
		assert.equal(record.appErrors, errors)
		assert.equal(record.runtimeErrors, errors)
		assert.deepEqual(record.failures, errors ? ['RUNTIME_ERRORS'] : [])
	}
	const iosArgs = [tmp, 'booted', 'launch.log', 'ios', '--port', '1234', '--settle', '0', '--only']
	run('ios', [...iosArgs, 'text'])
	const [ios] = report('ios')
	assert.equal(ios.shotFallback, 'simctl')
	assert.ok(ios.shotOk && ios.treeOk && ios.routeOk && ios.nodes === 3)
	run('ios', [...iosArgs, 'no-match'], 'ok', 1)
	for (const [mode, flag] of [['redirect', 'routeOk'], ['missing-route', 'routeOk'], ['nav', 'navOk'], ['shot', 'shotOk'], ['tree', 'treeOk'], ['log', 'errLines']]) {
		run('ios', [...iosArgs, 'text'], mode, 1)
		const [record] = report('ios')
		if (flag === 'errLines') assert.equal(record.errLines.length, 1)
		else assert.equal(record[flag], false, mode)
		if (mode === 'missing-route') assert.ok(record.navOk && record.treeOk && record.shotOk)
		if (mode === 'redirect') {
			assert.equal(record.route, 'pages/other')
			assert.ok(record.navOk && record.treeOk && record.shotOk)
		}
	}
	console.log('CRAWL_CONTRACTS_PASS: offline Android/iOS/Web protocol fixtures')
} finally {
	fs.rmSync(tmp, { recursive: true, force: true })
}
