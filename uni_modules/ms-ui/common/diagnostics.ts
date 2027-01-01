/** 只在内存中保留固定分类的事件。原始消息、异常和应用上下文均不进入记录。 */
import { isMsConsentGranted, onMsConsentRevoked } from './consent'
import { msSafeBool, msSafeNumber, msSafeRecord, msSafeTrim } from './runtime-safe'

export type MsDiagnosticLevel = 'info' | 'warn' | 'error'
export type MsDiagnosticCode =
	| 'prop-null-recovered' | 'missing-parent' | 'invalid-option' | 'orphan-dialog'
	| 'media-load-error' | 'webview-error' | 'slow-interaction' | 'lifecycle-error'
	| 'vue-runtime-error' | 'font-load-fail'
export type MsDiagnosticPhase = 'setup' | 'render' | 'interaction' | 'unmount'
export type MsDiagnosticDuration = 'lt-100' | '100-299' | '300-999' | 'gte-1000'
export type MsDiagnosticDetail = {
	phase?: MsDiagnosticPhase
	durationBucket?: MsDiagnosticDuration
	recovered?: boolean
}
export type MsDiagnosticInput = {
	code: MsDiagnosticCode
	level: MsDiagnosticLevel
	component: string
	/** 零个人信息（PII）固定文案：忽略原始 message，始终输出 messages[code]。 */
	message?: string
	detail?: MsDiagnosticDetail
}
export type MsDiagnosticEvent = {
	timestamp: number
	code: MsDiagnosticCode
	level: MsDiagnosticLevel
	component: string
	message: string
	metadata: Record<string, string>
}
export type MsDiagnosticHandler = (event: MsDiagnosticEvent) => void
export type MsDiagnosticConfig = {
	enabled?: boolean
	devWarnings?: boolean
	capacity?: number
	handler?: MsDiagnosticHandler | null
}
export type MsVueErrorHandler<TError = any, TInstance = any> = (error: TError, instance: TInstance, info: string) => void
export type MsDiagnosticApp<TError = any, TInstance = any> = {
	config: { errorHandler?: MsVueErrorHandler<TError, TInstance> }
}

const messages: Record<MsDiagnosticCode, string> = {
	'prop-null-recovered': 'Null prop recovered',
	'missing-parent': 'Required parent missing',
	'invalid-option': 'Invalid option',
	'orphan-dialog': 'Dialog session expired',
	'media-load-error': 'Media failed to load',
	'webview-error': 'Web view error',
	'slow-interaction': 'Slow interaction',
	'lifecycle-error': 'Lifecycle callback failed',
	'vue-runtime-error': 'Vue runtime error',
	'font-load-fail': 'Icon font failed to load',
}
const phases: MsDiagnosticPhase[] = ['setup', 'render', 'interaction', 'unmount']
const durations: MsDiagnosticDuration[] = ['lt-100', '100-299', '300-999', 'gte-1000']
const levels: MsDiagnosticLevel[] = ['info', 'warn', 'error']
const defaultCapacity = 100
let enabled = false
let devWarnings = false
let capacity = defaultCapacity
let handler: MsDiagnosticHandler | null = null
type Subscription = { notify: MsDiagnosticHandler }
const listeners: Subscription[] = []
const changeListeners: { notify: () => void }[] = []
let delivering = false
let notifyingChanges = false
let snapshotRevision = 0
let generation = 0
let buffer: MsDiagnosticEvent[] = []
let head = 0
const warned = new Set<string>()
const warningOrder: string[] = []

function isActive(): boolean {
	return enabled || handler != null || listeners.length > 0
}

export function isMsDiagnosticsEnabled(): boolean {
	return isActive() && isMsConsentGranted()
}

function validCode(code: MsDiagnosticCode): boolean {
	return typeof code == 'string' && Object.prototype.hasOwnProperty.call(messages, code)
}

function componentName(value: string): string {
	const name = msSafeTrim(value).toLowerCase()
	return name.length <= 80 && /^ms-[a-z0-9-]+$/.test(name) ? name : 'ms-ui'
}

function metadataOf(detail?: MsDiagnosticDetail): Record<string, string> {
	const out: Record<string, string> = {}
	if (detail == null) return out
	const { phase, durationBucket, recovered } = detail
	if (phase != null && phases.includes(phase)) out.phase = phase
	if (durationBucket != null && durations.includes(durationBucket)) out.durationBucket = durationBucket
	if (typeof recovered == 'boolean') out.recovered = recovered ? 'true' : 'false'
	return out
}

function cloneEvent(event: MsDiagnosticEvent): MsDiagnosticEvent {
	return { ...event, metadata: { ...event.metadata } }
}

/** 面板只观察快照变化，不启用采集。每次注册独立持有注销句柄。 */
export function onMsDiagnosticsChanged(listener: () => void): () => void {
	if (typeof listener != 'function') return () => {}
	const entry = { notify: listener }
	changeListeners.push(entry)
	return (): void => {
		const index = changeListeners.indexOf(entry)
		if (index >= 0) changeListeners.splice(index, 1)
	}
}

function notifyChanges(): void {
	snapshotRevision++
	if (notifyingChanges || changeListeners.length == 0) return
	notifyingChanges = true
	const wasDelivering = delivering
	delivering = true
	try {
		// 每轮合并回调内的清空或重配。限制轮数，避免观察者相互改写导致死循环。
		for (let pass = 0; pass < 4; pass++) {
			const revision = snapshotRevision
			for (const { notify } of changeListeners.slice()) {
				try { notify() } catch (_e) {}
			}
			if (revision == snapshotRevision) break
		}
	} finally {
		delivering = wasDelivering
		notifyingChanges = false
	}
}

