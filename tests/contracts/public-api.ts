// 运行时契约与严格编译共用这些样例，同时检查旧内部导入。
import type { MsChatMessage, MsChatMessageInput, MsFormRule, MsFormRuleTrigger } from '../../uni_modules/ms-ui/index'
import type { MsFormRule as LegacyRule } from '../../uni_modules/ms-ui/components/ms-form-item/form-rule'
import type {
	MsDiagnosticApp, MsDiagnosticCode, MsDiagnosticConfig, MsDiagnosticDetail, MsDiagnosticDuration,
	MsDiagnosticEvent, MsDiagnosticHandler, MsDiagnosticInput, MsDiagnosticLevel, MsDiagnosticPhase,
	MsUIConfigOptions, MsVueErrorHandler,
} from '../../uni_modules/ms-ui/index'

// 只做类型检查，运行时契约在独立的平台加载器内执行。
export function checkDiagnostics(api: typeof import('../../uni_modules/ms-ui/index')): void {
	const code: MsDiagnosticCode = 'slow-interaction'
	const level: MsDiagnosticLevel = 'warn'
	const phase: MsDiagnosticPhase = 'interaction'
	const durationBucket: MsDiagnosticDuration = '100-299'
	const detail: MsDiagnosticDetail = { phase, durationBucket, recovered: true }
	const input: MsDiagnosticInput = { component: 'ms-ui', level, code, detail }
	const handler: MsDiagnosticHandler = (event: MsDiagnosticEvent) => {
		const metadata: Record<string, string> = event.metadata
		void metadata
	}
	const diagnostics: MsDiagnosticConfig = { enabled: true, handler, capacity: 2, devWarnings: false }
	const options: MsUIConfigOptions = { diagnostics }
	api.setupMsUI(options)
	api.configureMsDiagnostics(diagnostics)
	api.setMsDiagnosticHandler(handler)
	const off: () => void = api.onMsDiagnostic(handler)
	const offChanged: () => void = api.onMsDiagnosticsChanged(() => { api.getMsDiagnostics() })
	const revoke: () => void = api.onMsConsentRevoked(api.clearMsDiagnostics)
	const vueHandler: MsVueErrorHandler<Error, { id: number } | null> = (error, instance, info) => {
		void [error.message, instance?.id, info.length]
	}
	const app: MsDiagnosticApp<Error, { id: number } | null> = { config: { errorHandler: vueHandler } }
	const detach: () => void = api.attachMsErrorHandler(app)
	const enabled: boolean = api.isMsDiagnosticsEnabled()
	if (enabled) api.emitMsDiagnostic(input)
	api.msWarnOnce(input.component, code)
	api.msWarnOnce(input.component, code, '', detail)
	const snapshot: MsDiagnosticEvent[] = api.getMsDiagnostics()
	snapshot.forEach(handler)
	detach()
	offChanged()
	off()
	revoke()
	api.setMsDiagnosticHandler(null)
	api.configureMsDiagnostics(null)
}

const legacy: MsChatMessage = { id: '3', role: 'assistant', content: '历史', time: '08:59', markdown: true, streaming: true }

export function readLegacy(message: MsChatMessage): string {
	const id: string = message.id
	const text = message.content.trim()
	switch (message.role) {
		case 'assistant':
		case 'system':
		case 'user':
			return id + text
		default: {
			const unreachable: never = message.role
			return unreachable
		}
	}
}

export const messages: MsChatMessageInput[] = [
	{ id: 1, role: 'user', text: '你好', datetime: '09:00', image: 'a.png', images: ['a.png'] },
	{ id: '2', role: 'assistant', text: '**新**', datetime: '09:01', format: 'markdown', status: 'streaming' },
	{ role: 'tool', text: '查询中' },
	{
		role: 'assistant', text: '', datetime: '', format: 'text', status: '',
		content: '旧', time: '旧', markdown: true, streaming: true,
	},
	legacy,
]

const trigger: MsFormRuleTrigger = 'blur'
export const asyncRule: MsFormRule = {
	trigger,
	message: '不通过',
	validator: async (value: unknown) => value === '占用' ? '已占用' : value === '可用',
}

export const legacyRule: LegacyRule = { validator: value => value.trim().length > 0 }
export const stringRule: MsFormRule<string> = { validator: async value => value.trim().length > 0 }
export const fromPublic: LegacyRule = stringRule
export const fromLegacy: MsFormRule = legacyRule
