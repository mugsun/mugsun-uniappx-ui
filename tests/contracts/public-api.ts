// 运行时契约与严格编译共用这些样例，同时检查旧内部导入。
import type { MsChatMessage, MsChatMessageInput, MsFormRule, MsFormRuleTrigger } from '../../uni_modules/ms-ui/index'
import type { MsFormRule as LegacyRule } from '../../uni_modules/ms-ui/components/ms-form-item/form-rule'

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