export function configureMsDiagnostics(options: MsDiagnosticConfig | null): void {
	if (options == null) {
		const changed = enabled || devWarnings || handler != null || capacity != defaultCapacity
		enabled = false
		devWarnings = false
		handler = null
		capacity = defaultCapacity
		resetDiagnostics(changed)
		return
	}
	if (msSafeRecord(options) == null) return
	const prevEnabled = enabled
	const prevWarnings = devWarnings
	const prevHandler = handler
	const prevCapacity = capacity
	if (options.enabled != null) enabled = msSafeBool(options.enabled)
	if (options.devWarnings != null) devWarnings = msSafeBool(options.devWarnings)
	if ('handler' in options) handler = typeof options.handler == 'function' ? options.handler : null
	if (options.capacity != null) {
		const next = Math.max(1, Math.min(200, Math.floor(msSafeNumber(options.capacity, defaultCapacity))))
		if (next != capacity) {
			buffer = getMsDiagnostics().slice(-next)
			head = 0
			capacity = next
		}
	}
	if (enabled != prevEnabled || devWarnings != prevWarnings || handler != prevHandler || capacity != prevCapacity) {
		notifyChanges()
	}
}

export function setMsDiagnosticHandler(next: MsDiagnosticHandler | null): void {
	const normalized = typeof next == 'function' ? next : null
	if (handler == normalized) return
	handler = normalized
	notifyChanges()
}

/** 主动订阅即启用采集，每个订阅者只接收真实事件的独立副本。 */
export function onMsDiagnostic(listener: MsDiagnosticHandler): () => void {
	if (typeof listener != 'function') return () => {}
	const entry = { notify: listener }
	const wasActive = isActive()
	listeners.push(entry)
	if (!wasActive) notifyChanges()
	return (): void => {
		const index = listeners.indexOf(entry)
		if (index < 0) return
		listeners.splice(index, 1)
		if (!isActive()) notifyChanges()
	}
}

export function getMsDiagnostics(): MsDiagnosticEvent[] {
	if (!isMsConsentGranted()) {
		if (buffer.length > 0 || warned.size > 0) clearMsDiagnostics()
		return []
	}
	const result: MsDiagnosticEvent[] = []
	for (let i = 0; i < buffer.length; i++) {
		result.push(cloneEvent(buffer[(head + i) % buffer.length]))
	}
	return result
}

export function clearMsDiagnostics(): void {
	resetDiagnostics(false)
}

function resetDiagnostics(configChanged: boolean): void {
	const changed = configChanged || buffer.length > 0 || warned.size > 0
	buffer.length = 0
	head = 0
	warned.clear()
	warningOrder.length = 0
	generation++
	if (changed) notifyChanges()
}

onMsConsentRevoked(() => clearMsDiagnostics())

export function emitMsDiagnostic(event: MsDiagnosticInput): void {
	if (!isActive() || !isMsConsentGranted() || delivering) return
	const current = generation
	delivering = true
	try {
		if (msSafeRecord(event) == null) return
		const { code, level } = event
		if (!validCode(code) || !levels.includes(level)) return
		const record: MsDiagnosticEvent = {
			timestamp: Date.now(), code, level, component: componentName(event.component),
			message: messages[code], metadata: metadataOf(event.detail),
		}
		// 输入可能带访问器，读取字段期间也可能同步撤回授权。
		if (current != generation || !isMsConsentGranted()) return
		if (buffer.length < capacity) {
			buffer.push(record)
		} else {
			buffer[head] = record
			head = (head + 1) % capacity
		}
		const copy = listeners.slice()
		if (handler != null) {
			try { handler(cloneEvent(record)) } catch (_e) {}
		}
		for (const { notify } of copy) {
			if (current != generation || !isMsConsentGranted()) break
			try { notify(cloneEvent(record)) } catch (_e) {}
		}
		if (current == generation) notifyChanges()
	} catch (_e) {
		// 异常输入不得影响业务调用方。
	} finally {
		delivering = false
	}
}

/** 零个人信息（PII）固定文案：忽略兼容参数 message，始终输出 messages[code]。 */
export function msWarnOnce(component: string, code: MsDiagnosticCode, message: string = "", detail: MsDiagnosticDetail | null = null): void {
	if ((!isActive() && !devWarnings) || !isMsConsentGranted() || delivering || !validCode(code)) return
	const name = componentName(component)
	const key = name + ':' + code
	if (warned.has(key)) return
	if (warningOrder.length >= 200) warned.delete(warningOrder.shift()!)
	warned.add(key)
	warningOrder.push(key)
	emitMsDiagnostic({ code, level: 'warn', component: name, detail: detail ?? undefined })
	if (devWarnings && isMsConsentGranted()) {
		try { console.warn('[' + name + '] ' + messages[code]) } catch (_e) {}
	}
}

const installed = new WeakMap<object, MsVueErrorHandler>()
export function attachMsErrorHandler<TError = any, TInstance = any>(app: MsDiagnosticApp<TError, TInstance>): () => void {
	if (app == null || app.config == null) return () => {}
	const config = app.config
	const previous = config.errorHandler
	if (previous != null && installed.get(config) == previous) return () => {}
	const wrapped: MsVueErrorHandler<TError, TInstance> = (error, instance, info) => {
		if (isActive()) {
			emitMsDiagnostic({ code: 'vue-runtime-error', level: 'error', component: 'ms-ui' })
		}
		if (previous != null) {
			previous(error, instance, info)
		} else {
			try { console.error(error) } catch (_e) {}
		}
	}
	config.errorHandler = wrapped
	installed.set(config, wrapped)
	return (): void => {
		if (installed.get(config) != wrapped) return
		installed.delete(config)
		if (config.errorHandler == wrapped) config.errorHandler = previous
	}
}
