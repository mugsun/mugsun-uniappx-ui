#!/usr/bin/env node
/**
 * ms-ui 状态机并发/重试/超时反例与底层模块隐藏前提属性测试（零 mock 业务源码）：
 * 直接加载 uni_modules/ms-ui/common/*.ts 真实源码并在多端条件编译视图下运行反例断言，
 * 接入 scripts/verify-all.mjs 作为永久防回归门禁。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveTsc, runGate } from '../../scripts/lib/verify-gate.mjs'
import { asyncRule, fromLegacy, fromPublic, messages, readLegacy } from './public-api.ts'

const REPO = process.cwd()

/** 简单精确处理 // #ifdef / // #ifndef / // #endif 以便按目标端测试真实源码 */
function preprocessIfdef(code, activePlatforms) {
	const lines = code.split('\n')
	const stack = []
	const out = []
	for (const line of lines) {
		const mOpen = line.match(/^\s*\/\/\s*#(ifdef|ifndef)\s+(.+?)\s*$/)
		if (mOpen) {
			const kind = mOpen[1]
			const tokens = mOpen[2].split(/\|\|/).map((s) => s.trim())
			const matched = tokens.some((t) => activePlatforms.has(t))
			const active = kind === 'ifdef' ? matched : !matched
			stack.push(active)
			out.push('// ' + line.trim())
			continue
		}
		if (/^\s*\/\/\s*#endif\b/.test(line)) {
			stack.pop()
			out.push('// ' + line.trim())
			continue
		}
		const keep = stack.every(Boolean)
		out.push(keep ? line : '')
	}
	return out.join('\n')
}

async function loadModulesForPlatform(platforms, files) {
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-sm-prop-'))
	const vueStub = `
export function ref(v) { return { value: v } }
export function computed(fn) { return { get value() { return fn() } } }
export function reactive(v) { return v }
const context = new Map()
export function provide(k, v) { context.set(k, v) }
export function inject(k, d) { return context.has(k) ? context.get(k) : d }
export function watch(src, cb, opts) {
	if (opts?.immediate) cb(typeof src === 'function' ? src() : src.value, undefined)
	if (opts?.flush !== 'sync' || typeof src === 'function') return () => {}
	let current = src.value
	Object.defineProperty(src, 'value', {
		configurable: true, get: () => current,
		set(v) { const prev = current; current = v; if (!Object.is(prev, v)) cb(v, prev) }
	})
	return () => Object.defineProperty(src, 'value', { value: current, writable: true })
}
export function nextTick(fn) { if (fn) fn(); return Promise.resolve() }
let currentInstance = null
export function setCurrentInstance(value) { currentInstance = value }
export function getCurrentInstance() { return currentInstance }
export function onMounted(fn) { fn() }
export function onBeforeUnmount() {}
export const unmounts = []
export function onUnmounted(fn) { unmounts.push(fn) }
`
	fs.writeFileSync(path.join(tmp, 'vue-stub.mjs'), vueStub)
	const pset = new Set(platforms)
	for (const rel of files) {
		const base = path.basename(rel)
		let code = fs.readFileSync(path.resolve(REPO, rel), 'utf8')
		code = preprocessIfdef(code, pset)
		code = code.replace(/from 'vue'/g, "from './vue-stub.mjs'")
		code = code.replace(/from '\.\/([a-z0-9-]+)'/g, "from './$1.ts'")
		code = code.replace(/from '\.\.\/\.\.\/common\/([a-z0-9-]+)'/g, "from './$1.ts'")
		code = code.replace(/from '\.\.\/\.\.\/ms-ui\/common\/([a-z0-9-]+)'/g, "from './$1.ts'")
		fs.writeFileSync(path.join(tmp, base), code)
	}
	let snippetId = 0
	return {
		importMod: (name) => import(pathToFileURL(path.join(tmp, name)).href),
		importSnippet: (code) => {
			const file = path.join(tmp, 'snippet-' + (++snippetId) + '.ts')
			fs.writeFileSync(file, code)
			return import(pathToFileURL(file).href)
		},
		cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }),
	}
}

function assert(cond, msg) {
	if (!cond) throw new Error(msg)
}

const RUNTIME_FILE = 'uni_modules/ms-ui/common/runtime-safe.ts'
const I18N_FILES = [RUNTIME_FILE, 'uni_modules/ms-ui/common/i18n.ts']
const BACK_FILES = [
	RUNTIME_FILE,
	'uni_modules/ms-ui/common/consent.ts',
	'uni_modules/ms-ui/common/diagnostics.ts',
	'uni_modules/ms-ui/common/back-stack.ts',
]
const WINDOW_FILES = [
	'uni_modules/ms-ui/common/next-tick.ts',
	'uni_modules/ms-ui/common/safe-area.ts',
	'uni_modules/ms-ui/common/scroll-host.ts',
	'uni_modules/ms-ui/common/window.ts',
]
const COMMON_FILES = [
	...BACK_FILES,
	...WINDOW_FILES,
	'uni_modules/ms-ui/common/haptic.ts',
	'uni_modules/ms-ui/common/i18n.ts',
	'uni_modules/ms-ui/common/motion.ts',
	'uni_modules/ms-ui/common/color.ts',
	'uni_modules/ms-ui/common/brand.ts',
	'uni_modules/ms-ui/common/config.ts',
	'uni_modules/ms-ui/common/perf-tier.ts',
	'uni_modules/ms-ui/common/theme.ts',
	'uni_modules/ms-ui/common/theme-observer.ts',
	'uni_modules/ms-ui/common/feedback.ts',
	'uni_modules/ms-ui/common/svg-src.ts',
	'uni_modules/ms-ui/common/config-context.ts',
]

let passed = 0
let failed = 0
const failures = []

async function test(name, fn) {
	const origUni = globalThis.uni
	const origPages = globalThis.getCurrentPages
	const origWindow = globalThis.window
	const origDoc = globalThis.document
	const origMatchMedia = globalThis.matchMedia
	const origRAF = globalThis.requestAnimationFrame
	const origCAF = globalThis.cancelAnimationFrame
	try {
		await fn()
		passed++
		console.log(`PASS ${name}`)
	} catch (err) {
		failed++
		failures.push(`${name}: ${err.message}`)
		console.error(`FAIL ${name}: ${err.message}`)
	} finally {
		if (origUni === undefined) delete globalThis.uni
		else globalThis.uni = origUni
		if (origPages === undefined) delete globalThis.getCurrentPages
		else globalThis.getCurrentPages = origPages
		if (origWindow === undefined) delete globalThis.window
		else globalThis.window = origWindow
		if (origDoc === undefined) delete globalThis.document
		else globalThis.document = origDoc
		if (origMatchMedia === undefined) delete globalThis.matchMedia
		else globalThis.matchMedia = origMatchMedia
		if (origRAF === undefined) delete globalThis.requestAnimationFrame
		else globalThis.requestAnimationFrame = origRAF
		if (origCAF === undefined) delete globalThis.cancelAnimationFrame
		else globalThis.cancelAnimationFrame = origCAF
	}
}

await test('[runtime-safe] strict primitives, array identity, records, integer bounds and positional Object.is', async () => {
	const env = await loadModulesForPlatform([], [RUNTIME_FILE])
	try {
		const s = await env.importMod('runtime-safe.ts')
		const hostile = { toString() { throw Error('v1') } }
		assert(s.msSafeString(hostile, 'v1') === 'v1' && s.msSafeString(' a ') === ' a ', 'unexpected string conversion')
		assert(s.msSafeTrim(' a ') === 'a' && s.msSafeTrim(null, 'v1') === 'v1', 'invalid trim')
		assert(s.msSafeNumber(0, 3) === 0 && s.msSafeNumber('4', 3) === 3 && s.msSafeNumber(NaN, Infinity) === 0, 'invalid number')
		assert(s.msSafeBool(false, true) === false && s.msSafeBool('true') === false && s.msSafeBool(null, true), 'truthiness coercion')
		const arr = Object.freeze([1, 2])
		assert(s.msSafeArray(arr) === arr && s.msSafeArray(null).length === 0 && s.msSafeArray(hostile).length === 0, 'invalid array fallback')
		assert(s.msSafeRecord(hostile) === hostile && [null, arr, 1, 'a'].every(v => s.msSafeRecord(v) === null), 'invalid record')
		assert(s.msSafeIndex(0, 1) === 0 && s.msSafeIndex(2, 3) === 2, 'rejected valid index')
		for (const v of [-1, 1.1, '1', null, Infinity, NaN, 0]) {
			assert(s.msSafeIndex(0, v) === -1 && s.msSafeIndex(v, v === 0 ? 0 : 2) === -1, 'bad index or length')
		}
		assert(s.msSafeIndex(2, 2) === -1, 'accepted out-of-bounds index')
		assert(s.msSafeArrayEqual(null, null) === true && s.msSafeArrayEqual(null, undefined) === true, 'nullish equality')
		assert(s.msSafeArrayEqual(null, []) === false && !s.msSafeArrayEqual([], undefined), 'empty arrays are present')
		assert(!s.msSafeArrayEqual(hostile, hostile) && !s.msSafeArrayEqual([], {}), 'non-array passed identity check')
		const unreadable = Object.defineProperty([], '0', { get() { throw Error('identity path read an element') } })
		assert(s.msSafeArrayEqual(unreadable, unreadable) && s.msSafeArrayEqual([NaN], [NaN]), 'Object.is fast path or NaN equality')
		assert(s.msSafeArrayEqual([hostile], [hostile]) && !s.msSafeArrayEqual([{}], [{}]), 'object identity')
		assert(!s.msSafeArrayEqual([0], [-0]) && !s.msSafeArrayEqual(arr, [2, 1]) && !s.msSafeArrayEqual(arr, [1]), 'positional equality')
	} finally { env.cleanup() }
})

await test('[consent L03] duplicate subscriptions own independent, idempotent detach handles', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const c = await env.importMod('consent.ts')
		let grants = 0, revokes = 0
		const grant = () => grants++
		const revoke = () => revokes++
		const off = c.onMsConsentGranted(grant)
		const off2 = c.onMsConsentGranted(grant)
		c.onMsConsentRevoked(() => { throw Error('v1') })
		const remove = c.onMsConsentRevoked(revoke)
		c.onMsConsentRevoked(revoke)
		c.revokeMsConsent()
		c.revokeMsConsent()
		assert(revokes === 2, 'revocation must notify both registrations once, synchronously')
		off()
		off()
		remove()
		c.grantMsConsent()
		c.revokeMsConsent()
		off2()
		c.grantMsConsent()
		assert(grants === 1 && revokes === 3, 'callbacks were removed by identity instead of registration')
	} finally { env.cleanup() }
})

await test('[consent P2-03] reentrant grant waits for every revocation cleanup', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const c = await env.importMod('consent.ts')
		const order = []
		c.onMsConsentGranted(() => order.push('grant'))
		c.onMsConsentRevoked(() => {
			order.push('first')
			c.grantMsConsent()
			c.grantMsConsent()
			if (c.isMsConsentGranted()) order.push('granted')
		})
		c.onMsConsentRevoked(() => { throw Error('v1') })
		c.onMsConsentRevoked(() => order.push('last'))
		c.revokeMsConsent()
		assert(order.join(',') === 'first,granted,last,grant', 'grant interrupted cleanup or ran twice')
		c.onMsConsentRevoked(() => c.revokeMsConsent())
		c.revokeMsConsent()
		assert(!c.isMsConsentGranted() && order.at(-1) === 'last', 'superseded grant fired')
	} finally { env.cleanup() }
})

await test('[consent P1-02] a nested revoke and grant supersede the outer grant', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const c = await env.importMod('consent.ts')
		c.revokeMsConsent()
		const order = []
		c.onMsConsentGranted(() => {
			order.push('A')
			if (order.length === 1) {
				c.revokeMsConsent()
				c.grantMsConsent()
			}
		})
		c.onMsConsentRevoked(() => order.push('cleanup'))
		c.onMsConsentGranted(() => order.push('B'))
		c.grantMsConsent()
		assert(order.join() === 'A,cleanup,A,B', 'superseded grant delivered B again: ' + order.join())
	} finally { env.cleanup() }
})

await test('[consent C2A-03] sync watcher replaces a grant before dispatch', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const c = await env.importMod('consent.ts')
		const { watch } = await env.importMod('vue-stub.mjs')
		c.revokeMsConsent()
		const order = []
		c.onMsConsentGranted(() => order.push('granted'))
		c.onMsConsentRevoked(() => order.push('revoked'))
		let nested = false
		const stop = watch(c.msConsentGranted, granted => {
			if (granted && !nested) {
				nested = true
				c.revokeMsConsent()
				c.grantMsConsent()
			}
		}, { flush: 'sync' })
		c.grantMsConsent()
		stop()
		assert(order.join() === 'revoked,granted' && c.isMsConsentGranted(), 'unexpected notifications ' + order.join())
	} finally { env.cleanup() }
})

await test('[diagnostics P1-01] a second-pass clear reaches earlier observers', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const d = await env.importMod('diagnostics.ts')
		d.configureMsDiagnostics({ enabled: true })
		const counts = []
		d.onMsDiagnosticsChanged(() => counts.push(d.getMsDiagnostics().length))
		d.onMsDiagnosticsChanged(() => {
			if (counts.length === 1) d.configureMsDiagnostics({ capacity: 2 })
			if (counts.length === 2) d.clearMsDiagnostics()
		})
		d.emitMsDiagnostic({ level: 'info', code: 'slow-interaction', component: 'ms-ui' })
		assert(counts.join() === '1,1,0', 'stale observer counts: ' + counts.join())
	} finally { env.cleanup() }
})

await test('[diagnostics P1-01] equivalent normalized options and handlers stay silent', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const d = await env.importMod('diagnostics.ts')
		const handler = () => {}
		d.configureMsDiagnostics({ enabled: true, devWarnings: true, capacity: 2, handler })
		let changes = 0
		d.onMsDiagnosticsChanged(() => { changes++ })
		d.configureMsDiagnostics({ enabled: true, devWarnings: true, capacity: 2.5, handler })
		d.configureMsDiagnostics({})
		d.setMsDiagnosticHandler(handler)
		assert(changes === 0, 'no-op writes notified observers: ' + changes)
		d.setMsDiagnosticHandler(null)
		d.setMsDiagnosticHandler(null)
		d.configureMsDiagnostics(null)
		d.configureMsDiagnostics(null)
		assert(changes === 2, 'handler removal and reset must notify once each')
	} finally { env.cleanup() }
})

await test('[diagnostics P2-02] earlier passive observers see nested clears without endless repeats', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const d = await env.importMod('diagnostics.ts')
		d.configureMsDiagnostics({ enabled: true })
		const counts = []
		d.onMsDiagnosticsChanged(() => counts.push(d.getMsDiagnostics().length))
		d.onMsDiagnosticsChanged(() => d.clearMsDiagnostics())
		d.emitMsDiagnostic({ level: 'info', code: 'slow-interaction', component: 'ms-ui' })
		d.clearMsDiagnostics()
		assert(counts.join(',') === '1,0', 'nested clear left an earlier observer stale or repeated an empty clear')
	} finally { env.cleanup() }
})

await test('[diagnostics] inactive by default, bounded chronological snapshots and closed metadata', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const d = await env.importMod('diagnostics.ts')
		const input = { level: 'info', code: 'invalid-option', component: 'v1', message: 'raw-v1',
			detail: { phase: 'render', durationBucket: '100-299', recovered: false, extra: 'raw-v1' } }
		d.emitMsDiagnostic(input)
		assert(!d.isMsDiagnosticsEnabled() && d.getMsDiagnostics().length === 0, 'collected by default')
		d.configureMsDiagnostics({ enabled: true, capacity: 2 })
		d.emitMsDiagnostic({ ...input, code: 'toString' })
		d.emitMsDiagnostic({ ...input, code: ['invalid-option'] })
		d.emitMsDiagnostic({ ...input, level: 'debug' })
		assert(d.getMsDiagnostics().length === 0, 'invalid event accepted')
		d.emitMsDiagnostic(input)
		const event = d.getMsDiagnostics()[0]
		assert(event.component === 'ms-ui' && !!event.message && !JSON.stringify(event).includes('raw-v1'), 'raw field leaked')
		assert(JSON.stringify(event.metadata) === '{"phase":"render","durationBucket":"100-299","recovered":"false"}', 'metadata not restricted')
		event.metadata.phase = 'v1'
		event.message = 'v1'
		input.message = 'v2'
		d.emitMsDiagnostic({ ...input, detail: { phase: 'v1', recovered: 'true', durationBucket: 'v1' } })
		const pair = d.getMsDiagnostics()
		assert(pair[0].metadata.phase === 'render' && !Object.keys(pair[1].metadata).length && pair[0].message === pair[1].message, 'snapshot alias or unsafe metadata')
		const emit = i => d.emitMsDiagnostic({ ...input, component: 'ms-v' + i })
		for (let i = 0; i < 5; i++) emit(i)
		assert(d.getMsDiagnostics().map(e => e.component).join() === 'ms-v3,ms-v4', 'ring order after wrap')
		d.configureMsDiagnostics({ capacity: 0 })
		assert(d.getMsDiagnostics().length === 1 && d.getMsDiagnostics()[0].component === 'ms-v4', 'failed to keep newest event')
		d.configureMsDiagnostics({ capacity: 999 })
		for (let i = 0; i < 201; i++) emit(i)
		assert(d.getMsDiagnostics().length === 200 && d.getMsDiagnostics()[0].component === 'ms-v1', 'ring maximum')
		d.configureMsDiagnostics(null)
		assert(!d.isMsDiagnosticsEnabled() && !d.getMsDiagnostics().length, 'null must purge and disable')
	} finally { env.cleanup() }
})

await test('[diagnostics] callback isolation, reentrancy, unsubscribe during dispatch and revocation', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const d = await env.importMod('diagnostics.ts')
		const c = await env.importMod('consent.ts')
		const input = { level: 'error', code: 'media-load-error', component: 'ms-media', detail: { phase: 'render' } }
		const seen = []
		let calls = 0, events = 0
		d.setMsDiagnosticHandler(event => {
			calls++
			event.metadata.phase = 'v1'
			d.emitMsDiagnostic(input)
			throw Error('v1')
		})
		d.emitMsDiagnostic(input)
		assert(calls === 1 && d.getMsDiagnostics().length === 1, 'handler alone must opt in and block reentry')
		const off = d.onMsDiagnostic(event => {
			remove()
			event.component = 'v1'
			throw Error('v1')
		})
		const remove = d.onMsDiagnostic(event => seen.push(event))
		const unsubscribe = d.onMsDiagnostic(() => { events++ })
		d.emitMsDiagnostic(input)
		d.emitMsDiagnostic(input)
		assert(calls === 3 && seen.length === 1 && seen[0].component === 'ms-media' && seen[0].metadata.phase === 'render', 'subscriber isolation or copy failed')
		off()
		off()
		d.setMsDiagnosticHandler(null)
		const warn = () => d.msWarnOnce('ms-media', 'media-load-error', 'raw-v1')
		d.clearMsDiagnostics()
		assert(events === 2, 'clear delivered a synthetic event')
		warn()
		warn()
		assert(d.getMsDiagnostics().length === 1 && d.getMsDiagnostics()[0].level === 'warn', 'warning dedupe failed')
		c.revokeMsConsent()
		warn()
		d.emitMsDiagnostic(input)
		c.grantMsConsent()
		assert(!d.getMsDiagnostics().length, 'revoke must purge without an intervening read')
		warn()
		assert(d.getMsDiagnostics().length === 1, 'revocation retained dedupe keys')
		unsubscribe()
		assert(!d.isMsDiagnosticsEnabled(), 'last unsubscribe did not deactivate diagnostics')
	} finally { env.cleanup() }
})

await test('[diagnostics] passive snapshot observers survive reset without activating collection', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const d = await env.importMod('diagnostics.ts')
		const input = { level: 'info', code: 'slow-interaction', component: 'ms-ui' }
		const changes = []
		const offThrowing = d.onMsDiagnosticsChanged(() => { throw Error('v1') })
		const read = () => changes.push([d.isMsDiagnosticsEnabled(), d.getMsDiagnostics().length])
		const off = d.onMsDiagnosticsChanged(read)
		const duplicate = d.onMsDiagnosticsChanged(read)
		duplicate()
		duplicate()
		d.emitMsDiagnostic(input)
		assert(!d.isMsDiagnosticsEnabled() && !changes.length && !d.getMsDiagnostics().length, 'passive listener opted in')
		d.configureMsDiagnostics({ enabled: true, handler: null })
		d.emitMsDiagnostic(input)
		d.emitMsDiagnostic(input)
		d.configureMsDiagnostics({ capacity: 1 })
		d.clearMsDiagnostics()
		d.configureMsDiagnostics({ enabled: false })
		d.setMsDiagnosticHandler(() => {})
		d.configureMsDiagnostics(null)
		d.configureMsDiagnostics({ enabled: true })
		d.emitMsDiagnostic(input)
		const expected = [[true, 0], [true, 1], [true, 2], [true, 1], [true, 0],
			[false, 0], [true, 0], [false, 0], [true, 0], [true, 1]]
		assert(JSON.stringify(changes) === JSON.stringify(expected), 'missed, duplicated or stale snapshot notification')
		offThrowing()
		off()
		off()
		const events = []
		const unsubscribe = d.onMsDiagnostic(event => events.push(event))
		d.configureMsDiagnostics(null)
		assert(!d.getMsDiagnostics().length && d.isMsDiagnosticsEnabled(), 'reset lost an explicit subscriber')
		d.emitMsDiagnostic(input)
		assert(events.length === 1 && events[0].code === input.code && changes.length === expected.length, 'subscriber lifetime mismatch')
		unsubscribe()
		assert(!d.isMsDiagnosticsEnabled(), 'reset failed to disable configured collection')
	} finally { env.cleanup() }
})

await test('[diagnostics] Vue error delegation preserves arguments and detaches only its own wrapper', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const d = await env.importMod('diagnostics.ts')
		const received = []
		const original = (...args) => received.push(args)
		const app = { config: { errorHandler: original } }
		const detach = d.attachMsErrorHandler(app)
		const wrapped = app.config.errorHandler
		const detachAgain = d.attachMsErrorHandler(app)
		assert(app.config.errorHandler === wrapped, 'double wrapped')
		const error = Error('raw-v1'), instance = { value: 'raw-v1' }
		wrapped(error, instance, 'raw-v1')
		assert(!d.getMsDiagnostics().length && received.length === 1, 'inactive bridge swallowed error')
		d.configureMsDiagnostics({ enabled: true })
		wrapped(error, instance, 'raw-v1')
		assert(received.length === 2 && received[1][0] === error && received[1][1] === instance && received[1][2] === 'raw-v1', 'delegation changed')
		const events = d.getMsDiagnostics()
		assert(events.length === 1 && events[0].code === 'vue-runtime-error' && !JSON.stringify(events).includes('raw-v1'), 'unsafe Vue event')
		detach()
		detachAgain()
		detach()
		assert(app.config.errorHandler === original, 'previous callback not restored')
		const remove = d.attachMsErrorHandler(app)
		const replacement = () => {}
		app.config.errorHandler = replacement
		remove()
		assert(app.config.errorHandler === replacement, 'overwrote another integration')
	} finally { env.cleanup() }
})

await test('[diagnostics] Vue bridge without a previous handler reports errors and restores the empty slot', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	const original = console.error
	try {
		const d = await env.importMod('diagnostics.ts')
		for (const invalid of [null, undefined, {}, { config: null }]) d.attachMsErrorHandler(invalid)()
		const app = { config: {} }, reported = []
		const error = Error('v1')
		console.error = value => reported.push(value)
		const detach = d.attachMsErrorHandler(app)
		app.config.errorHandler(error, null, 'v1')
		assert(reported.length === 1 && reported[0] === error && !d.getMsDiagnostics().length, 'uncaught Vue error was swallowed')
		console.error = () => { throw Error('v2') }
		d.configureMsDiagnostics({ enabled: true })
		app.config.errorHandler(error, null, 'v1')
		assert(d.getMsDiagnostics()[0].code === 'vue-runtime-error', 'failed console interfered with diagnostics')
		detach()
		detach()
		assert(app.config.errorHandler === undefined, 'empty handler not restored')
	} finally {
		console.error = original
		env.cleanup()
	}
})

await test('[back-stack G01/G02] retire throwing handlers and commit Web guards only on successful history writes', async () => {
	const env = await loadModulesForPlatform(['WEB'], BACK_FILES)
	try {
		const bs = await env.importMod('back-stack.ts')
		const d = await env.importMod('diagnostics.ts')
		d.configureMsDiagnostics({ enabled: true })
		let handled = 0
		const fail = () => { throw Error('v1') }
		bs.pushMsBackHandler('a', () => { handled++ })
		bs.pushMsBackHandler('b', fail, true)
		assert(bs.handleMsBackPress() && handled === 1 && bs.getMsBackStackCount() === 0, 'failed handler swallowed back')
		bs.pushMsBackHandler('c', fail, true)
		assert(!bs.handleMsBackPress() && !bs.handleMsBackPress(), 'no handler should pass back to system')
		const events = d.getMsDiagnostics()
		assert(events.length === 2 && events.every(e => e.code === 'lifecycle-error' && e.level === 'error'
			&& e.metadata.phase === 'interaction' && e.metadata.recovered === 'true'), 'missing recovered interaction')
		const listeners = new Set()
		globalThis.window = {
			addEventListener: (name, fn) => listeners.add(fn),
			removeEventListener: (name, fn) => listeners.delete(fn),
			history: { pushState: fail }, location: { href: '/' },
		}
		bs.pushMsWebBackGuard('a', fail)
		assert(listeners.size === 0, 'listener leaked after first failed write')
		window.history.pushState = () => {}
		bs.pushMsWebBackGuard('a', () => { handled++ })
		window.history.pushState = fail
		bs.pushMsWebBackGuard('a', fail)
		bs.pushMsWebBackGuard('b', fail)
		assert(listeners.size === 1, 'existing guard was removed')
		for (const listener of listeners) listener({})
		assert(handled === 2 && listeners.size === 0, 'failed update replaced or masked a live guard')
	} finally { env.cleanup() }
})

await test('[back-stack P2-01] non-Web Escape hooks do not even query the page stack', async () => {
	let reads = 0
	globalThis.getCurrentPages = () => { reads++; return [] }
	for (const platform of ['APP', 'MP']) {
		const env = await loadModulesForPlatform([platform], BACK_FILES)
		try {
			const bs = await env.importMod('back-stack.ts')
			bs.pushMsWebEsc('a', () => {})
			bs.removeMsWebEsc('a')
			assert(reads === 0, 'non-Web Escape touched page state')
		} finally { env.cleanup() }
	}
})

await test('[i18n G03/G04] trim valid locales, ignore malformed inputs and defend against direct ref corruption', async () => {
	const env = await loadModulesForPlatform([], I18N_FILES)
	try {
		const i = await env.importMod('i18n.ts')
		i.setMsLocale(' en-US ')
		for (const invalid of [null, undefined, 0, true, {}, [], '   ']) {
			i.setMsLocale(invalid)
			i.registerMsMessages(invalid, { retry: 'v1' })
			i.registerMsMessages('en-US', invalid)
		}
		i.registerMsMessages('en-US', { retry: 2 })
		assert(i.msLocale.value === 'en-US' && i.msT('retry') === 'Retry', 'invalid locale or message accepted')
		i.registerMsMessages(' v1 ', { retry: 'v2' })
		assert(i.msT('retry', '', ' v1 ') === 'v2', 'trimmed locale bucket not found')
		i.msLocale.value = null
		assert(i.msT('retry') === '重试' && i.msTF('retry', {}) === '重试' && i.msTDefault('重试', '重试', 'retry') === '重试', 'unsafe active locale')
	} finally { env.cleanup() }
})

await test('[feedback G05] normalize action sheets once, map indexes and settle synchronous host errors', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		fb.configureMsFeedback({ useDialogPage: false })
		const actions = [null, false, 'v1', [], { label: 'a', disabled: true }, { label: 'b', danger: true }]
		let seen
		const host = { showActionSheet(opts) { seen = opts.actions; return 1 } }
		fb.registerMsFeedbackHost(host)
		assert(await fb.msActionSheet({ actions }) === 5 && seen.length === 2 && seen[1].danger && seen[0].disabled, 'lost source index or option')
		host.showActionSheet = () => { throw Error('v1') }
		assert(await fb.msActionSheet({ actions }) === -1, 'synchronous throw escaped')
		fb.unregisterMsFeedbackHost(host)
		globalThis.uni = { showActionSheet(opts) { opts.success({ tapIndex: 1 }) } }
		assert(await fb.msActionSheet({ actions }) === 5, 'native fallback lost original index')
	} finally { env.cleanup() }
})

await test('[feedback] classify orphan by identity and recover without closing another page', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		const dialog = {}, nested = { getParentPage: () => host }
		const host = { getDialogPages: () => [dialog] }
		const routed = { getParentPage: () => null }
		let pages = [host], recoveries = 0, backs = 0
		const closed = []
		globalThis.getCurrentPages = () => pages
		globalThis.uni = {
			closeDialogPage(opts) { closed.push(opts.dialogPage); opts.fail() },
			navigateBack(opts) { backs += opts.delta },
		}
		const dismiss = page => fb.dismissOrphanMsFeedbackDialogPage(page, () => recoveries++)
		assert(fb.getMsOrphanPageKind(host) === 'root' && fb.getMsOrphanPageKind(dialog) === 'dialog'
			&& fb.getMsOrphanPageKind(nested) === 'dialog' && fb.getMsOrphanPageKind(null) === 'unknown', 'page kind mismatch')
		dismiss(host)
		dismiss(null)
		dismiss(dialog)
		pages = [host, routed]
		assert(fb.getMsOrphanPageKind(routed) === 'back' && fb.getMsOrphanPageKind(host) === 'unknown', 'non-top route classified as active')
		dismiss(routed)
		dismiss(host)
		assert(backs === 1 && closed.length === 1 && closed[0] === dialog && recoveries === 4, 'unsafe orphan dismissal or missing recovery')
	} finally { env.cleanup() }
})

await test('[config] setup consent gates font diagnostics while failures remain retryable', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		let requests = 0
		globalThis.uni = { loadFontFace(opts) { if (++requests === 2) throw Error('v1'); opts.fail() } }
		const cfg = await env.importMod('config.ts')
		const d = await env.importMod('diagnostics.ts')
		cfg.setupMsUI({ consentGranted: false, diagnostics: { enabled: true } })
		assert(requests === 1 && !d.getMsDiagnostics().length, 'font failure logged before consent')
		cfg.grantMsConsent()
		cfg.ensureMsIconFontLoaded()
		cfg.ensureMsIconFontLoaded()
		assert(requests === 3 && d.getMsDiagnostics().length === 2 && d.getMsDiagnostics().every(e => e.code === 'font-load-fail'), 'font retry or diagnostic lost')
	} finally { env.cleanup() }
})

await test('[diagnostics] a synchronous withdrawal during input or delivery cancels remaining work', async () => {
	const env = await loadModulesForPlatform([], BACK_FILES)
	try {
		const d = await env.importMod('diagnostics.ts')
		const c = await env.importMod('consent.ts')
		const input = { code: 'invalid-option', level: 'warn', component: 'ms-ui' }
		const seen = []
		d.onMsDiagnostic(event => seen.push(event))
		d.emitMsDiagnostic({ ...input, get detail() { c.revokeMsConsent(); return {} } })
		c.grantMsConsent()
		assert(!seen.length && !d.getMsDiagnostics().length, 'event survived withdrawal during normalization')
		d.setMsDiagnosticHandler(() => c.revokeMsConsent())
		d.emitMsDiagnostic(input)
		c.grantMsConsent()
		assert(!seen.length && !d.getMsDiagnostics().length, 'event survived withdrawal during delivery')
		d.setMsDiagnosticHandler(null)
		d.emitMsDiagnostic(input)
		assert(seen.length === 1, 'delivery guard remained locked')
	} finally { env.cleanup() }
})

await test('[theme P2-03] retry after unavailable host and avoid duplicate media subscription', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		let hosts = 0, media = 0, notify
		globalThis.uni = { getAppBaseInfo: () => ({ hostTheme: 'light' }) }
		globalThis.matchMedia = undefined
		const theme = await env.importMod('theme.ts')
		theme.setupMsTheme()
		globalThis.uni.onHostThemeChange = fn => { notify = fn; hosts++ }
		globalThis.matchMedia = () => ({ addEventListener() { media++ } })
		theme.setMsTheme('auto')
		theme.setMsTheme('auto')
		assert(hosts === 1 && media === 0, 'missing retry or duplicate media listener')
		notify({ hostTheme: 'dark' })
		assert(theme.msThemeDark.value, 'host listener failed')
	} finally { env.cleanup() }
})

await test('[theme P1-03] silent Web host follows media changes with a single media listener', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		let hosts = 0
		const changes = []
		globalThis.uni = { getAppBaseInfo: () => ({ hostTheme: null }), onHostThemeChange() { hosts++ } }
		globalThis.matchMedia = () => ({
			matches: true, addEventListener(type, fn) { if (type === 'change') changes.push(fn) },
		})
		const theme = await env.importMod('theme.ts')
		theme.setupMsTheme()
		theme.setMsTheme('auto')
		assert(hosts === 1 && changes.length === 1 && theme.msThemeDark.value, 'media fallback missing or duplicated')
		changes[0]({ matches: false })
		assert(!theme.msThemeDark.value, 'ignored OS light mode')
		changes[0]({ matches: true })
		assert(theme.msThemeDark.value, 'ignored OS dark mode')
	} finally { env.cleanup() }
})

// 1. feedback.ts: async openDialogPage.fail after msHideLoading MUST NOT resurrect blocking loading overlay
await test('[feedback] async openDialogPage.fail after msHideLoading does not resurrect blocking overlay', async () => {
	let capturedFail = null
	let showLoadingCalls = 0
	let hostShowToastCalls = 0
	globalThis.uni = {
		openDialogPage(opts) {
			capturedFail = opts.fail
			return { _fake: true }
		},
		closeDialogPage() {},
		showLoading() {
			showLoadingCalls++
		},
		hideLoading() {},
		showToast() {},
		hideToast() {},
	}
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		fb.registerMsFeedbackHost({
			showToast() {
				hostShowToastCalls++
			},
			hideToast() {},
			showModal: () => Promise.resolve(false),
			showActionSheet: () => Promise.resolve(-1),
		})
		fb.msLoading('Saving')
		fb.msHideLoading()
		assert(typeof capturedFail === 'function', 'expected openDialogPage fail callback')
		capturedFail()
		assert(showLoadingCalls === 0, `resurrected uni.showLoading (${showLoadingCalls})`)
		assert(hostShowToastCalls === 0, `resurrected host.showToast (${hostShowToastCalls})`)
	} finally {
		env.cleanup()
	}
})

// 2. feedback.ts: null/malformed inputs, query-string dialogPageUrl, host rejection safety
await test('[feedback] null/malformed inputs, query-string dialogPageUrl & host rejection safety', async () => {
	let openedUrl = ''
	let lastSheetList = null
	globalThis.uni = {
		openDialogPage(opts) {
			openedUrl = opts.url
			return null
		},
		closeDialogPage() {},
		showToast() {},
		hideToast() {},
		showLoading() {},
		hideLoading() {},
		showModal(o) {
			o.success({ confirm: false })
		},
		showActionSheet(o) {
			lastSheetList = o.itemList
			o.fail()
		},
	}
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		fb.configureMsFeedback(null)
		fb.configureMsFeedback({ dialogPageUrl: '/pages/fd?from=1' })
		fb.msToast(null)
		assert(!openedUrl.includes('?from=1?id='), `corrupted query url: ${openedUrl}`)
		assert(openedUrl.includes('?from=1&id='), `expected &id= in url: ${openedUrl}`)
		fb.msLoading(null)
		assert((await fb.msModal(null)) === false, 'msModal(null) should resolve false')
		assert((await fb.msActionSheet({ actions: null })) === -1, 'msActionSheet(null actions) should resolve -1')
		// > 6 items native fallback should cap or safely resolve without crashing
		const eight = Array.from({ length: 8 }, (_, i) => ({ label: 'Item ' + i }))
		await fb.msActionSheet({ actions: eight })
		assert(lastSheetList != null && lastSheetList.length <= 6, `native showActionSheet itemList length ${lastSheetList?.length} > 6`)
		// host rejection must not hang Promise
		fb.configureMsFeedback({ useDialogPage: false })
		fb.registerMsFeedbackHost({
			showToast() {},
			hideToast() {},
			showModal: () => Promise.reject(new Error('boom')),
			showActionSheet: () => Promise.reject(new Error('boom')),
		})
		assert((await fb.msModal('hi')) === false, 'rejected host.showModal must settle false')
		assert((await fb.msActionSheet({ actions: [{ label: 'A' }] })) === -1, 'rejected host.showActionSheet must settle -1')
	} finally {
		env.cleanup()
	}
})

// 3. perf-tier.ts: concurrent FPS monitor maxDurationMs + stale stopA() MUST NOT kill B or C
await test('[perf-tier] maxDurationMs expiry & stale stop handle must not kill concurrent monitors', async () => {
	let rafId = 0
	const rafMap = new Map()
	globalThis.requestAnimationFrame = (cb) => {
		const id = ++rafId
		rafMap.set(id, cb)
		return id
	}
	globalThis.cancelAnimationFrame = (id) => {
		rafMap.delete(id)
	}
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const pt = await env.importMod('perf-tier.ts')
		const stopA = pt.startMsFpsMonitor({ maxDurationMs: 25 })
		const stopB = pt.startMsFpsMonitor()
		await new Promise((r) => setTimeout(r, 60))
		assert(pt.msPerfFpsMonitoring.value === true, 'Monitor B was killed when Monitor A maxDurationMs expired')
		stopB()
		assert(pt.msPerfFpsMonitoring.value === false, 'Monitor should stop after B stops')
		const stopC = pt.startMsFpsMonitor()
		assert(pt.msPerfFpsMonitoring.value === true, 'Monitor C should be active')
		stopA() // stale handle from expired A
		assert(pt.msPerfFpsMonitoring.value === true, 'Stale stopA() killed active Monitor C')
		stopC()
	} finally {
		env.cleanup()
	}
})

await test('[consent] revoke is idempotent, silences theme events and allows a single regrant', async () => {
	let reads = 0, bindings = 0, grants = 0, notify
	globalThis.uni = {
		getDeviceInfo() { return { osTheme: ++reads === 1 ? 'light' : 'dark' } },
		onOsThemeChange(fn) { bindings++; notify = fn },
	}
	const env = await loadModulesForPlatform(['APP'], COMMON_FILES)
	try {
		const api = await env.importMod('config.ts')
		const consent = await env.importMod('consent.ts')
		const theme = await env.importMod('theme.ts')
		assert(api.isMsConsentGranted(), 'default must remain granted')
		theme.setupMsTheme()
		const off = consent.onMsConsentGranted(() => grants++)
		api.revokeMsConsent()
		api.revokeMsConsent()
		assert(!api.msConsentGranted.value && !consent.isMsConsentGranted(), 'UI flag still granted')
		notify({ osTheme: 'dark' })
		assert(!theme.msThemeDark.value && grants === 0 && reads === 1, 'theme changed during withdrawal')
		api.grantMsConsent()
		api.grantMsConsent()
		assert(theme.msThemeDark.value && reads === 2 && bindings === 1 && grants === 1, 'duplicate or missing reactivation')
		off()
		api.setMsConsentGranted(false)
		api.setMsConsentGranted(true)
		assert(grants === 1 && bindings === 1, 'unsubscribed or duplicate callback fired')
	} finally {
		env.cleanup()
	}
})

for (const platform of ['APP', 'WEB', 'MP']) {
	await test(`[theme:${platform}] fixed regrant defers one fresh read until auto`, async () => {
		let mode = 'light', reads = 0, bindings = 0, notify
		const read = () => { reads++; return { osTheme: mode, hostTheme: mode } }
		const bind = fn => { bindings++; notify = fn }
		globalThis.uni = { getDeviceInfo: read, getAppBaseInfo: read, onOsThemeChange: bind, onHostThemeChange: bind }
		const env = await loadModulesForPlatform([platform], COMMON_FILES)
		try {
			const api = await env.importMod('consent.ts')
			const theme = await env.importMod('theme.ts')
			theme.setupMsTheme()
			assert(reads === 1 && bindings === 1 && !theme.msThemeDark.value, 'initial theme')
			theme.setMsTheme('light')
			api.revokeMsConsent()
			mode = 'dark'
			notify({ osTheme: mode, hostTheme: mode })
			api.grantMsConsent()
			api.grantMsConsent()
			assert(reads === 1 && !theme.msSystemDark.value && !theme.msThemeDark.value, 'fixed theme probed or changed')
			theme.setMsTheme('auto')
			theme.setMsTheme('auto')
			assert(theme.msThemeDark.value && reads === 2 && bindings === 1, 'stale theme or duplicate binding')
			api.revokeMsConsent()
			mode = 'light'
			api.grantMsConsent()
			assert(!theme.msThemeDark.value && reads === 3 && bindings === 1, 'auto regrant missed light theme')
		} finally {
			env.cleanup()
		}
	})
}

for (const platform of ['APP', 'WEB', 'MP', 'MP-fallback']) {
	await test(`[theme-observer:${platform}] consent gates system events and preserves local mutations`, async () => {
		const handlers = []
		const removed = []
		const bind = fn => handlers.push(fn)
		const off = id => removed.push(id)
		let mutate, disconnected = false, changes = 0, queries = 0
		globalThis.uni = {
			onOsThemeChange: bind, onAppThemeChange: bind, offOsThemeChange: off, offAppThemeChange: off,
			onHostThemeChange: platform === 'MP-fallback' ? undefined : bind, offHostThemeChange: off,
			onThemeChange: bind, offThemeChange: off,
		}
		const prevObs = globalThis.MutationObserver
		globalThis.MutationObserver = class {
			constructor(fn) { mutate = fn }
			observe() {}
			disconnect() { disconnected = true }
		}
		globalThis.window = {
			matchMedia() {
				queries++
				return { addEventListener: (_, fn) => bind(fn), removeEventListener: (_, fn) => off(fn) }
			},
		}
		const env = await loadModulesForPlatform([platform.split('-')[0]], COMMON_FILES)
		try {
			const api = await env.importMod('consent.ts')
			const { attachMsThemeObserver } = await env.importMod('theme-observer.ts')
			api.revokeMsConsent()
			const stop = attachMsThemeObserver({ value: null }, () => changes++, { observeStyle: true })
			assert(handlers.length === 0 && queries === 0, 'system subscription before consent')
			if (platform === 'WEB') {
				mutate()
				assert(changes === 1, 'lost local mutations before consent')
				changes = 0
			}
			api.grantMsConsent()
			const count = platform === 'APP' ? 2 : 1
			assert(handlers.length === count && changes === 1, 'initial grant did not bind and refresh')
			for (const fn of handlers) fn({})
			assert(changes === count + 1, 'authorized event ignored')
			api.revokeMsConsent()
			changes = 0
			for (const fn of handlers) fn({})
			assert(changes === 0, 'system event dispatched after revoke')
			if (platform === 'WEB') {
				mutate()
				assert(changes === 1, 'local mutation lost during revoke')
				changes = 0
			}
			api.grantMsConsent()
			api.grantMsConsent()
			assert(changes === 1 && handlers.length === count, 'missing refresh or duplicate rebind')
			stop()
			stop()
			assert(removed.length === count, 'cleanup count')
			if (platform === 'WEB' || platform === 'MP-fallback') {
				assert(removed[0] === handlers[0], 'wrong callback removed')
			} else {
				assert(removed.every((id, i) => id === i + 1), 'wrong numeric listener ID')
			}
			if (platform === 'WEB') {
				assert(disconnected && queries === 1, 'media query or local observer lifecycle')
				mutate()
			}
			api.revokeMsConsent()
			api.grantMsConsent()
			for (const fn of handlers) fn({})
			assert(changes === 1 && handlers.length === count, 'stopped observer reactivated')
		} finally {
			if (prevObs === undefined) delete globalThis.MutationObserver
			else globalThis.MutationObserver = prevObs
			env.cleanup()
		}
	})
}

await test('[ms-config-provider] mounted inherit provider and consumers resync after regrant', async () => {
	let mode = 'dark', listener, reads = 0
	globalThis.uni = {
		getAppBaseInfo() { reads++; return { appTheme: 'auto' } },
		getDeviceInfo() { return { osTheme: mode } },
		onOsThemeChange(fn) { listener = fn; return 7 },
	}
	const env = await loadModulesForPlatform(['APP'], COMMON_FILES)
	try {
		const api = await env.importMod('consent.ts')
		const source = fs.readFileSync('uni_modules/ms-ui/components/ms-config-provider/ms-config-provider.uvue', 'utf8')
		const script = preprocessIfdef(source.split('<script setup lang="ts">')[1].split('</script>')[0], new Set(['APP']))
		const provider = await env.importSnippet(`
			import { computed, ref, inject, provide, watch, onMounted } from './vue-stub.mjs'
			const defineOptions = () => {}, defineProps = () => ({}), defineEmits = () => () => {}
			const withDefaults = (_, defaults) => defaults
			export let stop, methods
			const onBeforeUnmount = fn => { stop = fn }
			const defineExpose = obj => { methods = obj }
			${script.replace(/from '\.\.\/\.\.\/common\/([a-z-]+)'/g, "from './$1.ts'")}
			export function setScale(scale: string) { props.scale = scale }
		`)
		const { useMsConfig } = await env.importMod('config-context.ts')
		const config = useMsConfig()
		const { msActiveFontScaleLg } = await env.importMod('brand.ts')
		const checkScale = expected => assert(config.fontScale.value === expected &&
			provider.methods.getConfig().fontScale === expected, 'provider scale ' + expected)
		checkScale('normal')
		provider.setScale('lg')
		checkScale('lg')
		provider.setScale('')
		checkScale('normal')
		msActiveFontScaleLg.value = true
		checkScale('lg')
		for (const local of ['normal', 'default']) {
			provider.setScale(local)
			checkScale('normal')
		}
		provider.setScale('')
		msActiveFontScaleLg.value = false
		const dark = () => provider.methods.getConfig().isDark
		assert(dark() && config.isDark.value, 'initial inherited dark theme lost')
		api.revokeMsConsent()
		mode = 'light'
		listener({ osTheme: mode })
		assert(dark() && config.isDark.value && reads === 1, 'theme changed while revoked')
		api.grantMsConsent()
		assert(!dark() && !config.isDark.value && reads === 2, 'provider missed refresh')
		mode = 'dark'
		listener({ osTheme: mode })
		assert(dark() && config.isDark.value, 'authorized update missed')
		const theme = await env.importMod('theme.ts')
		theme.setupMsTheme({ defaultMode: 'light' })
		assert(!dark() && !config.isDark.value, 'inherited host overrode fixed light mode')
		provider.stop()
		api.revokeMsConsent()
		api.grantMsConsent()
		assert(reads === 3, 'unmounted provider still reading host')
	} finally {
		env.cleanup()
	}
})

await test('[ms-chat] public messages, legacy fallbacks, explicit empty fields and stream key', async () => {
	const src = fs.readFileSync('uni_modules/ms-ui/components/ms-chat/ms-chat.uvue', 'utf8')
	const env = await loadModulesForPlatform([], [RUNTIME_FILE])
	try {
		// 只运行行归一化与滚动监听，不加载任何扩展包。
		const stream = src.match(/const streamWatchKey = computed\([\s\S]*?^\s*\}\)/m)
		assert(stream, 'streamWatchKey missing')
		const { read } = await env.importSnippet(`
			import { computed } from './vue-stub.mjs'
			import { msSafeArray, msSafeRecord } from './runtime-safe.ts'
			export function read(props: any) {
				${src.slice(src.indexOf('const fallbackKeyMap'), src.indexOf('const openThinking'))}
				${src.slice(src.indexOf('function str('), src.indexOf('const actionList'))}
				${stream[0]}
				return [rows.value, streamWatchKey.value]
			}
		`)
		const [rows, key] = read({ messages })
		const [plain, rich, tool, mixed, old] = rows
		assert(plain.text === '你好' && plain.datetime === '09:00' && plain.format === 'text' && plain.images.length === 1, 'plain row')
		assert(rich.text === '**新**' && rich.format === 'markdown' && rich.status === 'streaming', 'Markdown stream')
		assert(tool.role === 'tool' && tool.raw === messages[2], 'tool row or raw identity lost')
		assert(!mixed.text && !mixed.datetime && !mixed.status && mixed.format === 'text', 'legacy fields overrode explicit values')
		assert(old.text === '历史' && old.datetime === '08:59' && old.format === 'markdown' && old.status === 'streaming', 'legacy row')
		assert(readLegacy(old.raw) === '3历史', 'legacy consumer failed')
		assert(key === '5:2:0:streaming', 'scroll watcher missed legacy fields')
		assert(read({ messages: [null] })[1] === '0:0:0:' && read({ messages: null })[0].length === 0, 'invalid messages produced rows')
		const [filtered, filteredKey] = read({ messages: [null, messages[4], null], reverse: true })
		assert(filtered[0].index === 1 && filteredKey === '1:2:0:streaming', 'invalid rows shifted message indices or stream tail')
	} finally {
		env.cleanup()
	}
})

await test('[ms-chat] mixed IDs and anonymous messages keep isolated state across prepends', async () => {
	const src = fs.readFileSync('uni_modules/ms-ui/components/ms-chat/ms-chat.uvue', 'utf8')
	const env = await loadModulesForPlatform([], [RUNTIME_FILE])
	const events = []
	globalThis.uni = { setClipboardData: ({ success }) => success() }
	try {
		const { mount } = await env.importSnippet(`
			import { computed, ref } from './vue-stub.mjs'
			import { msSafeArray, msSafeRecord } from './runtime-safe.ts'
			export function mount(props: any, emit: any) {
				let isDestroy = false
				${src.slice(src.indexOf('const fallbackKeyMap'), src.indexOf('const rootClass'))}
				${src.slice(src.indexOf('function str('), src.indexOf('const actionList'))}
				${src.slice(src.indexOf('function onToggleThinking('), src.indexOf('function clearProgScrollTimer('))}
				return { rows, openThinking, feedbackMap, copiedRow, onToggleThinking, onAction, onBubbleClick, onBubbleLongPress, clearCopyTimer }
			}
		`)
		const props = { messages: [1, '1', 'anon-1', undefined, 'a:1', 0, '0', undefined].map(id => ({ id, role: 'assistant', text: 'OK' })) }
		const chat = mount(props, (name, detail) => events.push([name, detail.id]))
		const before = chat.rows.value
		assert(new Set(before.map(r => r.key)).size === before.length, 'number/string/anonymous key collision')
		try {
			chat.onToggleThinking(before[0])
			chat.onAction(before[1], 'good')
			chat.onAction(before[3], 'copy')
			chat.onBubbleClick(before[0])
			chat.onBubbleLongPress(before[1])
			assert(events[1][1] === '1' && events[2][1] === '' && events[3][1] === 1 && events[4][1] === '1', 'event id type changed')
			props.messages.unshift({ role: 'user', text: 'history' })
			props.reverse = true
			const after = chat.rows.value
			for (const row of after) {
				const i = before.findIndex(r => r.raw === row.raw)
				if (i >= 0) assert(row.key === before[i].key, 'unstable key after history prepend')
				assert(!!chat.openThinking.value[row.key] === (i === 0), 'thinking state leaked')
				assert((chat.feedbackMap.value[row.key] === 'good') === (i === 1), 'feedback leaked')
				assert((chat.copiedRow.value === row.key) === (i === 3), 'copy state leaked')
			}
		} finally {
			chat.clearCopyTimer()
		}
	} finally {
		env.cleanup()
	}
})

await test('[registry] minimal installs include shared art and allow core-only chat', async () => {
	const { items } = JSON.parse(fs.readFileSync('uni_modules/ms-ui/registry.json', 'utf8'))
	const registry = new Map(items.map(item => [item.name, item]))
	function installedFiles(root, omit = '') {
		const files = new Set(), seen = new Set()
		function add(name) {
			if (seen.has(name) || name === omit) return
			seen.add(name)
			const item = registry.get(name)
			assert(item, `unknown dependency ${name}`)
			for (const file of item.files) files.add(file)
			for (const dep of item.registryDependencies) {
				if (!item.optionalDependencies?.includes(dep)) add(dep)
			}
		}
		add(root)
		return files
	}
	const art = 'uni_modules/ms-ui/components/ms-empty/illustration-art.uvue'
	for (const name of ['ms-image', 'ms-image-viewer', 'ms-cropper', 'ms-camera', 'ms-privacy-modal', 'ms-webview']) {
		const files = installedFiles(name)
		assert(files.has(art) && fs.existsSync(art), `${name} missing shared illustration`)
		assert(!installedFiles(name, 'ms-empty').has(art), `${name} unexpected duplicate illustration`)
	}
	const core = installedFiles('ms-chat')
	assert(core.has('uni_modules/ms-ui/components/ms-chat/chat-row.uvue'), 'chat row missing')
	assert(![...core].some(f => f.includes('/ms-markdown/')), 'text chat pulled optional Markdown')
})

await test('[types] generated declarations preserve exported chat and form types', async () => {
	const declarations = fs.readFileSync('uni_modules/ms-ui/types/components.d.ts', 'utf8')
	for (const [component, prop] of [
		['MsChat', 'messages?: MsChatMessageInput[]'],
		['MsForm', 'rules?: Record<string, MsFormRule[]>'],
		['MsFormItem', 'rules?: MsFormRule[]'],
	]) {
		const line = declarations.split('\n').find(s => s.trimStart().startsWith(component + ':'))
		assert(line?.includes(prop), `${component} public prop lost: ${prop}`)
	}
})

await test('[ms-form-item] public Promise validator handles true, false, messages and trigger filtering', async () => {
	const env = await loadModulesForPlatform([], [...I18N_FILES, 'uni_modules/ms-ui/components/ms-form-item/form-rule.ts'])
	try {
		const { evaluateFormItemAsync } = await env.importMod('form-rule.ts')
		const field = value => ({ value, label: '', errorMessage: '', min: -1, max: -1, message: '', required: false, rule: 'none' })
		const check = (value, trigger) => evaluateFormItemAsync(field(value), [asyncRule], trigger)
		assert(await check('可用') === '', 'true must pass')
		assert(await check('拒绝') === '不通过', 'false must use rule.message')
		assert(await check('占用', 'blur') === '已占用', 'custom message lost')
		assert(await check('占用', 'change') === '', 'wrong trigger ran')
		assert(!fromLegacy.validator(' ') && await fromPublic.validator(' OK '), 'old/internal or typed validator')
		const rejected = new Error('offline')
		const result = await evaluateFormItemAsync(field('test'), [
			{ validator: async () => { throw rejected } },
		]).catch(err => err)
		assert(result === rejected, 'validator rejection swallowed')
	} finally {
		env.cleanup()
	}
})

// 4. perf-tier.ts: consent lazy probe, invalid mode, NaN/Infinity guards, non-WeChat memorySize
await test('[perf-tier] consent lazy probe, invalid mode rejection, NaN/Infinity & platform classification', async () => {
	let deviceInfoCalls = 0
	globalThis.uni = {
		getDeviceInfo() {
			deviceInfoCalls++
			return { platform: 'android', deviceModel: 'Pixel 8', osVersion: '14', memorySize: 8192 }
		},
		getStorageSync() {
			return ''
		},
		setStorageSync() {},
	}
	const env = await loadModulesForPlatform(['APP'], COMMON_FILES)
	try {
		const consent = await env.importMod('consent.ts')
		const pt = await env.importMod('perf-tier.ts')
		consent.setMsConsentGranted(false)
		// Calling refreshMsPerfTier before setupMsPerfTier should still run probe once consent is granted
		pt.refreshMsPerfTier()
		assert(deviceInfoCalls === 0, 'must not read getDeviceInfo before consent')
		consent.grantMsConsent()
		assert(deviceInfoCalls === 1, `expected probe after grantMsConsent, got ${deviceInfoCalls}`)

		// Invalid mode must not corrupt state
		pt.setMsPerfTier('ultra')
		assert(
			pt.msPerfTierMode.value === 'auto' ||
				pt.msPerfTierMode.value === 'high' ||
				pt.msPerfTierMode.value === 'balanced' ||
				pt.msPerfTierMode.value === 'low',
			`corrupted msPerfTierMode: ${pt.msPerfTierMode.value}`,
		)

		// NaN/Infinity motionDuration guards
		const dNan = pt.msPerfMotionDuration(NaN, 'low', false)
		assert(Number.isFinite(dNan) && dNan >= 0, `msPerfMotionDuration(NaN) returned ${dNan}`)
		const dNeg = pt.msPerfMotionDuration(200, 'high', true, -50)
		assert(Number.isFinite(dNeg) && dNeg >= 0, `msPerfMotionDuration negative reduced returned ${dNeg}`)
		const dInf = pt.msPerfMotionDuration(Infinity, 'high', false)
		assert(Number.isFinite(dInf), `msPerfMotionDuration(Infinity) returned ${dInf}`)

		// Platform classification must not hijack Android/benchmarkLevel:NaN as mp-weixin
		const nanBench = pt.scoreDeviceInfoObject({ benchmarkLevel: NaN })
		assert(nanBench === null || nanBench.platform !== 'mp-weixin', `NaN benchmarkLevel misclassified as mp-weixin`)
		const androidMem = pt.scoreDeviceInfoObject({ platform: 'android', system: 'Android 14', memorySize: 8192 })
		assert(androidMem.platform === 'app-android', `Android with memorySize misclassified as ${androidMem.platform}`)

		// Infinite timestamp must not permanently freeze FPS recovery
		pt.setMsPerfTier('auto')
		pt.reportMsFrameSample(50, Infinity)
		const stateAfterInf = pt.reportMsFrameSample(16, 10000)
		assert(Number.isFinite(stateAfterInf.fps), 'FPS sample after Infinity timestamp must stay finite')
	} finally {
		env.cleanup()
	}
})

// 5. theme.ts: SSR / Node (no uni, no matchMedia, no getCurrentPages) + invalid mode/preset/baseClass
await test('[theme] SSR/Node safety without uni/matchMedia & invalid mode/preset/base guards', async () => {
	delete globalThis.uni
	delete globalThis.getCurrentPages
	delete globalThis.matchMedia
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const theme = await env.importMod('theme.ts')
		const cls0 = theme.msThemeClass(null)
		assert(!cls0.startsWith(' '), `msThemeClass(null) produced leading space: "${cls0}"`)
		theme.setMsTheme('DARK')
		assert(theme.msThemeMode.value === 'auto' || theme.msThemeMode.value === 'light' || theme.msThemeMode.value === 'dark', 'invalid theme mode accepted')
		theme.setMsBrandPreset('custom')
		assert(theme.msBrandPreset.value === 'default', `invalid brand preset accepted: ${theme.msBrandPreset.value}`)
		theme.setMsFontScale('xl')
		assert(theme.msFontScale.value === 'normal', `invalid font scale accepted: ${theme.msFontScale.value}`)
		theme.syncMsNavBar()
	} finally {
		env.cleanup()
	}
})

// 6. brand.ts: null/non-string/non-hex/NaN/CSS-injection safety
await test('[brand] null, non-hex, NaN alpha, and placeholder CSS injection guards', async () => {
	const env = await loadModulesForPlatform(['APP'], COMMON_FILES)
	try {
		const brand = await env.importMod('brand.ts')
		const v1 = brand.msBrandVars(null)
		assert(Object.keys(v1).length === 0, 'msBrandVars(null) should return {}')
		const v2 = brand.msBrandVars({ primary: 123 })
		assert(Object.keys(v2).length === 0, 'msBrandVars({primary:123}) should return {}')
		brand.setMsActivePrimary('rgb(255,0,0)', null)
		assert(/^#[0-9a-fA-F]{6}$/.test(brand.msPrimaryHex(false)), `non-hex leaked into msPrimaryHex: ${brand.msPrimaryHex(false)}`)
		const rgbaNan = brand.msPrimaryRgba(NaN)
		assert(!rgbaNan.includes('NaN'), `msPrimaryRgba(NaN) leaked NaN: ${rgbaNan}`)
		const rgbaNeg = brand.msPrimaryRgba(-5)
		assert(rgbaNeg.includes(', 0)'), `msPrimaryRgba(-5) not clamped: ${rgbaNeg}`)
		const ph = brand.msPlaceholderStyle(NaN, 'left; color: red', NaN)
		assert(!ph.includes('NaN') && !ph.includes('color: red'), `msPlaceholderStyle leaked NaN/CSS: ${ph}`)
	} finally {
		env.cleanup()
	}
})

// 7. svg-src.ts: lone UTF-16 surrogate, null markup, missing uni.env, subscriber throw isolation
await test('[svg-src] lone surrogate, null markup, Harmony missing uni.env & subscriber throw isolation', async () => {
	const envWeb = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const svg = await envWeb.importMod('svg-src.ts')
		assert(svg.encodeMsSvgDataUri(null) === '', 'null markup should return empty string')
		const out = svg.encodeMsSvgDataUri('<svg><text>\uD83D</text></svg>')
		assert(out.startsWith('data:image/svg+xml,'), `lone surrogate failed: ${out}`)
	} finally {
		envWeb.cleanup()
	}
	const envHm = await loadModulesForPlatform(['APP-HARMONY'], COMMON_FILES)
	try {
		delete globalThis.uni
		const svg = await envHm.importMod('svg-src.ts')
		let gotFail = false
		let gotOk = ''
		let writeFailed = false
		svg.writeHarmonySvgFile(
			'<svg><rect/></svg>',
			(p, failed) => {
				gotOk = p
				writeFailed = failed
			},
			() => {
				gotFail = true
			},
		)
		assert(gotOk === svg.encodeMsSvgDataUri('<svg><rect/></svg>') && writeFailed === true && !gotFail,
			'missing uni must report data URI fallback')
		// Subscriber throw isolation
		let writeCb = null
		globalThis.uni = {
			env: { CACHE_PATH: '/tmp/hm-cache' },
			getFileSystemManager() {
				return {
					writeFile(o) {
						writeCb = o.success
					},
				}
			},
		}
		let sub2Called = false
		svg.writeHarmonySvgFile(
			'<svg id="iso"/>',
			() => {
				throw new Error('sub1 crash')
			},
			() => {},
		)
		svg.writeHarmonySvgFile(
			'<svg id="iso"/>',
			() => {
				sub2Called = true
			},
			() => {},
		)
		assert(typeof writeCb === 'function', 'expected writeFile.success')
		writeCb()
		assert(sub2Called, 'subscriber 1 throwing prevented subscriber 2 from receiving onOk')
	} finally {
		envHm.cleanup()
	}
})

await test('[verify-all] compiler override, launch error, exit code and signal diagnostics', async () => {
	const cmd = path.join(os.tmpdir(), 'ms-missing-tsc-f06')
	const missing = runGate({ name: 'contract', ...resolveTsc(REPO, cmd), allowSkipInCiOnCode2: true }, REPO, true)
	assert(!missing.skipped && missing.failure.includes('contract') && missing.failure.includes(cmd) &&
		missing.failure.includes('ENOENT') && missing.failure.includes(missing.error.message) &&
		!missing.failure.includes('exit null'), 'missing executable must report a launch error even in CI')
	const run = (code) => runGate({ name: 'contract', cmd: process.execPath, args: ['-e', code] }, REPO, true)
	assert(run('process.exit(7)').failure.includes('exit 7'), 'non-zero exit not reported')
	if (process.platform !== 'win32') {
		assert(run("process.kill(process.pid, 'SIGTERM')").failure.includes('signal SIGTERM'), 'signal not reported')
	}
	assert(!run('process.exit(0)').failure, 'successful child reported a failure')
})

const readUi = (file) => fs.readFileSync(path.join(REPO, 'uni_modules/ms-ui', file), 'utf8')
const popupSrc = readUi('components/ms-popup/ms-popup.uvue')
const sheetSrc = readUi('components/ms-action-sheet/ms-action-sheet.uvue')
const dialogSrc = readUi('pages/ms-feedback-dialog/ms-feedback-dialog.uvue')

function sourceFragment(code, start, end) {
	const from = code.indexOf(start)
	const to = code.indexOf(end, from + 1)
	assert(from >= 0 && to > from, 'missing implementation: ' + start)
	return code.slice(from, to)
}

function webFragment(src, start, end) {
	return sourceFragment(preprocessIfdef(src, new Set(['WEB'])), start, end)
}

await test('[feedback P1-01] targeted close failure restores page recovery and releases back once', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		const { mount } = await env.importSnippet(`
			import { ref } from './vue-stub.mjs'
			import { getMsFeedbackDialogSession, closeMsFeedbackDialogSession, getMsOrphanPageKind } from './feedback.ts'
			export function mount(id, page) {
				const instance = { proxy: { $page: page } }, safeArea = { refresh() {} }
				const msConfig = { t: key => key }, nextTick = () => {}, setTimeout = () => 1
				const modalTitle = ref(''), modalContent = ref(''), modalConfirmText = ref(''), modalCancelText = ref('')
				const modalShowCancel = ref(false), modalDanger = ref(false), modalLayout = ref(''), modalCloseOnMask = ref(false)
				const onWebEscTrigger = () => {}, sheetKeys = { close() {} }, syncWebDialogHost = () => {}
				let back, unload, esc = false, guard = false, enterTimer = -1, exitTimer = 2, autoCloseTimer = 3
				const pushMsWebEsc = () => esc = true, pushMsWebBackGuard = () => guard = true
				const removeMsWebEsc = () => esc = false, releaseMsWebBackGuard = () => guard = false
				const cleared = []
				const clearTimeout = timer => cleared.push(timer)
				${webFragment(dialogSrc, 'function clearTimers()', 'function finish(')}
				const onLoad = fn => fn({ id }), onReady = fn => fn()
				const onBackPress = fn => back = fn, onUnload = fn => unload = fn
				${webFragment(dialogSrc, 'const sessionId =', 'const modalTitle =')}
				${webFragment(dialogSrc, 'let webDialogReleased =', 'onBeforeUnmount(releaseWebDialog)')}
				${webFragment(dialogSrc, 'function enterOrphanRecovery()', 'function recoverOrphan()')}
				${webFragment(dialogSrc, 'onLoad((options:', '</script>')}
				shown.value = true
				return { back, unload, shown, hasSession, orphanRecovery, guarded: () => esc || guard, cleared: () => cleared }
			}
		`)
		for (const mode of ['fail', 'throw', 'late']) {
			const page = {}
			let id, fail, target, calls = 0
			globalThis.uni = {
				openDialogPage(opts) { id = opts.url.split('id=')[1]; return page },
				closeDialogPage(opts) {
					target = opts.dialogPage
					fail = opts.fail
					if (mode === 'fail') fail()
					if (mode !== 'late') throw Error('v1')
				},
			}
			const result = fb.msModal({ content: 'v1', showCancel: false })
			const ui = mount(id, page)
			assert(ui.guarded() && ui.back(), 'modal did not guard back before close')
			const session = fb.getMsFeedbackDialogSession(id)
			const recover = session.onCloseFailed
			session.onCloseFailed = () => { calls++; recover() }
			fb.closeMsFeedbackDialogSession(id, true)
			if (mode === 'late') ui.unload()
			fail()
			assert(calls === 1 && target === page && session.settled && await result, 'wrong target, recovery count or settlement')
			assert(!ui.hasSession.value && !ui.back() && !ui.guarded() && ui.cleared().join(',') == '1,2,3', 'stale back guard or timers')
			assert(ui.orphanRecovery.value === (mode !== 'late'), 'recovery missing or resurrected after unload')
			if (mode !== 'late') assert(!ui.shown.value, 'closed overlay still shown')
		}
	} finally { env.cleanup() }
})

await test('[devtool] diagnostics subscribe only while viewed and copy only the selected safe fields', async () => {
	const env = await loadModulesForPlatform(['WEB'], BACK_FILES)
	try {
		const src = readUi('components/ms-devtool/ms-devtool.uvue')
		const d = await env.importMod('diagnostics.ts')
		const panel = await env.importSnippet(`
			import { ref, computed, watch } from './vue-stub.mjs'
			import { isMsConsentGranted } from './consent.ts'
			import { isMsDiagnosticsEnabled, getMsDiagnostics, onMsDiagnosticsChanged, clearMsDiagnostics } from './diagnostics.ts'
			const isDestroyed = false, isOpen = ref(false), innerOpen = isOpen, activeTab = ref('entries')
			const props = { haptic: false }, refreshStorage = () => {}
			export const requests = [], copies = [], fallback = []
			const uni = { setClipboardData: opts => requests.push(opts) }
			const emit = (name, payload) => { if (name === 'copy') copies.push(payload) }
			const copied = ref(false), copyFailed = ref(false), isEmpty = ref(false)
			let copySeq = 0, copyTimer = -1
			const clearCopyTimer = () => {}, setTimeout = () => 1
			const tryWebCopyFallback = data => { fallback.push(data); return true }
			const msConfig = { t: key => key }
			const safeEntries = ref(['v1']), expandedKey = ref('v1'), buildReport = () => 'v1'
			let unsubscribeDiagnostic = null
			${webFragment(src, 'const diagnosticEvents =', 'const errorOnly =')}
			${webFragment(src, 'const viewingDiagnostics =', 'const drawerOpen =')}
			${webFragment(src, 'function buildDiagnosticReport()', 'function tryWebCopyFallback(')}
			${webFragment(src, 'function copyReport()', 'function toggle():')}
			${webFragment(src, 'function onClear()', 'function onRow(')}
			export { copyReport, onClear }
			${webFragment(src, 'function toggle():', 'function selectAllEntries(')}
			export const subscribed = () => unsubscribeDiagnostic != null
			export { toggle, setTab, selectDiagnosticLevel, buildDiagnosticReport, diagnosticEmptyText }
		`)
		panel.toggle()
		assert(!panel.subscribed(), 'entries view subscribed to diagnostics')
		panel.setTab('diagnostics')
		assert(panel.subscribed(), 'disabled panel did not observe configuration')
		assert(!d.isMsDiagnosticsEnabled() && panel.diagnosticEmptyText.value === 'devDiagDisabled', 'panel enabled collection')
		d.configureMsDiagnostics({ enabled: true })
		assert(panel.diagnosticEmptyText.value === 'devDiagEmpty', 'panel missed live activation')
		const input = { code: 'slow-interaction', component: 'ms-button', message: 'raw-v1', detail: { phase: 'interaction', extra: 'raw-v1' } }
		d.emitMsDiagnostic({ ...input, level: 'info' })
		d.emitMsDiagnostic({ ...input, level: 'warn' })
		assert(panel.buildDiagnosticReport().split('\n').length === 2, 'not live')
		panel.selectDiagnosticLevel('warn')
		const report = JSON.parse(panel.buildDiagnosticReport())
		assert(report.level === 'warn' && report.phase === 'interaction' && !JSON.stringify(report).includes('raw-v1'), 'copy mixed in unsafe data')
		panel.copyReport()
		panel.requests[0].success()
		assert(panel.copies.length === 1, 'valid diagnostic copy dropped')
		panel.copyReport()
		d.emitMsDiagnostic({ ...input, level: 'warn' })
		panel.requests[1].fail({})
		panel.requests[1].success()
		panel.copyReport()
		panel.onClear()
		panel.requests[2].fail({})
		panel.requests[2].success()
		assert(panel.copies.length === 1 && !panel.fallback.length, 'stale callback copied diagnostics')
		assert(panel.buildDiagnosticReport() === '', 'clear left stale events')
		d.configureMsDiagnostics(null)
		assert(panel.diagnosticEmptyText.value === 'devDiagDisabled' && !d.isMsDiagnosticsEnabled(), 'reset left panel active')
		d.configureMsDiagnostics({ enabled: true })
		d.emitMsDiagnostic({ ...input, level: 'warn' })
		assert(JSON.parse(panel.buildDiagnosticReport()).code === input.code, 'panel lost updates across reset')
		panel.setTab('storage')
		assert(!panel.subscribed() && !panel.buildDiagnosticReport(), 'tab switch retained snapshot')
		panel.setTab('diagnostics')
		assert(panel.subscribed() && panel.buildDiagnosticReport(), 'reopening tab lost snapshot')
		panel.copyReport()
		const pending = panel.requests.at(-1)
		panel.toggle()
		assert(!panel.subscribed() && !panel.buildDiagnosticReport(), 'drawer close retained observer')
		panel.toggle()
		assert(panel.subscribed() && panel.buildDiagnosticReport(), 'drawer reopen did not resubscribe')
		pending.fail({})
		pending.success()
		assert(panel.copies.length === 1 && !panel.fallback.length, 'drawer reopen revived a stale clipboard callback')
		panel.copyReport()
		panel.requests.at(-1).success()
		assert(panel.copies.length === 2, 'fresh copy after reopen was dropped')
		panel.setTab('entries')
		panel.copyReport()
		const ordinary = panel.requests.at(-1)
		panel.onClear()
		ordinary.fail({})
		ordinary.success()
		assert(panel.copies.length === 2 && !panel.fallback.length, 'C2A-04 cleared entries accepted a pending copy')
		panel.setTab('diagnostics')
		d.configureMsDiagnostics({ enabled: false })
		assert(!d.isMsDiagnosticsEnabled(), 'open panel kept collection active')
		panel.toggle()
	} finally { env.cleanup() }
})

await test('[exposed-types] generated instance signatures preserve results, arguments and aliases', async () => {
	const types = readUi('types/components.d.ts').split('\n')
	const instance = name => types.find(line => line.trimStart().startsWith(name + ':'))?.split('}, { ').at(-1) ?? ''
	const form = instance('MsForm')
	assert(form.includes('validateAsync: (names?: string | string[], options?: MsFormValidateOptions) => Promise<MsFormValidateResult>'),
		'expected typed validateAsync, got ' + form)
	assert(instance('MsPopup').includes('open: () => void'), 'popup.open signature lost')
	assert(instance('MsForm').includes('resetFields: () => void'), 'aliased method lost')
	assert(instance('MsDropdown').includes('open: (index: number) => void'), 'exposed alias must win over private open')
	assert(instance('MsPullRefresh').includes('scrollTo: (top: number, animated?: boolean) => void'), 'default lost')
	assert(!types.some(line => line.includes('}, { ') && line.split('}, { ').at(-1).includes('(...args: any[]) => any')),
		'component method returned to the catch-all signature')
})

await test('[ms-slider C2A-05/06] ordered bounds, finite snap and bounds-only repaint', async () => {
	const env = await loadModulesForPlatform(['WEB'], [RUNTIME_FILE])
	try {
		const src = readUi('components/ms-slider/ms-slider.uvue')
		const paint = src.lastIndexOf('watch(', src.indexOf('trackWidth.value.toString()'))
		const watcher = src.slice(paint, src.indexOf('watch(', paint + 1))
		assert(watcher.includes('syncDirectDomToState()'), 'wrong paint watcher')
		const s = await env.importSnippet(`
			import { computed, ref, nextTick } from './vue-stub.mjs'
			import { msSafeNumber } from './runtime-safe.ts'
			export const props = { min: 0, max: 100, step: 1, range: false, theme: 'primary' }
			${webFragment(src, 'const rawMin =', 'function defaultRangePair(')}
			const current = ref(50), low = ref(20), high = ref(70), trackWidth = ref(260)
			const dragging = ref(false), destroyed = false
			export let repaints = 0, read, repaint
			function syncDirectDomToState() { repaints++ }
			function watch(source, callback) { read = source; repaint = callback }
			${watcher}
			export { safeMin, safeMax, snap }
		`)
		const before = s.read()
		s.props.max = 200
		if (s.read() !== before) s.repaint()
		assert(s.repaints === 1, 'bounds-only change did not paint')
		const after = s.read()
		s.props.min = 250
		assert(after !== s.read() && s.safeMin.value === 200 && s.safeMax.value === 250, 'inverted ARIA bounds')
		assert(s.snap(NaN) === 200 && s.snap(280) === 250 && s.snap(220) === 220, 'invalid snap result')
		s.props.min = Infinity
		s.props.max = NaN
		assert(s.snap(-Infinity) === 0 && s.snap(200) === 100, 'non-finite bounds')
	} finally { env.cleanup() }
})

await test('[ms-upload C2A-09] zero preserves automatic column count', async () => {
	const env = await loadModulesForPlatform([], [RUNTIME_FILE])
	try {
		const src = readUi('components/ms-upload/ms-upload.uvue')
		const { cols } = await env.importSnippet(`
			import { computed, ref } from './vue-stub.mjs'
			import { msSafeNumber } from './runtime-safe.ts'
			export function cols(column, width = 390, wide = false) {
				const winSize = { width: ref(width), isWide: ref(wide) }, props = {column}
				${webFragment(src, 'const effectiveCols =', 'const resolvedTileHeight =')}
				return effectiveCols.value
			}
		`)
		for (const [input, want] of [[0,4], [-1,4], [NaN,4], [Infinity,4], [0.2,1], [2.9,2], [13,12]]) {
			assert(cols(input) === want, 'column ' + input)
		}
		assert(cols(0, 340) === 3 && cols(0, 900, true) === 6, 'responsive zero sentinel')
	} finally { env.cleanup() }
})

await test('[ms-list-page P1-02] superseded, settled or destroyed requests cannot publish', async () => {
	const env = await loadModulesForPlatform([], [])
	try {
		const src = readUi('components/ms-list-page/ms-list-page.uvue')
		const mod = await env.importSnippet(`
			import { ref } from './vue-stub.mjs'
			export const status = ref('idle'), currentPage = ref(0), calls = []
			const initialLoaded = ref(false), props = { pageSize: 20 }
			let pendingLoadPage = 0, lastFailedPage = 0, activeRefreshSeq = 0, isDestroy = false
			function endRefreshing() {}
			function emit(event, page, size, helpers) { calls.push(helpers) }
			${webFragment(src, 'let requestSeq =', 'let scrollResetTimer')}
			${webFragment(src, 'function completeWithSeq(', '/** 强制从第 1 页')}
			export { triggerLoad }
			export function destroy() { isDestroy = true }
		`)
		mod.triggerLoad(2)
		mod.triggerLoad(1, true)
		const [old, fresh] = mod.calls
		assert(old.seq < fresh.seq, 'request sequence reused')
		old.done(false); old.fail()
		assert(mod.status.value === 'loading' && !mod.currentPage.value, 'accepted stale request')
		fresh.done(true); fresh.fail()
		assert(mod.status.value === 'idle' && mod.currentPage.value === 1, 'settled twice')
		mod.triggerLoad(2)
		mod.destroy()
		mod.calls[2].done(false)
		assert(mod.currentPage.value === 1, 'published after destroy')
	} finally { env.cleanup() }
})

await test('[ms-webview] fixed height restores flex and source observer ignores whitespace', async () => {
	const env = await loadModulesForPlatform(['WEB'], [RUNTIME_FILE])
	try {
		const src = readUi('../ms-webview/components/ms-webview/ms-webview.uvue')
		const pos = src.lastIndexOf('watch(', src.indexOf('applySrcState(next)'))
		const m = await env.importSnippet(`
			import { msSafeTrim } from './runtime-safe.ts'
			import { computed } from './vue-stub.mjs'
			export const props = { src: ' v1 ', height: 0 }, applied = []
			const applySrcState = v => applied.push(v)
			export let read, notify
			function watch(source, callback) { read = source; notify = callback }
			${webFragment(src, 'const trimmedSrc =', 'function isSrcAllowed(')}
			${webFragment(src, 'const frameStyle =', 'const frameClass =')}
			${src.slice(pos, src.indexOf('watch(', pos + 1))}
			export { frameStyle }
		`)
		const style = { ...m.frameStyle.value }
		assert(style.flex === 1, 'missing flex fill')
		m.props.height = 120
		Object.assign(style, m.frameStyle.value)
		assert(style.flex === 'none' && style.height === '120px', 'stale flex')
		const prior = m.read()
		m.props.src = 'v1'
		assert(prior === m.read(), 'whitespace forces reload')
		m.props.src = ' v2 '
		m.notify(m.read())
		assert(m.applied.join() === 'v2', 'untrimmed navigation')
	} finally { env.cleanup() }
})

async function withFormItemField(run) {
	const env = await loadModulesForPlatform([], [...I18N_FILES, 'uni_modules/ms-ui/components/ms-form-item/form-rule.ts'])
	try {
		const source = readUi('components/ms-form-item/ms-form-item.uvue')
		const getter = source.indexOf('(): string => formValueToRawString(effectiveValue.value)')
		assert(getter >= 0, 'missing effective-value watcher')
		const valueWatcher = source.slice(source.lastIndexOf('watch(', getter), source.indexOf('watch(', getter))
		const { field } = await env.importSnippet(`
			import { formValueToRawString, hasTriggerRules, isFormValueEmpty, evaluateFormItemAsync } from './form-rule.ts'
			import { computed } from './vue-stub.mjs'
			export function field(validator, trigger = 'blur') {
				const props = { errorMessage: '', rule: 'none', min: -1, max: -1, required: false, value: 'a' }
				const effectiveRules = { value: [{ trigger, validator }] }
				const error = { value: '' }, events = []
				let validateSeq = 0, destroyed = false
				const buildRuleConfig = () => ({ ...props, label: '', message: '' })
				const msConfig = { t: (_, fallback) => fallback }
				const emit = (_, value) => events.push(value)
				const showErrorText = value => { error.value = value }
				const hideErrorText = () => { error.value = '' }
				${webFragment(source, 'function applyValidateUi(', "provide('msFormItemBlur'")}
				const effectiveValue = computed(() => props.value)
				${webFragment(source, 'let syncedRawValue =', 'const formLabelAlign =')}
				${webFragment(source, 'async function runAsyncForForm(', 'function reset(')}
				let edit, flush
				const watch = (read, changed, options) => {
					if (options?.flush === 'sync') throw new Error('effective-value watcher must remain queued')
					flush = () => changed(read())
					edit = value => {
						const before = read()
						props.value = value
						if (read() !== before) changed(read())
					}
				}
				let debounceTimer = -1
				let debounce
				const setTimeout = fn => {
					debounce = fn
					if (trigger === 'blur') throw new Error('unnecessary blur-only debounce')
					return 1
				}
				const clearDebounceTimer = () => { debounceTimer = -1 }
				${valueWatcher}
				return { triggerBlur, triggerChange, props, rules: effectiveRules.value, error, events, edit, runAsyncForForm, flush, fire: () => debounce(),
					get debouncing() { return debounceTimer !== -1 } }
			}
		`)
		await run(field)
	} finally { env.cleanup() }
}

await test('[ms-form-item P1-01] direct and watched edits invalidate pending blur without change rules', () =>
	withFormItemField(async field => {
		let finish
		const f = field(() => new Promise(resolve => { finish = resolve }))
		const pending = f.triggerBlur()
		f.props.value = 'unflushed'
		finish('outdated')
		await pending
		assert(!f.events.length, 'rawAtStart ignored an edit before watcher delivery')
		f.props.value = 'a'
		const stale = f.triggerBlur()
		f.props.value = 'b'
		assert(await f.triggerChange() === '', 'change should skip blur-only rules')
		finish('stale')
		assert(await stale === 'stale' && f.events.length === 0 && !f.error.value, 'stale blur published UI or event')
		const watched = f.triggerBlur()
		f.edit('c')
		finish('old model value')
		assert(await watched === 'old model value' && !f.events.length && !f.error.value, 'model edit left blur active')
		const fresh = f.triggerBlur()
		finish('fresh')
		assert(await fresh === 'fresh' && f.events.join() === 'fresh' && f.error.value === 'fresh', 'fresh blur was suppressed')
		const late = f.triggerBlur()
		f.props.errorMessage = 'external'
		await f.triggerChange()
		finish('late')
		await late
		assert(f.error.value === 'external' && f.events.join() === 'fresh,external', 'late validation overwrote external error')
		f.props.errorMessage = ''
		f.props.value = 'next'
		const submit = f.runAsyncForForm()
		f.flush()
		finish(true)
		const result = await submit
		assert(!result.stale && f.events.at(-1) === '', 'same-value watcher invalidated submit')
		const changed = f.runAsyncForForm()
		f.props.value = 'unseen'
		finish('stale submit')
		assert((await changed).stale, 'submit accepted a changed raw value')
	}))

await test('[ms-form-item P2-01] clearing an invalid optional field revalidates without another submit', () =>
	withFormItemField(async field => {
		const f = field(null, 'change')
		f.rules.length = 0
		f.props.min = 3
		f.edit('ab')
		const { message, stale } = await f.runAsyncForForm()
		assert(!stale && message.length > 0 && f.error.value === message && f.events[0] === message, 'min did not fail')
		f.edit('')
		assert(f.debouncing, 'clearing an invalid field did not schedule revalidation')
		f.fire()
		await new Promise(resolve => setImmediate(resolve))
		assert(!f.debouncing && f.error.value === '' && f.events.length === 2 && f.events[1] === '',
			'clearing must hide the error and emit a successful validation')
	}))

await test('[ms-form-item P1-02] same-tick blur/change survive the queued watcher but not a subsequent edit', () =>
	withFormItemField(async field => {
		for (const [trigger, method] of [['blur', 'triggerBlur'], ['change', 'triggerChange']]) {
			for (const scenario of ['same tick', 'edit to c', 'edit to c then restore b']) {
				let finish
				const f = field(() => new Promise(resolve => { finish = resolve }), trigger)
				f.props.value = 'b'
				const pending = f[method]()
				f.flush()
				assert(!f.debouncing, trigger + ' scheduled a duplicate validation for b')
				const edited = scenario !== 'same tick'
				if (edited) f.edit('c')
				// Restore b before its watcher runs. Only the sequence can now reject the stale result.
				if (scenario === 'edit to c then restore b') f.props.value = 'b'
				finish('result b')
				assert(await pending === 'result b', trigger + ' lost the validator result')
				const expected = edited ? '' : 'result b'
				assert(f.events.length === (edited ? 0 : 1) && f.events.join() === expected &&
					f.error.value === expected, trigger + ' published the wrong result for ' + scenario)
			}
		}
	}))

const componentPlatforms = [['APP', 'APP-ANDROID'], ['APP', 'APP-IOS'], ['APP', 'APP-HARMONY'], ['WEB'], ['MP-WEIXIN']]

async function withWebview(platforms, run) {
	const env = await loadModulesForPlatform(platforms, [RUNTIME_FILE, 'uni_modules/ms-webview/components/ms-webview/url-allow.ts'])
	try {
		const src = preprocessIfdef(readUi('../ms-webview/components/ms-webview/ms-webview.uvue'), new Set(platforms))
		const m = await env.importSnippet(`
			import { computed, ref } from './vue-stub.mjs'
			import { msSafeTrim, msSafeArray } from './runtime-safe.ts'
			import { isUrlAllowed } from './url-allow.ts'
			import { isBundledStaticHtml } from './url-allow.ts'
			export const props = { src: 'https://api.example.test/v1', allowHosts: ['api.example.test'], allowAnyHost: false,
				height: 0, loadTimeout: 100 }
			export const events = [], watchers = [], calls = [], timers = new Set()
			export const frame = { context: { stop() { calls.push('stop') }, reload() { calls.push('reload') },
				back() { calls.push('back') }, forward() { calls.push('forward') }, evalJS() { calls.push('evalJS') } } }
			const setTimeout = fn => { timers.add(fn); return fn }, clearTimeout = fn => timers.delete(fn)
			export const contexts = [], exposed = {}
			export let unmount
			const onBeforeUnmount = fn => { unmount = fn }, defineExpose = api => Object.assign(exposed, api)
			const instance = { proxy: {} }, frameId = 'v1'
			const uni = {
				createWebViewContext(id, proxy) { contexts.push({ id, proxy }); return frame.context },
				getElementById: () => null,
			}
			const emit = name => events.push(name), emitMsDiagnostic = () => {}
			const msConfig = { t: key => key }, _i18nLoadingText = ref('loading')
			const watch = (read, notify) => watchers.push({ read, notify })
			${sourceFragment(src, 'const isMpInline =', 'const instance =')}
			${sourceFragment(src, 'const reloadKey =', 'const rootClass =')}
			${sourceFragment(src, 'function emitBlocked(', 'onMounted(')}
			${sourceFragment(src, 'onBeforeUnmount(() =>', '</script>')}
			// Keep the existing source/policy probes indexed by dependency, even when
			// both resolve to one registration. Batched updates use the real list.
			msConfig.locale = ref('en-US')
			export const registrations = watchers.splice(0)
			function observerFor(key, probe) {
				const before = registrations.map(w => w.read())
				const previous = props[key]
				props[key] = probe
				const matches = registrations.filter((w, i) => w.read() !== before[i])
				props[key] = previous
				if (matches.length !== 1) throw new Error('expected one observer for ' + key)
				return matches[0]
			}
			watchers.push(observerFor('src', '/static/v1.html'), observerFor('allowAnyHost', true))
			export function update(change) {
				const before = registrations.map(w => w.read())
				Object.assign(props, change)
				let dispatched = 0
				registrations.forEach((w, i) => {
					const next = w.read()
					if (next !== before[i]) { dispatched++; w.notify(next, before[i]) }
				})
				return dispatched
			}
			export { safeSrc, hasSrc }
			export { nav, reload, onLoad, onError, onMessage, currentUrl, statusKind, statusText, reloadKey }
		`)
		await run(m)
	} finally { env.cleanup() }
}

await test('[ms-webview] only Android stops an active frame on teardown and stale refs are inert', async () => {
	for (const platform of ['APP-IOS', 'APP-ANDROID', 'APP-HARMONY']) {
		await withWebview(['APP', platform], async m => {
			const api = m.exposed
			assert(m.hasSrc.value && m.currentUrl.value && !m.contexts.length, platform + ' needs a live frame')
			m.unmount()
			const android = platform === 'APP-ANDROID'
			assert(m.contexts.length === (android ? 1 : 0) && m.calls.join() === (android ? 'stop' : ''),
				platform + ' unexpected unmount context or stop count')
			if (android) assert(m.contexts[0].id === 'v1' && m.contexts[0].proxy, 'Android stop lost the component proxy')
			const rev = m.reloadKey.value
			m.calls.length = m.contexts.length = m.events.length = 0
			for (const method of ['back', 'forward', 'reload', 'stop', 'evalJS']) {
				api[method]('v1')
				assert(!m.contexts.length && !m.calls.length && !m.events.length && m.reloadKey.value === rev,
					platform + ' stale ref dispatched ' + method)
			}
			assert(await api.copyUrl() === false && !m.events.length, platform + ' stale ref copied the URL')
			m.statusKind.value = 'error'
			api.reload()
			assert(m.reloadKey.value === rev && m.statusKind.value === 'error', platform + ' stale reload remounted an error')
		})
	}
})

await test('[ms-webview] revoking a mounted iOS frame still stops it before blocking', async () => {
	await withWebview(['APP', 'APP-IOS'], m => {
		m.update({ allowHosts: ['other.example.test'] })
		assert(m.statusKind.value === 'blocked' && m.contexts.length === 1 && m.calls.join() === 'stop',
			'iOS policy revocation did not stop the live frame')
		m.unmount()
		assert(m.contexts.length === 1, 'iOS teardown reacquired a revoked frame')
	})
})

await test('[numeric text] iOS keeps bold system digits and Android/Harmony keep monospace', () => {
	for (const [name, selectors] of [
		['ms-rolling-number', ['text']], ['ms-countdown', ['plain', 'digit']], ['ms-devtool', ['status-text']],
	]) {
		const src = readUi(`components/${name}/${name}.uvue`)
		const styles = sourceFragment(src, '<style', '</style>')
			.replace(/#\{[^}]*\}/g, 'token') // SCSS interpolation is not the end of a selector.
			.replace(/\/\*\s*(#(?:ifdef|ifndef|endif)\b[^*]*)\*\//g, '// $1')
		for (const platform of ['APP-IOS', 'APP-ANDROID', 'APP-HARMONY']) {
			const css = preprocessIfdef(styles, new Set(['APP', platform]))
			for (const suffix of selectors) {
				const selector = '.' + name + '__' + suffix
				const block = sourceFragment(css, selector + ' {', '}')
				const ios = platform === 'APP-IOS'
				assert(/font-family:\s*monospace\s*;/.test(block) === !ios, platform + ' font family ' + selector)
				assert(block.includes(ios ? 'font-weight: bold;' : 'font-weight: $ms-font-weight-semibold;'),
					platform + ' font weight ' + selector)
			}
		}
	}
})

await test('[ms-webview] allowHosts retries an errored frame with a fresh revision', async () => {
	for (const platforms of componentPlatforms) {
		await withWebview(platforms, m => {
			const rev = m.reloadKey.value
			const event = { detail: { url: m.props.src, errMsg: 'oops', data: ['v1'] } }
			m.onError(event, rev)
			assert(m.statusKind.value === 'error', platforms + ' failed to enter error')
			m.events.length = 0
			m.props.allowHosts = ['api.example.test', 'other.example.test']
			m.watchers[1].notify()
			assert(m.reloadKey.value === rev + 1 && m.statusKind.value === 'loading',
				platforms + ' reused an errored frame on policy change')
			for (const callback of [m.onLoad, m.onError, m.onMessage]) callback(event, rev)
			assert(!m.events.length && m.statusKind.value === 'loading', platforms + ' accepted stale frame events')
			m.onLoad(event, rev + 1)
			assert(m.statusKind.value === 'loaded' && m.events.join() === 'load',
				platforms + ' ignored the new frame')
		})
	}
})

await test('[ms-barcode] safeValue has a runtime import on every platform', async () => {
	const src = readUi('components/ms-barcode/ms-barcode.uvue')
	for (const platforms of componentPlatforms) {
		const code = preprocessIfdef(src, new Set(platforms))
		const binding = code.match(/import\s*\{\s*msSafeString\s*\}\s*from ['"]\.\.\/\.\.\/common\/runtime-safe['"]/)
		assert(binding, platforms + ' missing msSafeString')
		const env = await loadModulesForPlatform(platforms, [RUNTIME_FILE])
		try {
			const m = await env.importSnippet(`
				${binding[0].replace('../../common/runtime-safe', './runtime-safe.ts')}
				import { computed } from './vue-stub.mjs'
				const props = { value: 'v1' }
				export ${sourceFragment(code, 'const safeValue =', 'const encoded =')}
			`)
			assert(m.safeValue.value === 'v1', platforms + ' barcode value lost')
		} finally { env.cleanup() }
	}
})

await test('[ms-action-bar] slot presence is checked again at render time', async () => {
	const src = readUi('components/ms-action-bar/ms-action-bar.uvue')
	const env = await loadModulesForPlatform(['WEB'], [])
	try {
		const m = await env.importSnippet(`
			export const slots = {}
			export ${sourceFragment(src, 'function hasSlot(', 'const winSize =')}
		`)
		for (const name of ['left', 'right']) {
			assert(src.includes(`v-if="hasSlot('${name}')"`) && !m.hasSlot(name), name + ' missing render guard')
			m.slots[name] = () => 'v1'
			assert(m.hasSlot(name), name + ' insertion ignored')
			delete m.slots[name]
			assert(!m.hasSlot(name), name + ' removal ignored')
		}
		assert(src.includes("hasSlot('left') || icons.length"), 'left wrapper retained a stale guard')
	} finally { env.cleanup() }
})

await test('[ms-chart] iOS queue is a shared module used only by iOS setup', async () => {
	const src = readUi('../ms-chart/components/ms-chart/ms-chart.uvue')
	const blocks = src.match(/<script\b[^>]*>/g)
	assert(blocks?.length === 1 && /\bsetup\b/.test(blocks[0]), 'chart has a non-setup script')
	for (const platforms of componentPlatforms) {
		const code = preprocessIfdef(src, new Set(platforms))
		const ios = platforms.includes('APP-IOS')
		assert(code.includes("from './ios-draw-queue'") === ios, platforms + ' wrong queue import guard')
		for (const name of ['queueIosDraw', 'cancelIosDraw', 'withIosTextCache']) {
			assert(code.includes(name + '(') === ios, platforms + ' wrong guard for ' + name)
		}
	}
	const env = await loadModulesForPlatform(['APP', 'APP-IOS'], ['uni_modules/ms-chart/components/ms-chart/ios-draw-queue.ts'])
	try {
		const { queueIosDraw, cancelIosDraw, withIosTextCache } = await env.importMod('ios-draw-queue.ts')
		const draws = []
		const draw = () => draws.push('draw'), skipped = () => draws.push('skipped')
		queueIosDraw(draw)
		queueIosDraw(draw)
		queueIosDraw(skipped)
		cancelIosDraw(skipped)
		await new Promise(resolve => queueIosDraw(() => resolve()))
		assert(draws.join() === 'draw', 'draw deduplication or cancellation failed')
		let reads = 0
		const ctx = { font: 'a', measureText() { return { width: ++reads } }, restore() { this.font = 'a' } }
		const cached = withIosTextCache(ctx)
		assert(cached.measureText('v1').width === 1 && cached.measureText('v1').width === 1, 'cache missed')
		cached.font = 'b'
		assert(cached.measureText('v1').width === 2, 'font change reused a stale width')
		cached.restore()
		assert(cached.measureText('v1').width === 1 && reads === 2, 'restore did not recover the original font')
	} finally { env.cleanup() }
})

await test('[ms-webview P1-03] stop ignores late callbacks until handled navigation or policy remount', () =>
	withWebview(['APP'], m => {
		const policy = m.watchers[1]
		function updatePolicy(change) {
			const before = policy.read()
			Object.assign(m.props, change)
			assert(before !== policy.read(), 'host policy change went unobserved')
			policy.notify()
		}
		const redirected = 'https://other.example.test/v2'
		const event = { detail: { url: redirected, errMsg: 'late', data: ['v1'] } }
		for (const action of ['back', 'forward']) {
			m.nav('stop')
			const rev = m.reloadKey.value, url = m.currentUrl.value
			m.events.length = 0
			for (const callback of [m.onMessage, m.onLoad, m.onError]) {
				callback(event, rev)
				assert(!m.events.length && m.statusKind.value === 'idle' && m.currentUrl.value === url,
					'stopped frame accepted ' + callback.name)
			}
			updatePolicy({ allowHosts: ['api.example.test', 'other.example.test', action + '.example.test'] })
			assert(m.statusKind.value === 'idle' && m.statusText.value === 'webviewStopped' &&
				m.reloadKey.value === rev && !m.events.length, 'compatible policy restarted a stopped frame')
			const context = m.frame.context
			m.frame.context = null
			m.nav(action)
			assert(m.statusKind.value === 'idle' && !m.events.length, 'unhandled navigation reclaimed callbacks')
			m.frame.context = context
			m.nav(action)
			assert(m.statusKind.value === 'loading' && m.statusText.value === 'loading', action + ' left the frame idle')
			m.onLoad(event, rev)
			m.onMessage(event, rev)
			assert(m.statusKind.value === 'loaded' && m.currentUrl.value === redirected &&
				m.events.join() === 'navigate,load,message', action + ' failed to reclaim callbacks')
		}
		m.nav('stop')
		const old = m.reloadKey.value
		updatePolicy({ allowAnyHost: true, allowHosts: ['api.example.test'] })
		assert(m.statusKind.value === 'idle' && m.reloadKey.value === old, 'allowAnyHost restarted the stopped frame')
		updatePolicy({ allowAnyHost: false })
		assert(m.reloadKey.value === old + 1 && m.statusKind.value === 'loading' && m.currentUrl.value === m.props.src,
			'disallowed redirect retained its frame')
		m.onLoad(event, old)
		assert(m.statusKind.value === 'loading', 'remounted frame accepted stale load')
		m.onError(event, old + 1)
		assert(m.statusKind.value === 'error' && m.events.at(-1) === 'error', 'active frame ignored a real error')
	}))

await test('[ms-webview P1-03] reload reclaims idle frames and stop cannot resurrect an error frame', async () => {
	for (const platforms of componentPlatforms) {
		await withWebview(platforms, m => {
			const app = platforms.includes('APP'), web = platforms.includes('WEB')
			const rev = m.reloadKey.value
			m.nav('stop')
			if (app) {
				assert(m.statusKind.value === 'idle' && m.calls.join() === 'stop', 'native stop did not settle')
			} else {
				// Web and MP only handle reload. Give those branches the same settled state explicitly.
				assert(m.statusKind.value === 'loading' && !m.events.length, platforms + ' dispatched unsupported stop')
				m.statusKind.value = 'idle'
				m.statusText.value = 'webviewStopped'
			}
			m.events.length = 0
			m.reload()
			const fresh = m.reloadKey.value
			assert(m.statusKind.value === 'loading' && m.statusText.value === 'loading' &&
				m.events.join() === 'navigate', platforms + ' did not reclaim idle')
			assert(app ? fresh === rev && m.calls.join() === 'stop,reload' : fresh === rev + 1,
				platforms + ' used the wrong reload path')
			assert(m.timers.size === (web ? 1 : 0), platforms + ' wrong reload timer count')
			const event = { detail: { url: m.props.src, errMsg: 'oops' } }
			if (!app) m.onLoad(event, rev)
			assert(m.statusKind.value === 'loading', platforms + ' accepted a stale load')
			m.onLoad(event, fresh)
			assert(m.statusKind.value === 'loaded' && !m.timers.size, platforms + ' did not finish reload')
			m.onError(event, fresh)
			assert(m.statusKind.value === 'error', platforms + ' failed to enter error')
			m.events.length = m.calls.length = 0
			m.nav('stop')
			assert(m.statusKind.value === 'error' && m.statusText.value === 'webviewLoadFailed' &&
				m.reloadKey.value === fresh && !m.events.length && !m.calls.length, platforms + ' stop resurrected error frame')
			m.reload()
			assert(m.statusKind.value === 'loading' && m.reloadKey.value === fresh + 1, platforms + ' retry failed')
			m.onLoad(event, fresh + 1)
			assert(m.statusKind.value === 'loaded' && !m.timers.size, platforms + ' retry did not settle')
		})
	}
})

await test('[ms-image-viewer P1-04] mount, goTo, swipe, action and save keep valid slide indices', async () => {
	const env = await loadModulesForPlatform(['WEB'], [RUNTIME_FILE])
	try {
		const src = readUi('components/ms-image-viewer/ms-image-viewer.uvue')
		const { mount } = await env.importSnippet(`
			import { computed, ref, nextTick, onMounted } from './vue-stub.mjs'
			import { msSafeString } from './runtime-safe.ts'
			export function mount(initialIndex, current = null) {
				const props = { visible: true, initialIndex, current }
				const idPrefix = ref(''), slides = ref([{ src: 'a.png' }, { src: 'b.png' }])
				const events = [], downloads = [], resets = []
				const isDestroy = false, emit = (...args) => events.push(args)
				const resetTransform = v => resets.push(v), triggerWebAnchor = url => downloads.push(url)
				const noop = () => {}, clearHideTimer = noop, clearSingleTapTimer = noop, syncNavInset = noop
				const syncA11y = noop, bindWebKeys = noop, animateRootOpacity = noop
				let animSeq = 0
				${webFragment(src, 'const isOpen =', 'const effectiveZIndex =')}
				${webFragment(src, 'const rendered =', 'const isZoomed =')}
				${webFragment(src, 'const canNext =', 'function cancelRootAnim(')}
				${webFragment(src, 'function openFade(', 'function closeFade(')}
				${webFragment(src, 'function goTo(', 'function toggleZoomAt(')}
				${webFragment(src, 'function onChange(', 'function onDelete(')}
				${webFragment(src, 'function emitSaveResult(', 'function triggerWebAnchor(')}
				${webFragment(src, 'function saveCurrent(', 'function onSaveTap(')}
				${webFragment(src, 'onMounted(() =>', 'onBeforeUnmount(')}
				return { slides, active, saving, events, downloads, resets, clampIndex, activeSrc, goTo, onChange, saveCurrent }
			}
		`)
		const m = mount(0)
		for (const [raw, expected] of [[0.5, 0], [1.7, 1], [NaN, 0], [Infinity, 0], [-Infinity, 0], [-2, 0], [9, 1]]) {
			assert(m.clampIndex(raw) === expected, 'invalid clamp for ' + raw)
			for (const viewer of [mount(raw), mount(1 - expected, raw)]) {
				assert(viewer.active.value === expected && viewer.activeSrc.value === (expected ? 'b.png' : 'a.png'),
					'visible mount lost initialIndex/current: ' + raw)
			}
		}
		const nav = mount(1)
		for (const raw of [NaN, Infinity, -Infinity]) {
			nav.goTo(raw)
			assert(nav.active.value === 1 && !nav.events.length, 'non-finite goTo changed current')
		}
		nav.goTo(0.5)
		assert(nav.active.value === 0 && nav.activeSrc.value === 'a.png' && nav.events.length === 2 &&
			nav.events.every(e => e[1] === 0), 'fractional goTo leaked into state or events')
		m.resets.length = 0
		for (const current of [0.5, NaN, Infinity, -1, 2, '1']) {
			m.onChange({ detail: { current } })
			assert(m.active.value === 0 && !m.events.length && !m.resets.length, 'invalid swipe changed state: ' + current)
			m.active.value = current
			assert(m.activeSrc.value === '' && await m.saveCurrent() === false && !m.saving.value &&
				!m.downloads.length, 'invalid index exposed a slide: ' + current)
			m.active.value = 0
		}
		m.onChange({ detail: { current: 1 } })
		assert(m.active.value === 1 && m.activeSrc.value === 'b.png' && m.resets.length === 1 &&
			m.events.map(e => e[0]).join() === 'update:current,change', 'valid swipe lost')
		assert(await m.saveCurrent() && m.downloads.join() === 'b.png' && !m.saving.value, 'valid save failed')
		const eventCount = m.events.length
		for (const slide of [null, undefined, {}, { src: null }, { src: 1 }, { src: '' }]) {
			m.slides.value = [{ src: 'a.png' }, slide]
			assert(m.activeSrc.value === '', 'malformed slide leaked through action slot')
			assert(await m.saveCurrent() === false && !m.saving.value && m.downloads.length === 1 &&
				m.events.length === eventCount, 'malformed slide triggered save')
		}
		m.slides.value = []
		assert(m.clampIndex(1) === 0 && m.activeSrc.value === '' && await m.saveCurrent() === false, 'empty slides unsafe')
		assert(/<slot\b[^>]*name="action"[^>]*:src="activeSrc"/.test(src), 'action slot bypassed activeSrc')
	} finally { env.cleanup() }
})

await test('[ms-pull-refresh P1-06] invalid dimensions use defaults and Android zero height restores fill', async () => {
	for (const platforms of componentPlatforms) {
		const env = await loadModulesForPlatform(platforms, [RUNTIME_FILE])
		try {
			const src = preprocessIfdef(readUi('components/ms-pull-refresh/ms-pull-refresh.uvue'), new Set(platforms))
			const m = await env.importSnippet(`
				import { computed, ref } from './vue-stub.mjs'
				import { msSafeNumber } from './runtime-safe.ts'
				export const props = { height: null, threshold: null, fill: false }, status = ref('idle')
				const isRefreshing = ref(false), hasRefresherSlot = ref(false), tipHiding = ref(false)
				const pulseTip = () => {}, emit = () => {}
				let lastDy = 0
				${sourceFragment(src, 'const statusIcon =', 'const tipClass =')}
				${sourceFragment(src, 'function setStatus(', 'let lastProgrammaticExpandAt')}
				export { fillMode, rootStyle, tipStyle, safeThreshold, onPulling }
			`)
			assert(src.includes(':refresher-threshold="safeThreshold"'), 'native threshold bypassed normalization')
			const pull = dy => m.onPulling({ detail: { dy } })
			for (const height of [null, NaN, Infinity, -Infinity, -50]) {
				m.props.height = height
				assert(!m.fillMode.value && m.rootStyle.value.height === '360px', platforms + ' unsafe height ' + height)
			}
			for (const threshold of [null, NaN, Infinity, -Infinity, 0, -10]) {
				m.props.threshold = threshold
				assert(m.tipStyle.value.height === '60px' && m.safeThreshold.value === 60,
					platforms + ' unsafe threshold ' + threshold)
				pull(0)
				pull(1)
				assert(m.status.value === 'pulling', 'first pixel armed threshold ' + threshold)
				pull(59)
				assert(m.status.value === 'pulling', 'threshold armed too soon: ' + threshold)
				pull(60)
				assert(m.status.value === 'loosing', 'default threshold ignored: ' + threshold)
			}
			m.props.threshold = 80
			pull(70)
			assert(m.status.value === 'pulling' && m.tipStyle.value.height === '80px', 'custom threshold ignored')
			m.props.height = 0
			const android = platforms.includes('APP-ANDROID')
			assert(m.fillMode.value === android && m.rootStyle.value.height === (android ? 'auto' : '0px'), 'wrong zero height')
			m.props.height = 240
			assert(!m.fillMode.value && m.rootStyle.value.height === '240px', 'fixed height failed to replace fill')
		} finally { env.cleanup() }
	}
})

async function withLazyTree(run) {
	const env = await loadModulesForPlatform([], [RUNTIME_FILE, 'uni_modules/ms-ui/components/ms-tree/tree-util.ts'])
	try {
		const src = readUi('components/ms-tree/ms-tree.uvue')
		const tree = await env.importSnippet(`
			import { ref } from './vue-stub.mjs'
			import { hasNativeChildren, safeTreeNodes } from './tree-util.ts'
			export const props = { childrenKey: 'children' }, events = []
			const msConfig = { t: key => key }
			const emit = (...args) => events.push(args)
			${webFragment(src, 'const innerValue =', 'const isFolderControlled =')}
			const openIds = innerFolderIds
			${webFragment(src, 'function removeId(', 'const filterInfo =')}
			${webFragment(src, 'function emitFolder(', 'function onCheck(')}
			export { onToggleExpand, loadedMap, pendingLoads, loadingIds, openIds }
		`)
		const row = { id: 'a', node: { id: 'a' }, hasChildren: true, expanded: false }
		await run(tree, row)
	} finally { env.cleanup() }
}

await test('[ms-tree P2-01] synchronous loader errors clear pending state and allow retry', () =>
	withLazyTree(async (tree, row) => {
		const cases = [
			[new Error('oops'), 'oops'], ['v1', 'v1'], [null, 'loadFailed'], [undefined, 'loadFailed'],
			[Object.create(null), 'loadFailed'], [Symbol('v1'), 'loadFailed'],
			[{ get message() { throw new Error('oops') } }, 'loadFailed'],
		]
		for (const [err, expected] of cases) {
			tree.props.loadChildren = () => { throw err }
			tree.onToggleExpand(row)
			await new Promise(resolve => setImmediate(resolve))
			assert(tree.events.length === 1, 'loader error emitted an unexpected number of events')
			const [name, detail] = tree.events.shift()
			assert(name === 'load-error' && detail.id === row.id && detail.message === expected, 'wrong loader error')
			assert(!tree.pendingLoads.size && !tree.loadingIds.value.length && !tree.loadedMap.has(row.id), 'failed load stuck')
		}
		tree.props.loadChildren = async node => [node, { id: 'b' }]
		tree.onToggleExpand(row)
		await new Promise(resolve => setImmediate(resolve))
		const children = tree.loadedMap.get(row.id)
		assert(tree.openIds.value.join() === row.id && children.length === 1 && children[0].id === 'b', 'retry lost valid child')
	}))

await test('[ms-tree P2-02] self-cycles and nullish loader results emit load-empty without expanding', () =>
	withLazyTree(async (tree, row) => {
		for (const load of [async node => [node], () => null, () => undefined, async () => null, async () => undefined]) {
			tree.props.loadChildren = load
			tree.onToggleExpand(row)
			await new Promise(resolve => setImmediate(resolve))
			assert(tree.events.length === 1 && tree.events[0][0] === 'load-empty' && tree.events[0][1].node === row.node,
				'invalid children did not resolve as empty')
			assert(!tree.openIds.value.length && !tree.loadedMap.get(row.id).length &&
				!tree.pendingLoads.size && !tree.loadingIds.value.length, 'invalid children cached or left pending')
			tree.events.length = 0
			tree.loadedMap.clear()
		}
	}))

await test('[ms-avatar-group P2-03] integer overflow counts and first hidden source index', async () => {
	const env = await loadModulesForPlatform([], [RUNTIME_FILE])
	try {
		const src = readUi('components/ms-avatar-group/ms-avatar-group.uvue')
		const m = await env.importSnippet(`
			import { computed } from './vue-stub.mjs'
			import { msSafeArray, msSafeRecord } from './runtime-safe.ts'
			export const props = { list: [null, 'a', null, { text: 'b' }, 'c'], maxCount: 2.9 }, clicks = []
			const emit = (_, payload) => clicks.push(payload)
			${webFragment(src, 'function readString(', 'const rootClass =')}
			${webFragment(src, 'const overflowLabel =', 'function onOverflowKeydown(')}
			export { visibleItems, hasOverflow, overflowCount, overflowLabel, onOverflowClick }
		`)
		assert(m.hasOverflow.value && m.visibleItems.value.length === 1 && m.overflowCount.value === 2 &&
			m.overflowLabel.value === '+2', 'fractional maxCount leaked into overflow')
		m.onOverflowClick()
		assert(m.clicks[0].index === 3 && m.clicks[0].item === m.props.list[3], 'wrong first hidden avatar')
		for (const max of [0, 1, 1.9, 3, -1, -0.5, NaN, Infinity, -Infinity]) {
			m.props.maxCount = max
			const overflow = [0, 1, 1.9].includes(max) ? 3 : 0
			assert(m.overflowCount.value === overflow && m.visibleItems.value.length === 3 - overflow &&
				m.hasOverflow.value === (overflow > 0), 'unexpected maxCount behavior: ' + max)
		}
	} finally { env.cleanup() }
})

for (const [name, src, end, tap, afterTap] of [
	['ms-action-sheet', sheetSrc, 'const headerLines =', 'onSelect', 'function syncA11y('],
	['ms-drawer', readUi('components/ms-drawer/ms-drawer.uvue'), 'const resolvedShowHandle =', 'onItemTap', 'function onPopupVisible('],
]) {
	await test('[' + name + ' P2-04] only boolean true disables selection', async () => {
		const env = await loadModulesForPlatform([], [RUNTIME_FILE])
		try {
			const m = await env.importSnippet(`
				import { computed, ref } from './vue-stub.mjs'
				import { msSafeArray, msSafeRecord, msSafeBool } from './runtime-safe.ts'
				const props = { items: [true, false, 'false', 'true', 1, null, undefined].map(disabled => ({ disabled })) }
				const isOpen = ref(true), interactionLocked = ref(false)
				export const selected = []
				const emit = (_, index) => selected.push(index)
				${webFragment(src, 'function readString(', end)}
				${webFragment(src, 'function ' + tap + '(', afterTap)}
				export { normalized, ${tap} as tap }
			`)
			for (const item of m.normalized.value) {
				assert(item.disabled === (item.index === 0), 'non-boolean disabled at ' + item.index)
				m.tap(item)
			}
			assert(m.selected.join() === '1,2,3,4,5,6', 'wrong selection events')
		} finally { env.cleanup() }
	})
}

await test('[safe-area P1-04] native page resize refreshes insets, Web shares and releases its listener', async () => {
	let bottom = 4
	const bound = [], released = []
	globalThis.uni = {
		getWindowInfo: () => ({ windowWidth: 360, windowHeight: 720, safeAreaInsets: { bottom } }),
		onWindowResize: fn => bound.push(fn),
		offWindowResize: fn => released.push(fn),
	}
	const app = await loadModulesForPlatform(['APP'], WINDOW_FILES)
	const web = await loadModulesForPlatform(['WEB'], WINDOW_FILES)
	try {
		const nativeVue = await app.importMod('vue-stub.mjs')
		nativeVue.setCurrentInstance({})
		const native = await app.importMod('safe-area.ts')
		const win = await app.importMod('window.ts')
		const insets = native.useSafeArea()
		const sync = win.useMsWindowResizeSync()
		assert(insets.metrics.value.bottom === 4 && bound.length === 0, 'App registered global resize listener')
		bottom = 18
		sync({ size: { windowWidth: 720, windowHeight: 360 } })
		assert(insets.metrics.value.bottom === 18 && win.msWindowWidth.value === 720, 'page callback missed inset refresh')
		for (const unmount of nativeVue.unmounts) unmount()
		assert(!bound.length && !released.length, 'App touched a global listener')

		const browserVue = await web.importMod('vue-stub.mjs')
		browserVue.setCurrentInstance({})
		const browser = await web.importMod('safe-area.ts')
		const first = browser.useSafeArea(), second = browser.useSafeArea()
		assert(first.metrics === second.metrics && bound.length === 1 && browserVue.unmounts.length === 2, 'Web listener was not shared')
		browserVue.unmounts[0]()
		assert(!released.length, 'first unmount removed a shared listener')
		bottom = 0
		bound[0]()
		assert(second.metrics.value.bottom === 0, 'remaining listener retained stale insets')
		browserVue.unmounts[1]()
		assert(released.length === 1 && released[0] === bound[0], 'Web listener was not paired')
	} finally { app.cleanup(); web.cleanup() }
})

await test('[window] page callback syncs shared native refs, invalid pairs refresh and Web listeners detach per user', async () => {
	let metrics = { windowWidth: 320, windowHeight: 660 }
	const active = new Set()
	const dom = new Set()
	globalThis.window = {
		innerWidth: 790, innerHeight: 500,
		addEventListener(name, fn) { if (name === 'resize') dom.add(fn) },
		removeEventListener(name, fn) { if (name === 'resize') dom.delete(fn) },
	}
	globalThis.uni = {
		getWindowInfo: () => metrics,
		onWindowResize: fn => active.add(fn),
		offWindowResize: fn => active.delete(fn),
	}
	const files = WINDOW_FILES
	const app = await loadModulesForPlatform(['APP'], files)
	const web = await loadModulesForPlatform(['WEB'], files)
	try {
		const mod = await app.importMod('window.ts')
		const safe = await app.importMod('safe-area.ts')
		const a = mod.useWindowSize(), b = mod.useWindowSize()
		assert(a.width === b.width && a.isCompact.value && active.size === 0, 'expected shared native state')
		metrics = { windowWidth: 820, windowHeight: 600 }
		const sync = mod.useMsWindowResizeSync()
		assert(a.isTablet.value && b.isLandscape.value && b.gridColumns.value === 3, 'initial page refresh failed')
		sync({ size: { windowWidth: 400, windowHeight: 900 } })
		assert(safe.msSafeAreaMetrics.value.windowWidth === 820, 'native resize must refresh safe area from window info')
		assert(!b.isWide.value && !a.isLandscape.value && a.height.value === 900, 'onResize pair not applied')
		sync({ size: { windowWidth: Infinity, windowHeight: 300 } })
		assert(a.width.value === 820 && b.height.value === 600, 'invalid pair must fall back together')
		mod.refreshMsWindowSize(900, 700)
		assert(b.gridColumns.value === 4 && a.modalMaxWidth.value === '440px', 'manual refresh lost')
		metrics = null
		sync()
		assert(a.width.value === 390 && b.height.value === 844 && !active.size && !dom.size, 'missing metrics or native listener leak')
		const browser = await web.importMod('window.ts')
		const vue = await web.importMod('vue-stub.mjs')
		const first = browser.useWindowSize(), second = browser.useWindowSize()
		assert(active.size === 2 && dom.size === 2, 'each subscriber needs its own handlers')
		vue.unmounts[0]()
		assert(active.size === 1 && dom.size === 1, 'unmount removed another subscriber')
		for (const resize of dom) resize()
		assert(first.width.value === 790 && second.height.value === 500, 'remaining DOM listener stopped refreshing')
		for (const action of active) action({ size: { windowWidth: 808, windowHeight: 412 } })
		assert(first.width.value === 808 && second.height.value === 412, 'remaining observer stopped refreshing')
		vue.unmounts[1]()
		assert(active.size === 0 && dom.size === 0, 'resize listener leaked')
	} finally { app.cleanup(); web.cleanup() }
})

await test('[overlay] live lock changes preserve shared ownership, saved overflow and Esc order', async () => {
	const source = readUi('components/ms-overlay/ms-overlay.uvue')
	const env = await loadModulesForPlatform(['WEB'], [])
	globalThis.document = { body: { style: { overflow: 'scroll' } } }
	try {
		const { mount, count } = await env.importSnippet(`
			import { computed } from './vue-stub.mjs'
			${webFragment(source, 'let webOverlayLockCount', '</script>')}
			export const count = () => webOverlayLockCount
			export function mount(props) {
				const effects = [], transitions = []
				const watch = (src, cb) => {
					const read = () => typeof src === 'function' ? src() : src.value
					let previous = read()
					effects.push(() => { if (previous !== read()) cb(previous = read()) })
				}
				let cleanup, isDestroy = false, animSeq = 0
				const onMounted = cb => cb(), onBeforeUnmount = cb => { cleanup = cb }
				const clearTimers = () => {}, cancelAnims = () => {}, syncEscListener = () => {}
				const rendered = { value: true }
				const openFade = () => transitions.push('open'), closeFade = () => transitions.push('close')
				${webFragment(source, 'const isOpenProp =', 'const effectiveZIndex =')}
				${webFragment(source, 'let holdingWebLock =', 'let escAttached =')}
				${webFragment(source, 'function setWebScrollLock(', 'const escId =')}
				${webFragment(source, 'const wantsWebLock =', 'defineExpose(')}
				return { cleanup, transitions, update(values) {
					Object.assign(props, values)
					for (const run of effects) run()
				} }
			}
		`)
		const style = document.body.style
		const check = (n, overflow) => assert(count() === n && style.overflow === overflow,
			'lock count=' + count() + ' overflow=' + style.overflow)
		const a = mount({ visible: true, lockScroll: false })
		check(0, 'scroll')
		a.update({ lockScroll: true })
		a.update({ lockScroll: true })
		check(1, 'hidden')
		a.update({ lockScroll: false })
		check(0, 'scroll')
		assert(a.transitions.join() === 'open', 'lock update replayed open/close')
		style.overflow = 'clip'
		const b = mount({ modelValue: true, lockScroll: true })
		a.update({ lockScroll: true })
		check(2, 'hidden')
		b.update({ lockScroll: false })
		check(1, 'hidden')
		b.update({ lockScroll: true })
		a.update({ visible: false })
		check(1, 'hidden')
		a.update({ lockScroll: false })
		a.update({ lockScroll: true })
		a.cleanup()
		check(1, 'hidden')
		b.update({ modelValue: false })
		check(0, 'clip')
		style.overflow = ''
		b.update({ modelValue: true })
		check(1, 'hidden')
		b.cleanup()
		b.cleanup()
		check(0, '')
		for (const original of ['', 'auto', 'scroll', 'clip', 'visible', 'hidden']) {
			style.overflow = original
			const lower = mount({ visible: true, lockScroll: true })
			const upper = mount({ visible: true, lockScroll: true })
			check(2, 'hidden')
			for (let i = 0; i < 32; i++) {
				upper.update({ lockScroll: false })
				check(1, 'hidden')
				upper.update({ lockScroll: true })
				check(2, 'hidden')
			}
			upper.update({ lockScroll: false })
			check(1, 'hidden')
			lower.cleanup()
			check(0, original)
			upper.cleanup()
			check(0, original)
			assert(upper.transitions.join() === 'open', 'rapid toggles restarted the overlay')
		}
	} finally { env.cleanup() }
})

await test('[overlay-keyboard] focused close control lets Escape reach the page and filters repeated activation', async () => {
	const src = readUi('components/ms-overlay/ms-overlay.uvue')
	assert(!src.includes('@keydown.stop="onCloseKeydown"'), 'close control swallowed Escape before the shared handler')
	const env = await loadModulesForPlatform(['WEB'], [])
	try {
		const { press } = await env.importSnippet(`
			export function press(event) {
				let clicks = 0
				const onCloseBtnClick = () => { clicks++ }
				${webFragment(src, 'function onCloseKeydown(', 'function onBackdropTouchMove(')}
				onCloseKeydown(event)
				return clicks
			}
		`)
		let stopped = 0
		const event = { stopPropagation() { stopped++ }, preventDefault() {} }
		assert(!press({ ...event, key: 'Escape' }) && !stopped, 'Escape was swallowed')
		assert(!press({ ...event, key: 'Enter', isComposing: true }) &&
			!press({ ...event, key: ' ', repeat: true }) && !press({ ...event, key: 'Enter', defaultPrevented: true }),
			'composition, repeat or already handled event activated button')
		assert(press({ ...event, key: 'Enter' }) === 1 && press({ ...event, key: ' ' }) === 1 && stopped === 2,
			'activation should be handled once by the control')
	} finally { env.cleanup() }
})

await test('[feedback-dialog] queued entry callbacks respect unload and recovery trims the home URL', async () => {
	const env = await loadModulesForPlatform(['WEB'], [RUNTIME_FILE])
	try {
		const { enter, home } = await env.importSnippet(`
			import { msSafeTrim } from './runtime-safe.ts'
			export function home(homeUrl) {
				const getMsConfig = () => ({ homeUrl })
				let url
				const uni = { reLaunch: options => { url = options.url } }
				${webFragment(dialogSrc, 'function returnHome()', 'onLoad((options:')}
				returnHome()
				return url
			}
			export function enter(unloadFirst) {
				const queued = []
				const nextTick = fn => queued.push(fn), setTimeout = fn => queued.push(fn)
				const hasSession = { value: true }, shown = { value: false }
				const kind = { value: 'modal' }, toastMask = { value: false }
				const sessionId = { value: '' }, orphanRecovery = { value: false }
				let enterTimer = -1, orphanPending = false, unloaded = false, updates = 0, unload
				const syncWebDialogHost = () => updates++, releaseWebDialog = () => {}
				const onLoad = fn => fn(), onUnload = fn => { unload = fn }
				onLoad(() => {
					${webFragment(dialogSrc, 'nextTick(() => {', 'onReady(() => {')}
				${webFragment(dialogSrc, 'onUnload(() => {', '</script>')}
				if (unloadFirst) unload()
				for (const run of queued) run()
				return { shown: shown.value, updates }
			}
		`)
		const live = enter(false), stale = enter(true)
		assert(live.shown && live.updates === 2, 'live page entry did not run both callbacks')
		assert(!stale.shown && stale.updates === 0, 'queued callback touched an unloaded page')
		for (const value of [undefined, null, 1, '  ']) {
			assert(home(value) === '/pages/index/index', 'invalid home URL did not use fallback')
		}
		assert(home('  /pages/home/index  ') === '/pages/home/index', 'custom home URL not trimmed')
	} finally { env.cleanup() }
})

await test('[dialog-portal] host and body inline styles survive reuse, replacement and release', async () => {
	const env = await loadModulesForPlatform(['WEB'], [])
	try {
		const { attach, sync } = await env.importSnippet(`
			${webFragment(dialogSrc, 'let patchedDialogHost:', 'const sessionId =')}
			const webDialogReleased = false, rootRef = { value: null }
			class HTMLElement {
				style = { pointerEvents: 'auto', zIndex: '4' }
				closest(tag) { return tag === 'uni-page' ? this : this.body }
			}
			export function attach() {
				const node = new HTMLElement()
				node.body = new HTMLElement()
				rootRef.value = node
				return node
			}
			${webFragment(dialogSrc, 'function restoreWebDialogHost()', 'function syncWebToastPassthrough(')}
			export const sync = syncWebDialogHost
		`)
		const restored = node => node.style.zIndex === '4' && node.style.pointerEvents === 'auto' && node.body.style.pointerEvents === 'auto'
		const first = attach()
		sync(true, true)
		assert(first.style.zIndex === '9999' && first.body.style.pointerEvents === 'none', 'toast passthrough lost')
		sync(true, false)
		const second = attach()
		sync(true, true)
		assert(restored(first), 'previous host retained portal styles')
		sync(false, false)
		sync(false, false)
		assert(restored(second), 'release overwrote original inline styles')
	} finally { env.cleanup() }
})

await test('[web-escape] protected popup, live closeOnEsc, loading modal and feedback page share one consumer', async () => {
	const listeners = new Set()
	globalThis.window = {
		addEventListener(name, fn) { if (name === 'keydown') listeners.add(fn) },
		removeEventListener(name, fn) { if (name === 'keydown') listeners.delete(fn) },
	}
	const page = { route: 'pages/a' }
	globalThis.getCurrentPages = () => [page]
	const env = await loadModulesForPlatform(['WEB'], BACK_FILES)
	try {
		const { mount, feedback } = await env.importSnippet(`
			import { pushMsWebEsc, removeMsWebEsc } from './back-stack.ts'
			export function mount(props, close, emit = () => {}) {
				const isOpen = { value: true }, effectiveOverlayClose = { value: true }
				const closingGuard = false
				${webFragment(popupSrc, 'function isEscDismissAllowed()', 'watch([winSize.width')}
				bindWebEsc()
				return unbindWebEsc
			}
			export function feedback(kind, onSheetCancel, finish, released) {
				const closing = { value: false }
				const sessionId = { value: 'dialog' }
				const sheetKeys = { close: () => released.push('focus') }
				function clearTimers() { released.push('timers') }
				function releaseMsWebBackGuard(id) { released.push(id) }
				function syncWebDialogHost(enable) { if (!enable) released.push('host') }
				${webFragment(dialogSrc, 'let webDialogReleased =', 'onBeforeUnmount(releaseWebDialog)')}
				${webFragment(dialogSrc, 'function onWebEscTrigger()', 'function applyToastOptions(')}
				pushMsWebEsc('dialog', onWebEscTrigger)
				return releaseWebDialog
			}
		`)
		const escape = (init = {}) => {
			assert(listeners.size === 1, 'expected one shared keydown listener')
			const event = { key: 'Escape', preventDefault() { this.defaultPrevented = true },
				stopImmediatePropagation() { this.stopped = true }, ...init }
			for (const handler of listeners) handler(event)
			return !!event.defaultPrevented && !!event.stopped
		}
		const closed = []
		const removeA = mount({ closeOnEsc: true }, () => closed.push('a'))
		const b = { closeOnEsc: false }
		const removeB = mount(b, () => closed.push('b'))
		assert(escape() && !closed.length, 'protected B must consume Escape without dismissing A or B')
		b.closeOnEsc = true
		assert(!escape({ isComposing: true }) && !escape({ defaultPrevented: true }) && !closed.length, 'IME/consumed Escape leaked')
		assert(escape() && closed.join() === 'b', 'enabling B must take effect without reopening')
		removeB()
		assert(readUi('components/ms-modal/ms-modal.uvue').includes(':close-on-esc="!isConfirmLoading'), 'loading modal lost protection')
		const modal = { closeOnEsc: true }
		const removeModal = mount(modal, () => closed.push('modal'))
		modal.closeOnEsc = false
		assert(escape() && closed.join() === 'b', 'loading modal let Escape through')
		removeModal()
		const kind = { value: 'loading' }
		const released = []
		const removeDialog = feedback(kind, () => closed.push('cancel'), () => closed.push('finish'), released)
		assert(escape() && closed.join() === 'b', 'command loading fell through')
		kind.value = 'action-sheet'
		escape({ isComposing: true })
		escape({ defaultPrevented: true })
		escape({ repeat: true })
		assert(escape() && closed.join() === 'b,cancel', 'command sheet must only cancel on fresh Escape')
		removeDialog()
		removeDialog()
		assert(released.join() === 'timers,focus,dialog,host', 'unload and unmount must release the Web dialog once')
		assert(escape() && closed.join() === 'b,cancel,a', 'underlying popup did not resume')
		removeA()
		assert(listeners.size === 0, 'shared Escape listener leaked')
		assert(dialogSrc.includes('pushMsWebEsc(id, onWebEscTrigger)') && dialogSrc.includes('removeMsWebEsc(sessionId.value)'), 'dialog must use and release shared stack')
	} finally { env.cleanup() }
})

await test('[sheet-keyboard] list/grid navigation, disabled actions, activation, cancellation and focus lifecycle', async () => {
	const env = await loadModulesForPlatform(['WEB'], ['uni_modules/ms-ui/common/a11y.ts', 'uni_modules/ms-ui/common/sheet-keyboard.ts'])
	try {
		for (const [src, count] of [[sheetSrc, 4], [dialogSrc, 2]]) {
			assert((src.match(/:ref="[^"]*bindMsSheetAction\(el, (?:item.index|idx),/g) ?? []).length === count,
				'every list/grid branch needs actionable refs')
			assert(src.includes('bindMsSheetAction(el, -1,') && src.includes('@keydown="onSheetKeydown"') &&
				/onBeforeUnmount\((sheetKeys\.close|releaseWebDialog)\)/.test(src), 'missing cancel, delegation or cleanup')
		}
		const { bindMsSheetAction } = await env.importMod('sheet-keyboard.ts')
		const { mount, command, escapeSheet } = await env.importSnippet(`
			import { createMsSheetKeyboard } from './sheet-keyboard.ts'
			import { ref } from './vue-stub.mjs'
			export function escapeSheet(sheet) {
				const props = { closeOnEsc: true }, isOpen = ref(true), closingGuard = false
				const emit = (name) => { if (name == 'escape') sheet.notifyCancel() }
				const close = () => { if (sheet.checkClose()) sheet.onPopupVisible(false) }
				${webFragment(popupSrc, 'function isEscDismissAllowed()', 'const escId =')}
				onWebEscTrigger()
			}
			export function mount(props, normalized, emit, sheetRef) {
				const isOpen = ref(true), popupRef = ref(null), instance = null
				const hooks = []
				let sync
				function watch(source, callback) { if (Array.isArray(source)) sync = callback }
				function onBeforeUnmount(callback) { hooks.push(callback) }
				function onMounted() {}
				function syncMsA11y() {}
				function msNextTick(fn) { queueMicrotask(fn) }
				${webFragment(sheetSrc, 'const interactionLocked =', '</script>')}
				sync()
				return { key: onSheetKeydown, notifyCancel, checkClose, onPopupVisible,
					hide() { isOpen.value = false; sync() }, unmount() { hooks.forEach((fn) => fn()) } }
			}
			export function command(sheetActions, finish) {
				const closing = ref(false), sheetShowCancel = ref(true), sheetRef = ref(null)
				function watch() {}
				function onBeforeUnmount() {}
				function msHaptic() {}
				${webFragment(dialogSrc, 'function onSheetPick(', 'function syncWebDialogHost(')}
				return { ...sheetKeys, key: onSheetKeydown }
			}
		`)
		const element = () => ({
			attrs: {}, isConnected: true,
			setAttribute(k, v) { this.attrs[k] = v },
			getAttribute(k) { return this.attrs[k] ?? null },
			closest() { return this.attrs['data-ms-sheet-index'] != null ? this : null },
			focus() { document.activeElement = this },
		})
		const opener = element()
		globalThis.document = { activeElement: opener, body: element() }
		const items = Array.from({ length: 7 }, (_, index) => ({
			index, raw: 'r' + index, label: 'item ' + index, disabled: [0, 2, 5].includes(index),
		}))
		const actions = items.map((item) => {
			const el = element()
			bindMsSheetAction({ $el: el }, item.index, item.label, item.disabled)
			return el
		})
		const cancel = element()
		bindMsSheetAction(cancel, -1, 'cancel', false)
		const root = Object.assign(element(), {
			children: [...actions, cancel], querySelectorAll() { return this.children },
			contains(el) { return this === el || this.children.includes(el) },
		})
		const events = []
		const props = { title: 'sheet', theme: 'list', showCancel: true, closeOnSelect: false }
		const sheet = mount(props, { value: items }, (...args) => events.push(args), { value: root })
		const focus = (el, msg) => assert(document.activeElement === el, msg)
		const press = (key, extra = {}, handler = sheet.key) => {
			let prevented = false
			handler({ key, target: document.activeElement, preventDefault() { prevented = true }, ...extra })
			return prevented
		}
		focus(actions[1], 'initial focus skipped first enabled action')
		assert(actions[0].attrs.tabindex === '-1' && actions[0].attrs['aria-disabled'] === 'true' &&
			actions[1].attrs.tabindex === '0' && actions[1].attrs.role === 'button' &&
			actions[1].attrs['aria-label'] === 'item 1', 'action semantics')
		assert(press('ArrowDown'), 'Down scrolled page')
		focus(actions[3], 'Down did not skip disabled')
		press('ArrowUp')
		focus(actions[1], 'Up did not skip disabled')
		press('End')
		focus(actions[6], 'End')
		press('Home')
		focus(actions[1], 'Home')
		press('Enter', { target: actions[0] })
		press('Enter', { isComposing: true })
		press(' ', { defaultPrevented: true })
		press('Enter', { repeat: true })
		assert(!events.length, 'disabled, consumed, composing or repeated activation')
		props.theme = 'grid'
		press('ArrowRight')
		focus(actions[3], 'grid Right')
		press('ArrowLeft')
		focus(actions[1], 'grid Left')
		press('ArrowDown')
		focus(actions[4], 'grid Down must skip a disabled column')
		press('ArrowUp')
		focus(actions[1], 'grid Up')
		for (const key of ['Enter', ' ', 'Spacebar']) assert(press(key), 'activation must prevent default')
		assert(events.length === 3 && events.every(([name, i, raw]) => name === 'select' && i === 1 && raw === 'r1'), 'selection payload or duplicate')
		press('Tab', { shiftKey: true })
		focus(cancel, 'Tab should reach cancel')
		press(' ')
		press('Enter')
		assert(events.slice(3).map(([name]) => name).join() === 'cancel,update:visible,update:modelValue,close', 'cancel lock or double close')
		sheet.hide()
		focus(opener, 'close did not restore focus')
		sheet.unmount()
		assert(sheetSrc.includes('@escape="notifyCancel"') && sheetSrc.includes(':before-close="checkClose"'), 'Escape must honor cancel and close guards')
		const dismissals = []
		let allow = false
		const guarded = mount({ ...props, beforeClose: () => allow }, { value: items },
			(name) => dismissals.push(name), { value: root })
		escapeSheet(guarded)
		assert(dismissals.join() === 'cancel', 'vetoed Escape closed the sheet')
		focus(actions[1], 'vetoed Escape released focus')
		allow = true
		escapeSheet(guarded)
		assert(dismissals.join() === 'cancel,cancel,update:visible,update:modelValue,close', 'Escape retry must close exactly once')
		guarded.unmount()
		const picked = []
		const dialog = command({ value: items }, (_, index) => picked.push(index))
		dialog.open(root)
		press('ArrowDown', {}, dialog.key)
		press('Spacebar', {}, dialog.key)
		press('Enter', { target: cancel }, dialog.key)
		assert(picked.join() === '3,-1', 'command sheet selection or cancel')
		dialog.close()
		focus(opener, 'command sheet restore')
		const disabled = items.map((item) => ({ ...item, disabled: true }))
		disabled.forEach(({ index, label }) => bindMsSheetAction(actions[index], index, label, true))
		const cancelled = []
		const empty = mount(props, { value: disabled }, (name) => cancelled.push(name), { value: root })
		focus(cancel, 'all disabled must focus cancel')
		for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab']) {
			assert(press(key, {}, empty.key), 'all-disabled sheet did not consume ' + key)
			focus(cancel, 'all-disabled navigation lost cancel focus on ' + key)
		}
		press('Enter', { target: actions[1] }, empty.key)
		assert(!cancelled.length, 'all-disabled sheet selected an item')
		press(' ', {}, empty.key)
		assert(cancelled.join() === 'cancel,update:visible,update:modelValue,close', 'all-disabled cancel failed')
		empty.unmount()
		focus(opener, 'unmount did not restore')
		assert(!press('Tab', {}, empty.key), 'unmounted sheet still processed keyboard events')
		root.children = actions
		dialog.open(root)
		focus(root, 'no enabled actions must focus the container')
		for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Tab', 'Enter', ' ']) {
			assert(press(key, {}, dialog.key), 'container did not consume ' + key)
			focus(root, 'no enabled actions lost container focus on ' + key)
		}
		assert(picked.join() === '3,-1', 'all-disabled container activated an action')
		const other = element()
		other.focus()
		dialog.close()
		focus(other, 'background sheet stole focus from a newer overlay')
	} finally { env.cleanup() }
})

// 8. back-stack.ts: empty getCurrentPages isolation + webEscStack page isolation & IME guard
await test('[back-stack] empty getCurrentPages isolation & webEscStack page/IME/defaultPrevented guards', async () => {
	const listeners = new Map()
	globalThis.window = {
		addEventListener(ev, fn) {
			listeners.set(ev, fn)
		},
		removeEventListener(ev) {
			listeners.delete(ev)
		},
	}
	const pageA = { route: 'pages/a' }
	const pageB = { route: 'pages/b' }
	const pageARedirect = { route: 'pages/a' }
	let activePages = [pageA]
	globalThis.getCurrentPages = () => activePages
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const bs = await env.importMod('back-stack.ts')
		let closedA = 0
		bs.pushMsBackHandler('p-a', () => closedA++, true)
		// When getCurrentPages() is temporarily empty during transition, Page A handler MUST NOT fire
		activePages = []
		assert(bs.handleMsBackPress() === false, 'empty getCurrentPages must not fire page-scoped handler')
		assert(closedA === 0, 'page-scoped handler fired while getCurrentPages was empty')
		// After redirectTo same route (new page instance), old Page A handler MUST NOT collide
		activePages = [pageARedirect]
		assert(bs.handleMsBackPress() === false, 'redirectTo same-route new instance collided with old Page A handler')

		// webEscStack page isolation + IME composing + defaultPrevented
		activePages = [pageA]
		let escA = 0
		bs.pushMsWebEsc('esc-a', () => escA++)
		const keyHandler = listeners.get('keydown')
		assert(typeof keyHandler === 'function', 'expected window keydown listener')
		// IME composing must be ignored
		keyHandler({ key: 'Escape', isComposing: true, defaultPrevented: false, preventDefault() {} })
		assert(escA === 0, 'IME composing Escape must not close popup')
		// Already prevented must be ignored
		keyHandler({ key: 'Escape', isComposing: false, defaultPrevented: true, preventDefault() {} })
		assert(escA === 0, 'defaultPrevented Escape must not close popup')
		// Navigating to Page B: Page A popup must NOT intercept Page B Escape
		activePages = [pageA, pageB]
		keyHandler({ key: 'Escape', isComposing: false, defaultPrevented: false, preventDefault() {} })
		assert(escA === 0, 'Page A popup intercepted Escape on Page B')
		// Returning to same Page A instance: closes and calls preventDefault()
		activePages = [pageA]
		let prevented = false
		keyHandler({
			key: 'Escape',
			isComposing: false,
			defaultPrevented: false,
			preventDefault() {
				prevented = true
			},
		})
		assert(escA === 1 && prevented, 'Page A Escape should close Page A popup and call preventDefault()')

		// Duplicate handler id replaces prior entry and unmanaged handler auto-pops on handleMsBackPress
		let closedDup = 0
		const countBefore = bs.getMsBackStackCount(true)
		bs.pushMsBackHandler('confirm-sheet', () => {
			closedDup++
		})
		bs.pushMsBackHandler('confirm-sheet', () => {
			closedDup++
		})
		assert(bs.getMsBackStackCount(true) === countBefore + 1, 'duplicate back handler id should replace prior entry')
		assert(bs.handleMsBackPress() === true && closedDup === 1, 'unmanaged back handler should fire once and auto-pop')
		assert(bs.getMsBackStackCount(true) === countBefore, 'unmanaged back handler should be removed after firing')
	} finally {
		env.cleanup()
	}
})

// 9. F02: a newly opened global overlay must also cover earlier scoped overlays.
await test('[config-context & i18n] shared monotonic zIndex, finite integer zIndex & null i18n params', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const cfg = await env.importMod('config.ts')
		const ctx = await env.importMod('config-context.ts')
		const i18n = await env.importMod('i18n.ts')

		const beforeGlobal = cfg.getMsNextZIndex()
		const scoped = cfg.getMsNextZIndex(50000)
		assert(scoped === 50001 && scoped > beforeGlobal, 'scoped floor was ignored')
		const afterGlobal = cfg.getMsNextZIndex()
		assert(afterGlobal === scoped + 1 && cfg.getMsNextZIndex(3000) === afterGlobal + 1, 'shared cursor regressed')

		// useMsZIndex finite integer clamping
		const zInf = ctx.useMsZIndex(
			() => Infinity,
			() => true,
			NaN,
		)
		assert(Number.isInteger(zInf.value) && Number.isFinite(zInf.value), `non-finite/non-int zIndex: ${zInf.value}`)
		const zFloat = ctx.useMsZIndex(
			() => 123.7,
			() => true,
			0,
		)
		assert(Number.isInteger(zFloat.value), `float zIndex leaked: ${zFloat.value}`)

		// msTF(key, null) must not throw
		const txt = i18n.msTF('ok', null, 'OK')
		assert(typeof txt === 'string' && txt.length > 0, 'msTF(null params) failed')
	} finally {
		env.cleanup()
	}
})

// 10. ms-chart zero-dependency out-of-the-box contract (blank HBuilderX projects without npm i echarts must never fail Rollup)
await test('[ms-chart] zero bare npm imports across all uni_modules .uvue & optional Web engine registry', async () => {
	const uniDir = path.resolve(REPO, 'uni_modules')
	const bareHits = []
	function walk(dir) {
		for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, ent.name)
			if (ent.isDirectory()) {
				walk(full)
			} else if (ent.name.endsWith('.uvue')) {
				const src = fs.readFileSync(full, 'utf8')
				const re = /^\s*import\s+[\s\S]*?\s+from\s+['"]([^./@][^'"]*)['"]/gm
				let m
				while ((m = re.exec(src)) !== null) {
					if (m[1] !== 'vue') {
						bareHits.push(`${path.relative(REPO, full)} -> ${m[1]}`)
					}
				}
			}
		}
	}
	walk(uniDir)
	assert(bareHits.length === 0, `bare npm imports in .uvue break blank HBuilderX projects: ${bareHits.join(', ')}`)

	const env = await loadModulesForPlatform(['WEB'], ['uni_modules/ms-chart/common/engine-registry.ts'])
	try {
		globalThis.window = {}
		const reg = await env.importMod('engine-registry.ts')
		assert(reg.getMsChartEngine() === null, 'default chart engine must be null when echarts is absent')
		const globalStub = { init: () => null }
		globalThis.window.echarts = globalStub
		assert(reg.getMsChartEngine() === globalStub, 'must auto-detect window.echarts fallback on Web')
		const explicitStub = { init: () => ({ id: 'explicit' }) }
		reg.registerMsChartEngine(explicitStub)
		assert(reg.getMsChartEngine() === explicitStub, 'explicit registerMsChartEngine must take precedence')
		reg.registerMsChartEngine(null)
		delete globalThis.window.echarts
		assert(reg.getMsChartEngine() === null, 'unregistering chart engine must restore null fallback')
	} finally {
		env.cleanup()
	}
})

// 11. ms-feedback-host must not create a z-index:auto fixed stacking context that traps modals under ms-navbar
await test('[ms-feedback-host] host root avoids position:fixed without z-index stacking trap', async () => {
	const src = fs.readFileSync(
		path.resolve(REPO, 'uni_modules/ms-ui/components/ms-feedback-host/ms-feedback-host.uvue'),
		'utf8',
	)
	const block = src.match(/\.ms-feedback-host\s*\{([^}]*)\}/)
	assert(block != null, '.ms-feedback-host CSS block not found')
	const css = block[1]
	const isFixed = /position\s*:\s*fixed\b/.test(css)
	const hasZ = /z-index\s*:/.test(css)
	assert(!(isFixed && !hasZ), '.ms-feedback-host must not use position:fixed without z-index (traps modals under ms-navbar)')
})

// 12. ms-tag supports variant="soft" alias and safely normalizes unknown variants via resolvedVariant
await test('[ms-tag] variant="soft" alias & safe fallback via resolvedVariant', async () => {
	const src = fs.readFileSync(
		path.resolve(REPO, 'uni_modules/ms-ui/components/ms-tag/ms-tag.uvue'),
		'utf8',
	)
	assert(/'soft'/.test(src), 'ms-tag Variant type must accept soft alias')
	assert(/const\s+resolvedVariant\s*=/.test(src), 'ms-tag must normalize variant via resolvedVariant')
	assert(!/'ms-tag__body--'\s*\+\s*props\.variant/.test(src), 'ms-tag bodyClass must use resolvedVariant, not raw props.variant')
	assert(!/props\.variant\s*\+\s*'-'\s*\+\s*t/.test(src), 'ms-tag labelClass must use resolvedVariant, not raw props.variant')
})

// 13. All 12 READMEs (root zh/en + 10 uni_modules plugins) vue code snippets must only use real component props/emits from web-types.json
await test('[README-AST] all 12 README vue snippets match real component props & emits in web-types.json', async () => {
	const wt = JSON.parse(fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/web-types.json'), 'utf8'))
	const list = wt.contributions.html['vue-components'] || wt.contributions.html.elements || []
	const compMap = new Map()
	for (const c of list) {
		const rawProps = (c.props || c.attributes || []).map((p) => p.name)
		const propsSet = new Set(rawProps)
		for (const p of [...propsSet]) propsSet.add(p.replace(/([A-Z])/g, '-$1').toLowerCase())
		const rawEmits = ((c.js && c.js.events) || c.events || []).map((e) => e.name)
		compMap.set(c.name, { props: propsSet, emits: new Set(rawEmits) })
	}
	const files = [
		'README.md',
		'README.en.md',
		'uni_modules/ms-ui/README.md',
		...fs
			.readdirSync(path.resolve(REPO, 'uni_modules'))
			.filter((d) => d.startsWith('ms-') && d !== 'ms-ui')
			.map((d) => `uni_modules/${d}/readme.md`),
	]
	const mismatches = []
	for (const rel of files) {
		const full = path.resolve(REPO, rel)
		if (!fs.existsSync(full)) continue
		const txt = fs.readFileSync(full, 'utf8')
		for (const blkM of txt.matchAll(/```vue[\s\S]*?```/g)) {
			for (const tagM of blkM[0].matchAll(/<(ms-[a-z0-9-]+)([\s\S]*?)(?:\/>|>)/g)) {
				const tag = tagM[1]
				const info = compMap.get(tag)
				if (!info) {
					mismatches.push(`${rel}: unknown <${tag}>`)
					continue
				}
				const clean = tagM[2].replace(/"[^"]*"/g, '""').replace(/'[^']*'/g, "''")
				for (const aM of clean.matchAll(/(?:^|\s)(v-model(?::([a-zA-Z0-9-]+))?|[:@]([a-zA-Z0-9-]+)|([a-zA-Z][a-zA-Z0-9-]*)(?=\s*=|\s|$))/g)) {
					const attr = aM[1]
					if (attr.startsWith('v-model')) {
						const arg = aM[2] || 'modelValue'
						if (!info.props.has(arg)) mismatches.push(`${rel}: <${tag} ${attr}>`)
						continue
					}
					if (attr.startsWith('@')) {
						const ev = aM[3]
						if (!info.emits.has(ev)) mismatches.push(`${rel}: <${tag} @${ev}>`)
						continue
					}
					const prop = aM[3] || aM[4]
					if (!prop || ['class', 'style', 'id', 'ref', 'key', 'v-if', 'v-else', 'v-show'].includes(prop)) continue
					if (!info.props.has(prop)) mismatches.push(`${rel}: <${tag} ${prop}>`)
				}
			}
		}
	}
	assert(mismatches.length === 0, `README snippet prop/event mismatches: ${mismatches.join('; ')}`)
})

// 14. Version consistency & consumer-friendly aliases (ms-markdown, ms-china-input, ms-ui-doctor, MS_KITS_VERSION)
await test('[consumer-ergonomics] MS_KITS_VERSION sync, ms-markdown/ms-china-input aliases & doctor disableScroll', async () => {
	const kitsPkg = JSON.parse(fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-kits/package.json'), 'utf8'))
	const kitsIdx = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-kits/index.ts'), 'utf8')
	const verM = kitsIdx.match(/export\s+const\s+MS_KITS_VERSION\s*=\s*['"]([^'"]+)['"]/)
	assert(verM && verM[1] === kitsPkg.version, `MS_KITS_VERSION (${verM ? verM[1] : 'missing'}) != ms-kits/package.json (${kitsPkg.version})`)

	const mdSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-markdown/components/ms-markdown/ms-markdown.uvue'), 'utf8')
	assert(/content\?:\s*string/.test(mdSrc) && /source\?:\s*string/.test(mdSrc), 'ms-markdown must support content & source aliases')
	assert(/const\s+effectiveValue\s*=/.test(mdSrc), 'ms-markdown must resolve value via effectiveValue')

	const ciSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue'), 'utf8')
	assert(/type\?:\s*''\s*\|\s*Mode/.test(ciSrc) && /const\s+effectiveMode\s*=/.test(ciSrc), 'ms-china-input must support type alias via effectiveMode')

	const docSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'), 'utf8')
	assert(/"disableScroll"\s*:\s*true/.test(docSrc), 'ms-ui-doctor must include "disableScroll": true for ms-feedback-dialog')
})

// 15. ms-chart zero-dep Canvas 2D renderer executes & renders comparison bar, stacked bar, comparison line, and generic :option
await test('[ms-chart-canvas2d] paintMpCanvasChart renders compare bars, stacked bars, compare lines & generic option', async () => {
	const env = await loadModulesForPlatform(['WEB'], [
		'uni_modules/ms-ui/common/color.ts',
		'uni_modules/ms-chart/common/chart-options.ts',
		'uni_modules/ms-chart/common/mp-canvas-chart.ts',
	])
	try {
		const mod = await env.importMod('mp-canvas-chart.ts')
		const chart = await env.importMod('chart-options.ts')
		for (const invalid of [null, undefined, [], [1], 'v1', 1, false]) {
			assert(JSON.stringify(chart.normalizeCustomOption(invalid, null)) === '{}', 'invalid chart option must return an empty object')
		}
	const createMockCtx = () => {
		const ops = []
		const ctx = {
			fillStyle: '',
			strokeStyle: '',
			lineWidth: 1,
			font: '',
			textAlign: 'left',
			textBaseline: 'alphabetic',
			setLineDash() {},
			createLinearGradient() {
				const stops = []
				return {
					stops,
					addColorStop(o, c) {
						stops.push([o, c])
					},
				}
			},
			measureText(t) {
				return { width: String(t).length * 7 }
			},
			beginPath() {},
			closePath() {},
			moveTo() {},
			lineTo() {},
			arc() {},
			arcTo() {},
			save() {},
			restore() {},
			quadraticCurveTo() {},
			bezierCurveTo() {},
			fill() {
				ops.push({ op: 'fill', fillStyle: ctx.fillStyle })
			},
			stroke() {
				ops.push({ op: 'stroke', strokeStyle: ctx.strokeStyle })
			},
			fillRect(x, y, w, h) {
				ops.push({ op: 'fillRect', fillStyle: ctx.fillStyle, x, y, w, h })
			},
			fillText() {},
		}
		return { ctx, ops }
	}
	const tokens = {
		palette: ['#006ee6', '#10b981', '#f59e0b'],
		surfaceBg: '#ffffff',
		textPrimary: '#111827',
		textSecondary: '#4b5563',
		textMuted: '#9ca3af',
		axisLine: '#e5e7eb',
		gridLine: '#f3f4f6',
		largeScale: false,
	}
	const base = {
		cw: 320,
		ch: 220,
		option: null,
		list: [
			{ label: 'Q1', value: 100 },
			{ label: 'Q2', value: 160 },
		],
		compareList: [
			{ label: 'Q1', value: 80 },
			{ label: 'Q2', value: 120 },
		],
		stack: false,
		smooth: false,
		showGrid: true,
		showLabel: false,
		showLegend: false,
		showSeries0: true,
		showSeries1: true,
		seriesName: 'A',
		compareName: 'B',
		totalLabel: 'Total',
		tokens,
	}

	// Non-stacked comparison bar must draw BOTH c0 and c1 bars (2 points * 2 series = 4 fills)
	const barMock = createMockCtx()
	mod.paintMpCanvasChart({ ...base, ctx: barMock.ctx, type: 'bar', stack: false })
	const barFills = barMock.ops.filter((o) => o.op === 'fill')
	assert(barFills.length === 4, `expected 4 comparison bar fills (2 series x 2 items), got ${barFills.length}`)
	const barColors = new Set(barFills.map((o) => o.fillStyle?.stops?.[0]?.[1]))
	assert(barColors.has('#006ee6') && barColors.has('#10b981'), `comparison bars must use both c0 and c1, got ${[...barColors]}`)

	// Stacked bar must NOT call fillRect before fillStyle is set to c0 (only 1 fillRect per stacked base + 1 background rect)
	const stackMock = createMockCtx()
	mod.paintMpCanvasChart({ ...base, ctx: stackMock.ctx, type: 'bar', stack: true })
	const baseRects = stackMock.ops.filter((o) => o.op === 'fillRect' && o.fillStyle === '#006ee6')
	assert(baseRects.length === 2, `expected exactly 2 stacked base fillRects in c0, got ${baseRects.length}`)
	const wrongBgRects = stackMock.ops.filter((o) => o.op === 'fillRect' && o.fillStyle !== '#ffffff' && o.fillStyle !== '#006ee6')
	assert(wrongBgRects.length === 0, `unexpected fillRect with stale fillStyle: ${JSON.stringify(wrongBgRects)}`)

	// Comparison line must stroke BOTH c0 and c1 series
	const lineMock = createMockCtx()
	mod.paintMpCanvasChart({ ...base, ctx: lineMock.ctx, type: 'line', stack: false })
	const strokeCols = new Set(lineMock.ops.filter((o) => o.op === 'stroke').map((o) => o.strokeStyle))
	assert(strokeCols.has('#006ee6') && strokeCols.has('#10b981'), `comparison line must stroke both c0 and c1, got ${[...strokeCols]}`)

	// Generic :option (bar) must translate and draw without returning blank
	const optMock = createMockCtx()
	const optHit = mod.paintMpCanvasChart({
		...base,
		ctx: optMock.ctx,
		type: 'line',
		list: [],
		compareList: [],
		option: {
			xAxis: { data: ['Mon', 'Tue'] },
			series: [{ type: 'bar', data: [42, 88] }],
		},
	})
	assert(optHit.hitIndex.length === 2, `generic :option bar must render 2 hit regions, got ${optHit.hitIndex.length}`)
	} finally {
		env.cleanup()
	}
})

// 16. i18n completeness: every msConfig.t / msT key referenced across uni_modules exists in BOTH zhMessages and enMessages
await test('[i18n-completeness] all referenced i18n keys exist in both zhMessages & enMessages with full parity', async () => {
	const i18nSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/common/i18n.ts'), 'utf8')
	const zhBlock = i18nSrc.slice(i18nSrc.indexOf('const zhMessages'), i18nSrc.indexOf('const enMessages'))
	const enBlock = i18nSrc.slice(i18nSrc.indexOf('const enMessages'), i18nSrc.indexOf('const customMessages'))
	const extractKeys = (blk) => {
		const s = new Set()
		for (const m of blk.matchAll(/\[\s*'([^']+)'\s*,/g)) s.add(m[1])
		return s
	}
	const zhKeys = extractKeys(zhBlock)
	const enKeys = extractKeys(enBlock)
	const missingZh = [...enKeys].filter((k) => !zhKeys.has(k))
	const missingEn = [...zhKeys].filter((k) => !enKeys.has(k))
	assert(missingZh.length === 0, `zhMessages missing keys present in enMessages: ${missingZh.join(', ')}`)
	assert(missingEn.length === 0, `enMessages missing keys present in zhMessages: ${missingEn.join(', ')}`)

	const walk = (dir, out = []) => {
		for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, e.name)
			if (e.isDirectory()) walk(full, out)
			else if (e.name.endsWith('.uvue') || e.name.endsWith('.ts')) out.push(full)
		}
		return out
	}
	const undefKeys = []
	for (const f of walk(path.resolve(REPO, 'uni_modules'))) {
		const txt = fs.readFileSync(f, 'utf8')
		for (const m of txt.matchAll(/(?:msConfig\.t|msT|msTF)\(\s*'([a-zA-Z0-9_.-]+)'/g)) {
			const k = m[1]
			if (!zhKeys.has(k) || !enKeys.has(k)) undefKeys.push(`${path.relative(REPO, f)}:${k}`)
		}
	}
	assert(undefKeys.length === 0, `undefined i18n keys referenced in uni_modules: ${undefKeys.join(', ')}`)
})

// 17. DCloud badge XSS sanitizer guard: no shields.io URL in uni_modules READMEs may include style=
await test('[dcloud-badge-sanitizer] zero style= params in uni_modules README shields.io URLs', async () => {
	const bad = []
	for (const d of fs.readdirSync(path.resolve(REPO, 'uni_modules')).filter((x) => x.startsWith('ms-'))) {
		for (const fn of ['README.md', 'readme.md']) {
			const fp = path.resolve(REPO, 'uni_modules', d, fn)
			if (!fs.existsSync(fp)) continue
			const txt = fs.readFileSync(fp, 'utf8')
			for (const m of txt.matchAll(/https:\/\/img\.shields\.io\/[^\s)"']+/g)) {
				if (/[?&]style=/.test(m[0])) bad.push(`${d}/${fn}: ${m[0]}`)
			}
		}
	}
	assert(bad.length === 0, `DCloud XSS sanitizer breaks shields.io URLs with style=: ${bad.join('; ')}`)
})

await test('[doctor] strict type wiring matrix, JSONC, subpackages, wrappers, cycles and per-page coverage', async () => {
	const { spawnSync } = await import('node:child_process')
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-doctor-f06-'))
	const write = (name, content) => {
		const file = path.join(root, name)
		fs.mkdirSync(path.dirname(file), { recursive: true })
		fs.writeFileSync(file, content)
	}
	const doctor = (expected, id = 'pages-theme-binding') => {
		const res = spawnSync(process.execPath, [path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'),
			root, '--hx-version', '5.39', '--strict', '--json'], { encoding: 'utf8' })
		const report = JSON.parse(res.stdout)
		const { results } = report
		assert(res.stderr === '' && report.root === root && Array.isArray(results), 'invalid doctor JSON envelope')
		assert(new Set(results.map(r => r.id)).size === results.length && results.every(r =>
			['PASS', 'INFO', 'WARN', 'ERROR'].includes(r.level) &&
			[r.id, r.title, r.detail, r.fix].every(value => typeof value === 'string')), 'invalid doctor diagnostics')
		const check = results.find((r) => r.id === id)
		const warns = Number(expected === 'WARN'), infos = Number(expected === 'INFO')
		assert(check?.level === expected && res.status === warns && report.errors === 0 &&
			report.warns === warns && report.infos === infos && report.passes === results.length - warns - infos &&
			results.every((r) => r.id === id || r.level === 'PASS'),
			'doctor unexpected result: ' + JSON.stringify(results.filter((r) => r.level !== 'PASS')))
		if (id === 'ts-components-types' && expected !== 'PASS') {
			for (const hint of ['**/*.ts', '**/*.d.ts', '**/*.uvue', 'index.ts', '/// <reference path="./uni_modules/ms-ui/types/components.d.ts" />']) {
				assert(check.fix.includes(hint), check.fix)
			}
		}
		if (id === 'pages-theme-binding') {
			assert(new Set(check.pages.map(p => p.page)).size === check.pages.length &&
				check.pages.every(p => typeof p.page === 'string' && Array.isArray(p.wrappers) &&
					['direct', 'wrapped', 'unknown', 'unbound'].includes(p.status)), 'invalid per-page schema')
			assert(check.pages.some(p => p.page === 'subpackages/news/list.uvue'), 'missing per-page report')
			if (expected === 'INFO') assert(check.pages.some(p => p.status === 'unknown' && p.wrappers.includes('unknown-shell')), 'unknown wrapper counted as covered')
			if (expected === 'WARN') assert(check.pages.some(p => p.status === 'unbound'), 'expected a named unbound page')
		}
		return check.detail
	}
	try {
		for (const name of ['index.ts', 'styles/index.scss', 'styles/tokens-core.scss', 'styles/tokens.scss']) {
			write('uni_modules/ms-ui/' + name, '')
		}
		const manifest = (darkmode = true, subPackages = false) => write('manifest.json', JSON.stringify({
			app: { defaultAppTheme: 'auto' },
			'uni-app-x': { vapor: true, 'vapor-default-script-lang': 'ts', styleIsolationVersion: 2 },
			web: { darkmode },
			'mp-weixin': { lazyCodeLoading: 'requiredComponents', darkmode: true, optimization: { subPackages } },
		}))
		manifest()
		write('theme.json', '{}')
		const declaration = 'uni_modules/ms-ui/types/components.d.ts'
		write(declaration, 'export {}')
		write('uni_modules/ms-ui/index.ts', '/// <reference path="./types/components.d.ts" />')
		write('tsconfig.json', JSON.stringify({ include: [declaration] }))
		write('App.uvue', "<script setup lang=\"ts\">setupMsUI({})</script><style>@import '@/uni_modules/ms-ui/styles/index.scss'</style>")
		const using = { 'illustration-art': 'v1' }
		const pages = (local = {}) => write('pages.json', `{
			"pages": [
				// #ifdef WEB
				{"path":"landing/home","style":{"navigationBarTitleText":"https://example.test/a//b"}},
				// #else
				{"path":"landing/native"},
				// #endif
				{"path":"uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog","style":{"disableScroll":true}},
			],
			/* both branches belong to the host */
			#ifndef APP
			"subPackages":[{"root":"subpackages/news","pages":[{"path":"list","style":{"mp-weixin":{"usingComponents":${JSON.stringify(local)}}}}]}],
			#else
			"subpackages":[{"root":"extras","pages":[{"path":"view.uvue"}]}],
			#endif
			"globalStyle":{"mp-weixin":{"usingComponents":${JSON.stringify(using)}}},
		}`)
		// Check each deployment risk in isolation, including the JSON CLI exit code.
		const checkDoctor = (id, level, versionArgs = ['--hx-version', '5.39']) => {
			const run = spawnSync(process.execPath, [
				path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'), root, '--json', ...versionArgs,
			], { encoding: 'utf8' })
			const report = JSON.parse(run.stdout)
			const check = report.results.find(r => r.id === id)
			assert(check?.level === level, id + ' expected ' + level + ' for ' + versionArgs.join(' '))
			assert(run.status === Number(level === 'ERROR') && report.errors === Number(level === 'ERROR'),
				id + ' unexpected exit status or error count')
			return check.detail
		}
		const dialog = { path: 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog', style: { disableScroll: true } }
		write('pages.json', JSON.stringify({ pages: [dialog, { path: 'landing/home' }] }))
		checkDoctor('pages-feedback-dialog-first', 'ERROR')
		write('pages.json', JSON.stringify({ pages: [{ ...dialog, path: '/' + dialog.path + '.uvue' }] }))
		checkDoctor('pages-feedback-dialog-first', 'ERROR')
		write('pages.json', JSON.stringify({ pages: [{ path: 'pages/foo/ms-feedback-dialog' }, dialog] }))
		checkDoctor('pages-feedback-dialog-first', 'PASS')
		write('pages.json', JSON.stringify({ pages: [] }))
		checkDoctor('pages-feedback-dialog-first', 'WARN')
		write('pages.json', JSON.stringify({ pages: [
			{ path: 'landing/home' }, { path: 'subpackages/news/list' }, dialog,
		] }))
		checkDoctor('hx-version', 'ERROR', ['--hx-version', '5.37'])
		checkDoctor('hx-version', 'PASS', ['--hx-version', '5.39'])
		checkDoctor('hx-version', 'PASS', ['--hx-version', '5.38.1-alpha'])
		checkDoctor('hx-version', 'PASS', ['--hx-version=5.39.2026120809-alpha'])
		checkDoctor('hx-version', 'ERROR', ['--hx-version=5.37-alpha'])
		checkDoctor('hx-version', 'ERROR', ['--hx-version=5.39-invalid'])
		manifest(false, false)
		checkDoctor('manifest-web-darkmode', 'WARN')
		manifest(true, true)
		const risk = checkDoctor('manifest-mp-subpackage-risk', 'WARN')
		assert(risk.includes('mp-using-check.mjs') && risk.includes('upstream-issues.md #4'), 'missing MP mitigation')
		manifest()
		write('landing/home.uvue', '<template><view /></template>')
		write('subpackages/news/list.uvue', '<template><view :class="msThemeClass()" /></template>')
		const mixed = doctor('WARN')
		assert(mixed.includes('已扫描 2 个') && mixed.includes('直接绑定 1 个') &&
			mixed.includes('未绑定 1 个') && mixed.includes('landing/home.uvue'), mixed)
		pages()
		write('landing/native.uvue', '<template><view /></template>')
		write('subpackages/news/list.uvue', '<template><app-page /></template>')
		write('components/app-page/app-page.uvue', '<template><ms-page><ms-empty /><slot /></ms-page></template>')
		write('components/unused/unused.uvue', '<template><ms-calendar /></template>')
		write('extras/view.uvue', '<template><view /></template>')
		const first = doctor('WARN')
		assert(first.includes('已扫描 4 个') && first.includes('包装组件绑定 1 个') && first.includes('<app-page>'), first)
		assert(first.includes('未绑定 3 个') && first.includes('landing/home.uvue'), 'one covered page masked missing bindings')
		const bound = '<template><view :class="msThemeClass()" /></template>'
		write('landing/home.uvue', bound)
		write('landing/native.uvue', bound)
		write('extras/view.uvue', '<template><UnknownShell /></template>')
		assert(doctor('INFO').includes('unknown-shell'), 'unknown wrapper must be reported for review')
		write('extras/view.uvue', '<script setup lang="ts">const unused = msThemeClass()</script><template><view :auto-theme="false" /></template>')
		assert(doctor('WARN').includes('extras/view.uvue'), 'unused theme call or disabled auto-theme counted as binding')
		write('extras/view.uvue', bound)

		const types = 'ts-components-types'
		doctor('PASS', types)
		write('tsconfig.json', '{ "extends": "./config/base", "exclude": ["uni_modules"] }')
		write('config/base.json', '{ "extends": "../tsconfig.json" }')
		doctor('WARN', types) // a cycle alone supplies no declaration wiring
		write('config/base.json', '{ "extends": "../tsconfig.json", "files": ["../' + declaration + '"], }')
		doctor('PASS', types)
		write('tsconfig.json', JSON.stringify({ compilerOptions: { types: ['./' + declaration] } }))
		doctor('PASS', types)
		write('tsconfig.json', JSON.stringify({ include: ['uni_modules/ms-ui/types/**/*.d.ts'] }))
		doctor('PASS', types)
		const excluded = { include: ['**/*.ts'], exclude: ['uni_modules'] }
		write('tsconfig.json', JSON.stringify(excluded))
		write('types/global.d.ts', '/// <reference path="../' + declaration + '" />')
		doctor('PASS', types)
		write('types/global.d.ts', '/* /// <reference path="../' + declaration + '" /> */')
		write('main.ts', "import type { MsSize } from '@/uni_modules/ms-ui/index'")
		doctor('PASS', types)
		write('main.ts', '')
		write('src/main.js', "import '@/uni_modules/ms-ui'")
		doctor('PASS', types)
		write('src/main.js', '')
		write('main.ts', "import { setupMsUI } from './uni_modules/ms-ui/common/config'")
		doctor('INFO', types)
		const cli = spawnSync(process.execPath, [path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'),
			root, '--hx-version', '5.39', '--strict'], { encoding: 'utf8' })
		assert(cli.status === 0 && cli.stdout.includes('[INFO] ts-components-types') &&
			cli.stdout.includes('1 INFO, 0 WARN, 0 ERROR') && cli.stdout.includes(declaration), 'CLI lost subpath diagnostic')
		write('main.ts', '')
		doctor('WARN', types) // style import only
		write('main.ts', `// import 'uni_modules/ms-ui'
			const sample = "import { setupMsUI } from '@/uni_modules/ms-ui'"
			/* import 'uni_modules/ms-ui/common/config' */
			import './uni_modules/ms-ui/styles/index.scss'`)
		write('tsconfig.json', `{ "extends": "./config/base", "files": [], "exclude": ["uni_modules"] /* ${declaration} */ }`)
		doctor('WARN', types)
		write('main.ts', "import { setupMsUI } from './uni_modules/ms-ui'")
		doctor('PASS', types)
		const themed = content => '<template><view :class="msThemeClass()">' + content + '</view></template>'
		const mp = 'pages-mp-using-components'
		assert(doctor('PASS', mp).includes('1/1'), 'unused MP mappings should be optional')
		write('components/app-page/app-page.uvue', '<template><ms-page><ms-tabs /></ms-page></template>')
		const missing = doctor('WARN', mp)
		assert(missing.includes('ms-tabs-nav') && missing.includes('subpackages/news/list') &&
			!missing.includes('calendar-panel'), 'expected only tabs mapping: ' + missing)
		pages({ 'ms-tabs-nav': 'v1' })
		assert(doctor('PASS', mp).includes('2/2'), 'page-level MP mapping or ms-page -> ms-empty missing')
		write('extras/view.uvue', themed('<MsTabs />'))
		const isolated = doctor('WARN', mp)
		assert(isolated.includes('extras/view') && !isolated.includes('subpackages/news/list'), 'page registration leaked: ' + isolated)
		write('extras/view.uvue', themed('<ms-picker /><!-- <ms-tabs /> --><!-- #ifdef WEB --><ms-calendar /><!-- #endif -->'))
		delete using['illustration-art']
		pages({ 'ms-tabs-nav': 'v1' })
		const transitive = doctor('WARN', mp)
		assert(transitive.includes('illustration-art') && !transitive.includes('ms-picker-date-panel') &&
			!transitive.includes('calendar-panel'), transitive)
		write('extras/view.uvue', themed('<ms-list-page /><ms-swiper /><ms-picker-date />'))
		const date = doctor('WARN', mp)
		assert(date.includes('ms-picker-date-panel') && date.includes('extras/view'), date)
		write('extras/view.uvue', bound)
		using['illustration-art'] = 'v1'
		pages()
		write('components/app-page/app-page.uvue', '<template><!-- <ms-page /> --><loop-page /></template>')
		write('components/loop-page/loop-page.uvue', '<template><app-page /></template>')
		write('src/components/unused/unused.uvue', '<template><ms-config-provider /></template>')
		assert(doctor('WARN').includes('包装组件绑定 0 个'), 'cycle or unused wrapper bound a page')
		write('components/app-page/app-page.uvue', '<template><ms-config-provider /></template>')
		write('extras/view.uvue', `<script setup lang="ts">import HostShell from '../shared/base.uvue'</script>
			<template><host-shell /></template>`)
		write('shared/base.uvue', '<template><BasePage /></template>')
		write('src/components/base-page/base-page.uvue', '<template><ms-config-provider /></template>')
		write('src/subpackages/other/index.uvue', '<template><view :class="msThemeClass()" /></template>')
		const nested = doctor('PASS')
		assert(nested.includes('已扫描 5 个') && nested.includes('直接绑定 3 个') && nested.includes('包装组件绑定 2 个') &&
			nested.includes('<host-shell>') && nested.includes('<base-page>'), nested)
	} finally {
		fs.rmSync(root, { recursive: true, force: true })
	}
})

await test('[doctor P1-02/P2-05] regex, division and template expression boundaries', async () => {
	const { tokensOf } = await import('../../uni_modules/ms-ui/scripts/ms-ui-imports.mjs')
	const pattern = String.raw`/a\/[/]msThemeClass/giu`
	for (const prefix of [
		'', '(', '{', '[', '=', ',', ':', '!', '?', ';', '~', '&', '|', '+', '*', '%', '^', '<', '>', '-',
		'&&', '||', '??', 'return', 'throw', 'case', 'typeof', 'void', 'delete', 'in', 'instanceof', '=>',
	]) {
		const tokens = tokensOf(prefix + ' /* v1 */ ' + pattern + '.test(s) ? "x" : msThemeClass()', true)
		assert(tokens.includes(pattern) && tokens.filter(t => t === 'msThemeClass').length === 1,
			'regex leaked an identifier after ' + (prefix || 'start of input'))
	}
	for (const value of ['n', 'n++', 'f()', 'arr[1]', "''", '`v1`']) {
		assert(tokensOf(value + ' / msThemeClass / 2', true).includes('msThemeClass'), 'division after ' + value)
	}
	const template = '`escaped \\${msThemeClass} ${{ key: /[}]/.test(s) ? `${msThemeClass()}` : "}" /* } */ }}`'
	const opaque = tokensOf(template)
	assert(opaque.length === 1 && opaque[0] === template, 'script scan split a template literal')
	const expanded = tokensOf(template, true)
	assert(expanded.filter(t => t === 'msThemeClass').length === 1, 'nested interpolation boundaries')
	assert(!expanded.includes('`') && tokensOf('`v1`', true).length === 0, 'template delimiters leaked into expressions')
})

await test('[doctor] app launch mode, render target, theme calls and extension imports', async () => {
	const { spawnSync } = await import('node:child_process')
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-doctor-p2b-'))
	const write = (file, contents) => {
		const dest = path.join(root, file)
		fs.mkdirSync(path.dirname(dest), { recursive: true })
		fs.writeFileSync(dest, typeof contents === 'string' ? contents : JSON.stringify(contents))
	}
	const inspect = (expectedErrors) => {
		const cli = spawnSync(process.execPath, [path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'),
			root, '--json', '--hx-version', '5.39'], { encoding: 'utf8' })
		const report = JSON.parse(cli.stdout)
		assert(cli.status === Number(report.errors > 0) && !cli.stderr, 'doctor exit status')
		if (expectedErrors != null) assert(report.errors === expectedErrors,
			'unexpected doctor errors: ' + JSON.stringify(report.results.filter(r => r.level === 'ERROR')))
		return new Map(report.results.map(r => [r.id, r]))
	}
	const check = (id, level, report = inspect()) => {
		const result = report.get(id)
		assert(result?.level === level, id + ' expected ' + level + ', got ' + JSON.stringify(result))
		return result
	}
	try {
		const base = 'src/uni_modules/'
		for (const file of ['index.ts', 'styles/index.scss', 'styles/tokens-core.scss', 'styles/tokens.scss']) write(base + 'ms-ui/' + file, '')
		const theme = 'manifest-app-default-theme', render = 'vapor-render-target', ext = 'extension-core-imports'
		const manifest = (options = {}, target = 'bytecode') => write('src/manifest.json', {
			'uni-app-x': { vapor: true, 'vapor-default-script-lang': 'ts', styleIsolationVersion: 2, 'vapor-render-target': target },
			'mp-weixin': { darkmode: true, themeLocation: 'config/theme.json', lazyCodeLoading: 'requiredComponents' },
			web: { darkmode: true }, ...options,
		})
		const setup = options => write('src/App.uvue', '<script setup lang="ts">/* setupMsUI({themeMode:"dark"}) */ setupMsUI(' +
			options + ')</script><style>@import "./uni_modules/ms-ui/styles/index.scss"</style>')
		setup("{ themeMode: 'light' }")
		manifest()
		const first = inspect()
		for (const id of [theme, render, ext, 'ms-ui-install']) check(id, 'PASS', first)
		check('manifest-mp-darkmode', 'WARN', first)
		write('src/config/theme.json', {})
		check('manifest-mp-darkmode', 'PASS')
		setup('{ themeMode: "auto" }')
		manifest({ 'app-ios': { defaultAppTheme: 'auto' } })
		assert(check(theme, 'WARN').detail.includes('app-android'), 'iOS-only override masked missing Android theme')
		manifest()
		for (const options of ['{}', '{ themeMode: "auto" }', "{ themeMode: 'dark' }"]) {
			setup(options)
			check(theme, 'WARN')
		}
		const darkApps = { 'app-ios': { defaultAppTheme: 'dark' }, 'app-android': { defaultAppTheme: 'dark' } }
		manifest(darkApps)
		assert(check(theme, 'WARN').detail.includes('app-harmony 未设置或继承'), 'missing Harmony theme was masked')
		manifest({ ...darkApps, 'app-harmony': { defaultAppTheme: 'dark' } })
		check(theme, 'PASS')
		manifest({ app: { defaultAppTheme: 'dark' }, 'app-harmony': { defaultAppTheme: 'auto' } })
		assert(check(theme, 'WARN').detail.includes('app-harmony 的 defaultAppTheme 不匹配'), 'Harmony override ignored')
		manifest({ app: { defaultAppTheme: 'dark' }, 'app-android': { defaultAppTheme: 'light' } })
		check(theme, 'WARN')
		manifest({ app: { defaultAppTheme: 'auto' } }, 'nativecode')
		check(theme, 'WARN')
		assert(check(render, 'ERROR').fix.includes('bytecode'), 'missing render mitigation')
		for (const target of ['byte-code', null, false, 123]) {
			manifest({ 'vapor-render-target': 'bytecode' }, target)
			check(render, 'ERROR')
		}
		manifest({ 'uni-app-x': { vapor: true } })
		check(render, 'PASS')
		for (const options of ['options', '{ themeMode: mode }', '{ themeMode: "auto", ...config }']) {
			setup(options)
			assert(!inspect().has(theme), 'dynamic mode must not be compared')
		}
		for (const key of ['app', 'app-android', 'app-ios', 'app-harmony']) {
			manifest({ [key]: { defaultAppTheme: 'v1' } })
			assert(check(theme, 'ERROR').detail.includes(key), 'invalid platform should be identified')
		}
		manifest({ app: { defaultAppTheme: 'auto' } })
		setup('{}')
		check(theme, 'PASS')
		const calls = 'ms-theme-class-call'
		const page = (expr, script = '', tag = 'view', attr = ':class') => {
			const quote = expr.includes('"') ? "'" : '"'
			write('src/pages/home.uvue', '<script setup lang="ts">' + script +
				'</script><template><!-- <view :class="msThemeClass"/> --><' +
				tag + ' ' + attr + '=' + quote + expr + quote + ' /></template>')
		}
		const named = "import { msThemeClass } from '@/uni_modules/ms-ui'"
		const alias = "import { setupMsUI, msThemeClass /* v1 */ as cls } from '../uni_modules/ms-ui/common/theme'"
		page('msThemeClass', named)
		assert(check(calls, 'ERROR').detail.includes('home.uvue'), 'missing page name')
		page("[ok ? cls : 'v1']", alias, 'ms-page', 'v-bind:class')
		assert(check(calls, 'ERROR').detail.includes('cls'), 'alias or ternary dropped')
		page('{ key: msThemeClass }', '// ' + named)
		check(calls, 'WARN')
		page('msThemeClass', "import { msThemeClass } from './other'")
		check(calls, 'WARN')
		page("[cls('page'), cls?.('v1'), obj.cls, obj?.cls, 'cls', { cls: ok }, /* cls */ 'v2']", alias)
		const ok = inspect()
		check(calls, 'PASS', ok)
		check('pages-theme-binding', 'PASS', ok)
		for (const expr of [
			'typeof msThemeClass === "function" ? msThemeClass() : ""',
			'msThemeClass && msThemeClass()',
			'msThemeClass != null ? msThemeClass() : ""',
			'msThemeClass == null ? "" : msThemeClass()',
			'msThemeClass !== undefined && msThemeClass()',
			'(msThemeClass) === undefined ? "" : msThemeClass()',
			'typeof (msThemeClass) && ((msThemeClass)) && msThemeClass()',
			'(msThemeClass)()',
			'/msThemeClass/.test(s) ? "x" : msThemeClass()',
			'msThemeClass ? ((msThemeClass))?.() : ""',
			'`x ${msThemeClass()}`',
			'`msThemeClass ${{ key: `y ${msThemeClass()}` }.key}`',
			String.raw`/a\/[/]msThemeClass/gi.test(s) ? "x" : msThemeClass()`,
		]) {
			page(expr, named)
			const report = inspect(0)
			check(calls, 'PASS', report)
			check('pages-theme-binding', 'PASS', report)
		}
		for (const expr of ['foo(msThemeClass)', 'foo((msThemeClass))()', 'foo(msThemeClass) && ok',
			'msThemeClass || "fallback"', 'msThemeClass = value',
			'`x ${msThemeClass}`', '`x ${{ key: `y ${msThemeClass}` }.key}`', 'n / msThemeClass / 2']) {
			page(expr, named)
			check(calls, 'ERROR')
		}
		page("[msThemeClass /* v1 */ (), 'msThemeClass', { msThemeClass: ok }, obj.msThemeClass, // msThemeClass\n 'v1']", named)
		check(calls, 'PASS')
		page('cls', "const s = \"import {msThemeClass as cls} from '@/uni_modules/ms-ui'\"")
		check(calls, 'PASS')
		const addon = base + 'ms-demo/'
		write(addon + 'index.ts', "export { v } from '../ms-ui/common/a'")
		write(addon + 'lib/b.uts', "import '@/uni_modules/ms-ui/common/b.uts'")
		write(addon + 'view.uvue', "<script setup>import { c } from '../ms-ui/common/c'</script>")
		write(addon + 'package.json', { id: 'ms-demo', uni_modules: { dependencies: ['ms-ui'] } })
		const broken = check(ext, 'ERROR')
		for (const file of ['index.ts', 'b.uts', 'view.uvue']) assert(broken.detail.includes(file), 'missing import origin ' + file)
		for (const file of ['a.ts', 'b.uts', 'c/index.ts']) write(base + 'ms-ui/common/' + file, '')
		write(addon + 'ignore.ts', "// import '../ms-ui/common/d'\nconst txt = \"import '../ms-ui/common/e'\"")
		check(ext, 'PASS')
		for (const spec of ["'../ms-ui/common/missing'", '"../ms-ui/common/missing"', '`../ms-ui/common/missing`']) {
			write(addon + 'lazy.ts', 'import(' + spec + ')')
			assert(check(ext, 'ERROR').detail.includes('lazy.ts'), 'literal dynamic import was missed')
		}
		write(addon + 'lazy.ts', 'import(`../ms-ui/common/missing`, { with: {} })')
		check(ext, 'ERROR')
		write(addon + 'lazy.ts', 'import("../ms-ui/common/" + name); import(`../ms-ui/common/${name}`)')
		check(ext, 'PASS')
		write(base + 'ms-ui/common/runtime-safe.ts', '')
		write(addon + 'lazy.ts', String.raw`import '..\\ms-ui\\common\\runtime-safe'`)
		assert(check(ext, 'ERROR').detail.includes('runtime-safe'), 'backslash path must fail even with a matching file')
		write(addon + 'lazy.ts', 'import(`../ms-ui/common/runtime-safe`)')
		check(ext, 'PASS')
		write(addon + 'package.json', { uni_modules: { dependencies: [] } })
		check(ext, 'WARN')
		// Leave just the extension in the root installation, with its core imports unresolved.
		fs.renameSync(path.join(root, base, 'ms-ui'), path.join(root, 'saved-core'))
		fs.renameSync(path.join(root, base), path.join(root, 'uni_modules'))
		const absent = inspect()
		check('ms-ui-present', 'ERROR', absent)
		assert(!absent.has(ext), 'missing core caused a cascading extension check')
	} finally { fs.rmSync(root, { recursive: true, force: true }) }
})

await test('[module-release-parity] published ancestors, independent versions, shallow history and strict SemVer', async () => {
	const { spawnSync } = await import('node:child_process')
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-parity-'))
	const script = path.join(REPO, 'scripts/check-module-release-parity.mjs')
	// Keep Git hooks' repository/index overrides out of the throwaway fixture.
	const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
	const git = (args, input) => {
		const run = spawnSync('git', args, { cwd: root, encoding: 'utf8', env, input })
		assert(run.status === 0, args[0] + ' fixture failed: ' + run.stderr)
	}
	const parity = (dir, status, ...args) => {
		const run = spawnSync(process.execPath, [script, ...args], { cwd: path.join(root, dir), encoding: 'utf8', env })
		const output = run.stdout + run.stderr
		assert(run.status === status && output.includes('MODULE_RELEASE_PARITY:'), 'parity ' + args.join(' ') + '\n' + output)
		return output
	}
	const metadata = (id, version) => ({
		['uni_modules/' + id + '/package.json']: JSON.stringify({ id, version }),
		['uni_modules/' + id + '/changelog.md']: '## [v' + version + ']',
	})
	const ui = 'uni_modules/ms-ui/', kits = 'uni_modules/ms-kits/'
	const write = (file, contents) => fs.writeFileSync(path.join(root, 'full', file), contents)
	try {
		git(['init', '--quiet', '--bare', 'source'])
		// Build both release preparations from the same published tree. No working index is needed.
		let history = ''
		function revision(mark, parent, branch, files, tag) {
			history += 'commit refs/heads/' + branch + '\nmark :' + mark +
				'\ncommitter test <v1@example.test> 1000000000 +0000\ndata 2\nv1\n'
			if (parent) history += 'from :' + parent + '\n'
			for (const [file, contents] of Object.entries(files)) {
				history += 'M 100644 inline ' + file + '\ndata ' + Buffer.byteLength(contents) + '\n' + contents + '\n'
			}
			history += '\n'
			if (tag) history += 'reset refs/tags/v' + tag + '\nfrom :' + mark + '\n\n'
		}
		revision(1, null, 'main', {
			...metadata('ms-ui', '1.1.3'), ...metadata('ms-kits', '1.1.3'),
			[kits + 'index.ts']: "export const MS_KITS_VERSION = '1.1.3'", [ui + 'index.ts']: 'v1',
		}, '1.1.3')
		revision(2, 1, 'main', metadata('ms-ui', '9.0.0-01'), '9.0.0-01')
		revision(3, 2, 'main', metadata('ms-ui', '1.1.5'))
		revision(4, 3, 'unbumped', { [ui + 'index.ts']: 'v2' })
		revision(5, 4, 'unbumped', { [ui + 'README.md']: 'v2' })
		revision(6, 3, 'main', metadata('ms-ui', '1.1.6'))
		revision(7, 6, 'main', { [ui + 'index.ts']: 'v2' })
		revision(8, 3, 'other', metadata('ms-ui', '1.1.9'), '1.1.9')
		revision(9, 8, 'other', metadata('ms-ui', '1.1.10-rc.2'), '1.1.10-rc.2')
		revision(10, 9, 'other', metadata('ms-ui', '1.1.10-rc.10'), '1.1.10-rc.10')
		git(['-C', 'source', 'fast-import', '--quiet'], history)
		// Both histories share the annotated core release and the lightweight kits release.
		git(['-C', 'source', '-c', 'user.name=test', '-c', 'user.email=v1@example.test', '-c', 'tag.gpgSign=false',
			'tag', '-a', 'v1.1.5', '-m', 'release', 'main~2'])
		git(['clone', '--quiet', '--branch', 'unbumped', 'source', 'full'])
		git(['-C', 'full', 'cat-file', '-e', 'refs/tags/v1.1.5^{tag}'])
		const failure = parity('full', 1, '--release', '--base', 'HEAD~1')
		assert(failure.includes('ERROR ms-ui@1.1.5 vs v1.1.5') && failure.includes('without a version bump'),
			'doc-only tip masked an unbumped runtime change')
		assert(parity('full', 0).includes('WARN ms-ui@1.1.5 vs v1.1.5'), 'dev lost the published baseline')
		git(['-C', 'full', 'switch', '--quiet', 'main'])
		for (const args of [[], ['--base', 'HEAD~1']]) {
			const prepared = parity('full', 0, '--release', ...args)
			assert(prepared.includes('ms-ui@1.1.6 vs v1.1.5 (1.1.5)') && prepared.includes('ms-kits@1.1.3 vs v1.1.3 (1.1.3)'),
				'wrong independent release baselines: ' + prepared)
		}
		git(['clone', '--quiet', '--no-local', '--depth', '1', '--branch', 'main', 'source', 'shallow'])
		assert(parity('shallow', 0).includes('unresolved baseline'), 'dev invented a fallback')
		assert(parity('shallow', 0, '--base', 'HEAD').includes('vs --base HEAD'), 'explicit fallback missing')
		assert(parity('shallow', 1, '--release', '--base', 'HEAD').includes('shallow'), 'shallow history was trusted')

		for (const version of ['01.0.0', '1.0.0-01', '1.0.1-abc_', '1.0.1-a..b']) {
			for (const [file, contents] of Object.entries(metadata('ms-ui', version))) write(file, contents)
			write(kits + 'changelog.md', '## ' + version + '\n## 1.1.3')
			write(kits + 'index.ts', "export const MS_KITS_VERSION = '" + version + "'")
			const invalid = parity('full', 1)
			for (const error of ['ms-ui invalid package.json', 'ms-kits changelog.md', 'ms-kits MS_KITS_VERSION']) {
				assert(invalid.includes('ERROR ' + error), version + ' missed ' + error)
			}
		}
		git(['clone', '--quiet', '--branch', 'other', 'source', 'ordered'])
		fs.writeFileSync(path.join(root, 'ordered', ui, 'index.ts'), 'v3')
		for (const [file, contents] of Object.entries(metadata('ms-ui', '1.1.10-rc.10+build.01'))) {
			fs.writeFileSync(path.join(root, 'ordered', file), contents)
		}
		assert(parity('ordered', 1, '--release').includes('vs v1.1.10-rc.10 (1.1.10-rc.10)'),
			'numeric ordering or build-only bump is wrong')
	} finally { fs.rmSync(root, { recursive: true, force: true }) }
})

// 18. ms-ui-doctor self-check passes with 0 ERROR / 0 WARN and TS types are wired
await test('[doctor-and-ts-wiring] ms-ui-doctor passes cleanly on repo and TS global component types are wired', async () => {
	const { execFileSync, spawnSync } = await import('node:child_process')
	const out = execFileSync(process.execPath, [path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'), REPO, '--json'], {
		encoding: 'utf8',
	})
	const report = JSON.parse(out)
	const bad = (report.results || []).filter((r) => r.level === 'ERROR' || r.level === 'WARN')
	assert(bad.length === 0, `ms-ui-doctor reported issues on repo: ${JSON.stringify(bad)}`)
	for (const id of ['manifest-app-default-theme', 'vapor-render-target', 'ms-theme-class-call', 'extension-core-imports']) {
		assert(report.results.some(r => r.id === id && r.level === 'PASS'), 'missing doctor PASS for ' + id)
	}
	assert(report.results.some(r => r.id === 'hx-version' && r.level === 'INFO'), 'unspecified HX level')
	for (const [ver, expected] of [['5.9', 'ERROR'], ['5.37.9', 'ERROR'], ['5.38.1', 'PASS'], ['5.100', 'PASS']]) {
		const cli = spawnSync(process.execPath, [path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'),
			REPO, '--json', '--hx-version', ver], { encoding: 'utf8' })
		const check = JSON.parse(cli.stdout).results.find(r => r.id === 'hx-version')
		assert(check.level === expected && cli.status === Number(expected === 'ERROR'), 'HX check ' + ver)
		if (ver.startsWith('5.38')) assert(check.detail.includes('5.39'), 'upgrade tip missing')
	}
	assert(report.results.find((r) => r.id === 'pages-mp-using-components')?.detail.includes('6/6'),
		'full demo app must exercise all six MP mappings')
	const idx = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/index.ts'), 'utf8')
	assert(idx.includes('/// <reference path="./types/components.d.ts" />'), 'ms-ui/index.ts must reference ./types/components.d.ts')
	for (const pkg of ['ms-chart', 'ms-kits']) {
		const pj = JSON.parse(fs.readFileSync(path.resolve(REPO, 'uni_modules', pkg, 'package.json'), 'utf8'))
		assert(pj.types === './index.ts', `${pkg}/package.json must declare "types": "./index.ts"`)
	}
	const snippetsOut = execFileSync(
		process.execPath,
		[path.resolve(REPO, 'uni_modules/ms-ui/scripts/ms-ui-doctor.mjs'), REPO, '--print-snippets'],
		{ encoding: 'utf8' },
	)
	for (const token of ['ms-feedback-dialog', 'ms-tabs-nav', 'theme.json', '<ms-page', '"app": { "defaultAppTheme": "auto" }',
		'"vapor-render-target": "bytecode"', 'attachMsErrorHandler(app)', 'setupMsUI({ diagnostics })', 'index.ts',
		'**/*.ts', '**/*.d.ts', '**/*.uvue', 'uni_modules/ms-ui/types/components.d.ts']) {
		assert(snippetsOut.includes(token), `ms-ui-doctor --print-snippets missing ${token}`)
	}
})

// 19. Dark-mode brand primary-text & danger-text WCAG AA contrast (>= 4.5:1 across all 4 presets)
await test('[dark-brand-primary-text] msBrandVars emits --ms-color-primary-text with >=4.5:1 contrast on dark surfaces & danger-text >=4.5:1 on danger-bg', async () => {
	const env = await loadModulesForPlatform(['WEB'], [
		'uni_modules/ms-ui/common/color.ts',
		'uni_modules/ms-ui/common/brand.ts',
	])
	const hexToLum = (hex) => {
		const m = String(hex || '').trim().toLowerCase().match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/)
		assert(m != null, `invalid hex: ${hex}`)
		const lin = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)].map((c) => {
			const v = c / 255
			return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
		})
		return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
	}
	const ratio = (a, b) => {
		const la = hexToLum(a)
		const lb = hexToLum(b)
		return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
	}
	try {
		const mod = await env.importMod('brand.ts')
		const lightOut = mod.msBrandVars({ primary: '#006ee6' }, false)
		assert(lightOut['--ms-color-primary-text'] === '#006ee6', `light primary-text expected #006ee6, got ${lightOut['--ms-color-primary-text']}`)
		const darkPresets = [
			['default', '#0a74e6'],
			['obsidian', '#e4e4e7'],
			['wechat', '#04823f'],
			['indigo', '#5b5bd6'],
		]
		for (const [name, hex] of darkPresets) {
			const out = mod.msBrandVars({ primary: hex }, true)
			const pt = out['--ms-color-primary-text']
			const bg = out['--ms-color-primary-bg']
			assert(typeof pt === 'string' && pt.startsWith('#'), `${name} missing --ms-color-primary-text`)
			const crCard = ratio(pt, '#1c1c1e')
			const crElev = ratio(pt, '#252528')
			const crTint = ratio(pt, bg)
			assert(crCard >= 4.5, `${name} dark primary-text ${pt} on #1c1c1e contrast ${crCard.toFixed(2)} < 4.5`)
			assert(crElev >= 4.5, `${name} dark primary-text ${pt} on #252528 contrast ${crElev.toFixed(2)} < 4.5`)
			assert(crTint >= 4.5, `${name} dark primary-text ${pt} on ${bg} contrast ${crTint.toFixed(2)} < 4.5`)
		}
		const tvSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/styles/theme-vars.scss'), 'utf8')
		const darkBlock = tvSrc.slice(tvSrc.indexOf('@mixin ms-theme-vars-dark'))
		const dt = darkBlock.match(/--ms-color-danger-text:\s*(#[0-9a-fA-F]{6})/)?.[1]
		const dbg = darkBlock.match(/--ms-color-danger-bg:\s*(#[0-9a-fA-F]{6})/)?.[1]
		assert(dt && dbg, 'dark danger-text / danger-bg missing in theme-vars.scss')
		assert(ratio(dt, dbg) >= 4.5, `dark danger-text ${dt} on danger-bg ${dbg} contrast ${ratio(dt, dbg).toFixed(2)} < 4.5`)
	} finally {
		env.cleanup()
	}
})

// 20. ms-page v2 invariants: back-stack priority in handleBackPress, perf.scss import, keyboardAvoid without footer
await test('[ms-page-invariants] ms-page checks handleMsBackPress first, imports perf.scss, and supports keyboardAvoid without footer', async () => {
	const pageSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-page/ms-page.uvue'), 'utf8')
	assert(pageSrc.includes("@import '../../styles/perf.scss';"), 'ms-page must import perf.scss for shadow-DOM autoTheme')
	const hbStart = pageSrc.indexOf('function handleBackPress(')
	const hbSlice = pageSrc.slice(hbStart, hbStart + 700)
	const bsIdx = hbSlice.indexOf('handleMsBackPress()')
	const bbIdx = hbSlice.indexOf('props.beforeBack')
	assert(bsIdx > 0 && bbIdx > 0 && bsIdx < bbIdx, 'ms-page handleBackPress must invoke handleMsBackPress() before props.beforeBack')
	assert(pageSrc.includes('contentBottomSpacerStyle') || pageSrc.includes('kb.height.value'), 'ms-page must compute keyboardAvoid inset even without #footer')
	assert(/!hasFooter[\s\S]{0,200}kb\.height\.value|kb\.height\.value[\s\S]{0,200}!hasFooter|bodyKeyboardStyle/.test(pageSrc), 'ms-page must apply keyboardAvoid when !hasFooter')
})

// 21. Edge-back gesture guard, IME Escape guard, and unified Web LIFO Esc stack
await test('[gesture-ime-and-web-esc-lifo] edge-back guard, IME Esc guard, and shared LIFO pushMsWebEsc stack across overlays', async () => {
	const swipeSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-swipe-cell/ms-swipe-cell.uvue'), 'utf8')
	const tsStart = swipeSrc.indexOf('function onTouchStart(')
	const tsSlice = swipeSrc.slice(tsStart, tsStart + 500)
	assert(/offset\.value\s*==\s*0[\s\S]{0,120}clientX\s*<=\s*24|clientX\s*<=\s*24[\s\S]{0,120}offset\.value\s*==\s*0/.test(tsSlice), 'ms-swipe-cell onTouchStart must ignore left-edge swipe (clientX <= 24) when closed')

	const searchSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-search/ms-search.uvue'), 'utf8')
	const kdStart = searchSrc.indexOf('function onInputKeydown(')
	const kdSlice = searchSrc.slice(kdStart, kdStart + 400)
	assert(kdSlice.includes('isComposing') && kdSlice.includes('229'), 'ms-search onInputKeydown must guard Escape against IME composition (isComposing / keyCode 229)')

	const escMigrated = [
		'uni_modules/ms-ui/components/ms-overlay/ms-overlay.uvue',
		'uni_modules/ms-ui/components/ms-floating-panel/ms-floating-panel.uvue',
		'uni_modules/ms-ui/components/ms-dropdown/ms-dropdown.uvue',
		'uni_modules/ms-ui/components/ms-image-viewer/ms-image-viewer.uvue',
		'uni_modules/ms-ui/components/ms-keyboard/ms-keyboard.uvue',
		'uni_modules/ms-ui/components/ms-modal-page/ms-modal-page.uvue',
		'uni_modules/ms-kits/components/ms-permission-banner/ms-permission-banner.uvue',
	]
	for (const rel of escMigrated) {
		const src = fs.readFileSync(path.resolve(REPO, rel), 'utf8')
		assert(src.includes('pushMsWebEsc') && src.includes('removeMsWebEsc'), `${rel} must use pushMsWebEsc / removeMsWebEsc`)
	}

	// Runtime LIFO verification for pushMsWebEsc
	const env = await loadModulesForPlatform(['WEB'], BACK_FILES)
	const prevWin = globalThis.window
	const listeners = new Set()
	globalThis.window = {
		addEventListener(ev, fn) { if (ev === 'keydown') listeners.add(fn) },
		removeEventListener(ev, fn) { if (ev === 'keydown') listeners.delete(fn) },
		location: { hash: '#/pages/test/lifo', pathname: '/' },
	}
	try {
		const bs = await env.importMod('back-stack.ts')
		const closed = []
		bs.pushMsWebEsc('other-page-panel', () => { closed.push('other'); bs.removeMsWebEsc('other-page-panel') }, 'other-page')
		bs.pushMsWebEsc('outer-panel', () => { closed.push('outer'); bs.removeMsWebEsc('outer-panel') })
		bs.pushMsWebEsc('inner-modal', () => { closed.push('inner'); bs.removeMsWebEsc('inner-modal') })
		const dispatchEsc = (extra = {}) => {
			let prevented = false
			const evt = { key: 'Escape', isComposing: false, defaultPrevented: false, preventDefault() { prevented = true; this.defaultPrevented = true }, ...extra }
			for (const fn of [...listeners]) fn(evt)
			return prevented
		}
		// IME composing Escape must be ignored
		dispatchEsc({ isComposing: true })
		assert(closed.length === 0, `IME composing Escape must close nothing, closed: ${closed}`)
		// First Escape closes only inner-modal (LIFO)
		assert(dispatchEsc() === true, 'first Escape should be consumed')
		assert(closed.length === 1 && closed[0] === 'inner', `first Escape must close only inner, got ${closed}`)
		// Second Escape closes outer-panel (and NOT other-page-panel)
		assert(dispatchEsc() === true, 'second Escape should be consumed')
		assert(closed.length === 2 && closed[1] === 'outer', `second Escape must close outer, got ${closed}`)
		// Third Escape must NOT touch background page entry
		assert(dispatchEsc() === false, 'background page entry must not be closed')
		bs.removeMsWebEsc('other-page-panel')
		assert(listeners.size === 0, 'window keydown listener must clean up when stack empties')
	} finally {
		globalThis.window = prevWin
		env.cleanup()
	}
})

// 22. Systemic UI polish guards (permission-banner singleton, notice-bar motion, button ghost icon, segmented ResizeObserver, feedback-dialog z-index + flush, popup mask-only fade, picker indicator, divider hairlines)
await test('[ui-polish-guards] permission-banner coordination, notice-bar ambient motion, ghost iconTone, segmented $el, feedback-dialog Web z-index & flush, popup mask fade, picker Web indicator, hairline parity', async () => {
	const pbSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-kits/components/ms-permission-banner/ms-permission-banner.uvue'), 'utf8')
	assert(pbSrc.includes('activeBannerDismiss') || pbSrc.includes('registerActiveBanner'), 'ms-permission-banner must coordinate cross-instance dismissal')

	const nbSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-notice-bar/ms-notice-bar.uvue'), 'utf8')
	assert(nbSrc.includes('allowAmbientMotion'), 'ms-notice-bar marquee must respect msConfig.allowAmbientMotion')
	assert(nbSrc.includes('motionDuration('), 'ms-notice-bar close fade must use msConfig.motionDuration()')

	const btnSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-button/ms-button.uvue'), 'utf8')
	assert(btnSrc.includes("'ghost-' + t"), 'ms-button ghost iconTone must use ghost-* tones')
	const iconSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-icon/ms-icon.uvue'), 'utf8')
	assert(iconSrc.includes('.ms-icon--tone-ghost-primary'), 'ms-icon must define .ms-icon--tone-ghost-primary')

	const segSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-segmented/ms-segmented.uvue'), 'utf8')
	assert(/\$el[\s\S]{0,120}instanceof Element/.test(segSrc), 'ms-segmented must unwrap .$el before ResizeObserver instanceof Element')

	const fdSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog.uvue'), 'utf8')
	assert(fdSrc.includes("zIndex = '9999'"), 'ms-feedback-dialog must elevate Web uni-page host zIndex to 9999 above ms-popup')
	assert(fdSrc.includes('ms-fd__flush-footer') && fdSrc.includes('scaleY(0.5)'), 'ms-feedback-dialog command modal must use v1.1.0 flush 0.5px hairline footer')

	const popSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-popup/ms-popup.uvue'), 'utf8')
	assert(popSrc.includes('maskRef') && popSrc.includes('maskOpacity'), 'ms-popup must animate opacity on maskRef separately from solid sliding content panels')

	const pvsSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-picker/picker-view-style.ts'), 'utf8')
	const indSlice = pvsSrc.slice(pvsSrc.indexOf('export function pickerIndicatorStyle'))
	assert(indSlice.includes('#ifndef APP'), 'pickerIndicatorStyle must style Web & MP selection indicator borders/fill')

	const divSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-divider/ms-divider.uvue'), 'utf8')
	assert(!divSrc.includes('border-left-width: 0.5px'), 'ms-divider must not use raw 0.5px border-left-width (use 1px + scaleX(0.5))')

	const ciSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue'), 'utf8')
	const ciLine = ciSrc.slice(ciSrc.indexOf('.ms-china-input__prefix-line'), ciSrc.indexOf('.ms-china-input__native'))
	assert(ciLine.includes('transform-origin'), 'ms-china-input__prefix-line hairline must declare transform-origin')
})

// 23. Residual P1 guards: ms-popup footer flex-shrink protection (A-S11b) & ms-sign-board dark-surface ink contrast adaptation (D-C07b)
await test('[popup-footer-and-sign-board-dark-ink] ms-popup protects #footer from max-height clipping & ms-sign-board adapts dark ink on auto dark paper', async () => {
	const popSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-popup/ms-popup.uvue'), 'utf8')
	const footerRule = popSrc.slice(popSrc.indexOf('.ms-popup__footer {'), popSrc.indexOf('.ms-popup__footer--scroll'))
	assert(footerRule.includes('flex-shrink: 0'), 'ms-popup__footer must declare flex-shrink: 0 so tall body content never clips footer')
	const bodyScrollRule = popSrc.slice(popSrc.indexOf('.ms-popup__body-scroll {'), popSrc.indexOf('.ms-popup__body {'))
	assert(bodyScrollRule.includes('min-height: 0'), 'ms-popup__body-scroll must declare min-height: 0')
	assert(popSrc.includes('ms-popup__body--direct'), 'ms-popup direct body slot must constrain flex shrink with min-height: 0')

	const dpSrc = fs.readFileSync(path.resolve(REPO, 'pages/scene/drawer-panel.uvue'), 'utf8')
	const pcM = dpSrc.match(/const\s+PANEL_CONTENT\s*=\s*(\d+)/)
	const prM = dpSrc.match(/const\s+PANEL_ROOM\s*=\s*(\d+)/)
	assert(pcM && Number(pcM[1]) <= 360, `drawer-panel PANEL_CONTENT (${pcM?.[1]}) must be <= 360 to fit inside ms-popup max-height`)
	assert(prM && Number(prM[1]) <= 390, `drawer-panel PANEL_ROOM (${prM?.[1]}) must be <= 390 to fit inside ms-popup max-height`)

	const sbSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-sign-board/ms-sign-board.uvue'), 'utf8')
	assert(sbSrc.includes('function adaptInkForSurface(') && sbSrc.includes('parseMsHexRgb'), 'ms-sign-board must adapt low-contrast explicit dark ink on auto dark paper')
	const sbDemoSrc = fs.readFileSync(path.resolve(REPO, 'pages/demo/form/sign-board.uvue'), 'utf8')
	assert(/const\s+strokeColor\s*=\s*ref\(['"]['"]\)/.test(sbDemoSrc), 'sign-board demo must default strokeColor to empty string for auto theme ink')
})

// 24. AN-04: msToast stale/disconnected session recovery & watchdog auto-dismiss
await test('[feedback-toast-stale-recovery] msToast recovers from wedged/disconnected sessions & watchdog clears stuck toasts', async () => {
	let openCalls = 0
	let closeCalls = 0
	let lastOpenedId = ''
	globalThis.uni = {
		openDialogPage(opts) {
			openCalls++
			const m = String(opts.url || '').match(/id=([^&]+)/)
			lastOpenedId = m ? m[1] : ''
			return { _id: lastOpenedId }
		},
		closeDialogPage() {
			closeCalls++
		},
		showToast() {},
		hideToast() {},
		showLoading() {},
		hideLoading() {},
	}
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		// Case A: dialog opened, never mounted updateToast, and aged past mount grace -> next msToast must recover
		fb.msToast({ message: 'first', duration: 2000 })
		assert(openCalls === 1, `expected 1 openDialogPage call, got ${openCalls}`)
		const firstId = lastOpenedId
		const s1 = fb.getMsFeedbackDialogSession(firstId)
		assert(s1 != null, 'first toast session must exist')
		s1.createdAt = Date.now() - 1000
		fb.msToast({ message: 'second', duration: 2000 })
		assert(openCalls === 2, `stale unmounted toast wedged silently instead of reopening (openCalls=${openCalls})`)
		assert(closeCalls >= 1, `stale session must be closed before reopening (closeCalls=${closeCalls})`)

		// Case B: mounted toast becomes disconnected (e.g. switchTab detached DOM without onUnload) -> next msToast must recover
		const secondId = lastOpenedId
		const s2 = fb.getMsFeedbackDialogSession(secondId)
		assert(s2 != null, 'second toast session must exist')
		s2.updateToast = () => {}
		s2.isMountedAlive = () => false
		fb.msToast({ message: 'third', duration: 2000 })
		assert(openCalls === 3, `disconnected toast wedged silently instead of reopening (openCalls=${openCalls})`)

		// Case C: watchdog auto-closes stuck toast after duration + grace if dialog page never closes itself
		fb.msHideToast()
		const closesBeforeWatchdog = closeCalls
		fb.msToast({ message: 'watchdog-test', duration: 40 })
		const wdId = lastOpenedId
		await new Promise((r) => setTimeout(r, 820))
		assert(fb.getMsFeedbackDialogSession(wdId) == null, 'watchdog must clear wedged toast session after duration + grace')
		assert(closeCalls > closesBeforeWatchdog, 'watchdog must invoke closeDialogPage on wedged toast')
		fb.msHideToast()
	} finally {
		env.cleanup()
	}

	const fdSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog.uvue'), 'utf8')
	assert(fdSrc.includes('isMountedAlive') && fdSrc.includes('isConnected'), 'ms-feedback-dialog must wire session.isMountedAlive with Web DOM isConnected check')
})

// 25. AN-01: Web hardware Back (popstate) guard LIFO for ms-feedback-dialog
await test('[web-back-guard-lifo] pushMsWebBackGuard intercepts popstate to dismiss modal without popping underlying page & cleans up cleanly', async () => {
	const env = await loadModulesForPlatform(['WEB'], BACK_FILES)
	const popListeners = new Map()
	const historyStack = [{ state: { current: '/pages/settings/index', position: 3 }, url: '#/pages/settings/index' }]
	let historyIdx = 0
	const dispatchPop = () => {
		let immediateStopped = false
		const evt = {
			state: historyStack[historyIdx].state,
			stopImmediatePropagation() {
				immediateStopped = true
			},
		}
		// Run capture listeners first
		for (const [fn, capture] of [...popListeners.entries()]) {
			if (capture) fn(evt)
		}
		return immediateStopped
	}
	globalThis.window = {
		location: { href: 'http://127.0.0.1/#/pages/settings/index', hash: '#/pages/settings/index', pathname: '/' },
		history: {
			get state() {
				return historyStack[historyIdx].state
			},
			pushState(state, _title, url) {
				historyStack.splice(historyIdx + 1)
				historyStack.push({ state, url })
				historyIdx = historyStack.length - 1
			},
			back() {
				if (historyIdx > 0) {
					historyIdx--
					dispatchPop()
				}
			},
		},
		addEventListener(ev, fn, opts) {
			if (ev === 'popstate') popListeners.set(fn, opts === true || (opts && opts.capture === true))
		},
		removeEventListener(ev, fn) {
			if (ev === 'popstate') popListeners.delete(fn)
		},
	}
	try {
		const bs = await env.importMod('back-stack.ts')
		assert(typeof bs.pushMsWebBackGuard === 'function' && typeof bs.releaseMsWebBackGuard === 'function', 'back-stack.ts must export pushMsWebBackGuard & releaseMsWebBackGuard')

		// 1. Hardware back dismisses open modal without popping underlying route
		let dismissed = 0
		bs.pushMsWebBackGuard('modal-1', () => {
			dismissed++
			return true
		})
		assert(historyIdx === 1, `expected guard state pushed (idx=1), got ${historyIdx}`)
		assert(historyStack[1].state.current === '/pages/settings/index', 'pushMsWebBackGuard must preserve existing router history.state fields')
		// Simulate Android Chrome hardware Back
		historyIdx--
		const stopped = dispatchPop()
		assert(dismissed === 1, `hardware back must invoke modal onBack once, got ${dismissed}`)
		assert(stopped === true, 'capture-phase popstate handler must call stopImmediatePropagation to shield Vue Router')
		assert(historyIdx === 0 && historyStack[historyIdx].state.current === '/pages/settings/index', 'underlying page history entry must remain intact')
		// Idempotent release after hardware back must NOT call history.back() a second time
		bs.releaseMsWebBackGuard('modal-1')
		assert(historyIdx === 0, 'release after popstate dismissal must not double-pop history')

		// 2. Non-dismissible modal veto (returns false) re-pushes guard state
		bs.pushMsWebBackGuard('mandatory-1', () => false)
		assert(historyIdx === 1, 'mandatory modal should push guard')
		historyIdx--
		dispatchPop()
		assert(historyIdx === 1, 'vetoed popstate must re-push guard so back cannot bypass mandatory modal')
		// Normal programmatic close pops only the guard entry and swallows synthetic popstate
		bs.releaseMsWebBackGuard('mandatory-1')
		assert(historyIdx === 0, `normal release should restore historyIdx=0, got ${historyIdx}`)
		assert(popListeners.size === 0, `popstate listener must unbind once guard stack & suppression settle, got ${popListeners.size}`)

		// 3. If app already navigated to another route, release must NOT call history.back()
		bs.pushMsWebBackGuard('modal-nav', () => true)
		historyStack.push({ state: { current: '/pages/next/index', position: 4 }, url: '#/pages/next/index' })
		historyIdx = historyStack.length - 1
		bs.releaseMsWebBackGuard('modal-nav')
		assert(historyStack[historyIdx].state.current === '/pages/next/index', 'release must not pop a newly navigated route')
	} finally {
		env.cleanup()
	}

	const fdSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog.uvue'), 'utf8')
	assert(fdSrc.includes('pushMsWebBackGuard') && fdSrc.includes('releaseMsWebBackGuard'), 'ms-feedback-dialog must wire pushMsWebBackGuard / releaseMsWebBackGuard')
})

// 26. AN-02 & I-01: Emerald #059669 dark on-primary/primary-text contrast + Web visualViewport keyboard & >=16px Web inputs
await test('[brand-emerald-on-primary-and-web-keyboard] emerald #059669 emits white on-primary & AA primary-text, keyboard.ts reads visualViewport, Web inputs >= 16px', async () => {
	const hexToLum = (hex) => {
		const m = String(hex || '').trim().toLowerCase().match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/)
		assert(m != null, `invalid hex: ${hex}`)
		const lin = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)].map((c) => {
			const v = c / 255
			return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
		})
		return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
	}
	const ratio = (a, b) => {
		const la = hexToLum(a)
		const lb = hexToLum(b)
		return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
	}
	const brandEnv = await loadModulesForPlatform(['WEB'], [
		'uni_modules/ms-ui/common/color.ts',
		'uni_modules/ms-ui/common/brand.ts',
	])
	try {
		const mod = await brandEnv.importMod('brand.ts')
		const emeraldDark = mod.msBrandVars({ primary: '#059669' }, true)
		assert(emeraldDark['--ms-color-on-primary'] === '#ffffff', `emerald #059669 on-primary must be #ffffff, got ${emeraldDark['--ms-color-on-primary']}`)
		const ept = emeraldDark['--ms-color-primary-text']
		const ebg = emeraldDark['--ms-color-primary-bg']
		assert(ratio(ept, '#1c1c1e') >= 4.5 && ratio(ept, '#252528') >= 4.5 && ratio(ept, ebg) >= 4.5, `emerald dark primary-text ${ept} failed AA contrast`)
		// Bright colors must still flip to black
		assert(mod.msBrandVars({ primary: '#e4e4e7' }, true)['--ms-color-on-primary'] === '#000000', 'obsidian #e4e4e7 must keep #000000 on-primary')
		assert(mod.msBrandVars({ primary: '#ffcc00' }, false)['--ms-color-on-primary'] === '#000000', 'bright yellow #ffcc00 must keep #000000 on-primary')
	} finally {
		brandEnv.cleanup()
	}

	// I-01 + V2-AN-02: Web visualViewport keyboard height detection (iOS Safari reports delta; Android Chrome lockstep resize reports 0)
	const vvListeners = new Set()
	const winResizeListeners = new Set()
	const mockVV = {
		height: 812,
		width: 390,
		offsetTop: 0,
		addEventListener(ev, fn) {
			if (ev === 'resize') vvListeners.add(fn)
		},
		removeEventListener(ev, fn) {
			if (ev === 'resize') vvListeners.delete(fn)
		},
	}
	const mockWin = {
		innerHeight: 812,
		visualViewport: mockVV,
		addEventListener(ev, fn) {
			if (ev === 'resize') winResizeListeners.add(fn)
		},
		removeEventListener(ev, fn) {
			if (ev === 'resize') winResizeListeners.delete(fn)
		},
	}
	globalThis.window = mockWin
	const kbEnv = await loadModulesForPlatform(['WEB'], ['uni_modules/ms-ui/common/keyboard.ts'])
	try {
		const kbMod = await kbEnv.importMod('keyboard.ts')
		const kb = kbMod.useKeyboard()
		assert(vvListeners.size === 1, `keyboard.ts must bind visualViewport resize listener on WEB, got ${vvListeners.size}`)
		assert(winResizeListeners.size === 1, `keyboard.ts must bind window resize listener on WEB to converge Android Chrome resizes, got ${winResizeListeners.size}`)
		assert(kb.height.value === 0 && kb.visible.value === false, 'initial keyboard height must be 0')
		// Address bar shrink (62px < 100px) must be ignored
		mockVV.height = 750
		for (const fn of vvListeners) fn()
		assert(kb.height.value === 0 && kb.visible.value === false, `minor address-bar delta (62px) must not report keyboard, got ${kb.height.value}`)
		// Android Chrome: window.innerHeight shrinks in lockstep with visualViewport.height -> MUST report 0 (no double-clamp!)
		mockWin.innerHeight = 512
		mockVV.height = 512
		for (const fn of vvListeners) fn()
		for (const fn of winResizeListeners) fn()
		assert(kb.height.value === 0 && kb.visible.value === false, `Android Chrome lockstep resize must report 0 (no double-clamp), got ${kb.height.value}`)
		// Android Chrome: vv.resize fires one tick before window.resize -> must immediately reset back to 0 when window.resize arrives
		mockWin.innerHeight = 812
		mockVV.height = 812
		for (const fn of vvListeners) fn()
		for (const fn of winResizeListeners) fn()
		mockVV.height = 512
		for (const fn of vvListeners) fn()
		mockWin.innerHeight = 512
		for (const fn of winResizeListeners) fn()
		assert(kb.height.value === 0 && kb.visible.value === false, `Android Chrome delayed window.resize must converge keyboard height to 0, got ${kb.height.value}`)
		// iOS Safari: non-resizing layout viewport (innerHeight stays 812) while visualViewport shrinks to 512 even with offsetTop pan
		mockWin.innerHeight = 812
		mockVV.height = 512
		mockVV.offsetTop = 220
		for (const fn of vvListeners) fn()
		assert(kb.height.value === 300 && kb.visible.value === true, `iOS Safari non-resizing viewport must report keyboard height 300, got ${kb.height.value}`)
		// Keyboard close while input stays focused -> immediate reset to 0
		mockVV.height = 812
		mockVV.offsetTop = 0
		for (const fn of vvListeners) fn()
		assert(kb.height.value === 0 && kb.visible.value === false, `expected keyboard reset to 0 on vv.resize close, got ${kb.height.value}`)
	} finally {
		kbEnv.cleanup()
	}

	for (const rel of [
		'uni_modules/ms-ui/components/ms-input/ms-input.uvue',
		'uni_modules/ms-ui/components/ms-textarea/ms-textarea.uvue',
		'uni_modules/ms-ui/components/ms-search/ms-search.uvue',
	]) {
		const src = fs.readFileSync(path.resolve(REPO, rel), 'utf8')
		const ctrlIdx = src.indexOf('__control {')
		assert(ctrlIdx > 0, `${rel} missing __control rule`)
		const ctrlSlice = src.slice(ctrlIdx, ctrlIdx + 550)
		assert(ctrlSlice.includes('#ifdef WEB') && ctrlSlice.includes('--ms-font-lg'), `${rel} __control must enforce >=16px (--ms-font-lg) on WEB to prevent iOS Safari focus auto-zoom`)
	}
})

// 27. B-W05/B-W06/I-17, H-03, I-06, I-16, AN-09 structural & runtime guards
await test('[cell-page-segmented-modal-a11y-guards] cell word-wrap & note overflow, page Harmony scrollToTop, segmented label no color transition, opaque modal enter, decorative SVG a11y', async () => {
	// B-W05 / B-W06 / I-17: ms-cell
	const cellSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-cell/ms-cell.uvue'), 'utf8')
	assert(!cellSrc.includes('word-break: break-all'), 'ms-cell must not use word-break: break-all (chops English words mid-word)')
	assert(cellSrc.includes('overflow-wrap: break-word'), 'ms-cell__title must use overflow-wrap: break-word for safe wrapping')
	const noteWrapRule = cellSrc.slice(cellSrc.indexOf('.ms-cell__note-wrap {'), cellSrc.indexOf('.ms-cell__note {'))
	assert(noteWrapRule.includes('overflow: hidden'), 'ms-cell__note-wrap must declare overflow: hidden to prevent leftward flex overflow')

	// H-03: ms-page scrollToTop HarmonyOS ArkUI frame deferral
	const pageSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-page/ms-page.uvue'), 'utf8')
	const stStart = pageSrc.indexOf('function scrollToTop(')
	const stSlice = pageSrc.slice(stStart, stStart + 800)
	assert(stSlice.includes('lastScrollY') && stSlice.includes('setTimeout'), 'ms-page scrollToTop must track lastScrollY and defer zeroing across a frame via setTimeout on APP')

	// I-16: ms-segmented & ms-tabs labels must not transition color (prevents blank-white active pill flash on theme flip)
	const segSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-segmented/ms-segmented.uvue'), 'utf8')
	const segLabelRule = segSrc.slice(segSrc.indexOf('.ms-segmented__label {'), segSrc.indexOf('.ms-segmented__label--static'))
	assert(!/transition-property:[^;]*\bcolor\b/.test(segLabelRule), 'ms-segmented__label must not transition color (causes blank-white flash on dark->light flip)')

	// I-06: center modal cards stay opaque on enter AND never semi-transparently fade on exit (zero list bleed-through)
	const fdSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog.uvue'), 'utf8')
	const fdModalRule = fdSrc.slice(fdSrc.indexOf('.ms-fd__modal {'), fdSrc.indexOf('.ms-fd__modal-body'))
	assert(!/opacity:\s*0\s*;/.test(fdModalRule), 'ms-fd__modal must not fade from opacity: 0 on enter (causes bleed-through)')
	const fdClosingRule = fdSrc.slice(fdSrc.indexOf('.ms-fd__modal--closing {'), fdSrc.indexOf('.ms-fd__title {'))
	assert(!/transition-property:[^;]*\bopacity\b/.test(fdClosingRule) && /transition-duration:\s*0ms/.test(fdClosingRule), 'ms-fd__modal--closing must hide instantaneously (0ms, no opacity transition) to prevent exit bleed-through')
	const popSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-popup/ms-popup.uvue'), 'utf8')
	const popCenterRule = popSrc.slice(popSrc.indexOf('.ms-popup--center {'), popSrc.indexOf('.ms-popup--kept-hidden'))
	assert(!/opacity:\s*0/.test(popCenterRule), 'ms-popup--center root must not fade opacity (animate maskRef separately so modal card stays opaque on enter)')
	const popClosingRule = popSrc.slice(popSrc.indexOf('.ms-popup__content--center-closing {'), popSrc.indexOf('.ms-popup__content--round-bottom {'))
	assert(!/transition-property:[^;]*\bopacity\b/.test(popClosingRule) && /transition-duration:\s*0ms/.test(popClosingRule), 'ms-popup__content--center-closing must hide instantaneously (0ms, no opacity transition) to prevent exit bleed-through')

	// AN-09: a11y.ts preserves alt="" & decorative SVG illustrations hide inner <img> from TalkBack / uiautomator
	const a11yEnv = await loadModulesForPlatform(['WEB'], ['uni_modules/ms-ui/common/a11y.ts'])
	try {
		const a11y = await a11yEnv.importMod('a11y.ts')
		const attrs = new Map([['alt', 'old']])
		const fakeImg = {
			setAttribute(k, v) { attrs.set(k, v) },
			removeAttribute(k) { attrs.delete(k) },
		}
		a11y.syncMsA11y(fakeImg, { alt: '', 'aria-hidden': 'true', role: 'presentation' })
		assert(attrs.has('alt') && attrs.get('alt') === '', `a11y.ts must preserve explicit alt="", got has=${attrs.has('alt')} val=${attrs.get('alt')}`)
		assert(attrs.get('aria-hidden') === 'true', 'a11y.ts must set aria-hidden="true"')
	} finally {
		a11yEnv.cleanup()
	}

	for (const rel of [
		'uni_modules/ms-ui/components/ms-empty/illustration-art.uvue',
		'uni_modules/ms-svg/components/ms-svg/ms-svg.uvue',
	]) {
		const src = fs.readFileSync(path.resolve(REPO, rel), 'utf8')
		assert(src.includes('syncMsWebA11ySel') && src.includes("alt: ''") && src.includes("'aria-hidden': 'true'"), `${rel} must hide decorative SVG <img> from a11y tree via syncMsWebA11ySel`)
		const tpl = src.slice(src.indexOf('<template>'), src.indexOf('</template>'))
		assert(!/\b(aria-[a-z-]+|role)=/.test(tpl), `${rel} template must not contain raw aria-* or role attributes (Vapor redline)`)
	}
})

// 28. MP-01, MP-03, MP-12: mp-weixin popup visible guarantee, ms-result actions full width, ms-page refresher restore/abort
await test('[mp-weixin-popup-result-page-guards] mp-weixin popup never wedges opacity:0, ms-result__actions width:100%, ms-page binds refresherrestore/refresherabort', async () => {
	// MP-01: ms-popup.uvue
	const popSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-popup/ms-popup.uvue'), 'utf8')
	assert(popSrc.includes('ms-popup__mask--shown'), 'ms-popup must bind and style .ms-popup__mask--shown so MP-WEIXIN mask reliably reaches opacity: 1')
	assert(!popSrc.includes('mpFadePlay'), 'ms-popup must use reactive WXSS class transition on MP-WEIXIN instead of ref-dependent mpFadePlay (prevents 3-deep opacity:0 trap)')
	const mpShownRule = popSrc.slice(popSrc.indexOf('.ms-popup__mask--shown'), popSrc.indexOf('.ms-popup__mask--shown') + 120)
	assert(/opacity:\s*1/.test(mpShownRule), '.ms-popup__mask--shown must declare opacity: 1')

	// MP-03: ms-result.uvue
	const resSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-result/ms-result.uvue'), 'utf8')
	const actRule = resSrc.slice(resSrc.indexOf('.ms-result__actions {'))
	assert(/width:\s*100%/.test(actRule), '.ms-result__actions must declare width: 100% so default-slot buttons do not collapse on mp-weixin')

	// MP-12: ms-page.uvue
	const pageSrc = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-page/ms-page.uvue'), 'utf8')
	const emitsLine = pageSrc.match(/defineEmits\(\[[^\]]+\]\)/)?.[0] || ''
	assert(emitsLine.includes("'refresherrestore'") && emitsLine.includes("'refresherabort'"), `ms-page defineEmits must include refresherrestore & refresherabort, got: ${emitsLine}`)
	const restoreBinds = (pageSrc.match(/@refresherrestore=/g) || []).length
	const abortBinds = (pageSrc.match(/@refresherabort=/g) || []).length
	assert(restoreBinds >= 2 && abortBinds >= 2, `ms-page must bind @refresherrestore (${restoreBinds}) & @refresherabort (${abortBinds}) on both APP-ANDROID and #ifndef APP-ANDROID scroll-views`)
})

// 29. Android Vapor ms-footer hardening: explicit useSlots branch (no heavy <slot> fallback), null-safe props, explicit padding-bottom reset, no Android opacity transition / transform-origin / flatten
await test('[ms-footer-android-vapor-hardening] ms-footer avoids heavy <slot> fallback, guards null props, resets padding-bottom, and removes Android flatten/transition/transform-origin hazards', async () => {
	const src = fs.readFileSync(path.resolve(REPO, 'uni_modules/ms-ui/components/ms-footer/ms-footer.uvue'), 'utf8')
	const tpl = src.slice(src.indexOf('<template>'), src.indexOf('</template>'))
	const script = src.slice(src.indexOf('<script'), src.indexOf('</script>'))
	const style = src.slice(src.indexOf('<style'))

	// Must branch via useSlots() instead of heavy <slot>...</slot> fallback closure
	assert(script.includes('useSlots()') && script.includes('hasDefaultSlot'), 'ms-footer must use useSlots() + hasDefaultSlot')
	assert(tpl.includes('v-if="hasDefaultSlot"') && !/<slot>[\s\S]*v-for[\s\S]*<\/slot>/.test(tpl), 'ms-footer must not wrap v-for/v-if inside <slot> fallback')
	assert(!tpl.includes('flatten'), 'ms-footer must not place flatten on link <text> inside v-for')

	// Null-safe prop normalization and declaration order (normalizedLinks before showInfo)
	assert(script.includes('Array.isArray(props.links)'), 'ms-footer must guard props.links with Array.isArray')
	assert(script.includes('function toSafeStr'), 'ms-footer must guard nullable string props via toSafeStr')
	assert(script.indexOf('const normalizedLinks = computed') < script.indexOf('const showInfo = computed'), 'normalizedLinks must be declared before showInfo')

	// rootStyle must always output padding-bottom so toggling safeArea=false never leaves stale Android inline style
	const rootStyleMatch = script.match(/const rootStyle = computed[\s\S]*?\n\t\}\)/)
	assert(rootStyleMatch && rootStyleMatch[0].includes("'padding-bottom'") && !rootStyleMatch[0].includes('return {}'), 'rootStyle must explicitly emit padding-bottom')

	// Android Vapor CSS guards: no transform-origin: 50% 50%, opacity transition & scaleX(0.5) guarded by #ifndef APP-ANDROID
	assert(!style.includes('transform-origin: 50% 50%'), 'ms-footer must not include redundant transform-origin: 50% 50%')
	assert(/#ifndef APP-ANDROID[\s\S]*transition-property:\s*opacity[\s\S]*#endif/.test(style), 'ms-footer link opacity transition must be guarded by #ifndef APP-ANDROID')
	assert(/#ifndef APP-ANDROID[\s\S]*transform:\s*scaleX\(0\.5\)[\s\S]*#endif/.test(style), 'ms-footer sep-line scaleX(0.5) must be guarded by #ifndef APP-ANDROID')

	// Web-only syncA11y / linksSignature watcher must not execute on Android
	assert(/#ifdef WEB[\s\S]*function syncA11y[\s\S]*watch\([\s\S]*linksSignature[\s\S]*#endif/.test(script), 'syncA11y and linksSignature watcher must be guarded inside #ifdef WEB')
})

await test('[P1-DX] public diagnostic subscriptions, catalog warnings and singular units', async () => {
	const env = await loadModulesForPlatform([], [...BACK_FILES, 'uni_modules/ms-ui/common/i18n.ts'])
	try {
		const block = readUi('index.ts').match(/export \{[^}]+\} from '\.\/common\/diagnostics'/)
		const api = await env.importSnippet(block[0].replace('./common/diagnostics', './diagnostics.ts'))
		api.configureMsDiagnostics({ enabled: true })
		const counts = []
		const off = api.onMsDiagnosticsChanged(() => counts.push(api.getMsDiagnostics().length))
		api.msWarnOnce('ms-form', 'slow-interaction')
		api.msWarnOnce('ms-ui', 'slow-interaction', 'v1')
		const [a, b] = api.getMsDiagnostics()
		assert(a.message && a.message === b.message && b.message !== 'v1', 'warning bypassed the catalog')
		off()
		api.clearMsDiagnostics()
		assert(counts.join() === '1,2', 'snapshot observer notification or disposal failed')
		const { msT } = await env.importMod('i18n.ts')
		for (const [key, zh] of [['devCountOne', '条'], ['devtoolItemUnit', '项']]) {
			assert(msT(key, '', 'zh-CN') === zh && msT(key, '', 'en-US') === 'item', key + ' missing')
		}
	} finally { env.cleanup() }
})

await test('[F03] required prop respects messages and exact triggers in both engines', async () => {
	const env = await loadModulesForPlatform([], [...I18N_FILES, 'uni_modules/ms-ui/components/ms-form-item/form-rule.ts'])
	try {
		const { evaluateFormItemSync, evaluateFormItemAsync } = await env.importMod('form-rule.ts')
		const { setMsLocale } = await env.importMod('i18n.ts')
		setMsLocale('en-US')
		const cfg = { value: ' ', required: true, label: '', errorMessage: '', message: '', rule: 'none', min: -1, max: -1 }
		const rules = [
			{ required: false, message: 'skip' }, { required: true, trigger: 'blur', message: ' ' },
			...['change', 'blur', 'submit'].map(trigger => ({ required: true, trigger, message: trigger })),
		]
		const implicitSubmit = [
			{ required: true, trigger: 'blur', message: 'blur' },
			{ required: true, message: 'submit-default' },
		]
		for (const evaluate of [evaluateFormItemSync, evaluateFormItemAsync]) {
			for (const message of ['   ', { length: 1 }]) {
				assert(await evaluate(cfg, [{ required: true, trigger: 'change', message }], 'change', false) ===
					'This field is required', 'invalid explicit rule message suppressed fallback')
			}
			assert(await evaluate(cfg, implicitSubmit, 'submit') === 'submit-default', 'omitted trigger must match submit')
			assert(await evaluate(cfg, [{ required: true, message: 1 }, ...implicitSubmit], 'submit') === 'submit-default', 'non-string rule message')
			for (const trigger of ['submit', 'blur', 'change']) {
				const check = (extras, list = rules) => evaluate({ ...cfg, ...extras }, list, trigger, true)
				assert(await check({ errorMessage: 'v1', message: 'v2' }) === 'v1', 'external error lost')
				assert(await check({ message: 'v2' }) === 'v2', 'item message lost')
				assert(await check({}) === trigger, 'exact trigger lost: ' + trigger)
				assert(await check({}, rules.filter(r => r.trigger !== trigger)) === (trigger === 'change' ? 'blur' : 'change'), 'first required message lost')
				assert(await check({}, rules.slice(0, 2)) === 'This field is required', 'empty message hid localization')
			}
		}
	} finally { env.cleanup() }
	await withFormItemField(async field => {
		const pattern = { trigger: 'change', pattern: '^v', message: 'v2' }
		for (const [rules, expected] of [
			[[{ required: true, trigger: 'submit', message: 'v1' }, pattern], ''],
			[[pattern], ''],
			[[{ required: true, trigger: 'change', message: 'v3' }], 'v3'],
		]) {
			const f = field(() => true, 'change')
			f.props.required = true
			f.rules.splice(0, f.rules.length, ...rules)
			f.edit('')
			assert(f.debouncing, 'change did not schedule validation')
			f.fire()
			await new Promise(resolve => setImmediate(resolve))
			assert(f.events.length === 1 && f.error.value === expected, 'debounced change used the wrong trigger')
			assert(await f.triggerChange() === expected && f.error.value === expected, 'direct change used the wrong trigger')
		}
		const f = field(() => true, 'change')
		f.props.required = true
		f.props.value = ''
		f.rules.unshift({ required: true, trigger: 'change', message: 'v1' })
		assert(await f.triggerChange() === 'v1' && f.error.value === 'v1', 'direct change skipped required prop')
		assert(await f.triggerBlur() === 'v1', 'blur did not use cross-trigger fallback')
	})
})

await test('[F04] hiding the time trigger leaves the controlled popup available', async () => {
	const source = readUi('components/ms-between-time/ms-between-time.uvue')
	const trigger = source.match(/<view\s+v-if="([^"]+)"\s+:class="[^"]*ms-between-time__trigger/)
	const popup = source.match(/<ms-popup\s+v-if="([^"]+)"/)
	assert(/showTrigger:\s*true,/.test(source) && trigger && popup, 'time trigger default or popup binding missing')
	const env = await loadModulesForPlatform([], [])
	try {
		const { visibility } = await env.importSnippet(`export const visibility = (usePopup, showTrigger) => [${trigger[1]}, ${popup[1]}]`)
		assert(visibility(true, true).join() === 'true,true', 'default trigger hidden')
		assert(visibility(true, false).join() === 'false,true', 'external control leaked trigger or removed popup')
		assert(visibility(false, true).join() === 'false,false', 'inline mode created overlay')
	} finally { env.cleanup() }
})

await test('[F02] Android clips scroll content and only the current toast exit releases its host', async () => {
	const page = readUi('components/ms-page/ms-page.uvue')
	const host = readUi('components/ms-feedback-host/ms-feedback-host.uvue')
	const toast = readUi('components/ms-toast/ms-toast.uvue')
	const css = (src, selector) => sourceFragment(src, selector + ' {', '}')
	assert(/#ifdef APP-ANDROID \*\/\s*overflow: hidden;\s*\/\* #endif/.test(css(page, '.ms-page__scroll')), 'Android scroll not clipped')
	assert(/#ifndef APP-ANDROID \*\/\s*overflow: visible;\s*\/\* #endif/.test(css(host, '.ms-feedback-host')), 'Android host overflow')
	const binding = sourceFragment(host, '<ms-toast', '/>')
	assert(binding.includes('@after-close="onToastAfterClose"') && !binding.includes('@close='), 'host must wait for exit')
	assert(/defineEmits\([^\n]*'after-close'/.test(toast), 'toast event missing')
	const env = await loadModulesForPlatform(['WEB'], [])
	try {
		for (const platform of ['WEB', 'MP-WEIXIN']) {
			const source = preprocessIfdef(host, new Set([platform]))
			const t = await env.importSnippet(`
				import { ref } from './vue-stub.mjs'
				let flush, timer
				const watch = (read, cb, opts) => {
					if (opts?.flush === 'sync') throw Error('toast must wait for a queued visible render')
					flush = () => cb(read())
				}
				const msSafeRecord = v => v, msSafeNumber = (v, d) => v ?? d
				const setTimeout = cb => { timer = cb; return 1 }, clearTimeout = () => timer = null
				${sourceFragment(source, 'const toastMounted =', 'const modalMounted =')}
				${sourceFragment(source, 'let destroyed =', 'const registerWithParentPage =')}
				${sourceFragment(source, 'function showToast(', 'function showLoading(')}
				export function render() { timer?.(); timer = null; flush() }
				export { showToast, hideToast, onToastAfterClose, toastMounted, toastVisible }
			`)
			const show = () => t.showToast({ message: 'v1' })
			assert(!t.toastMounted.value, 'host must start idle')
			show()
			t.hideToast()
			t.render()
			assert(!t.toastMounted.value && !t.toastVisible.value, 'cancelled first render leaked ' + platform)
			show()
			t.render()
			t.hideToast()
			assert(t.toastMounted.value, 'visible toast lost its exit animation')
			t.onToastAfterClose()
			show()
			t.hideToast()
			assert(!t.toastMounted.value, 'entry state leaked into the next toast')
		}
		const reduced = await env.importSnippet(`
			import { ref } from './vue-stub.mjs'
			const vm = {}, getCurrentInstance = () => vm
			const msConfig = { motionDuration: () => 0 }, cancelActiveAnim = () => {}
			const msNextTick = (fn, instance) => { if (instance !== vm) throw Error('wrong instance'); fn() }
			const resolvedPlacement = ref('top'), rootOpacity = ref('1'), boxTransform = ref('')
			${webFragment(toast, 'let animSeq =', 'const idPrefix =')}
			${webFragment(toast, 'const rootRef =', 'function openFade()')}
			export { animateOpacity, rootOpacity }
		`)
		let closed = 0
		reduced.animateOpacity(0, 1, 0, () => closed++)
		assert(closed === 1 && reduced.rootOpacity.value === '0', 'non-MP reduced-motion callback lost')
		const { exit, reopen, finish, mounted, visible, rendered, events } = await env.importSnippet(`
			import { ref } from './vue-stub.mjs'
			const toastMounted = ref(true), toastVisible = ref(false), rendered = ref(true)
			let toastEntered = true
			const destroyed = false, events = [], exits = []
			let animSeq = 0
			const clearHideTimer = () => {}
			const animateOpacity = (_, from, to, done) => exits.push(done)
			${webFragment(host, 'function onToastAfterClose()', 'function hideToast()')}
			const emit = event => {
				events.push([event, rendered.value])
				if (event === 'after-close') onToastAfterClose()
			}
			${webFragment(toast, 'function closeFade()', 'const contentSig =')}
			export const reopen = () => { animSeq++; toastVisible.value = true }
			export const finish = () => exits.shift()()
			export { closeFade as exit, toastMounted as mounted, toastVisible as visible, rendered, events }
		`)
		exit()
		assert(mounted.value && rendered.value && !events.length, 'unmounted before animation completion')
		reopen()
		finish()
		assert(mounted.value && rendered.value && !events.length, 'stale exit hid the new toast')
		visible.value = false
		exit()
		finish()
		assert(!mounted.value && !rendered.value && events.flat().join() === 'after-close,false', 'host leaked after exit')
	} finally { env.cleanup() }
})

for (const platform of ['APP', 'WEB', 'MP-WEIXIN']) {
	await test('[P1-PX1] ' + platform + ' fullscreen safeTop auto, opt-out and opt-in', async () => {
		const env = await loadModulesForPlatform([platform], WINDOW_FILES)
		try {
			const info = { screenHeight: 800, windowHeight: 800, windowWidth: 390, windowTop: 0, statusBarHeight: 32, safeAreaInsets: { top: 32, bottom: 0 } }
			globalThis.uni = {
				getWindowInfo: () => info,
				getMenuButtonBoundingClientRect: () => ({ top: 36, bottom: 68, left: 300, height: 32 }),
			}
			const read = name => {
				const src = readUi('components/ms-' + name + '/ms-' + name + '.uvue')
				assert(src.includes('safeTop?: boolean | null') && src.includes('safeTop: null,'), name + ' default changed')
				return preprocessIfdef(src, new Set([platform]))
			}
			const modal = read('modal-page'), image = read('image-viewer'), full = read('view-tofull')
			assert(popupSrc.includes('const vpTop = readMsViewportTopInset()'), 'popup has diverged from shared inset')
			const { layout } = await env.importSnippet(`
				import { computed, ref } from './vue-stub.mjs'
				import { getMsSafeArea, readMsViewportTopInset } from './safe-area.ts'
				export function layout(safeTop, width = 390, overlay = false, title = 'v1', metricTop = null) {
					const props = { safeTop, title }, slots = {}, winSize = { width: ref(width), height: ref(uni.getWindowInfo().windowHeight) }
					const safeMetrics = ref(getMsSafeArea()), effectiveOverlayClose = ref(overlay), hasFooterSlot = ref(false)
					if (metricTop != null) safeMetrics.value.top = metricTop
					const navTopPad = ref(0), footerBottomPad = ref(0), fullTop = ref(0), fullW = ref(0), fullH = ref(0)
					${sourceFragment(modal, 'const isWideScreen =', 'const rootClass =')}
					${sourceFragment(modal, 'const panelStyle =', 'const hostClass =')}
					${sourceFragment(modal, 'const showNav =', 'const footerStyle =')}
					${sourceFragment(image, 'function syncNavInset()', 'const rootClass =')}
					${sourceFragment(full, 'const closeTop =', 'const placeStyle =')}
					${sourceFragment(full, 'function syncViewportMetrics()', 'function clearAnim()')}
					syncNavInset()
					syncViewportMetrics()
					return { nav: navStyle.value, body: bodyStyle.value, panel: panelStyle.value, image: navTopPad.value, close: closeStyle.value }
				}
			`)
			const mp = platform === 'MP-WEIXIN'
			function check(safeTop, reserve) {
				const { nav, image, close } = layout(safeTop)
				assert(nav['padding-top'] === (reserve ? '32px' : '0px'), 'modal nav padding')
				assert(nav['padding-right'] === (mp && reserve ? '98px' : '4px'), 'modal capsule padding')
				assert(layout(safeTop, 390, false, '').body['padding-top'] === (reserve ? '32px' : '0px'), 'navless modal body')
				assert(image === (reserve ? (mp ? 76 : 44) : 16), 'image viewer inset')
				assert(close.top === (reserve ? (mp ? '36px' : '44px') : '16px'), 'fullscreen close inset')
				assert(close.right === (mp && reserve ? '102px' : '16px'), 'fullscreen capsule padding')
			}
			check(null, true)
			check(false, false)
			const stale = layout(null, 390, false, 'v1', 0)
			assert(stale.nav['padding-top'] === '32px', 'auto nav trusted stale safe metrics')
			assert(stale.nav['padding-right'] === (mp ? '98px' : '4px'), 'auto capsule trusted stale safe metrics')
			assert(layout(null, 390, false, '', 18).body['padding-top'] === '32px', 'auto body lost viewport inset')
			assert(layout(true, 390, false, '', 18).body['padding-top'] === '18px', 'explicit safeTop must use safe metrics')
			assert(layout(null, 800).nav['padding-top'] === '0px', 'wide modal reserved status bar')
			assert(layout(null, 800).nav['padding-right'] === '4px', 'wide modal reserved capsule')
			const inset = layout(null, 390, true)
			assert(inset.panel.top === '80px' && inset.nav['padding-top'] === '0px', 'double inset in dismissible modal')
			info.windowTop = 44
			info.windowHeight = 724
			check(null, false)
			check(true, true)
			if (!mp) {
				for (const [status, safe] of [[36, 20], [20, 36]]) {
					info.statusBarHeight = status
					info.safeAreaInsets.top = safe
					const forced = layout(true)
					assert(forced.image === 48 && forced.close.top === '48px', 'forced safeTop did not use larger inset')
				}
			}
			if (platform === 'APP') {
				const { readMsViewportTopInset } = await env.importMod('safe-area.ts')
				Object.assign(info, { windowTop: 0, statusBarHeight: 36, safeArea: { top: 36 } })
				for (const [windowHeight, screenTop, expected] of [[726, 0, 36], [520, 0, 36], [724, 76, 0], [788, 12, 24]]) {
					Object.assign(info, { windowHeight, screenTop })
					assert(readMsViewportTopInset() === expected, 'incorrect origin for ' + windowHeight)
				}
				delete info.safeArea
				info.screenTop = 76
				assert(readMsViewportTopInset() === 0, 'native origin without safeArea')
				info.screenTop = 0
				info.safeAreaInsets.top = 0
				assert(readMsViewportTopInset() === 0, 'explicit zero inset was ignored')
				delete info.safeAreaInsets
				assert(readMsViewportTopInset() === 36, 'missing inset lost status height')
				// P2-02: screen coordinates take priority only when both are usable.
				for (const [screenTop, safeTop, insetTop, expected] of [
					[0, 0, 24, 24], [0, 0, 0, 0], [0, 0, undefined, 36],
					[undefined, 36, 0, 0], [80, 0, 0, 0], [12, 36, 24, 24],
				]) {
					Object.assign(info, { screenTop, safeArea: { top: safeTop }, safeAreaInsets: { top: insetTop } })
					assert(readMsViewportTopInset() === expected,
						`App inset for (${screenTop}, ${safeTop}, ${insetTop}) must be ${expected}`)
				}
			}
		} finally { env.cleanup() }
	})
}

for (const platform of ['APP-ANDROID', 'MP-WEIXIN']) {
	await test('[F01] ' + platform + ' nested form targets the nearest scroll frame and cancels stale work', async () => {
		const platforms = platform === 'APP-ANDROID' ? ['APP', platform] : [platform]
		const env = await loadModulesForPlatform(platforms, WINDOW_FILES)
		try {
			const page = preprocessIfdef(readUi('components/ms-page/ms-page.uvue'), new Set(platforms))
			const form = preprocessIfdef(readUi('components/ms-form/ms-form.uvue'), new Set(platforms))
			assert((page.match(/<scroll-view\s+ref="scrollRef"\s+class="ms-page__scroll"/g) || []).length === 2, 'missing scroll ref')
			const proxy = {}, viewport = [], selectors = [], pending = []
			let rect = { top: 50 }, defer = false, direct = 0, liveY = NaN, offsetAvailable = true
			let lateOffset = false, sendOffset
			globalThis.uni = {
				pageScrollTo: opts => viewport.push(opts),
				createSelectorQuery: () => ({
					in(scope) { if (scope !== proxy) throw Error('wrong scope'); return this },
					select(name) { selectors.push(name); this.node = true; if (!offsetAvailable) delete this.scrollOffset; return this },
					boundingClientRect(cb) { if (defer) pending.push(cb); else cb(rect); return this },
					selectViewport() { return this },
					scrollOffset(cb) {
						if (lateOffset) sendOffset = cb
						else cb({ scrollTop: this.node ? liveY : 60 })
						return this
					},
					exec() {},
				}),
			}
			const { mount, formFor, mask } = await env.importSnippet(`
				import { ref, provide, inject, nextTick } from './vue-stub.mjs'
				import { MS_SCROLL_HOST } from './scroll-host.ts'
				export function mount(proxy, element, scrollable = true) {
					const props = { scrollTop: 0, scrollable }, getCurrentInstance = () => ({ proxy })
					let setTop, toggle, dispose, serial = 0
					const timers = new Map(), setTimeout = (fn, delay) => { timers.set(++serial, { fn, delay }); return serial }
					const clearTimeout = id => timers.delete(id)
					const flush = () => { for (const [id, { fn }] of timers) { timers.delete(id); fn() } }
					const onBeforeUnmount = cb => dispose = cb
					const watch = (read, cb) => {
						if (typeof read() === 'boolean') toggle = next => {
							if (next !== props.scrollable) { props.scrollable = next; cb() }
						}
						else setTop = cb
					}
					const emit = () => {}, stopNetworkWatch = () => {}
					${sourceFragment(page, 'const pageInstance =', 'function clearBypassTimer()')}
					${sourceFragment(page, 'function clearBypassTimer()', 'const showOfflineBanner =')}
					${sourceFragment(page, 'let lastScrollY =', 'function onScrollToLower(')}
					${sourceFragment(page, 'onBeforeUnmount(() =>', 'defineExpose(')}
					scrollRef.value = element
					return { host: inject(MS_SCROLL_HOST), innerScrollTop, scrollRef, setTop, toggle, dispose, timers, flush,
						scroll: scrollTop => onScroll({ detail: { scrollTop } }) }
				}
				export function mask() {
					${sourceFragment(popupSrc, 'provide<MsScrollHost', 'const slots =')}
				}
				export function formFor(proxy, entry, events) {
					const instance = { proxy }, registry = new Map([[entry.uid, entry]]), props = { scrollOffset: 16 }
					const msConfig = { reducedMotion: ref(true) }, destroyed = false, validateSeq = 0
					const msNextTick = (fn, vm) => { if (vm !== instance) throw Error('instance'); nextTick(fn) }
					const emit = (event, payload) => events.push({ event, ...payload })
					${sourceFragment(form, 'let queryTimer =', 'function formatFirstErrorText(')}
					return () => scrollToEntry(entry)
				}
			`)
			const events = []
			let top = 296, rev = 0, reads = 0
			const entry = { uid: 1, name: 'v1', revision: () => rev, getTop: async () => { reads++; return top } }
			const standaloneEvents = []
			await formFor(proxy, { ...entry, getTop: async () => 2 }, standaloneEvents)()
			assert(viewport.length === 1 && viewport[0].scrollTop === 46 && viewport[0].duration === 0, 'missing provider must use viewport')
			assert(standaloneEvents.length === 1 && standaloneEvents[0].top === 46, 'standalone scroll-error missing')
			const p = mount(proxy, { getBoundingClientRectAsync: async () => { direct++; return rect } })
			const run = formFor(proxy, entry, events)
			p.scroll(120)
			const first = run()
			assert(!reads, 'measurement ran before next tick')
			await first
			assert(p.innerScrollTop.value === 350 && viewport.length === 1, 'wrong container or offset')
			assert(events[0]?.event === 'scroll-error' && events[0].top === 350 && events[0].itemTop === 296 && events[0].name === 'v1', 'scroll-error payload')
			assert(platform === 'APP-ANDROID' ? direct === 1 && !selectors.length : direct === 0 && selectors[0] === '.ms-page__scroll', 'wrong measurement branch')
			assert((await p.host.measure()).scrollTop === 350, 'immediate scroll target lost before event')
			// Mask while the parent is still mounted and measurable.
			mask()
			const maskedEvents = [], beforeReads = reads
			await formFor(proxy, entry, maskedEvents)()
			assert(viewport.length === 1 && p.innerScrollTop.value === 350 && !p.timers.size, 'popup scrolled the underlying page')
			assert(!maskedEvents.length && reads === beforeReads, 'masked form measured or emitted scroll-error')
			p.scroll(140)
			top = 276
			await run()
			assert(p.innerScrollTop.value === 140 && p.timers.size === 1, 'same target needs a real anchor')
			p.flush()
			assert(p.innerScrollTop.value === 350 && (await p.host.measure()).scrollTop === 350, 'missing deferred target')
			p.scroll(140)
			await run()
			p.setTop(42)
			p.flush()
			assert(p.innerScrollTop.value === 42, 'anchor clobbered external scrollTop')
			p.scrollRef.value = { getBoundingClientRectAsync: () => Promise.reject(Error('v1')) }
			top = 2
			await run()
			assert(selectors.at(-1) === '.ms-page__scroll' && p.innerScrollTop.value === 0, 'selector fallback or zero clamp failed')
			liveY = 84
			const a = await p.host.measure()
			liveY = 96
			const b = await p.host.measure()
			assert(!a.isCurrent() && b.isCurrent() && a.scrollTop === 84 && b.scrollTop === 96, 'stale frame or live offset')
			liveY = Infinity
			assert((await p.host.measure()).scrollTop === 96, 'invalid offset replaced last position')
			// Force the selector path on both platforms, without waiting on the rejected native promise.
			p.scrollRef.value = null
			lateOffset = true
			const reversed = p.host.measure()
			sendOffset({ scrollTop: 107 })
			assert((await reversed).scrollTop === 107, 'rect arrived before offset')
			const silent = p.host.measure()
			assert(p.timers.size === 1 && [...p.timers.values()][0].delay === 40, 'missing short offset fallback')
			p.flush()
			const fallback = await silent
			assert(fallback?.top === rect.top && fallback.scrollTop === 107 && !p.timers.size, 'silent offset lost rect or leaked timer')
			lateOffset = false
			offsetAvailable = false
			assert((await p.host.measure()).scrollTop === 107, 'missing scrollOffset broke rect fallback')
			const count = events.length
			rect = null
			await run()
			const stale = run()
			rev++
			await stale
			assert(events.length === count && viewport.length === 1, 'null/stale measurement scrolled the page')
			defer = true
			const timed = p.host.measure()
			p.flush()
			assert(await timed === null && !p.timers.size, 'measurement timeout leaked')
			const cancelled = p.host.measure()
			p.setTop(12)
			assert(await cancelled === null && !p.timers.size, 'prop change did not cancel pending query')
			const closing = p.host.measure()
			pending[0]({ top: 10 })
			p.dispose()
			assert(await closing === null && !p.timers.size, 'late callback or unmount leaked a measurement')
			rect = { top: 30 }
			defer = false
			const dynamic = mount(proxy, null, false)
			dynamic.toggle(false)
			dynamic.host.scrollTo(70)
			assert(await dynamic.host.measure() === null && !dynamic.innerScrollTop.value, 'false -> false scrolled')
			dynamic.toggle(true)
			const frame = await dynamic.host.measure()
			assert(frame?.top === 30, 'false -> true did not expose host')
			dynamic.scroll(80)
			defer = true
			const inFlight = dynamic.host.measure()
			dynamic.toggle(false)
			assert(await inFlight === null && !dynamic.timers.size && !frame.isCurrent(), 'true -> false leaked pending work')
			defer = false
			dynamic.toggle(true)
			assert((await dynamic.host.measure()).scrollTop === 0, 'remounted host retained the old offset')
			dynamic.dispose()
		} finally { env.cleanup() }
	})
}

// P2A: run component source fragments using the same platform preprocessing as the public API tests.
function p2aSource(name, owner = 'ui') {
	return readUi('../ms-' + owner + '/components/ms-' + name + '/ms-' + name + '.uvue')
}

async function withP2aSnippet(code, run, files = []) {
	const env = await loadModulesForPlatform(['WEB'], files)
	try {
		await run(await env.importSnippet("import { computed, ref } from './vue-stub.mjs'\n" + code))
	} finally { env.cleanup() }
}

await test('[P2A graph] transformed cards, sparse bounds, resize, pan arbitration, pinch, tap and cancel', async () => {
	const src = p2aSource('graph', 'graph')
	assert(!src.includes('@touchmove.stop') && !src.includes('touch-action: none') &&
		src.includes("fitsVertically.value ? 'pan-y' : 'none'"), 'page scroll trapped before arbitration')
	assert(webFragment(src, 'function paint(', 'function dropBoard(').includes('clampPan(cw, ch)'), 'layout/resize skipped clamp')
	assert(preprocessIfdef(src, new Set(['MP-WEIXIN'])).includes('padBottom = padTop'), 'MP controls are outside canvas')
	await withP2aSnippet(`
		const props = { layout: 'tree', showControls: true, fitView: true }
		let ids = [], labels = [], px = [], py = [], cardWCache = [], cardHCache = 0, taps = 0
		const resolveCanvasFontPx = () => 11, drawThrottled = () => {}, pickNode = () => taps++
		const localPoint = (x, y, cb) => cb(x, y)
		${webFragment(src, 'const NODE_R =', 'const FRAME_MS =')}
		${webFragment(src, 'let panX =', 'const exportingSnap =')}
		${webFragment(src, 'function estimateLabelW(', 'function runLayout(')}
		const parseGraph = () => {}, layoutTree = () => {}, layoutForce = () => {}, layoutDagre = () => {}
		const draw = () => {}, hasIncoming = () => false
		${webFragment(src, 'function runLayout(', 'function applyFit(')}
		${webFragment(src, 'function fit():', 'function keyPart(')}
		export { props, fit, runLayout }
		${webFragment(src, 'function applyFit(', 'function refreshThemeCache(')}
		${webFragment(src, 'function hitNode(', 'function setScaleAt(')}
		export { worldX, worldY, hitNode, clampPan, dragging, pinching, moved }
		${webFragment(src, 'function setScaleAt(', 'function zoomIn(')}
		${webFragment(src, 'const MOUSE_AFTER_TOUCH_MS =', 'function localPoint(')}
		${webFragment(src, 'function touchDist(', 'function onWebWheel(')}
		export function layout(xs, ys, kind = 'tree') {
			px = xs; py = ys; ids = xs.map(String); labels = xs.map(() => 'long-label')
			props.layout = kind; measuredScale = -1; scale = 1; touchAt = 0
			panX = 80; panY = 80; clampPan(320, 320)
		}
		export function move(x, y, w, h) { panX = x; panY = y; clampPan(w, h) }
		export const visible = (w, h) => ids.some((_, i) => worldX(i) >= 0 && worldX(i) <= w && worldY(i) >= 0 && worldY(i) <= h)
		export const width = () => cardWCache[0]
		export { panX, panY, scale, taps, fitsVertically, onTouchStart, onTouchMove, onTouchCancel, onTouchEnd,
			onMouseDown, onMouseMove, onMouseUp, setScaleAt, applyFit }
	`, g => {
		for (const kind of ['tree', 'dagre', 'force']) {
			g.layout([0, 900], [0, 900], kind)
			const width = g.width()
			for (const x of [-1e5, -400, 1e5]) for (const y of [-1e5, -400, 1e5]) {
				g.move(x, y, 166, 104)
				assert(g.visible(166, 52) && g.width() === width, kind + ' sparse gap or edge-dependent width')
			}
		}
		g.layout([0, 0], [0, 600])
		g.applyFit(320, 320)
		assert(Math.abs(g.panY + 600 * g.scale - 240) < 0.01, 'non-MP bottom padding')
		g.layout([0, 200, 400], [0, 0, 0])
		const point = (clientX, clientY) => ({ clientX, clientY })
		g.onMouseDown(point(0, 0))
		g.onMouseMove(point(-1e5, 1e5))
		g.onMouseUp(point(-1e5, 1e5))
		assert(g.visible(320, 268) && !g.taps, 'mouse pan escaped')
		let claimed = 0
		const event = (...touches) => ({ touches, changedTouches: [point(0, 0)], preventDefault() { claimed++ } })
		const start = () => g.onTouchStart(event(point(0, 0)))
		const drag = (x, y) => g.onTouchMove(event(point(x, y)))
		const prior = [g.panX, g.panY].join()
		start(); drag(0, 5); drag(1, 8); drag(40, 9); g.onTouchEnd(event())
		assert(g.fitsVertically.value && !claimed && !g.taps && [g.panX, g.panY].join() === prior, 'vertical page gesture stolen')
		start(); drag(4, 3); g.onTouchEnd(event())
		assert(g.taps === 1 && claimed === 0, 'jitter lost tap')
		start(); drag(2, 1); drag(5, 0); drag(9, 1); g.onTouchCancel()
		assert(claimed === 1 && [g.panX, g.panY].join() !== prior, 'cumulative horizontal drag lost')
		g.onTouchEnd(event())
		assert(g.taps === 1, 'cancel fired tap')
		g.layout([0, 0, 0], [0, 100, 200])
		g.onTouchStart(event(point(0, 0), point(60, 0)))
		g.onTouchMove(event(point(0, 0), point(120, 0)))
		g.onTouchEnd(event())
		assert(g.scale === 2 && !g.fitsVertically.value && g.visible(320, 268), 'pinch did not update bounds')
		const before = g.panY
		start(); drag(0, -90); g.onTouchEnd(event())
		assert(g.panY < before && g.taps === 1, 'zoomed vertical pan suppressed')
		g.setScaleAt(NaN, 0, 0)
		assert(g.scale === 2 && g.visible(320, 268), 'invalid scale lost viewport')
		g.setScaleAt(1, 1e5, 1e5)
		assert(g.fitsVertically.value && g.visible(320, 268), 'zoom-out escaped')
		checkP3Graph(g, point, event)
	})
})

function checkP3Graph(g, point, event) {
	const swipe = dx => {
		g.onTouchStart(event(point(160, 100)))
		g.onTouchMove(event(point(160 + dx, 100)))
		g.onTouchEnd(event())
	}
	g.layout([0, 900], [0, 0])
	g.setScaleAt(2, g.worldX(0), g.worldY(0))
	const taps = g.taps
	let blank = 0
	for (const [dx, target] of [[-90, 1], [90, 0]]) {
		for (let i = 0; i < 22; i++) {
			swipe(dx)
			const x = g.worldX(0)
			g.clampPan(320, 320) // paint re-clamps on every frame
			assert(g.worldX(0) === x, 'display correction drifted between paints')
			const visible = [0, 1].find(j => g.worldX(j) >= 0 && g.worldX(j) <= 320)
			if (visible == null || !g.visible(320, 268)) blank++
			else assert(g.hitNode(g.worldX(visible), g.worldY(visible)) === visible, 'shifted card not hittable')
		}
		assert(g.worldX(target) >= 0 && g.worldX(target) <= 320, 'short swipes cannot reach root ' + target)
	}
	assert(!blank && g.taps === taps, 'sparse graph blank frames or taps: ' + blank)
	swipe(-100)
	const x = g.worldX(0), y = g.worldY(0)
	assert(x !== g.panX, 'fixture missed display shift')
	g.setScaleAt(2.5, x, y)
	assert(g.panX === x && g.worldX(0) === x && g.worldY(0) === y, 'zoom ignored displayed pivot')

	for (const bad of [NaN, Infinity, -Infinity]) {
		g.layout([0, 900], [0, 900])
		g.move(bad, bad, 320, 320)
		assert(g.panX === 0 && g.panY === 0 && g.visible(320, 268), 'invalid logical pan survived')
		for (const invalid of [point(bad, 40), point(40, bad)]) {
			const ok = point(40, 40)
			g.onMouseDown(invalid); g.onMouseMove(ok); g.onMouseUp(ok)
			g.onMouseDown(ok); g.onMouseMove(invalid); g.onMouseUp(ok)
			assert(!g.dragging && g.panX === 0 && g.panY === 0, 'invalid mouse poisoned pan')
			g.onTouchStart(event(invalid)); g.onTouchMove(event(ok)); g.onTouchEnd(event())
			g.onTouchStart(event(ok)); g.onTouchMove(event(invalid))
			assert(!g.dragging && g.panX === 0 && g.panY === 0, 'invalid touch poisoned pan')
			g.onTouchStart(event(ok, invalid))
			assert(!g.pinching, 'invalid pinch start')
			g.onTouchStart(event(ok, point(90, 40))); g.onTouchMove(event(invalid, ok))
			assert(!g.pinching && !g.dragging, 'invalid pinch move')
			g.onTouchStart(event(ok, point(90, 40))); g.onTouchEnd(event(invalid))
			assert(!g.pinching && !g.dragging && g.taps === taps, 'invalid survivor or phantom tap')
			g.layout([0, 900], [0, 900]); g.move(0, 0, 320, 320)
		}
		swipe(-50)
		assert(g.panX === -50 && g.visible(320, 268), 'finite drag failed after invalid input')
	}
	g.layout([0, 900], [0, 900])
	g.onTouchStart(event(point(40, 80), point(100, 80)))
	g.onTouchMove(event(point(40, 80), point(160, 80)))
	g.onTouchEnd(event(point(160, 80)))
	const origin = [g.panX, g.panY]
	assert(g.dragging && !g.pinching && g.moved, 'surviving finger lost drag ownership')
	g.onTouchMove(event(point(139, 61))); g.onTouchEnd(event())
	assert(g.panX === origin[0] - 21 && g.panY === origin[1] - 19 && g.taps === taps, 'pinch handoff jumped or tapped')
	for (const reset of [g.fit, g.runLayout, () => g.applyFit(320, 320)]) {
		g.layout([0, 900], [0, 900])
		g.props.fitView = false
		g.move(-300, -300, 320, 320)
		assert(g.worldX(0) !== g.panX && g.worldY(0) !== g.panY, 'missing sparse correction before reset')
		reset()
		assert(g.worldX(0) === g.panX && g.worldY(0) === g.panY, 'stale display offset before paint: ' + reset.name)
		g.props.fitView = true
	}
}

await test('[P2A graph] browser pixel probe rejects a grid-only canvas in both themes', async () => {
	const src = fs.readFileSync(path.join(REPO, 'tests/contracts/run-contracts.mjs'), 'utf8')
	const probe = sourceFragment(src, 'const graphVar = await page.evaluate(', 'assert(graphVar.ok')
	await withP2aSnippet(`
		export async function check(data) {
			const page = { evaluate: fn => fn() }
			const document = { querySelector: () => ({ width: 320, height: 320, getContext: () => ({ getImageData: () => ({ data }) }) }) }
			${probe}
			return graphVar.ok
		}
	`, async m => {
		for (const base of [28, 255]) {
			const data = new Uint8ClampedArray(320 * 320 * 4)
			for (let i = 0; i < data.length; i += 4) {
				const dot = i / 4 % 20 === 16 && Math.floor(i / 1280) % 20 === 16
				const c = dot ? (base === 28 ? 39 : 244) : base
				data.set([c, c, c, 255], i)
			}
			assert(!(await m.check(data)), 'dots passed as nodes')
			for (const stride of [1, 320]) {
				const line = data.slice()
				for (let i = 0; i < 80; i++) line.set([0, 110, 230, 255], 4 * (3210 + i * stride))
				assert(!(await m.check(line)), 'one-pixel edge passed as a node')
			}
			const cluster = data.slice()
			for (let i = 0; i < 80; i++) {
				const y = Math.floor(i / 8), x = i % 8 + (y % 2) * 2
				cluster.set([0, 110, 230, 255], 4 * (3210 + y * 320 + x))
				if (i === 78) assert(!(await m.check(cluster)), '79 pixels met the area threshold')
			}
			assert(await m.check(cluster), '80 pixels spanning 10x10 missed')
			for (let i = 0; i < 100; i++) data.set([0, 110, 230, 255], 4 * (320 * (30 + Math.floor(i / 10)) + 30 + i % 10))
			assert(await m.check(data), 'node pixels missed')
		}
	})
})

await test('[P3 webview] policy-only changes with no source preserve the idle revision', async () => {
	for (const platforms of componentPlatforms) {
		await withWebview(platforms, m => {
			m.update({ src: '' })
			const rev = m.reloadKey.value
			assert(rev === 1 && !m.hasSrc.value && !m.currentUrl.value, 'clearing an active source must invalidate it')
			m.calls.length = m.events.length = 0
			for (const change of [{ allowAnyHost: true }, { allowHosts: [] }, { allowLocalStatic: true }]) {
				assert(m.update(change) === 1, 'missing policy observer')
				assert(m.statusKind.value === 'idle' && m.reloadKey.value === rev && !m.calls.length &&
					!m.events.length && !m.timers.size, platforms + ' idle policy caused frame churn')
			}
		})
	}
})

await test('[P3 webview] one transition per batch, resolved local identity and revocation', async () => {
	for (const platforms of componentPlatforms) {
		await withWebview(platforms, m => {
			const local = '/static/v1.html', rev = m.reloadKey.value
			m.onLoad({ detail: { url: m.props.src } }, rev)
			m.events.length = 0
			const dispatched = m.update({ src: 'https://other.example.test/v1', allowHosts: ['v1.example.test'] })
			assert(dispatched === 1 && m.events.join() === 'blocked,error' && m.reloadKey.value === rev + 1,
				platforms + ' duplicate batch ' + dispatched + '/' + m.events.join() + '/' + m.reloadKey.value)
			assert(m.watchers[0] === m.watchers[1], 'source and policy still registered independently')
			if (platforms.includes('MP-WEIXIN')) return
			const app = platforms.includes('APP')
			const resolved = (app ? 'file:///v1/www' : 'https://app.example.test') + local
			m.update({ src: local, allowLocalStatic: true })
			const loaded = m.reloadKey.value
			m.onLoad({ detail: { url: resolved } }, loaded)
			m.calls.length = m.events.length = 0
			m.update({ allowHosts: ['v2.example.test'] })
			assert(m.statusKind.value === 'loaded' && m.reloadKey.value === loaded && m.currentUrl.value === resolved &&
				m.safeSrc.value === local && !m.calls.length && !m.events.length, platforms + ' remounted local frame')
			m.update({ allowLocalStatic: false })
			m.onLoad({ detail: { url: resolved } }, loaded)
			assert(m.reloadKey.value === loaded + 1 && m.events.join() === 'blocked,error' &&
				!m.currentUrl.value && !m.hasSrc.value && !m.timers.size && m.calls.length === Number(app),
				platforms + ' local revocation left a live frame')
		})
	}
})

await test('[P2A webview] raw bundled HTML opt-in, revocation and dual blocked events on five platform views', async () => {
	const local = '/static/v1-a/_b/file.test-1.html'
	const mod = await import('../../uni_modules/ms-webview/components/ms-webview/url-allow.ts')
	const check = mod.isBundledStaticHtml
	assert(check(local) && check('/static/v1.html') && !mod.isUrlAllowed(local, [], true), 'local and remote policies mixed')
	for (const bad of [' ' + local, local + ' ', local + '\n', local + '?v', local + '#v', '/static/a\\b.html',
		'/static/../v.html', '/static/a..b.html', '/static/%61.html', '/static//a.html', '/static/a.b/c.html',
		'/static/a\u0000.html', '//static/v.html', '/static/v.HTMl', '/static/.html', null]) {
		assert(!check(bad), 'non-canonical local HTML allowed')
	}
	assert(p2aSource('webview', 'webview').includes('allowLocalStatic: false'), 'local HTML default changed')
	for (const platforms of componentPlatforms) {
		await withWebview(platforms, m => {
			const [source, policy] = m.watchers
			const change = src => { m.props.src = src; source.notify(source.read()) }
			change(local)
			assert(!m.hasSrc.value && m.events.join() === 'blocked,error', 'default accepted local or dropped event')
			const prior = policy.read()
			m.props.allowLocalStatic = true
			assert(policy.read() !== prior, 'local policy not observed')
			policy.notify()
			if (platforms.includes('MP-WEIXIN')) {
				assert(!m.hasSrc.value && m.statusKind.value === 'blocked', 'MP accepted local HTML')
				return
			}
			assert(m.safeSrc.value === local && m.currentUrl.value === local, 'local opt-in failed')
			const rev = m.reloadKey.value
			change(' ' + local)
			assert(m.safeSrc.value === '' && m.reloadKey.value > rev, 'raw whitespace was normalized away')
			change(local)
			const active = m.reloadKey.value
			m.onLoad({ detail: { url: local } }, active)
			m.events.length = 0
			m.props.allowLocalStatic = false
			policy.notify()
			m.onLoad({ detail: { url: local } }, active)
			assert(!m.hasSrc.value && !m.currentUrl.value, platforms + ' revoked local frame survived')
			assert(m.statusKind.value === 'blocked' && m.events.join() === 'blocked,error', platforms + ' wrong revoke events')
			assert(!m.timers.size, platforms + ' timer survived revocation')
		})
	}
})

await test('[P3 devtool] 33 status labels including negations, error prefixes and explicit levels', async () => {
	const src = p2aSource('devtool')
	await withP2aSnippet('export ' + webFragment(src, 'function classifyStatus(', 'function buildRowDetail('), m => {
		const cases = {
			warning: ['未完成', '未成功', '未读', '未加载', 'not loaded', 'not read', 'not done', 'not completed',
				'not successful', 'not ok', 'NOT   OK', '302 Found', 'blocked'],
			error: ['ERR_NETWORK', 'ERROR_NETWORK', '-1 connection', '-42', 'HTTP/1.1 500', 'failed', '超时', '0', '拒绝', 'timeout'],
			success: ['ok', 'read', 'done', 'completed', 'successful', 'loaded', '成功', '已读', '已加载', '完成'],
		}
		assert(Object.values(cases).flat().length === 33, 'probe count drift')
		const wrong = []
		for (const [level, values] of Object.entries(cases)) {
			for (const value of values) if (m.classifyStatus(value) !== level) wrong.push(value)
		}
		assert(!wrong.length, 'wrong levels for ' + wrong.join(', '))
		for (const label of ['不成功', '操作不成功', '未能成功', '没有成功', '不完成', '不加载']) {
			assert(m.classifyStatus(label) === 'warning', 'false success for ' + label)
		}
		assert(m.classifyStatus('不成功，连接失败') === 'error', 'failure should take priority')
		assert(m.classifyStatus('ok', 'fatal') === 'error' && m.classifyStatus('未完成', 'success') === 'success' &&
			m.classifyStatus('ERROR_NETWORK', 'warn') === 'warning', 'explicit level overridden')
	})
})

await test('[P2A devtool] local times, duration units, unified status, error filter, detail tone and localized counts', async () => {
	const src = p2aSource('devtool')
	await withP2aSnippet(`
		import { msT, setMsLocale } from './i18n.ts'
		import { msSafeArray, msSafeString } from './runtime-safe.ts'
		const msConfig = { t: msT }, diagnosticEvents = ref([])
		export const props = { entries: [{ status: '成功', time: '1700000000' }] }
		export const activeTab = ref('entries'), errorOnly = ref(false)
		${webFragment(src, 'function diagnosticTime(', 'const drawerOpen =')}
		${webFragment(src, 'function stringifySafe(', 'const isEmpty =')}
		export { setMsLocale, storageCount, badgeText, displayEntryTime, isSlowDuration, classifyStatus,
			statusPillClass, detailClass, errorCount, displayEntries }
	`, m => {
		const stamp = new Date(1700000000000)
		for (const value of ['1700000000', '1700000000000', stamp.toISOString()]) {
			assert(m.displayEntryTime(value) === stamp.toTimeString().slice(0, 8) && !m.isSlowDuration(value), 'timestamp became duration')
		}
		for (const value of ['650ms', '500 ms', '0.5s', '1.2s']) {
			assert(m.isSlowDuration(value) && m.displayEntryTime(value) === value, 'duration ' + value)
		}
		for (const value of ['499ms', '0.49s', '650', '12:34:56', '650ms ago', 'v1 999ms', '-650ms']) {
			assert(!m.isSlowDuration(value), 'invalid slow duration ' + value)
		}
		for (const [level, samples] of Object.entries({
			success: [200, '204 No Content', 'OK', 'success', '成功', '已读', '已加载', '完成'],
			warning: [302, 'blocked', 'WARN', '拦截', '警告', 'v1'],
			error: [0, -1, 404, 'HTTP 503', 'fail', 'error', 'timeout', '失败', '错误', '异常', '超时', '拒绝'],
		})) for (const value of samples) assert(m.classifyStatus(value) === level, 'misclassified ' + value)
		m.setMsLocale('en-US')
		assert(m.badgeText.value === '1 item', 'singular entry')
		m.props.entries.push({ status: '已读', level: 'error' }, { status: 503, level: 'warn' }, { status: '失败' })
		assert(m.badgeText.value === '4 items' && m.errorCount.value === 2, 'badge or error count')
		m.errorOnly.value = true
		assert(m.displayEntries.value.map(row => row.origIndex).join() === '1,3' &&
			m.displayEntries.value.every(row => m.statusPillClass(row).endsWith('--error')), 'filter and status pills differ')
		assert(m.detailClass('warn').endsWith('--warning') && m.detailClass('error').endsWith('--error') &&
			m.detailClass('info') === 'ms-devtool__detail', 'diagnostic border')
		m.activeTab.value = 'storage'
		for (const n of [0, 1, 2]) {
			m.storageCount.value = n
			assert(m.badgeText.value === n + (n === 1 ? ' item' : ' items'), 'storage count')
		}
	}, I18N_FILES)
	assert(!/class="ms-devtool__bar-badge"[^>]*flatten/.test(src) && src.match(/displayEntryTime\(item.time\)/g)?.length === 2,
		'badge flattened or platform time binding missing')
	const time = sourceFragment(src, '.ms-devtool__cell--time {', '\n\t}')
	assert(time.includes('width: 68px') && time.includes('white-space: nowrap'), 'time column wraps')
})

await test('[P2A styles] disabled contrast, attachment badge, idle send tone and iOS numeric weight', () => {
	const src = p2aSource('pagination')
	for (const name of ['btn--disabled', 'btn--ellipsis-disabled', 'size-pill--disabled', 'simple-text--disabled']) {
		assert(!sourceFragment(src, '.ms-pagination__' + name + ' {', '\n\t}').includes('opacity:'), 'dimmed ' + name)
	}
	assert(src.match(/<ms-icon name="arrow-(left|right)-s-line"[^>]*tone="secondary"/g)?.length === 4 &&
		src.includes("'aria-disabled': atFirst || disabled") && src.includes('if (props.disabled ||'), 'pagination arrow or guard')
	assert(p2aSource('attachment-bar').includes('<ms-icon name="close-line" size="xs" tone="inverse" :pressable="false" />'), 'close icon')
	assert(p2aSource('chat-composer').includes("canSend ? 'on-primary' : 'secondary'"), 'send icon')
	for (const [component, selectors] of [
		['rolling-number', ['text']], ['countdown', ['plain', 'digit']], ['devtool', ['status-text', 'cell--slow']],
	]) {
		const style = p2aSource(component).replace(/\/\*\s*(#(?:ifn?def|endif)[^*]*)\*\//g, '// $1')
		for (const platforms of componentPlatforms) {
			const css = preprocessIfdef(style, new Set(platforms))
			for (const selector of selectors) {
				const rule = sourceFragment(css, '.ms-' + component + '__' + selector + ' {', '\n\t}')
				const weights = [...rule.matchAll(/font-weight:\s*([^;]+);/g)].map(m => m[1])
				assert(weights.join() === (platforms.includes('APP-IOS') ? 'bold' : '$ms-font-weight-semibold'), component + ' ' + selector + ' ' + platforms)
			}
		}
	}
})

await test('[P2A tabbar] non-fixed footer consumes only residual insets and drops them for keyboard', async () => {
	const src = p2aSource('tabbar')
	await withP2aSnippet(`
		export const props = { safeAreaInsetBottom: true, fixed: false }
		export const host = { msPageFooterInset: ref(12), msPageFooterKeyboard: ref(0) }
		const inject = key => host[key], safeMetrics = ref({ bottom: 34 })
		${webFragment(src, 'const pageFooterInset =', 'let isDestroyed =')}
		${webFragment(src, 'const effectiveSafeBottom =', 'const totalHeight =')}
		export { effectiveSafeBottom as bottom }
	`, m => {
		assert(m.bottom.value === 22, 'footer double inset')
		m.host.msPageFooterInset.value = 50
		assert(m.bottom.value === 0, 'negative residual')
		m.host.msPageFooterInset.value = 0
		m.host.msPageFooterKeyboard.value = 160
		assert(m.bottom.value === 0, 'keyboard double inset')
		m.props.fixed = true
		assert(m.bottom.value === 34, 'fixed inset lost')
		m.props.safeAreaInsetBottom = false
		assert(!m.bottom.value, 'inset opt-out ignored')
	})
})

await test('[P2A dropdown] empty menus synchronously cancel in-flight opens and finish closing once', async () => {
	const src = p2aSource('dropdown')
	const watchAt = src.lastIndexOf('watch(', src.indexOf('JSON.stringify([props.modelValue, sourceSlotCount()'))
	assert(watchAt > 0 && src.includes('v-if="normalizedMenus.length > 0 || overlayMounted"'), 'empty bar still mounted')
	await withP2aSnippet(`
		export let notify, flush, animSeq = 1, hideTimer = 7
		const props = {}, normalizedMenus = ref([]), initSelection = () => {}
		export const overlayMounted = ref(true), activeIndex = ref(2), isClosing = ref(true), events = []
		export const panelSlidIn = ref(true), draft = ref(['v1']), settleTimers = new Map([['v1', 1]])
		const emit = (...args) => events.push(args), clearTimeout = () => {}
		const watch = (read, cb, opts) => { notify = cb; flush = opts.flush }
		${webFragment(src, 'function clearHideTimer(', 'const effectiveCloseOnOverlay =')}
		${webFragment(src, 'function finishClose(', 'function close():')}
		${webFragment(src.slice(watchAt), 'watch(', 'onMounted(')}
	`, m => {
		m.notify()
		assert(m.flush === 'sync' && !m.overlayMounted.value && !m.isClosing.value && m.activeIndex.value === -1 &&
			!m.draft.value.length && !m.panelSlidIn.value && !m.settleTimers.size && m.hideTimer === -1, 'pending exit left state')
		m.notify()
		assert(m.animSeq > 2 && m.events.length === 1 && m.events[0].join() === 'close,2', 'stale open or duplicate close')
	})
})

await test('[P3 sign-board] named paper and ink plus opaque CSS space notation', async () => {
	const src = p2aSource('sign-board')
	await withP2aSnippet(`
		import { parseMsHexRgb, rgbToMsHex } from './color.ts'
		export const props = { transparent: false, backgroundColor: 'navy', strokeColor: '' }
		export const msConfig = { isDark: ref(false) }
		${webFragment(src, 'const effectiveBackgroundColor =', 'let activePenType:')}
		export { namedColors, opaqueRgb, effectiveStrokeColor, paperLuminance, contrastRatio, luminance }
	`, m => {
		for (const [paper, rgb, auto, dark] of [['navy', '0,0,128', '#ffffff', false], ['Ivory', '255,255,240', '#1d2129', true]]) {
			m.msConfig.isDark.value = dark
			m.props.backgroundColor = paper
			m.props.strokeColor = ''
			assert(m.opaqueRgb(paper)?.join() === rgb && m.effectiveStrokeColor.value === auto, 'wrong paper ' + paper)
			m.props.strokeColor = paper
			const ink = m.opaqueRgb(m.effectiveStrokeColor.value)
			assert(m.contrastRatio(m.paperLuminance.value, m.luminance(ink)) >= 4.5, 'same-color ink invisible')
		}
		for (const color of ['rgb(0 0 128)', 'rgb(0 0 128 / 1)', 'RGB(0 0 128/1.00)', 'rgba(0,0,128,1)']) {
			assert(m.opaqueRgb(color)?.join() === '0,0,128', 'missing opaque ' + color)
		}
		for (const color of ['rgb(0 0 128 / 0.5)', 'rgb(0, 0 128)', 'rgba(0,0,128,0)', '#0008', 'transparent', 'unknown']) {
			assert(m.opaqueRgb(color) === null, 'unexpected opaque ' + color)
		}
		for (const key of ['constructor', 'toString', 'valueOf', '__proto__']) {
			assert(m.opaqueRgb(key) === null, 'inherited color: ' + key)
		}
		Object.setPrototypeOf(m.namedColors, { inherited: '#fff' })
		assert(m.opaqueRgb('inherited') === null, 'prototype supplied an otherwise valid color')
		for (const shade of ['gray', 'lightgray', 'darkgray', 'dimgray', 'slategray', 'darkslategray']) {
			assert(m.opaqueRgb(shade).join() === m.opaqueRgb(shade.replace('gray', 'grey')).join(), 'grey alias ' + shade)
		}
	}, ['uni_modules/ms-ui/common/color.ts'])
})

await test('[P2A sign-board] real paper contrast, history recoloring and deferred canvas reset', async () => {
	const src = p2aSource('sign-board')
	assert(src.includes("'#7b7b82' : '#80838c'"), 'placeholder token drift')
	await withP2aSnippet(`
		import { parseMsHexRgb, rgbToMsHex } from './color.ts'
		export const props = { transparent: false, backgroundColor: '#f5f5f5', strokeColor: '' }
		export const msConfig = { isDark: ref(true) }, ctx = {}, strokes = [], touched = ref(true)
		export let resets = 0
		const STROKE = '#000000', resetSurface = () => resets++, drawMpPlaceholder = () => {}
		let active = {}, activeSamples = [{ x: 1, y: 1, time: 0 }], cssWidth = 100, cssHeight = 80
		const newInkShapes = () => ({}), finishInk = () => {}, paint = () => {}, inkDot = () => {}, beginInk = () => ({})
		const emit = () => {}, emitHistoryChange = () => {}, formField = { notifyBlur() {} }
		const uni = { getWindowInfo: () => ({ pixelRatio: 2 }) }, isDestroy = false
		export const canvasEl = { width: 200, offsetWidth: 160, offsetHeight: 80 }
		${webFragment(src, 'let redrawPending =', 'let activePenType:')}
		${webFragment(src, 'let activePenType:', 'let measuring =')}
		${webFragment(src, 'function endStroke(', 'function undo(')}
		${webFragment(src, 'function resize():', 'function initCanvas(')}
		export { effectiveStrokeColor, redrawAll, resize, endStroke, opaqueRgb }
	`, m => {
		assert(m.effectiveStrokeColor.value === '#1d2129', 'light paper followed dark host')
		m.redrawAll(); m.redrawAll(); m.resize()
		assert(!m.resets && m.canvasEl.width === 200, 'active stroke erased')
		m.endStroke()
		assert(m.strokes.length === 1 && m.resets === 1 && m.canvasEl.width === 320 && m.ctx.fillStyle === '#1d2129', 'stroke not replayed once')
		m.msConfig.isDark.value = false
		m.props.backgroundColor = 'rgb(20, 20, 20)'
		m.redrawAll()
		assert(m.ctx.fillStyle === '#ffffff', 'history used host instead of paper')
		for (let grey = 0; grey <= 255; grey++) {
			m.props.backgroundColor = 'rgb(' + [grey, grey, grey].join(',') + ')'
			for (const ink of ['', '#0052d9', '#001a00', '#fff', '#888']) {
				m.props.strokeColor = ink
				const lum = v => v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4
				const [r, g, b] = m.opaqueRgb(m.effectiveStrokeColor.value).map(lum)
				const a = 0.2126 * r + 0.7152 * g + 0.0722 * b, bg = lum(grey)
				assert((Math.max(a, bg) + 0.05) / (Math.min(a, bg) + 0.05) >= 4.5, 'low contrast ' + grey + ' ' + ink)
			}
		}
		m.props.transparent = true
		assert(m.effectiveStrokeColor.value === '#888', 'transparent ink overridden')
	}, ['uni_modules/ms-ui/common/color.ts'])
})

await test('[P3 popover] final side bounds, motion-free reveal and Android menu/text scroll heights', async () => {
	for (const platforms of componentPlatforms) {
		const src = preprocessIfdef(p2aSource('popover'), new Set(platforms))
		const android = platforms.includes('APP-ANDROID')
		const observerStart = src.lastIndexOf('watch(', src.indexOf('JSON.stringify([safeContent.value'))
		const contentObservers = sourceFragment(src.slice(observerStart), 'watch(', 'watch(')
		await withP2aSnippet(`
			const instance = {}, msConfig = { reducedMotion: ref(true) }, align = ref('center')
			const readMsViewportTopInset = () => 0, getMsSafeArea = () => ({ bottom: 0 })
			const uni = { getWindowInfo: () => ({ windowHeight: 360, windowWidth: 320, windowTop: 0 }) }
			const rendered = ref(true), phase = ref('measure'), basePlacement = ref('top'), flipped = ref(false)
			const posLeft = ref(0), posTop = ref(0), fixedWidth = ref(0), originX = ref(0), arrowLeft = ref(0)
			const winHRef = ref(360), bubbleMaxWidth = ref(240), resolvedTheme = ref('light')
			const hasSlot = () => slot, innerVisible = ref(true), clearAllTimers = () => {}
			let slot = false, updated, readProps, notify
			const onUpdated = fn => { updated = fn }
			const watch = (read, fn) => { readProps = read; notify = fn }
			const actionRows = ref([]), hasActions = computed(() => actionRows.value.length > 0), safeContent = ref('v1')
			const props = { showArrow: true, autoFlip: true, offset: 8 }, ticks = []
			const msNextTick = fn => ticks.push(fn), applyVisible = v => { rendered.value = v }
			let disposed = false, openSeq = 1, boxes
			export const bubbleRef = ref(null)
			const effectiveZIndex = ref(10), availableWidth = ref(296)
			${sourceFragment(src, 'const layerStyle =', 'const stackClass =')}
			let stretch = false
			const queryTriggerAndBubble = async () => {
				const width = stretch && fixedWidth.value ? parseFloat(layerStyle.value.width) : boxes[1].width
				return [boxes[0], { ...boxes[1], width }, boxes[2]]
			}
			${sourceFragment(src, 'const ARROW_SIZE =', 'const availableWidth =')}
			${sourceFragment(src, 'function bubbleClass(', 'const contentStyle =')}
			${sourceFragment(src, 'function computeAndReveal(', 'function startOpen(')}
			${sourceFragment(src, 'function reposition(', 'function onTriggerTap(')}
			${contentObservers}
			export async function refresh(content, useSlot, height, width = 140, stretched = false) {
				const before = readProps()
				safeContent.value = content
				slot = useSlot
				stretch = stretched
				boxes[1].width = width
				boxes[1].height = height
				if (before !== readProps()) notify()
				await updated()
				await Promise.resolve()
				const changed = phase.value === 'measure'
				for (let i = 0; ticks.length && i < 6; i++) { await ticks.shift()(); updated() }
				if (ticks.length) throw new Error('slot remeasure loop')
				return { changed, className: bubbleClass(), top: posTop.value, open: phase.value === 'open' }
			}
			export async function place(top, bottom, height, count, preferred, flip, menuH) {
				props.autoFlip = flip; basePlacement.value = preferred
				actionRows.value = Array(count).fill({}); rendered.value = true
				boxes = [{ top, bottom, left: 80, width: 60 }, { width: 140, height }, { height: menuH }]
				reposition(); updated()
				await ticks.shift()()
				const pre = phase.value
				updated()
				for (let i = 0; ticks.length && i < 6; i++) { await ticks.shift()(); updated() }
				if (ticks.length) throw new Error('reveal loop')
				return { pre, open: rendered.value && phase.value === 'open', top: posTop.value, flipped: flipped.value,
					cap: bubbleHeightLimit.value, menu: actionScrollStyle.value, text: plainScrollStyle.value, scroll: plainOverflow.value }
			}
		`, async m => {
			for (const [top, bottom, side, flip, above] of [[158, 202, 'top', true, true], [120, 164, 'top', true, false],
				[202, 246, 'bottom', true, true], [120, 164, 'top', false, true], [202, 246, 'bottom', false, false]]) {
				const cap = (above ? top - 12 : 348 - bottom) - 14
				for (const rows of [40, 0]) {
					const r = await m.place(top, bottom, 1610, rows, side, flip, 1600)
					assert(r.scroll === (rows === 0), 'wrong overflow branch')
					assert(r.open && r.pre === 'pre' && r.flipped === (above !== (side === 'top')), platforms + ' premature reveal/flip')
					assert(r.cap === cap && r.top >= 12 && r.top + cap + 6 <= 348 &&
						(above ? r.top + cap + 6 === top - 8 : r.top === bottom + 8), 'overlap or arrow gap ' + JSON.stringify(r))
					const style = rows ? r.menu : r.text, limit = (cap - (rows ? 10 : 18)) + 'px'
					assert(style['max-height'] === limit && (!android || style.height === limit), 'wrong scroll region ' + limit)
				}
			}
			const small = await m.place(200, 240, 90, 2, 'top', true, 80)
			assert(!small.flipped && small.top === 96 && (!android || small.menu.height === '80px'), 'short menu stretched')
			if (android) {
				const measured = await m.place(200, 240, 90, 2, 'top', true, 96)
				assert(measured.top === 80 && measured.menu.height === '96px', 'measured rows ignored')
				const estimated = await m.place(200, 240, 0, 2, 'top', true, 0)
				assert(estimated.top === 96 && estimated.menu.height === '80px', 'missing row fallback')
			}
			await m.place(200, 240, 38, 0, 'top', true, 0)
			const long = await m.refresh('v2'.repeat(500), false, 450)
			assert(long.open && long.changed && long.className.includes('--scroll') && long.top === 12, 'long text lost scroll')
			const short = await m.refresh('v1', false, 38)
			assert(short.open && short.changed && !short.className.includes('--scroll') && short.top === 148, 'stale plain text size')
			const added = await m.refresh('v1', true, 60)
			const stable = await m.refresh('v1', true, 60)
			const resized = await m.refresh('v1', true, 100)
			const wider = await m.refresh('v1', true, 100, 170)
			assert(wider.changed, 'real slot width change was ignored')
			await m.refresh('v1', false, 38)
			const stretched = await m.refresh('v1', true, 60, 140, true)
			assert(stretched.open && stretched.changed, 'stretch fixture did not open')
			for (let i = 0; i < 10; i++) {
				const same = await m.refresh('v1', true, 60, 140, true)
				assert(!same.changed && same.open, 'fixed-width parent update triggered reposition ' + i)
			}
			if (!platforms.includes('MP-WEIXIN')) {
				m.bubbleRef.value = { offsetWidth: 142, offsetHeight: 60 }
				const scaled = await m.refresh('v1', true, 55, 131)
				assert(!scaled.changed, 'animation transform mistaken for content resize')
				m.bubbleRef.value = null
			}
			assert((await m.refresh('v1', true, 60, 140)).changed, 'rendered width shrink was ignored')
			const removed = await m.refresh('v1', false, 38)
			assert(added.changed && added.top === 126 && !stable.changed && resized.changed && resized.top === 86 &&
				removed.changed && removed.top === 148, 'slot replacement or size change lost')
			const tight = await m.place(34, 326, 500, 20, 'top', true, 800)
			assert(!tight.open || tight.top + tight.cap + 6 <= 34, 'tight viewport overlaps trigger')
			const none = await m.place(13, 347, 500, 20, 'bottom', true, 800)
			assert(!none.open, 'no room even for arrow')
		})
		assert(/<scroll-view[^>]*:style="plainScrollStyle"[^>]*>\s*<text[^>]*>\{\{ safeContent \}\}/.test(src), 'plain text clipped')
	}
})

await test('[P2A popover] measured viewport excludes safe areas and arrow, Web windowTop counted once', async () => {
	const src = p2aSource('popover')
	globalThis.uni = { getWindowInfo: () => ({ windowHeight: 400, windowWidth: 320, windowTop: 0, safeAreaInsets: { top: 40, bottom: 34 } }) }
	await withP2aSnippet(`
		import { getMsSafeArea, readMsViewportTopInset } from './safe-area.ts'
		export const props = { showArrow: true }
		const winHRef = ref(400), bubbleMaxWidth = ref(220), hasActions = ref(true)
		${webFragment(src, 'const ARROW_SIZE =', 'const availableWidth =')}
		${webFragment(src, 'const bubbleMaxHeight =', 'const contentStyle =')}
		export { verticalBounds, clampTop, bubbleStyle, actionScrollStyle }
	`, m => {
		const { minY, maxY, arrowH } = m.verticalBounds(400)
		assert(minY === 52 && maxY === 354 && arrowH === 6, 'wrong safe bounds')
		assert(m.bubbleStyle()['max-height'] === '296px' && m.actionScrollStyle.value['max-height'] === '286px', 'oversized menu')
		assert(m.clampTop(-90, 80, minY, maxY, 0) === 52 && m.clampTop(390, 80, minY, maxY, 0) === 274, 'vertical clipping')
		m.props.showArrow = false
		globalThis.uni.getWindowInfo = () => ({ windowTop: 44, safeAreaInsets: { top: 40, bottom: 0 } })
		const next = m.verticalBounds(400)
		assert(next.minY === 12 && m.clampTop(0, 20, next.minY, next.maxY, 44) === 56 &&
			m.bubbleStyle()['max-height'] === '376px', 'stale cap or double Web inset')
	}, WINDOW_FILES)
	assert(src.includes('Math.min(popH, bubbleHeightLimit.value) + arrowH') && src.includes('clampTop(rawTop, totalH'), 'cap not used in placement')
})

await test('[P3 barrage] one hook pair per page across 100 mount/unmount cycles, no retained callbacks', async () => {
	const src = p2aSource('barrage')
	await withP2aSnippet(`
		${readUi('components/ms-barrage/page-lifecycle.ts')}
		export function count(root) { return pages.get(root).listeners.size }
		export function mount(root, host) {
			const instance = { root, proxy: { $page: host } }
			const hooks = root ?? host
			const onPageHide = fn => hooks.hide.push(fn), onPageShow = fn => hooks.show.push(fn)
			let pageHidden = false, userPaused = false, isDestroy = false, gen = 0, dispose
			const events = [], pauseTimeline = () => events.push('hide'), resumeTimeline = () => events.push('show')
			const onBeforeUnmount = fn => { dispose = fn }, clearAllTimers = () => {}
			${webFragment(src, 'const pageRoot =', 'function replay(')}
			${webFragment(src, 'onBeforeUnmount(', 'defineExpose(')}
			return { events, dispose }
		}
	`, m => {
		const page = { hide: [], show: [] }, dialog = { hide: [], show: [] }
		for (let i = 0; i < 100; i++) {
			const item = m.mount(page)
			assert(page.hide.length === 1 && page.show.length === 1 && m.count(page) === 1, 'hook growth at ' + i)
			page.hide[0](); page.show[0]()
			assert(item.events.join() === 'hide,show', 'wrong dispatch at ' + i)
			item.dispose()
			assert(m.count(page) === 0, 'listener retained at ' + i)
		}
		page.hide[0]()
		const a = m.mount(page), b = m.mount(page, {}), c = m.mount(dialog, page)
		assert(m.count(page) === 2 && m.count(dialog) === 1 && !c.events.length, 'host pages merged')
		a.dispose(); page.show[0](); dialog.hide[0]()
		assert(a.events.join() === 'hide' && b.events.join() === 'hide,show' && c.events.join() === 'hide',
			'hidden mount, detached listener or dialog isolation failed')
		b.dispose(); c.dispose()
		assert(!m.count(page) && !m.count(dialog) && page.hide.length === 1 && page.show.length === 1, 'page callbacks leaked')
		const fallback = m.mount(null, page)
		assert(m.count(page) === 1 && page.hide.length === 1, 'missing proxy fallback')
		fallback.dispose()
		assert(!m.count(page), 'proxy fallback retained callbacks')
	})
})

await test('[P2A barrage] page suspension freezes active and queued tracks independently of manual pause', async () => {
	const src = p2aSource('barrage')
	await withP2aSnippet(`
		import { msSafeArray, msSafeRecord } from './runtime-safe.ts'
		const props = { height: 120, paused: false, list: ['v1', 'v2'], speed: 80, trackGap: 28, rows: 1 }
		export const events = [], timers = new Map()
		let clock = 1000, sequence = 0
		const Date = { now: () => clock }, emit = (...args) => events.push(args)
		const setTimeout = (fn, ms) => { const key = ++sequence; timers.set(key, { fn, at: clock + ms }); return key }
		const clearTimeout = key => timers.delete(key)
		export function advance(ms) {
			const end = clock + ms
			while (true) {
				const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0]
				if (!next || next[1].at > end) break
				clock = next[1].at; timers.delete(next[0]); next[1].fn()
			}
			clock = end
		}
		export let hide, show
		const onPageHide = fn => { hide = fn }, onPageShow = fn => { show = fn }
		const instance = { root: {} }
		${readUi('components/ms-barrage/page-lifecycle.ts')}
		${webFragment(src, 'const layerW =', 'const rootClass =')}
		${webFragment(src, 'const validList =', 'function onItemTap(')}
		${webFragment(src, 'function itemStyle(', 'function textStyle(')}
		export { isPaused, items, rebuild, tlNow, itemStyle, freeze, resume, replay, push }
	`, m => {
		m.rebuild(); m.advance(300)
		const [live, queued] = m.items.value
		assert(live.run && !queued.run && m.itemStyle(live)['transition-property'] === 'transform', 'fixture did not start')
		m.hide(); m.hide()
		const t = m.tlNow(), left = live.frozenLeft, remain = live.remain
		m.advance(30000)
		assert(m.tlNow() === t && m.timers.size === 0 && !m.events.length && m.isPaused.value &&
			m.itemStyle(live)['transition-duration'] === '0ms' && left < 375 && remain < live.duration, 'hidden timeline ran')
		m.show(); m.hide(); m.show(); m.show(); m.advance(48)
		assert(!m.isPaused.value && !live.hold && live.frozenLeft === left && live.remain === remain && !m.events.length,
			'resume drift or spurious model update')
		m.advance(1100)
		assert(queued.run, 'queued item never resumed')
		m.freeze(); m.hide(); m.show()
		assert(m.isPaused.value && !m.timers.size, 'page show overrode manual pause')
		m.hide(); m.resume(); m.push('v3'); m.replay()
		assert(!m.timers.size && m.isPaused.value, 'hidden replay scheduled work')
		m.show(); m.advance(20000)
		assert(!m.items.value.length && !m.timers.size && m.events.filter(([name]) => name === 'complete').length === 1,
			'completion lost or duplicated')
	}, [RUNTIME_FILE])
})

await test('[P2A slots] slot changes are read at render time and actions-only headers stay compact', async () => {
	const input = p2aSource('china-input', 'kits')
	for (const [src, name] of [[p2aSource('popover'), 'content'], [input, 'action']]) {
		const setup = src.indexOf('const slots = useSlots()')
		assert(setup >= 0 && src.indexOf('function hasSlot(') > setup &&
			!/computed\(\(\)[^\n]*=>\s*slots\[/.test(src), name + ' slot is cached or declared out of order')
		assert(src.slice(src.indexOf('<template>')).includes("hasSlot('" + name + "')"), name + ' slot guard missing')
		const fn = sourceFragment(src, 'function hasSlot(', '\n\t}') + '\n}'
		await withP2aSnippet('export const slots = {}\nexport ' + fn, m => {
			assert(!m.hasSlot(name), name + ' initially present')
			m.slots[name] = () => {}
			assert(m.hasSlot(name), name + ' addition missed')
			delete m.slots[name]
			assert(!m.hasSlot(name), name + ' removal missed')
		})
	}
	const head = sourceFragment(input, '.ms-china-input__head {', '\n\t}')
	const actions = sourceFragment(input, '.ms-china-input__head--actions-only {', '\n\t}')
	assert(!/flex:\s*1\b/.test(head + actions) && !head.includes('justify-content: flex-end') &&
		head.includes('justify-content: space-between') && actions.includes('justify-content: flex-end') &&
		input.includes("showLabel ? 'ms-china-input__head' : 'ms-china-input__head ms-china-input__head--actions-only'"),
		'header expands vertically or misaligns actions')
})

await test('[P2A china-input] inherited label stays accessible and explicit labels remain visible', async () => {
	const src = p2aSource('china-input', 'kits')
	assert(src.includes('v-if="showLabel" class="ms-china-input__label-row"') &&
		sourceFragment(src, '.ms-china-input__form-surface {', '\n\t}').includes('var(--ms-color-bg,'), 'form styles not bound')
	await withP2aSnippet(`
		export const props = { label: '' }, formField = { inFormItem: false }
		const msConfig = { t: key => key }, effectiveMode = ref('phone'), effectiveDisabled = ref(false)
		const focused = ref(false), kbOpen = ref(false), shouldShowError = ref(false), activePlateIndex = ref(-1)
		${webFragment(src, 'const showLabel =', 'const resolvedPlaceholder =')}
		${webFragment(src, 'const boxClass =', 'const maskBtnClass =')}
		${webFragment(src, 'function plateCellClass(', 'function commit(')}
		export { showLabel, resolvedLabel, boxClass, plateCellClass }
	`, m => {
		assert(m.showLabel.value && !m.boxClass.value.includes('form-surface'), 'standalone label or surface changed')
		m.formField.inFormItem = true
		assert(!m.showLabel.value && m.resolvedLabel.value && m.boxClass.value.includes('form-surface') &&
			m.plateCellClass(0, '').includes('form-surface'), 'duplicate label or missing form surface')
		m.props.label = 'v1'
		assert(m.showLabel.value && m.resolvedLabel.value === 'v1', 'explicit label hidden')
	})
})

await test('[P2A chart/countdown] opt-out border and overlay separators use declared defaults and scoped classes', async () => {
	const chart = p2aSource('chart', 'chart'), countdown = p2aSource('countdown')
	assert(chart.includes('bordered: true') && !sourceFragment(chart, '.ms-chart {', '\n\t}').includes('border-width') &&
		sourceFragment(chart, '.ms-chart--bordered {', '\n\t}').includes('border-width: 1px'), 'chart border escaped modifier')
	assert(countdown.includes("separatorTone: 'default'") &&
		sourceFragment(countdown, '.ms-countdown__split--on-overlay {', '\n\t}').includes('--ms-color-on-overlay'), 'overlay token')
	await withP2aSnippet(`
		export const props = { bordered: true, customClass: '', separatorTone: 'default', splitWithUnit: false }
		const normTheme = ref('default'), normSize = ref('md'), segments = ref([{}])
		${webFragment(chart, 'const rootClass =', 'const canvasStyle =')}
		${webFragment(countdown, 'const usePlain =', 'const rootClass =')}
		${webFragment(countdown, 'function splitClassAt(', 'function clearTimer(')}
		export { rootClass, usePlain, splitClassAt }
	`, m => {
		assert(m.rootClass.value.includes('ms-chart--bordered') && m.usePlain.value &&
			!m.splitClassAt(0).includes('on-overlay'), 'default rendering')
		m.props.bordered = false
		m.props.separatorTone = 'on-overlay'
		assert(!m.rootClass.value.includes('bordered') && !m.usePlain.value && m.splitClassAt(0).includes('on-overlay'), 'opt-in rendering')
		m.props.splitWithUnit = true
		assert(m.splitClassAt(0).includes('--unit') && m.splitClassAt(0).includes('on-overlay'), 'overlay unit')
	})
})

// H1 — exercise the production callbacks with explicitly ordered platform events.
await test('[H1 feedback] native and host ownership, replacement, re-entry and late dialog failure', async () => {
	const calls = [], releases = []
	let fail
	globalThis.uni = {
		showLoading: o => calls.push('N+' + o.title), hideLoading: () => calls.push('N-L'),
		showToast: o => calls.push('N+' + o.title), hideToast: () => calls.push('N-T'),
		openDialogPage(o) { fail = o.fail; return {} }, closeDialogPage() {},
	}
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const fb = await env.importMod('feedback.ts')
		const host = id => ({
			showToast(o, release) { calls.push(id + '+' + o.message); releases.push(release) },
			hideToast() { calls.push(id + '-') },
		})
		const a = host('A'), b = host('B')
		const check = expected => {
			const actual = calls.splice(0).join()
			assert(actual === expected, 'feedback routing expected ' + expected + ', got ' + actual)
		}
		fb.configureMsFeedback({ useDialogPage: false })
		fb.msLoading('v1')
		fb.msToast('v2')
		fb.registerMsFeedbackHost(a)
		fb.msHideLoading()
		fb.msHideToast()
		check('N+v1,N+v2,N-L,N-T')
		for (const [show, hide] of [[fb.msLoading, fb.msHideLoading], [fb.msToast, fb.msHideToast]]) {
			fb.activateMsFeedbackHost(a)
			show('v1')
			fb.activateMsFeedbackHost(b)
			hide(); hide()
			check('A+v1,A-')
		}
		fb.msLoading('v1'); fb.msToast('v2'); fb.msHideLoading()
		check('B+v1,B+v2')
		fb.msLoading('v3'); fb.msHideToast()
		releases.at(-3)()
		fb.msHideLoading()
		check('B+v3,B-')
		fb.msLoading('v1'); fb.activateMsFeedbackHost(a); fb.msLoading('v2')
		fb.unregisterMsFeedbackHost(a); fb.msHideLoading()
		check('B+v1,B-,A+v2,A-')
		fb.configureMsFeedback({ useDialogPage: true })
		fb.msLoading('v1'); fb.msLoading('v2'); fail(); fail()
		fb.activateMsFeedbackHost(a)
		fb.msHideLoading()
		check('B+v2,B-')
		fb.configureMsFeedback({ useDialogPage: false })
		a.hideToast = () => { calls.push('A-'); fb.activateMsFeedbackHost(b); fb.msLoading('v2') }
		fb.msLoading('v1'); fb.msHideLoading(); fb.msHideLoading()
		check('A+v1,A-,B+v2,B-')
		fb.msToast('v1'); releases.at(-1)(); fb.msHideToast()
		check('B+v1')
	} finally { env.cleanup() }
})

await test('[H1 feedback] close both layers without swallowing a reentrant replacement', async () => {
	const src = readUi('common/feedback.ts')
	await withP2aSnippet(`
		const fallbackGeneration = { toast: 1, loading: 1 }, fallbackOwners = new Map()
		const activeToastSessionId = 'toast', activeLoadingSessionId = 'loading'
		export const calls = []
		export function seed(kind, reenter) {
			fallbackOwners.set(kind, { kind, generation: 1, target: 'host', host: { hideToast: () => calls.push('old') } })
			replace = reenter
		}
		let replace = false
		function closeMsFeedbackDialogSession(kind) {
			calls.push(kind)
			if (replace === 'throw') throw Error('v1')
			if (replace) {
				replace = false
				beginFeedback(kind)
				fallbackOwners.set(kind, { kind, generation: fallbackGeneration[kind], target: 'host', host: { hideToast: () => calls.push('new') } })
			}
			return true
		}
		${webFragment(src, 'function dismissFallback(', 'function showFallback(')}
		${webFragment(src, 'export function msHideToast(', 'export function msLoading(')}
		${webFragment(src, 'export function msHideLoading(', 'export function msModal(')}
		export { fallbackOwners }
	`, m => {
		for (const [kind, hide] of [['toast', m.msHideToast], ['loading', m.msHideLoading]]) {
			m.seed(kind, false); hide()
			assert(m.calls.splice(0).join() === kind + ',old' && !m.fallbackOwners.size, 'residual fallback ' + kind)
			m.seed(kind, 'throw')
			try { hide() } catch (e) { assert(e.message === 'v1', 'unexpected close failure') }
			assert(m.calls.splice(0).join() === kind + ',old' && !m.fallbackOwners.size, 'throw stranded fallback ' + kind)
			m.seed(kind, true); hide()
			assert(m.calls.splice(0).join() === kind + ',old' && m.fallbackOwners.has(kind), 'new fallback swallowed ' + kind)
			hide()
			assert(m.calls.splice(0).join() === kind + ',new', 'new owner lost')
		}
	})
})

await test('[H1 feedback-host] disposal releases ownership before unregister and prevents reactivation', async () => {
	const env = await loadModulesForPlatform(['WEB'], COMMON_FILES)
	try {
		const src = p2aSource('feedback-host')
		const fb = await env.importMod('feedback.ts')
		const host = await env.importSnippet(`
			import { ref, watch } from './vue-stub.mjs'
			import { activateMsFeedbackHost, unregisterMsFeedbackHost } from './feedback.ts'
			const msSafeNumber = (v, d) => v ?? d, msSafeRecord = v => v
			const showModal = () => {}, showActionSheet = () => {}, unregisterParentBridge = null
			let dispose
			const onBeforeUnmount = fn => dispose = fn
			${webFragment(src, 'const toastMounted =', 'const registerWithParentPage =')}
			${webFragment(src, 'function showToast(', 'function showLoading(')}
			${webFragment(src, 'const hostImpl:', 'function onModalConfirm(')}
			${webFragment(src, 'onBeforeUnmount(() =>', 'defineExpose(')}
			export { activateFeedbackHost, deactivateFeedbackHost, toastVisible, hideToast, dispose }
		`)
		fb.configureMsFeedback({ useDialogPage: false })
		host.activateFeedbackHost(); fb.msLoading('v1'); host.deactivateFeedbackHost()
		assert(!host.toastVisible.value && !fb.getMsFeedbackHostCount(), 'live host still blocking')
		host.activateFeedbackHost(); fb.msLoading('v2')
		assert(host.toastVisible.value, 'host did not show loading')
		host.dispose(); fb.msHideLoading()
		assert(!fb.getMsFeedbackHostCount() && host.toastVisible.value, 'teardown mutated toast state')
		host.activateFeedbackHost(); host.hideToast()
		assert(!fb.getMsFeedbackHostCount() && host.toastVisible.value, 'disposed host remained active')
	} finally { env.cleanup() }
})

await test('[H1 sign-board] two complete strokes share a delayed measurement without merging fingers', async () => {
	const src = p2aSource('sign-board')
	await withP2aSnippet(`
		const ctx = {}, instance = { proxy: {} }, effectiveDisabled = ref(false), isDestroy = false
		let left = 0, top = 0, measureSeq = 0, clock = 0, active = null, activeSamples = []
		const Date = { now: () => ++clock }, touched = ref(false), STROKE = 'v1', effectiveStrokeColor = ref('v1')
		const props = { strokeColor: '', strokeWidth: 2 }, resolvePenType = () => 'pen', beginInk = () => ({})
		const newInkShapes = () => ({}), inkDot = () => {}, paint = () => {}, finishInk = () => {}, extendInk = () => true
		const resizePending = false, redrawPending = false, emitHistoryChange = () => {}
		const formField = { notifyChange() {}, notifyBlur() {} }, emit = name => events.push(name)
		export const events = [], queries = []
		const uni = {
			createSelectorQuery: () => ({ in() {return this}, select() {return this}, boundingClientRect() {return this}, exec(cb) {queries.push(cb)} }),
			getWindowInfo: () => ({ windowTop: 2 })
		}
		${webFragment(src, 'let activePenType:', 'const touched =')}
		${webFragment(src, 'function startStroke(', 'function replayStroke(')}
		${webFragment(src, 'function pointerDown(', 'function clearBoard(')}
		export { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel, fingerId, active, strokes, queued, instance, uni, measuring }
	`, m => {
		const touch = (identifier, x) => ({ identifier, clientX: x, clientY: x + 4 })
		const evt = t => ({ touches: [t], changedTouches: [t] })
		for (const id of [1, 2]) {
			const t = touch(id, 10 * id), other = touch(9, 90)
			m.onTouchStart(evt(t))
			m.onTouchStart({ touches: [t, other], changedTouches: [other] })
			m.onTouchMove(evt(other)); m.onTouchEnd(evt(other))
			m.onTouchMove(evt(touch(id, t.clientX + 3)))
			m.onTouchEnd(evt(touch(id, t.clientX + 4)))
		}
		assert(m.queries.length === 1 && !m.strokes.length, 'unexpected query or early stroke')
		assert(m.queued.map(op => op.kind + op.fingerId).join() === 'start1,move1,end1,start2,move2,end2', 'lost operation identity')
		const times = m.queued.filter(op => op.kind !== 'end').map(op => op.time)
		m.queries[0]([{ left: 5, top: 6 }])
		const samples = m.strokes.flatMap(s => s.samples)
		assert(m.events.join() === 'start,end,start,end' && m.strokes.length === 2, 'lost stroke boundary')
		assert(samples.map(p => p.x).join() === '5,8,15,18' && samples[0].y === 6 &&
			samples.map(p => p.time).join() === times.join(), 'wrong offsets or replay clock')
		const create = m.uni.createSelectorQuery, next = evt(touch(3, 40))
		m.instance.proxy = null
		m.onTouchStart(next)
		assert(!m.measuring && !m.queued.length && m.queries.length === 1, 'missing proxy kept the pen locked')
		m.instance.proxy = {}
		let late
		for (const stage of ['create', 'exec']) {
			m.uni.createSelectorQuery = () => {
				if (stage === 'create') throw Error('v1')
				return { ...create(), exec(cb) { late = cb; throw Error('v2') } }
			}
			m.onTouchStart(next)
			assert(!m.measuring && !m.queued.length, 'sync selector failure left pending strokes')
		}
		m.uni.createSelectorQuery = create
		m.onTouchStart(next); m.onTouchEnd(next)
		late([])
		assert(m.measuring && m.queued.length === 2, 'failed selector stole new stroke')
		m.queries[1]([{ left: 5, top: 6 }])
		assert(!m.measuring && m.strokes.length === 3 && m.strokes[2].samples[0].x === 35, 'next stroke blocked')
		assert(src.split('@touchcancel="onTouchCancel"').length === 3, 'both sign surfaces must handle cancellation')
		const pen = touch(4, 50), other = touch(5, 60)
		m.onTouchStart(evt(pen))
		m.onTouchCancel({ touches: [pen], changedTouches: [other] })
		assert(m.fingerId === 4 && m.queued.length === 1, 'other finger cancelled the pen')
		m.queries[2]([{ left: 5, top: 6 }])
		assert(m.active != null, 'pen did not start after measurement')
		m.onTouchCancel({ touches: [], changedTouches: [] })
		m.onTouchCancel({ touches: [], changedTouches: [] })
		assert(m.fingerId === -1 && m.active == null && m.events.slice(-2).join() === 'start,end', 'empty cancel stranded the stroke')
		m.onTouchStart(evt(pen))
		m.onTouchCancel({ changedTouches: [other] })
		assert(m.fingerId === -1 && m.queued.map(op => op.kind + op.fingerId).join() === 'start4,end4',
			'cancel without matching changed touch lost the pending pen')
		m.queries[3]([{ left: 5, top: 6 }])
		assert(m.active == null && m.strokes.length === 5, 'cancelled pen did not finish after measurement')
		for (const cancel of [null, { touches: null, changedTouches: null }]) {
			m.onTouchStart(evt(pen))
			m.onTouchCancel(cancel)
			m.onTouchCancel(cancel)
			const end = m.queued[1]
			assert(m.fingerId === -1 && m.queued.length === 2 && end.kind === 'end' && end.fingerId === 4 &&
				end.clientX === 0 && end.clientY === 0, 'missing cancel data did not queue exactly one end')
			m.queries.at(-1)([{ left: 5, top: 6 }])
			assert(!m.measuring && !m.queued.length && m.active == null && m.events.slice(-2).join() === 'start,end',
				'cancel during measurement left an active stroke')
		}
	})
	await withP2aSnippet(`
		const canvasId = 'v1', instance = { proxy: {} }, isDestroy = false
		const msConfig = { t: key => key }, showMsToast = o => failures.push(o.message)
		export const failures = [], uni = { getWindowInfo: () => ({ pixelRatio: 1 }) }
		${webFragment(src, 'function initCanvas(', 'watch([winWidth, winHeight')}
		export { initCanvas }
	`, m => {
		for (const getContext of [() => null, () => ({ canvas: null }), () => { throw Error('v1') }]) {
			m.uni.createCanvasContextAsync = o => o.success({ getContext })
			m.initCanvas()
		}
		assert(m.failures.length === 3 && m.failures.every(key => key === 'signBoardInitFailed'), 'missing nullable canvas guards')
	})
})

await test('[H1 graph] bounded retry, redraw, stale acquire settlement and disposal', async () => {
	const src = p2aSource('graph', 'graph')
	await withP2aSnippet(`
		const instance = { proxy: {} }, canvasId = 'v1', isEmpty = ref(false)
		let readyEmitted = false, gone = false, mounted = true, pendingRedraw = false, timer = 0
		export const requests = [], paints = [], timers = new Map(), uni = { createCanvasContextAsync: o => requests.push(o) }
		let clock = 0, drawTimer = -1, drawDue = 0, displayShiftX = 0, displayShiftY = 0, panX = 0, panY = 0, scale = 1, needRelayout = false
		const Date = { now: () => clock }, FRAME_MS = 16, props = { haptic: false }
		const setTimeout = (fn, delay) => { timers.set(++timer, {fn, delay}); return timer }
		const clearTimeout = id => timers.delete(id), paint = c => paints.push(c)
		${webFragment(src, 'let boardCtx:', 'const validEdges =')}
		${webFragment(src, 'function dropBoard()', 'function drawThrottled(')}
		${webFragment(src, 'function fit()', 'function keyPart(')}
		export function tick() { const [id, t] = timers.entries().next().value; timers.delete(id); clock += t.delay; t.fn(); return t.delay }
		export function dispose() { gone = true; mounted = false; dropBoard() }
		export function invalidate() { boardGen++ }
		export { draw, scheduleDraw, fit, dropBoard, asking, acquireRetryTimer }
	`, m => {
		let attempts = 0
		const create = m.uni.createCanvasContextAsync, good = { getContext: () => ({ canvas: {} }) }
		m.uni.createCanvasContextAsync = () => { attempts++; throw Error('v1') }
		m.draw()
		assert(!m.asking && m.tick() === 64 && attempts === 2 && !m.timers.size, 'sync throw lock or retry loop')
		m.uni.createCanvasContextAsync = create
		for (const phase of ['timer', 'asking', 'fit', 0, 40, 60, 80]) {
			m.dropBoard(); m.draw(); m.requests.shift().fail()
			if (phase !== 'timer') m.tick()
			if (typeof phase === 'number') {
				m.scheduleDraw(phase); m.scheduleDraw(phase)
				assert(m.tick() === phase, 'explicit invalidation timer was lost')
			} else if (phase === 'fit') m.fit()
			else { m.draw(); m.draw() }
			if (phase === 'timer') m.tick()
			assert(m.requests.length === 1 && !m.timers.size, phase + ' duplicated acquisition')
			m.requests.shift().fail()
			assert(!m.asking && m.timers.size === 1, phase + ' lost the new retry budget')
			m.tick()
			assert(m.asking && m.requests.length === 1, phase + ' did not retry')
			m.requests.shift().fail()
			assert(!m.asking && !m.timers.size && !m.requests.length, phase + ' granted an infinite retry')
		}
		m.dropBoard(); m.draw(); m.draw()
		m.requests.shift().success({ getContext() { throw Error('v2') } })
		assert(!m.asking && m.tick() === 16 && m.asking, 'pending draw or getContext failure lost')
		const old = m.requests.shift()
		m.dropBoard(); m.draw()
		old.fail(); old.success(good)
		assert(m.asking && !m.timers.size && !m.paints.length && m.requests.length === 1, 'stale fail unlocked new request')
		m.draw(); m.requests.shift().success(good)
		assert(m.paints.length === 1 && !m.asking && m.tick() === 16 && m.paints.length === 2 &&
			!m.timers.size && !m.requests.length, 'pending redraw lost or re-acquired the canvas')
		for (const settle of ['fail', 'success']) {
			m.dropBoard(); m.draw(); m.dropBoard(); m.dropBoard()
			m.requests.shift()[settle](good)
			assert(m.asking && m.requests.length === 1, 'stale settlement failed to wake new canvas')
			m.requests.shift().success({ getContext: () => null })
			assert(!m.asking && m.timers.size === 1, 'null context did not retry')
		}
		m.invalidate(); m.tick()
		assert(m.acquireRetryTimer === -1 && !m.requests.length, 'stale retry left a timer handle')
		m.dropBoard(); m.draw(); m.requests.shift().fail()
		const stale = m.timers.get(m.acquireRetryTimer)
		m.dropBoard(); m.draw(); m.requests.shift().fail()
		const current = m.acquireRetryTimer
		stale.fn()
		assert(m.acquireRetryTimer === current && m.timers.has(current), 'old retry cleared the new handle')
		m.dispose()
		assert(!m.timers.size && m.acquireRetryTimer === -1, 'acquire timer survived teardown')
	})
})

await test('[H1 tabbar] Harmony glass and fixed placeholder use the uncovered inset only', async () => {
	const src = p2aSource('tabbar')
	assert(/\/\* #ifdef APP-HARMONY \*\/\s*backdrop-filter: blur\(18px\);\s*\/\* #endif \*\//.test(src), 'missing Harmony blur')
	await withP2aSnippet(`
		export const props = { fixed: true, shape: 'normal', safeAreaInsetBottom: true, blur: true }
		export const pageFooterInset = ref(12), pageFooterKeyboard = ref(0), msConfig = { allowGlass: ref(true) }
		const normalized = ref([{}]), safeMetrics = ref({ bottom: 34 }), BASE_BAR_HEIGHT = 50, ROUND_BOTTOM_GAP = 6
		${webFragment(src, 'const effectiveSafeBottom =', 'const rootClass =')}
		${webFragment(src, 'const placeholderStyle =', 'function itemClass(')}
		export { placeholderStyle, totalHeight, effectiveBlur }
	`, m => {
		const height = () => m.placeholderStyle.value.height
		assert(m.effectiveBlur.value && m.totalHeight.value === 84 && height() === '72px', 'fixed bar or placeholder drift')
		m.msConfig.allowGlass.value = false
		m.pageFooterInset.value = 60
		assert(!m.effectiveBlur.value && height() === '50px', 'glass opt-out or inset clamp')
		m.pageFooterInset.value = 12
		m.props.fixed = false
		assert(height() === '72px' && m.totalHeight.value === 72, 'non-fixed inset subtracted twice')
	})
})

function modalSource(platform) {
	// Include template and SCSS conditional directives in the same platform pass as the script.
	const src = p2aSource('modal-page').replace(/(?:<!--|\/\*)\s*(#(?:ifdef|ifndef|endif)\b[^\n]*?)\s*(?:-->|\*\/)/g, '// $1')
	return preprocessIfdef(src, new Set(platform.startsWith('APP-') ? ['APP', platform] : [platform]))
}

await test('[H3 modal-page] public methods and non-Harmony mounting, positioning and entry timing', async () => {
	for (const platform of ['APP-ANDROID', 'APP-IOS', 'WEB', 'MP-WEIXIN', 'APP-HARMONY']) {
		const src = modalSource(platform)
		assert(/defineExpose\(\{\s*open,\s*close,\s*\}\)/.test(src), platform + ' changed modal methods')
		assert(src.includes('v-if="mountRoot"') && !src.includes('mountContent'), platform + ' extra slot mount guard')
		const css = sourceFragment(src, '.ms-modal-page {', '.ms-modal-page--shown {')
		const android = platform === 'APP-ANDROID'
		assert(css.includes('position: fixed;') && css.includes('position: absolute;') === android,
			platform + ' wrong containing block')
		assert(src.includes(':class="hostClass"') === (platform !== 'APP-HARMONY'), platform + ' unexpected host')
		if (platform === 'APP-HARMONY') continue
		assert(!src.includes('hmLayoutReady') && src.includes(android ? '}, 16)' : 'afterRender(commitEnter)'),
			platform + ' entry timing changed')
		await withP2aSnippet(`
			export const props = { destroyOnClose: true }, rendered = ref(false)
			const effectiveZIndex = ref(42)
			${sourceFragment(src, 'const hostClass =', 'const showNav =')}
			export { hostClass, hostStyle, mountRoot, rootStyle }
		`, m => {
			for (const destroy of [true, false]) {
				m.props.destroyOnClose = destroy
				for (const open of [false, true, false, true]) {
					m.rendered.value = open
					const host = m.hostStyle.value, root = m.rootStyle.value
					const hit = open ? 'auto' : 'none', z = open ? '42' : '0'
					assert(m.mountRoot.value === (open || !destroy), platform + ' root lifetime')
					assert(m.hostClass.value.endsWith(open ? '--open' : '--closed') &&
						root['pointer-events'] === hit && root['z-index'] === z, platform + ' root hit testing')
					assert(root.display === (open ? 'flex' : 'none') && Object.keys(root).length === 3,
						platform + ' unexpected root style')
					if (android) {
						const size = open ? '100%' : '0px'
						assert(host.width === size && host.height === size && host['pointer-events'] === hit &&
							host['z-index'] === z, platform + ' host bounds or hit testing')
					} else assert(!Object.keys(host).length, platform + ' unexpected native host styles')
				}
			}
		})
	}
})

await test('[H3 modal-page] Harmony fixed root relayout, resize, interrupted entry and teardown', async () => {
	const src = modalSource('APP-HARMONY')
	const tree = sourceFragment(src, '<template>', '</template>')
	assert(/<template>\s*(?:\/\/[^\n]*\s*)*<view\s+v-if="mountRoot"/.test(tree) &&
		['__mask', 'panelRef', '__nav', '__body', '__footer', '<slot />', 'name="footer"'].every(v => tree.includes(v)),
		'root must own the entire Harmony modal')
	await withP2aSnippet(`
		export const props = { destroyOnClose: true, customClass: '', title: '' }, events = [], timers = new Map()
		export const winSize = { width: ref(390), height: ref(844) }, uni = { getWindowInfo: () => ({ windowWidth: 374, windowHeight: 751 }) }
		const effectiveZIndex = ref(42), isWideScreen = ref(false), effectiveOverlayClose = ref(false)
		const panelRef = ref(null), syncMsA11y = () => {}, emit = name => events.push(name)
		const bindWebEsc = () => {}, refreshSafeArea = () => {}, FADE_MS = 220, isOpen = ref(true)
		export const reduced = ref(false)
		const msConfig = { reducedMotion: reduced, motionDuration: ms => reduced.value ? 0 : ms, t: key => key }
		let animSeq = 0, animTimer = -1, isDestroy = false, id = 0
		const setTimeout = (fn, delay) => { timers.set(++id, {fn, delay}); return id }
		const clearTimeout = key => timers.delete(key)
		let resize, mount, dispose
		const watch = (read, cb) => { resize = cb }, onMounted = cb => { mount = cb }, onBeforeUnmount = cb => { dispose = cb }
		${sourceFragment(src, 'const rendered =', 'const effectiveZIndex =')}
		${sourceFragment(src, 'const rootClass =', 'const panelClass =')}
		${sourceFragment(src, 'const panelStyle =', 'const showNav =')}
		${sourceFragment(src, 'function clearAnimTimer()', 'function finishClose()')}
		${sourceFragment(src, 'watch(\n\t\t(): string => winSize.width', 'watch(\n\t\t() => [props.title')}
		${sourceFragment(src, 'onMounted(() =>', 'defineExpose(')}
		export function fire() { const job = timers.get(animTimer); timers.delete(animTimer); job.fn() }
		export { rootClass, mountRoot, rootStyle, panelStyle, maskStyle, playEnter, playLeave, resize, mount, dispose, animTimer }
	`, m => {
		const job = delay => {
			const pending = m.timers.get(m.animTimer)
			assert(m.timers.size === 1 && pending?.delay === delay, 'expected one tracked ' + delay + 'ms timer')
			return pending.fn
		}
		const check = (open, shown, top) => {
			const root = m.rootStyle.value
			assert(m.mountRoot.value === (open || !m.props.destroyOnClose), 'incorrect Harmony subtree lifetime')
			assert(root.display === (open ? 'flex' : 'none') && root['z-index'] === (open ? '42' : '0'), 'incorrect root visibility')
			assert(root.top === top && m.rootClass.value.includes('--shown') === shown, 'geometry and opacity out of sync')
			for (const style of [root, m.panelStyle.value, m.maskStyle.value]) {
				assert(style['pointer-events'] === (open ? 'auto' : 'none'), 'incorrect Harmony hit testing')
			}
		}
		m.mount()
		check(true, false, '1px')
		assert(m.rootStyle.value.width === '374px' && m.rootStyle.value.height === '751px', 'missing native viewport')
		job(32); m.fire()
		check(true, true, '0px')
		m.winSize.width.value = 751; m.winSize.height.value = 374; m.resize()
		assert(m.rootStyle.value.width === '751px' && m.rootStyle.value.height === '374px', 'resize used stale dimensions')
		m.playLeave()
		check(true, false, '0px')
		job(240); m.fire()
		check(false, false, '1px')
		for (const destroy of [true, false]) {
			m.props.destroyOnClose = destroy
			for (const reduced of [false, true]) {
				m.reduced.value = reduced
				for (let cycle = 0; cycle < 2; cycle++) {
					m.playEnter()
					check(true, false, '1px')
					assert(m.rootStyle.value.width === '374px', 'reopen did not refresh the viewport')
					job(32); m.fire()
					check(true, true, '0px')
					m.playLeave()
					if (!reduced) { job(240); m.fire() }
					check(false, false, '1px')
					assert(!m.timers.size && m.animTimer === -1, 'stale timer after close')
				}
			}
		}
		assert(m.events.filter(e => e === 'closed').length === 9, 'missed or duplicated close')
		m.reduced.value = false
		m.uni.getWindowInfo = () => { throw Error('v1') }
		m.playEnter()
		assert(m.rootStyle.value.width === '751px', 'native failure lost the shared viewport')
		const oldEnter = job(32)
		m.playLeave()
		const oldExit = job(240)
		m.playEnter()
		oldEnter(); oldExit()
		check(true, false, '1px')
		const late = job(32)
		m.dispose(); late()
		assert(!m.timers.size && m.animTimer === -1 && m.rootStyle.value.top === '1px', 'unmounted layout timer survived')
	})
})

await test('[H1 svg-src] normalized path, isolated data URI recovery and safe same-path retry', async () => {
	const env = await loadModulesForPlatform(['APP-HARMONY'], COMMON_FILES)
	try {
		const svg = await env.importMod('svg-src.ts')
		const writes = [], results = [], markup = '<svg id="v1"/>'
		const ok = path => results.push(path), fail = () => results.push('fail')
		globalThis.uni = { env: { CACHE_PATH: '  /cache///  ' }, getFileSystemManager: () => ({ writeFile: o => writes.push(o) }) }
		const request = cb => svg.writeHarmonySvgFile(markup, cb, fail)
		request(() => { request(ok); throw Error('v1') })
		request(ok)
		assert(writes.length === 1 && writes[0].filePath.startsWith('/cache/ms_illu_'), 'duplicate slash or write')
		writes[0].fail()
		writes[0].success()
		assert(results.length === 1 && results[0] === 'data:image/svg+xml,' + encodeURIComponent(markup) &&
			!svg.getCachedHarmonySvgPath(markup) && writes.length === 2, 'lost subscriber, retry or cached failed path')
		writes[1].success()
		assert(results[1] === writes[1].filePath && svg.getCachedHarmonySvgPath(markup) === results[1], 'old callback consumed new queue')
		globalThis.uni.getFileSystemManager = () => ({ writeFile() { throw Error('v2') } })
		svg.writeHarmonySvgFile('<svg/>', ok, fail)
		assert(results[2] === svg.encodeMsSvgDataUri('<svg/>') && !svg.getCachedHarmonySvgPath('<svg/>'), 'sync write fallback')
		globalThis.uni.env.CACHE_PATH = '  \t '
		let opened = false
		globalThis.uni.getFileSystemManager = () => { opened = true; throw Error('v3') }
		svg.writeHarmonySvgFile('<svg id="v3"/>', (path, failed) => { if (failed === true) ok(path) }, fail)
		assert(!opened && results.length === 4 && results[3] === svg.encodeMsSvgDataUri('<svg id="v3"/>'), 'blank cache directory reached filesystem')
		svg.writeHarmonySvgFile('   ', ok, fail)
		assert(results.length === 5 && results[4] === 'fail' && !opened, 'invalid markup must still use onFail')
	} finally { env.cleanup() }
})

await test('[H1 footer] optional safe area follows footer inset and keyboard', async () => {
	const src = p2aSource('footer')
	assert(src.includes('safeArea: false,'), 'standalone default changed')
	await withP2aSnippet(`
		export const props = { safeArea: false }, host = { msPageFooterInset: ref(12), msPageFooterKeyboard: ref(0) }
		const safeMetrics = ref({ bottom: 34 }), inject = (key, fallback) => host[key] ?? fallback
		${webFragment(src, 'const pageFooterInset =', 'const { width: winWidth')}
		${webFragment(src, 'const BASE_PADDING_BOTTOM =', 'function navigateUrl(')}
		export const bottom = () => rootStyle.value['padding-bottom']
	`, m => {
		assert(m.bottom() === '12px', 'unexpected safe area')
		m.props.safeArea = true
		assert(m.bottom() === '34px', 'parent inset counted twice')
		m.host.msPageFooterInset.value = 50
		assert(m.bottom() === '12px', 'negative padding')
		m.host.msPageFooterInset.value = 0
		assert(m.bottom() === '46px', 'standalone inset lost')
		m.host.msPageFooterKeyboard.value = 120
		assert(m.bottom() === '12px', 'keyboard added inset')
	})
})

await test('[H1 watermark] stale single and dual canvas callbacks preserve current locks', async () => {
	const src = preprocessIfdef(p2aSource('watermark'), new Set(['APP', 'APP-HARMONY']))
	await withP2aSnippet(`
		export const props = { fullPage: false }, requests = [], paints = []
		const showLayer = ref(true), instance = { proxy: {} }, canvasId = 'v1', canvasId2 = 'v2'
		const resolveFullViewport = () => ({ h: 80 }), fullTopHeight = ref(40), fullBottomHeight = ref(40)
		const measureContainer = fn => fn(), paint = c => paints.push(c), uni = { createCanvasContextAsync: o => requests.push(o) }
		let boardGen = 0, asking = false, asking2 = false, isDestroy = false
		let boardCtx, boardCtx2, boardEl, boardEl2, boardContext, boardContext2
		export function drop() { boardGen++; asking = asking2 = false; boardCtx = boardCtx2 = null }
		${sourceFragment(src, 'function draw(): void', 'function scheduleDraw(')}
		export { draw, asking, asking2 }
	`, m => {
		const good = { getContext: () => ({ canvas: {} }) }
		for (const dual of [false, true]) {
			m.props.fullPage = dual
			m.drop(); m.draw()
			const old = m.requests.splice(0)
			m.drop(); m.draw()
			for (const request of old) {
				request.fail()
				assert(m.asking && m.asking2 === dual, 'late fail unlocked later canvas')
				request.success(good)
				assert(m.asking && m.asking2 === dual, 'late success unlocked later canvas')
			}
			m.draw()
			assert(m.requests.length === (dual ? 2 : 1) && !m.paints.length, 'stale paint or duplicate request')
			m.requests.splice(0).forEach(o => o.success(good))
			assert(m.paints.splice(0).length === (dual ? 2 : 1) && !m.asking && !m.asking2, 'current lock stuck')
		}
	})
})

await test('[H1 attachment-bar] late picker checks capacity, state, cancellation and teardown', async () => {
	const src = p2aSource('attachment-bar')
	await withP2aSnippet(`
		export const props = { items: [], maxCount: 4, showAdd: true, autoChoose: true }, updates = [], errors = [], requests = []
		const uni = { chooseImage: o => requests.push(o) }, msConfig = { t: key => key }, showMsToast = o => errors.push(o)
		const emit = (name, items) => { if (name === 'update:items') updates.push(items) }
		let dispose
		const onBeforeUnmount = fn => dispose = fn
		${webFragment(src, 'let autoSeq =', 'const hasContent =')}
		${webFragment(src, 'function onChooseFail(', 'function onWheel(')}
		${webFragment(src, 'function detachWheel(', 'function attachWheel(')}
		${webFragment(src, 'onBeforeUnmount(() =>', '</script>')}
		export function pick() { onAdd(); return requests.shift() }
		export { dispose, uni }
	`, m => {
		const result = { tempFilePaths: ['v1', 'v2', 'v3'] }
		const first = m.pick()
		assert(!m.pick(), 'double tap started a second picker')
		m.props.items = [{ id: 'old' }]
		m.props.maxCount = 2
		first.success(result)
		assert(first.count === 4 && m.updates[0].length === 2 && m.updates[0][1].url === 'v1', 'stale capacity used')
		for (const key of ['disabled', 'readonly']) {
			const req = m.pick()
			m.props[key] = true
			req.success(result)
			m.props[key] = false
		}
		const full = m.pick()
		m.props.maxCount = 1
		full.success(result)
		m.props.maxCount = 2
		m.pick().fail({ errCode: 1101001 })
		m.pick().fail({ errMsg: 'cancel' })
		m.pick().fail({ errMsg: 'v1' })
		const completed = m.pick()
		completed.complete()
		const current = m.pick()
		completed.complete(); completed.success(result); completed.fail({ errMsg: 'v3' })
		assert(!m.pick() && m.updates.length === 1 && m.errors.length === 1, 'old chooser unlocked or mutated new state')
		current.complete()
		m.uni.chooseImage = () => { throw Error('v4') }
		m.pick()
		m.uni.chooseImage = o => m.requests.push(o)
		const late = m.pick()
		assert(late && m.errors.length === 2, 'sync chooser exception left lock')
		m.dispose()
		late.success(result); late.fail({ errMsg: 'v2' }); late.complete()
		assert(m.updates.length === 1 && m.errors.length === 2 && m.errors[0].type === 'error' && !m.pick(), 'late mutation or error classification')
	})
})

await test('[H1 ms-svg] immutable decode revisions and one error for an active Harmony write failure', async () => {
	const src = p2aSource('svg', 'svg')
	for (const binding of [':key="image.rev"', ':src="image.src"', '@load="onLoad($event, image)"', '@error="onError($event, image)"']) {
		assert(src.split(binding).length === 3, 'missing revision binding ' + binding)
	}
	for (const platform of ['WEB', 'APP-HARMONY']) {
		const code = preprocessIfdef(src, new Set([platform]))
		const env = await loadModulesForPlatform([platform], COMMON_FILES)
		const writes = []
		globalThis.uni = { env: { CACHE_PATH: '/cache' }, getFileSystemManager: () => ({ writeFile: o => writes.push(o) }) }
		try {
			const m = await env.importSnippet(`
				import { computed, ref } from './vue-stub.mjs'
				import { encodeMsSvgDataUri ${platform === 'WEB' ? '' : ', writeHarmonySvgFile'} } from './svg-src.ts'
				export const props = { src: 'v1', source: '', color: '' }, events = []
				const safeMode = ref('aspectFit'), emit = (name, payload) => events.push([name, payload])
				let update
				const watch = (read, cb) => { update = () => cb(read()); update() }
				${sourceFragment(code, 'const hasError =', 'const safeSize =')}
				${sourceFragment(code, 'function normalizeInlineSvg(', 'function onTap(')}
				export function change(p) { Object.assign(props, p); update(); return renderImages.value[0] }
				export { onLoad, onError, renderImages, hasError, committedSrc, showFallback }
			`)
			const load = { detail: { width: 12, height: 8 } }, error = { detail: { errMsg: 'v1' } }
			const a = m.renderImages.value[0], b = m.change({ src: 'v2' }), c = m.change({ src: 'v3' })
			m.onLoad(load, a); m.onError(error, b)
			assert(!m.events.length && !m.hasError.value && !m.committedSrc.value, 'stale decode changed active render')
			m.onLoad(load, c); m.onError(error, a)
			assert(m.events.length === 1 && m.committedSrc.value === 'v3', 'wrong image committed')
			m.change({ source: '<svg/>', color: 'red' })
			const latest = m.change({ color: 'blue' })
			if (platform === 'APP-HARMONY') {
				writes[0].fail()
				assert(!latest && m.events.length === 1, 'stale write failure emitted')
				writes[1].fail(); writes[1].fail()
				assert(m.events.length === 2 && m.events[1][0] === 'error' && m.events[1][1].errMsg === 'writeFile:fail', 'missing normalized error')
				const fallback = m.renderImages.value[0]
				assert(!m.hasError.value && fallback.src.startsWith('data:image/svg+xml,'), 'write error hid fallback')
				m.onLoad(load, fallback)
				assert(m.events[2][0] === 'load' && m.committedSrc.value === fallback.src, 'data URI did not commit')
				m.change({ color: 'green' })
				writes[2].fail()
				const next = m.renderImages.value[0]
				m.onLoad(load, fallback); m.onError(error, fallback)
				assert(!m.hasError.value && m.events.length === 4, 'stale fallback decode mutated next revision')
				m.onError(error, next); m.onError(error, next)
				assert(m.hasError.value && !m.renderImages.value.length &&
					m.events.map(e => e[0]).join() === 'load,error,load,error', 'duplicate write/decode error')
				for (const dir of [undefined, '', '  \t ']) {
					globalThis.uni.env.CACHE_PATH = dir
					const count = m.events.length
					const uri = m.change({ color: 'v' + count })
					assert(uri?.src.startsWith('data:image/svg+xml,') && writes.length === 3 && !m.showFallback.value,
						'missing cache stalled delivery')
					assert(m.events.length === count + 1 && m.events[count][1].errMsg === 'writeFile:fail',
						'missing cache did not report write error')
					m.onError(error, uri); m.onError(error, uri)
					assert(m.showFallback.value && m.events.length === count + 1, 'decode failed twice or remained pending')
				}
				assert(!m.change({ source: '  ' }) && m.showFallback.value && m.events.length === 7, 'blank source stalled or emitted')
				globalThis.uni.env.CACHE_PATH = '/cache'
				m.change({ source: '<svg/>', color: 'red' })
				writes[3].success()
				const written = m.renderImages.value[0]
				m.onLoad(load, written)
				m.change({ source: '' })
				const cached = m.change({ source: '<svg/>' })
				assert(writes.length === 4 && cached.src === written.src && !m.showFallback.value, 'cached delivery stalled or rewrote file')
				m.onError(error, written); m.onError(error, cached); m.onError(error, cached)
				assert(m.showFallback.value && m.events.slice(7).map(e => e[0]).join() === 'load,error', 'cached revision error count')
			} else {
				m.onError(error, c); m.onLoad(load, latest)
				assert(m.committedSrc.value.includes('blue') && m.events.length === 2, 'color revision lost')
			}
		} finally { env.cleanup() }
	}
})

await test('[H1 camera] capture and fallback lock once, settle safely and stop on teardown', async () => {
	for (const platform of ['APP-HARMONY', 'APP-ANDROID']) {
		const src = preprocessIfdef(p2aSource('camera', 'camera'), new Set([platform]))
		await withP2aSnippet(`
			export const requests = [], events = [], props = { fallbackChooseImage: true }
			const errorTip = ref(''), safeQuality = ref('normal'), recording = ref(false), recordPhase = ref('idle')
			const clearRecordTimer = () => {}, clearHmFrameTimer = () => {}, msT = key => key, emit = name => events.push(name)
			const request = o => { if (props.throw) throw Error('v1'); requests.push(o) }
			const uni = { chooseImage: request }, getCameraCtx = () => ({ takePhoto: request })
			let dispose
			const onBeforeUnmount = fn => dispose = fn
			${sourceFragment(src, 'let isDestroyed =', 'const rootClass =')}
			${sourceFragment(src, 'function fail(message:', 'function resetRecording(')}
			${sourceFragment(src, 'onBeforeUnmount(() =>', 'defineExpose(')}
			export { dispose, takePhoto, chooseFallbackPhoto, pickerPending }
		`, m => {
			const result = { tempFilePaths: ['v1'], tempImagePath: 'v1' }
			m.takePhoto(); m.takePhoto(); m.chooseFallbackPhoto()
			assert(m.requests.length === 1 && m.pickerPending, 'duplicate photo')
			const first = m.requests.shift()
			first.success(result)
			m.chooseFallbackPhoto(); first.complete(); m.takePhoto()
			assert(m.requests.length === 1 && m.pickerPending, 'old complete released new picker')
			m.requests.shift().fail({ errCode: 1101001 })
			m.takePhoto(); m.requests.shift().complete()
			assert(!m.pickerPending && m.events.join() === 'photo', 'cancel or complete left lock')
			m.props.throw = true
			m.takePhoto(); m.chooseFallbackPhoto()
			assert(!m.pickerPending && m.events.join() === 'photo,error,error', 'sync throw left lock')
			m.props.throw = false
			m.takePhoto()
			const late = m.requests.shift()
			m.dispose(); late.success(result); late.fail({}); late.complete(); m.takePhoto(); m.chooseFallbackPhoto()
			assert(!m.requests.length && !m.pickerPending && m.events.length === 3, 'picker survived unmount')
		})
	}
})

await test('[H1 china-input] mode switches close custom and native focus with one form blur', async () => {
	for (const platform of ['APP-HARMONY', 'MP-WEIXIN']) {
		const src = preprocessIfdef(p2aSource('china-input', 'kits'), new Set([platform]))
		await withP2aSnippet(`
			export const props = { mode: 'plate', modelValue: 'v1' }, events = [], rawVal = ref(props.modelValue)
			const masked = ref(false), touched = ref(false), effectiveDisabled = ref(false), destroyed = false, instance = {}
			export const focused = ref(false), inputFocus = ref(false), kbOpen = ref(false), kbMounted = ref(false)
			const emit = name => events.push(name), formField = { notifyBlur: () => events.push('form') }
			const uni = { hideKeyboard() { events.push('hide'); onPhoneBlur() } }
			let change, tick, timer
			const msNextTick = fn => tick = fn, setTimeout = fn => { timer = fn; return 1 }, clearTimeout = () => timer = null
			${sourceFragment(src, 'const effectiveMode =', 'const slots =')}
			const watch = (source, fn) => { if (source === effectiveMode) change = fn }
			const commit = () => { throw Error('unexpected input') }
			${sourceFragment(src, 'function onPhoneFocus()', 'function toggleMask()')}
			export function mode(v) { props.mode = v; change(); timer?.() }
			export { openKeyboard, onKbVisibleChange, onKbUpdate, onPhoneFocus, onPhoneBlur, onMaskedPhoneTap, tick }
		`, m => {
			m.openKeyboard(); m.mode('phone'); m.onKbVisibleChange(false)
			const firstEvents = m.events.splice(0)
			assert(!m.kbOpen.value && (platform === 'MP-WEIXIN' ? !firstEvents.includes('form') && !firstEvents.includes('blur')
				: firstEvents.join() === 'focus,form,blur'), 'pending keyboard or duplicate blur')
			m.onPhoneFocus(); m.mode('idcard'); m.onPhoneBlur()
			assert(!m.inputFocus.value && !m.focused.value && m.events.splice(0).join() === 'focus,hide,form,blur', 'native focus survived')
			m.openKeyboard(); m.mode('plate'); m.onKbUpdate('v2')
			assert(!m.kbOpen.value && m.events.splice(0).join() === 'focus,form,blur', 'custom mode to custom mode')
			m.mode('phone'); m.onMaskedPhoneTap(); m.mode('plate'); m.mode('phone'); m.tick()
			assert(!m.inputFocus.value && !m.events.length && m.rawVal.value === 'v1' && m.props.modelValue === 'v1', 'stale focus or model mutation')
		})
	}
})

const tableDir = 'uni_modules/ms-ui/components/ms-table'
const tableSource = fs.readFileSync(path.join(REPO, tableDir, 'ms-table.uvue'), 'utf8')

async function withTable(fn) {
	const modules = await loadModulesForPlatform(['WEB'], [
		'uni_modules/ms-ui/common/runtime-safe.ts', tableDir + '/table-util.ts',
	])
	try {
		await fn(await modules.importMod('table-util.ts'), modules)
	} finally {
		modules.cleanup()
	}
}

await test('[ms-table] guarded heights, wrapping, measurement precedence and prefix sums', () => withTable(m => {
	const cols = m.buildColMetas([{ key: 'name', width: 80 }], 76)
	const rows = [{ id: 'a', name: '短' }, { id: 'b', name: '长'.repeat(30) }]
	const key = row => row.id
	const base = h => m.resolveBaseRowHeight(h, rows[0], 0)
	for (const invalid of [NaN, Infinity, -Infinity, () => NaN, () => { throw Error('bad height') }]) {
		assert(base(invalid) === 44, 'invalid height must fall back')
	}
	assert(base(-1) === 32 && base(() => 20) === 32 && base(64) === 64, 'height floor')
	assert(m.resolveBaseRowHeight(NaN, {}, 0, 51) === 51, 'custom fallback')
	const estimate = (row, extra = {}) => m.estimateAutoRowHeight(row, [{ ...cols[0], ...extra }], 44)
	assert(estimate(rows[0]) === 44 && estimate(rows[1]) > 56, 'short and long CJK')
	assert(estimate(rows[1], { maxLines: 2 }) === 56 && estimate(rows[1], { wrap: false }) === 44, 'clamp / opt out')
	assert(estimate({ name: 'a\nb\nc' }) === 76 && estimate({ name: 'abcdefgh' }) === 44, 'breaks / narrow glyphs')
	const measured = new Map([['b', 71]])
	const metrics = (auto, height = 44, columns = cols) => m.computeRowMetrics(rows, height, columns, auto, measured, key)
	assert(metrics(false).totalHeight === 88, 'legacy height')
	assert(metrics(true).offsets.join() === '0,44,115', 'measured height replaces estimate')
	assert(metrics(true, (row, i) => row.id === 'b' ? 60 + i : 30).heights.join() === '32,61', 'function wins')
	assert(metrics(false, 44, [{ ...cols[0], wrap: true }]).heights[1] === 71, 'column opt in')
	assert(m.computeRowMetrics([...rows].reverse(), 44, cols, true, measured, key).heights.join() === '71,44', 'sort by stable key')
}))

await test('[ms-table] variable-height binary search matches linear oracle with logarithmic reads', () => withTable(m => {
	for (const count of [0, 1, 80, 1000]) {
		const rows = Array.from({ length: count }, (_, i) => ({ h: 32 + i * 37 % 89 }))
		const { offsets, heights, totalHeight } = m.computeRowMetrics(rows, r => r.h, [], false, new Map(), () => '')
		assert(heights.length === count && offsets.length === count + 1 && offsets[0] === 0, 'prefix origin')
		assert(offsets[count] === totalHeight && rows.every((r, i) => offsets[i + 1] - offsets[i] === r.h), 'prefix deltas')
		let reads = 0
		const indexed = new Proxy(offsets, { get(target, k) {
			if (k !== 'length') reads++
			return target[k]
		} })
		const samples = [-100, 0, 1, totalHeight + 50, ...offsets.filter((_, i) => i % 7 === 0)]
		for (const top of samples) for (const view of [1, 32, 220, totalHeight + 1]) for (const extra of [0, 6]) {
			reads = 0
			const w = m.findVirtualWindow(indexed, totalHeight, top, view, extra)
			assert(reads <= 2 * Math.ceil(Math.log2(count + 1)) + 3, 'window search went linear')
			const st = Math.max(0, Math.min(top, totalHeight - view))
			let a = 0, b = 0
			while (a < count && offsets[a + 1] <= st) a++
			while (b < count && offsets[b] < st + view) b++
			const start = Math.max(0, a - extra), end = Math.min(count, b + extra)
			assert(w.start === start && w.end === end, 'wrong interval at ' + [count, top, view, extra])
			assert(w.topPad === offsets[start] && w.bottomPad === totalHeight - offsets[end], 'pad drift')
		}
	}
}))

await test('[ms-table] batched left, center, right rects grow and shrink independently', () => withTable(m => {
	const rects = (...heights) => heights.map(height => ({ height }))
	const sync = (previous, center) => m.reconcileRowHeights(['a', 'b'], [1, 2, 1],
		[rects(18, 36), center, rects(25, 49)], 44, previous)
	const short = rects(19, 20, 17, 20)
	const tall = sync(new Map(), rects(20, 80.1, 18, 21))
	assert(tall.get('a') === 97 && tall.get('b') === 65, 'tallest cell, rounding, grouping')
	const small = sync(tall, short)
	assert(small.get('a') === 44 && small.get('b') === 65 && tall.get('a') === 97, 'shrink without mutation')
	assert(sync(small, short) === small && sync(small, rects(100)) === small, 'redundant or partial measurement')
}))

// 执行组件实际 setup，替换平台边界，手动交付乱序回调以覆盖销毁和重排竞态。
async function mountTable(modules, platform) {
	const script = tableSource.split('<script setup lang="ts">')[1].split('</script>')[0]
		.replace(/^.*import .*from '..\/..\/common\/(config-context|a11y|window)'.*$/gm, '')
		.replace("'../../common/runtime-safe'", "'./runtime-safe.ts'").replace("'./table-util'", "'./table-util.ts'")
	return modules.importSnippet(`
		const mounted = [], before = [], watches = [], pending = [], events = [], selectors = []
		const timers = new Map(), slotBag = {}
		let clock = 1000, next = 0
		const Date = { now: () => clock }
		const setTimeout = fn => { timers.set(++next, fn); return next }
		const clearTimeout = id => timers.delete(id)
		const uni = {
			createSelectorQuery: () => ({
				in() { return this },
				selectAll(sel) { selectors.push(sel); return this },
				boundingClientRect() {},
				exec(fn) { pending.push(fn) },
			}),
		}
		const defineOptions = () => {}, defineExpose = () => {}, defineProps = () => ({})
		const withDefaults = (_, defaults) => ({ ...defaults, columns: [], data: [], selectedKeys: [] })
		const defineEmits = () => name => events.push(name)
		const metrics = { width: { value: 360 }, height: { value: 720 }, fontScale: { value: 'normal' } }
		const useWindowSize = () => metrics
		function resize(key, value) {
			const source = metrics[key]
			source.value = value
			for (const [sources, fn] of watches) {
				if (sources === source || (Array.isArray(sources) && sources.includes(source))) fn()
			}
		}
		const useMsConfig = () => ({ fontScale: metrics.fontScale, t: (k, fallback) => fallback, triggerHaptic: () => events.push('light') })
		const syncMsA11y = () => {}, useSlots = () => slotBag, getCurrentInstance = () => ({ proxy: {} })
		const ref = value => ({ value }), reactive = value => value, computed = fn => ({ get value() { return fn() } })
		const watch = (source, fn, options) => watches.push([source, fn, options])
		const onMounted = fn => mounted.push(fn), onBeforeUnmount = fn => before.push(fn)
		${preprocessIfdef(script, new Set([platform]))}
		export { props, watches, pending, events, selectors, timers, slots, resize, measuredRowHeights, rowStyleFor,
			bodyRows, hScrollStyle, clampStyle, effectiveLowerThreshold, loadMoreLabel, onBodyScrollToLower, onLoadMoreTap,
			onLoadMoreKeydown, loadMoreLabelClass, measurementInputs, lowerInputs, rowTextFingerprints,
			measureRowHeights, onPaneBodyScroll, renderedRows, virtualWindow, bodyViewportHeight, clampScrollTop }
		export function mount() { mounted.forEach(fn => fn()) }
		export function unmount() { before.forEach(fn => fn()) }
		export function tick() { clock += 180 }
	`)
}

await test('[ms-table] shared lower debounce, retry ordering, i18n and fixed style keys', () => withTable(async (m, modules) => {
	const vm = await mountTable(modules, 'MP-WEIXIN')
	assert(vm.effectiveLowerThreshold.value === 50, 'default threshold')
	vm.props.lowerThreshold = -4
	assert(vm.effectiveLowerThreshold.value === 0, 'negative threshold')
	vm.props.maxHeight = 80
	vm.props.data = [{ id: 'a' }, { id: 'b' }]
	for (const status of ['none', 'more', 'loading', 'error', 'finished']) {
		vm.props.loadMoreStatus = status
		vm.tick()
		vm.onPaneBodyScroll('single', { detail: { scrollTop: 0 } })
		vm.onBodyScrollToLower()
		vm.onBodyScrollToLower()
		const allow = status === 'none' || status === 'more'
		assert(m.shouldEmitLoadMore(status) === allow, 'status predicate')
		assert(vm.events.splice(0).join() === (allow ? 'scrolltolower,load-more' : 'scrolltolower'), 'lower ' + status)
		vm.onLoadMoreTap()
		const expected = status === 'error' ? 'light,load-more-retry,load-more' : status === 'more' ? 'light,load-more' : ''
		assert(vm.events.splice(0).join() === expected, 'tap ' + status)
	}
	assert(vm.loadMoreLabel.value === '没有更多了', 'translated fallback')
	vm.props.loadMoreFinishedText = 'done'
	assert(vm.loadMoreLabel.value === 'done', 'text override')
	vm.props.maxHeight = 0
	vm.props.columns = [{ key: 'title' }]
	vm.props.data = [{ id: 1, title: 'long' }]
	const keys = style => Object.keys(style).sort().join()
	for (const auto of [true, false]) {
		vm.props.autoRowHeight = auto
		assert(keys(vm.rowStyleFor(vm.bodyRows.value[0])) === 'height,min-height', 'NativeStyleKeyReset row keys')
		assert(keys(vm.hScrollStyle.value) === 'height' && keys(vm.clampStyle(2)) === '-webkit-line-clamp', 'fixed keys')
		assert(vm.hScrollStyle.value.height === (auto ? 'auto' : '88px'), 'MP free height')
	}
	vm.props.columns[0].wrap = true
	assert(vm.hScrollStyle.value.height === 'auto', 'MP explicit wrap')
	const template = tableSource.split('<template>')[1]
	assert((template.match(/@scrolltolower="onBodyScrollToLower"/g) || []).length === 2, 'both vertical templates')
	assert((template.match(/:lower-threshold="effectiveLowerThreshold"/g) || []).length === 2, 'threshold bindings')
	assert(template.includes("|| hasSlot('load-more')") && !template.includes('?.'), 'render-time slot guard')
}))

await test('[ms-table] fixed pane with wrap alone measures and synchronizes rows', () => withTable(async (_, modules) => {
	const vm = await mountTable(modules, 'APP-ANDROID')
	vm.props.columns = [{ key: 'id', fixed: 'left' }, { key: 'note', wrap: true }]
	vm.props.data = [{ id: 'a', note: 'long' }]
	vm.mount()
	assert(!vm.props.autoRowHeight && vm.timers.size === 1, 'wrap-only fixed table must measure')
	vm.measureRowHeights()
	assert(vm.selectors.join() === '.ms-table__cell-inner--left,.ms-table__cell-inner--center', 'inactive right pane')
	vm.pending.pop()([[{ height: 20 }], [{ height: 69 }]])
	const row = vm.bodyRows.value[0]
	assert(!row.leftCells[0].wrap && row.centerCells[0].wrap, 'per-column wrapping lost')
	assert(vm.rowStyleFor(row).height === '85px', 'fixed and center must share measured height')
	vm.props.columns[1].wrap = false
	vm.measureRowHeights()
	assert(vm.pending.length === 0 && vm.rowStyleFor(vm.bodyRows.value[0]).height === '44px', 'stale fixed height')
	vm.unmount()

	const css = tableSource.split('<style lang="scss">')[1].replace(/\/\* #ifdef WEB \*\/[\s\S]*?\/\* #endif \*\//g, '')
	const inner = css.match(/\.ms-table__cell-inner\s*\{([^}]+)\}/)?.[1] || ''
	assert(/flex:\s*1;/.test(inner) && /min-width:\s*0;/.test(inner) &&
		!/(?:^|\s)(?:height|width|flex-shrink):/.test(inner), 'inner must fit padded cells without height lock')
	assert(/\.ms-table__row--body\s*\{[^}]*flex-shrink:\s*0;/.test(css), 'App rows can compress')
}))

await test('[ms-table] load-more keydown ignores missing or unrelated keys', () => withTable(async (_, modules) => {
	const vm = await mountTable(modules, 'WEB')
	vm.props.loadMoreStatus = 'error'
	for (const evt of [null, undefined, {}, { key: null }, { key: 'Tab' }]) vm.onLoadMoreKeydown(evt)
	assert(vm.events.length === 0, 'invalid key activated retry')
	let prevented = 0
	for (const key of ['Enter', ' ']) {
		vm.onLoadMoreKeydown({ key, preventDefault() { prevented++ } })
		assert(vm.events.splice(0).join() === 'light,load-more-retry,load-more', 'keyboard retry order')
	}
	assert(prevented === 2, 'keyboard default not prevented')
	vm.props.loadMoreStatus = 'finished'
	vm.onLoadMoreKeydown({ key: 'Enter' })
	assert(vm.events.length === 0, 'finished footer is passive')
}))

await test('[ms-table] footer uses only declared modifiers and bare template props', () => withTable(async (_, modules) => {
	const vm = await mountTable(modules, 'MP-WEIXIN')
	const base = 'ms-table__load-label'
	const template = tableSource.split('<template>')[1].split('<style')[0]
	assert(!template.includes('props.loadMoreStatus') && template.includes(':status="loadMoreStatus"') &&
		template.includes(':class="loadMoreLabelClass"'), 'unsafe load-more template binding')
	for (const status of ['none', 'more', 'loading', 'finished', 'error']) {
		vm.props.loadMoreStatus = status
		const expected = ['loading', 'more', 'error'].includes(status) ? base + ' ' + base + '--' + status : base
		assert(vm.loadMoreLabelClass.value === expected, 'wrong label classes for ' + status)
		for (const cls of vm.loadMoreLabelClass.value.split(' ')) {
			assert(tableSource.includes('.' + cls + ' {'), 'missing footer style ' + cls)
		}
	}
}))

await test('[ms-table] measurement watch tracks formatted text without traversing circular rows', () => withTable(async (_, modules) => {
	const vm = await mountTable(modules, 'WEB')
	const row = { id: 'a', note: 'short', status: 'ok' }
	row.self = row
	Object.defineProperty(row, 'unrelated', { enumerable: true, get() { throw Error('deep traversal') } })
	vm.props.columns = [
		{ key: 'id', fixed: 'left' },
		{ key: 'note', formatter: value => value.toUpperCase() },
		{ key: 'status', fixed: 'right' },
	]
	vm.props.autoRowHeight = true
	vm.props.data = [row]
	const watcher = vm.watches.find(([source]) => source === vm.measurementInputs)
	assert(watcher && !watcher[2]?.deep, 'watch must stay shallow')
	const [read, schedule] = watcher
	const before = read()
	assert(before.join() === 'a,a,SHORT,ok' && before.every(v => typeof v === 'string'), 'unexpected watch payload')
	row.note = 'longer'
	const changed = read()
	assert(changed.join() === 'a,a,LONGER,ok', 'in-place text not tracked')
	vm.props.data = [row]
	const replaced = read()
	assert(replaced !== changed && replaced.join() === changed.join(), 'new array did not refresh')
	schedule()
	assert(vm.timers.size === 1, 'shallow watcher did not schedule')
	vm.measureRowHeights()
	vm.pending.pop()([[{ height: 20 }], [{ height: 60 }], [{ height: 20 }]])
	assert(vm.measuredRowHeights.value.get('a') === 76, 'measurement lost on circular row')
	vm.unmount()
}))

await test('[ms-table] live setup rejects stale queries, prunes keys and clears timers onBeforeUnmount', () => withTable(async (_, modules) => {
	const vm = await mountTable(modules, 'WEB')
	vm.props.columns = [{ key: 'a', fixed: 'left' }, { key: 'b' }, { key: 'c', fixed: 'right' }]
	vm.props.data = [{ id: 'a' }]
	vm.props.autoRowHeight = true
	vm.mount()
	for (const [key, value] of [['width', 400], ['height', 800], ['fontScale', 'lg']]) {
		const previous = [...vm.timers.keys()][0]
		vm.resize(key, value)
		assert(vm.timers.size === 1 && !vm.timers.has(previous), 'did not reschedule ' + key)
	}
	vm.measureRowHeights()
	assert(vm.selectors.join() === ['left', 'center', 'right'].map(s => '.ms-table__cell-inner--' + s).join(), 'pane batch')
	vm.measureRowHeights()
	const result = h => [[{ height: 20 }], [{ height: h }], [{ height: 20 }]]
	vm.pending.pop()(result(74))
	vm.pending.pop()(result(100))
	assert(vm.rowStyleFor(vm.bodyRows.value[0]).height === '90px', 'out-of-order result applied')
	vm.measureRowHeights()
	vm.pending.pop()(result(19))
	assert(vm.rowStyleFor(vm.bodyRows.value[0]).height === '44px', 'old height prevents shrink')
	const prune = vm.watches.find(([source]) => source === vm.rowTextFingerprints)
	const initial = prune[0]()
	vm.props.data = [{ id: 'b' }]
	prune[1](prune[0](), initial)
	assert(vm.measuredRowHeights.value.size === 0, 'key retained after deletion')
	vm.measureRowHeights()
	vm.resize('width', 360)
	vm.onPaneBodyScroll('left', { detail: { scrollTop: 0 } })
	assert(vm.timers.size === 2, 'expected both timers')
	vm.unmount()
	vm.pending.pop()(result(80))
	assert(vm.timers.size === 0 && vm.pending.length === 0, 'unmount leaked work')
	assert(vm.measuredRowHeights.value.size === 0, 'callback wrote after destroy')
}))

await test('[ms-table] function height drives viewport, clamping and virtual rows', () => withTable(async (_, modules) => {
	const vm = await mountTable(modules, 'WEB')
	vm.props.columns = [{ key: 'id', fixed: 'left' }, { key: 'value' }]
	vm.props.autoRowHeight = true
	vm.props.rowHeight = (_, i) => i % 2 ? 70 : 40
	vm.props.maxHeight = 220
	vm.props.data = Array.from({ length: 80 }, (_, id) => ({ id }))
	vm.mount()
	assert(vm.timers.size === 0 && vm.bodyViewportHeight.value === 220, 'function should bypass selector queries')
	assert(vm.clampScrollTop(5000) === 4180, 'total height')
	vm.onPaneBodyScroll('left', { detail: { scrollTop: 4180 } })
	assert(vm.virtualWindow.value.start === 70 && vm.renderedRows.value.at(-1).index === 79, 'bottom window')
	assert(vm.rowStyleFor(vm.renderedRows.value.at(-1)).height === '70px', 'function row height')
	vm.unmount()
}))

await test('[ms-table] Android scroll fallback and native event share a rearmable lower latch', () => withTable(async (_, modules) => {
	for (const id of ['single', 'left', 'center', 'right']) {
		const vm = await mountTable(modules, 'APP-ANDROID')
		vm.props.columns = id === 'single' ? [{ key: 'id' }] :
			[{ key: 'a', fixed: 'left' }, { key: 'id' }, { key: 'b', fixed: 'right' }]
		vm.props.data = Array.from({ length: 10 }, (_, id) => ({ id }))
		vm.props.maxHeight = 220
		vm.props.loadMoreStatus = 'more'
		const scroll = scrollTop => vm.onPaneBodyScroll(id, { detail: { scrollTop } })
		const expectLoad = () => assert(vm.events.splice(0).join() === 'scrolltolower,load-more', id + ' missed lower')
		const change = fn => {
			const old = vm.lowerInputs()
			fn()
			vm.watches.find(([src]) => src === vm.lowerInputs)[1](vm.lowerInputs(), old)
			vm.tick()
		}
		for (const invalid of [NaN, Infinity, -Infinity]) {
			assert(vm.clampScrollTop(invalid) === 0, 'non-finite scroll')
			scroll(invalid)
		}
		scroll(169)
		assert(vm.events.length === 0, 'early lower')
		scroll(170)
		vm.onBodyScrollToLower()
		vm.tick()
		scroll(220)
		vm.onBodyScrollToLower()
		expectLoad()
		scroll(168)
		scroll(220)
		assert(vm.events.length === 0, '2px jitter retriggered')
		scroll(167)
		vm.onBodyScrollToLower()
		vm.tick()
		scroll(220)
		expectLoad()
		change(() => { vm.props.data.push({ id: 10 }) })
		scroll(264)
		expectLoad()
		change(() => { vm.props.data.pop() })
		scroll(220)
		expectLoad()
		change(() => { vm.props.rowHeight = 50 })
		scroll(280)
		expectLoad()
		for (const locked of ['loading', 'error', 'finished']) {
			change(() => { vm.props.loadMoreStatus = locked })
			scroll(280)
			assert(vm.events.length === 0, 'lock transition rearmed')
			change(() => { vm.props.loadMoreStatus = locked === 'error' ? 'none' : 'more' })
			scroll(280)
			expectLoad()
		}
		change(() => { vm.props.data = [{ id: 0 }] })
		scroll(0)
		assert(vm.events.length === 0, 'non-scrollable fallback')
		vm.unmount()
	}
}))

await test('[ms-table] inline spinner suppresses its built-in label', async () => {
	const loading = fs.readFileSync('uni_modules/ms-ui/components/ms-loading/ms-loading.uvue', 'utf8')
	assert(tableSource.includes(`<ms-loading v-if="loadMoreStatus == 'loading'" size="xs" text="" />`), 'duplicate loading label')
	assert(loading.includes('v-else-if="text.length > 0"') && loading.includes("props.size == 'xs' ? 'sm'"), 'spinner-only size or text guard')
	assert(/\.ms-table__load-more\s*\{[^}]*flex-direction:\s*row;[^}]*align-items:\s*center;/.test(tableSource), 'spinner alignment')
})

await test('[ms-table] layout invalidation and same-key formatted text preserve unrelated virtual rows', () => withTable(async (_, modules) => {
	const vm = await mountTable(modules, 'WEB')
	vm.props.autoRowHeight = true
	vm.props.maxHeight = 180
	vm.props.columns = [{ key: 'id', fixed: 'left' }, { key: 'note', formatter: v => v.toUpperCase() }]
	vm.props.data = Array.from({ length: 80 }, (_, id) => ({ id, note: 'same' }))
	const cached = () => new Map([['65', 91], ['66', 73], ['67', 80]])
	vm.measuredRowHeights.value = cached()
	const [read, refresh] = vm.watches.find(([source]) => source === vm.rowTextFingerprints)
	const update = fn => { const before = read(); fn(); refresh(read(), before) }
	assert(vm.renderedRows.value.length < 65, 'fixture must be virtual')
	const original = vm.measuredRowHeights.value
	update(() => { vm.props.data = vm.props.data.concat({ id: 80, note: 'extra' }) })
	assert(vm.measuredRowHeights.value === original, 'pagination dropped rows')
	update(() => { vm.props.data = vm.props.data.map(row => ({ ...row, note: row.id === 65 ? 'changed' : 'SAME' })) })
	assert(!vm.measuredRowHeights.value.has('65') && vm.measuredRowHeights.value.get('66') === 73, 'formatted text invalidation')
	update(() => { vm.props.data[67].note = 'different' })
	assert(!vm.measuredRowHeights.value.has('67'), 'offscreen in-place change')
	vm.resize('height', 640)
	assert(vm.measuredRowHeights.value.get('66') === 73, 'height-only resize dropped cache')
	for (const [key, value] of [['width', 480], ['fontScale', 'lg']]) {
		vm.measuredRowHeights.value = cached()
		vm.resize(key, value)
		assert(vm.measuredRowHeights.value.size === 0, 'layout did not clear ' + key)
	}
	vm.unmount()
}))

await test('[ms-table] hidden cells, mixed padding, duplicate keys and non-finite windows', () => withTable(m => {
	const rects = (...values) => values.map(height => ({ height }))
	const before = new Map([['a', 96], ['b', 65]])
	const sync = (keys, cells, prev = before) => m.reconcileRowHeights(keys, [2], [rects(...cells)], 44, prev, [[0, 16]])
	assert(sync(['a', 'b'], [0, 0, -1, 0]) === before, 'invisible batch reset valid heights')
	const mixed = sync(['a', 'b'], [0, 0, 72, 19])
	assert(mixed.get('a') === 96 && mixed.get('b') === 72, 'hidden row or unwrapped padding')
	assert(sync(['a'], [70, 60]).get('a') === 76, 'wrapped contribution')
	for (const batch of [[20, 80, 20, 16], [20, 16, 20, 80]]) {
		assert(sync(['a', 'a'], batch) === before, 'duplicate-key oscillation')
		assert(sync(['a', 'a'], batch, new Map()).get('a') === 96, 'duplicate merge')
	}
	const windowAt = (total, top, view) => m.findVirtualWindow([0, 44, 88, 132], total, top, view, 0)
	for (const invalid of [NaN, Infinity, -Infinity]) {
		for (const w of [windowAt(invalid, 0, 44), windowAt(132, invalid, 44), windowAt(132, 0, invalid)]) {
			assert(Object.values(w).every(Number.isFinite) && w.start === 0 && w.end === 1 && w.bottomPad === 88, 'invalid virtual input')
		}
	}
}))

await test('[ms-table] demo appends pages, retries once, resets and tears down safely', () => withTable(async (_, modules) => {
	const demo = fs.readFileSync(path.join(REPO, 'pages/demo/display/table.uvue'), 'utf8')
	const start = demo.indexOf('const pageColumns =')
	const end = demo.indexOf('const emptyData =', start)
	assert(start >= 0 && end > start, 'demo setup missing')
	const vm = await modules.importSnippet(`
		const ref = value => ({ value }), computed = read => ({ get value() { return read() } })
		const lastClick = ref('')
		let task = null, unmount = null
		const setTimeout = fn => { task = fn; return 1 }
		const clearTimeout = () => { task = null }
		const onBeforeUnmount = fn => { unmount = fn }
		${demo.slice(start, end)}
		export { task, unmount, pageStatus, retryCount, pagedRows, allOrders, autoFixedRows, toggleLongCopy,
			resetPages, loadNextPage, recordRetry, resolveOrderRowHeight }
		export function settle() { const run = task; task = null; run() }
	`)
	const check = (status, size) => assert(vm.pageStatus.value === status &&
		vm.pagedRows.value.length === size, 'expected ' + status + '/' + size)
	check('more', 8)
	vm.loadNextPage()
	check('loading', 8)
	const first = vm.task
	vm.loadNextPage()
	assert(first === vm.task, 'double fetch')
	vm.settle()
	check('more', 16)
	vm.loadNextPage()
	vm.settle()
	check('error', 16)
	vm.recordRetry()
	vm.loadNextPage()
	check('loading', 16)
	vm.settle()
	check('finished', 24)
	vm.loadNextPage()
	assert(vm.task === null && vm.retryCount.value === 1 && new Set(vm.pagedRows.value.map(r => r.id)).size === 24, 'page duplication')
	vm.resetPages()
	check('more', 8)
	vm.loadNextPage()
	vm.resetPages()
	assert(vm.task === null && vm.retryCount.value === 0, 'reset while fetching')
	vm.loadNextPage()
	vm.unmount()
	assert(vm.task === null && vm.allOrders.length === 80, 'demo teardown / virtual fixture')
	assert(demo.includes(':row-height="resolveOrderRowHeight"') && !demo.split('<script')[0].includes('=>'), 'inline template callback')
	assert(vm.resolveOrderRowHeight(vm.allOrders[0]) === 68 && vm.resolveOrderRowHeight(vm.allOrders[1]) === 40, 'demo row heights')
	const before = vm.autoFixedRows.value[0]
	vm.toggleLongCopy()
	const after = vm.autoFixedRows.value[0]
	vm.toggleLongCopy()
	assert(before.id === after.id && after.note.length > before.note.length && vm.autoFixedRows.value[0].note === before.note, 'toggle must reuse row key')
}))

console.log(`\nSTATE_MACHINE_PROPERTIES: ${passed}/${passed + failed} passed`)
if (failed > 0) {
	process.exit(1)
}
