/**
 * 表单项纯 TS 规则求值引擎（同步 + 异步）：
 * 支持任意表单值类型（string / number / boolean / array / null）、严格手机号/邮箱/数字校验、
 * rule="number" 数值区间对比与中英双语提示（联动 common/i18n）。
 */
import { getMsLocale, msT, msTF } from '../../common/i18n'
import type { MsFormRule as PublicMsFormRule, MsFormRuleTrigger } from '../../types/index'

/** 旧入口保留校验参数的 any 上下文，字段类型和返回值仍由公共定义维护。 */
export type MsFormRule<T = any> = PublicMsFormRule<T>
export type { MsFormRuleTrigger }

let formItemUidSeed = 0
export function nextFormItemUid(): number {
	formItemUidSeed = formItemUidSeed + 1
	return formItemUidSeed
}

export type MsFormBuiltinConfig = {
	label: string
	value: any
	required: boolean
	rule: string
	min: number
	max: number
	message: string
	errorMessage: string
}

function requiredErrText(label: string): string {
	return label.length > 0
		? msTF('formRequiredField', { label }, '请填写' + label)
		: msT('formRequiredGeneric', '此项为必填项')
}

export function isFormValueEmpty(val: any): boolean {
	if (val == null) return true
	if (typeof val == 'string') return (val as string).trim().length == 0
	if (typeof val == 'number') return isNaN(val as number)
	if (typeof val == 'boolean') return !(val as boolean)
	if (Array.isArray(val)) return (val as any[]).length == 0
	return false
}

export function formValueToRawString(val: any): string {
	if (val == null) return ''
	if (typeof val == 'string') return (val as string).trim()
	if (typeof val == 'number') return isNaN(val as number) ? '' : (val as number).toString()
	if (typeof val == 'boolean') return (val as boolean) ? 'true' : ''
	if (Array.isArray(val)) return (val as any[]).map((x: any) => (x == null ? '' : String(x))).join(',')
	return String(val).trim()
}

function isPhone(value: string): boolean {
	return /^1[3-9]\d{9}$/.test(value)
}

function isEmail(value: string): boolean {
	if (value.indexOf('..') >= 0) return false
	return /^[^\s@]+@[^\s@.]+\.[^\s@]+$/.test(value)
}

function isStrictNumber(value: string): boolean {
	return /^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(value)
}

function isPromiseLike(val: unknown): boolean {
	if (val == null || typeof val != 'object') return false
	return typeof (val as Record<string, unknown>)['then'] == 'function'
}

function testPattern(pattern: RegExp | string, raw: string): boolean {
	if (typeof pattern == 'string') {
		if (pattern.length == 0) return true
		try {
			const reg = new RegExp(pattern)
			return reg.test(raw)
		} catch (_e) {
			return true
		}
	}
	pattern.lastIndex = 0
	return pattern.test(raw)
}

function fallbackRuleMsg(rule: MsFormRule, fallback: string): string {
	const msg = rule.message
	if (typeof msg == 'string' && msg.trim().length > 0) return msg
	return fallback
}

function matchTrigger(rule: MsFormRule, target: MsFormRuleTrigger): boolean {
	if (target == 'submit') return true
	const t: MsFormRuleTrigger = rule.trigger != null ? rule.trigger : 'submit'
	return t == target
}

export function hasTriggerRules(rules: MsFormRule[], target: MsFormRuleTrigger): boolean {
	for (let i = 0; i < rules.length; i++) {
		if (matchTrigger(rules[i], target)) return true
	}
	return false
}

function requiredRuleMessage(rules: MsFormRule[], trigger: MsFormRuleTrigger): string {
	let fallback = ''
	for (const rule of rules) {
		const msg = rule.message
		if (rule.required != true || typeof msg != 'string' || msg.trim().length == 0) continue
		const ruleTrigger: MsFormRuleTrigger = rule.trigger != null ? rule.trigger : 'submit'
		if (ruleTrigger == trigger) return msg
		if (fallback.length == 0) fallback = msg
	}
	return fallback
}

export function evaluateBuiltinRules(
	cfg: MsFormBuiltinConfig,
	rules: MsFormRule[] = [],
	trigger: MsFormRuleTrigger = 'submit',
): string {
	if (cfg.errorMessage.length > 0) return cfg.errorMessage
	const empty = isFormValueEmpty(cfg.value)
	if (cfg.required && empty) {
		if (cfg.message.length > 0) return cfg.message
		return requiredRuleMessage(rules, trigger) || requiredErrText(cfg.label)
	}
	if (empty) return ''

	const raw = formValueToRawString(cfg.value)
	if (cfg.rule == 'phone' && !isPhone(raw)) {
		return cfg.message.length > 0 ? cfg.message : msT('formInvalidPhone', '请输入正确的手机号')
	}
	if (cfg.rule == 'email' && !isEmail(raw)) {
		return cfg.message.length > 0 ? cfg.message : msT('formInvalidEmail', '请输入正确的邮箱')
	}
	if (cfg.rule == 'number') {
		if (!isStrictNumber(raw)) {
			return cfg.message.length > 0 ? cfg.message : msT('formInvalidNumber', '请输入数字')
		}
		const numVal = parseFloat(raw)
		if (cfg.min >= 0 && numVal < cfg.min) {
			return cfg.message.length > 0 ? cfg.message : msTF('formMinNum', { n: cfg.min }, '不能小于 ' + cfg.min.toString())
		}
		if (cfg.max >= 0 && numVal > cfg.max) {
			return cfg.message.length > 0 ? cfg.message : msTF('formMaxNum', { n: cfg.max }, '不能大于 ' + cfg.max.toString())
		}
		return ''
	}

	const countLen = Array.isArray(cfg.value) ? (cfg.value as any[]).length : raw.length
	if (cfg.min >= 0 && countLen < cfg.min) {
		return cfg.message.length > 0
			? cfg.message
			: msTF('formMinLen', { n: cfg.min }, '至少输入 ' + cfg.min.toString() + ' 个字符')
	}
	if (cfg.max >= 0 && countLen > cfg.max) {
		return cfg.message.length > 0
			? cfg.message
			: msTF('formMaxLen', { n: cfg.max }, '最多输入 ' + cfg.max.toString() + ' 个字符')
	}
	return ''
}

function checkStaticRule(rule: MsFormRule, val: any, label: string, numericRule: boolean): string {
	const empty = isFormValueEmpty(val)
	if (rule.required == true && empty) {
		return fallbackRuleMsg(rule, requiredErrText(label))
	}
	if (!empty) {
		const raw = formValueToRawString(val)
		if (rule.pattern != null && !testPattern(rule.pattern, raw)) {
			return fallbackRuleMsg(
				rule,
				label.length > 0
					? msTF('formInvalidPattern', { label }, '请输入正确的' + label)
					: msT('formInvalidFormat', '请输入正确的格式'),
			)
		}
		if (numericRule && isStrictNumber(raw)) {
			const numVal = parseFloat(raw)
			if (rule.min != null && rule.min >= 0 && numVal < rule.min) {
				return fallbackRuleMsg(rule, msTF('formMinNum', { n: rule.min }, '不能小于 ' + rule.min.toString()))
			}
			if (rule.max != null && rule.max >= 0 && numVal > rule.max) {
				return fallbackRuleMsg(rule, msTF('formMaxNum', { n: rule.max }, '不能大于 ' + rule.max.toString()))
			}
		} else {
			const countLen = Array.isArray(val) ? (val as any[]).length : raw.length
			if (rule.min != null && rule.min >= 0 && countLen < rule.min) {
				return fallbackRuleMsg(
					rule,
					msTF('formMinLen', { n: rule.min }, '至少输入 ' + rule.min.toString() + ' 个字符'),
				)
			}
			if (rule.max != null && rule.max >= 0 && countLen > rule.max) {
				return fallbackRuleMsg(
					rule,
					msTF('formMaxLen', { n: rule.max }, '最多输入 ' + rule.max.toString() + ' 个字符'),
				)
			}
		}
	}
	return ''
}

function interpretValidatorResult(res: boolean | string, rule: MsFormRule, label: string): string {
	if (typeof res == 'boolean') {
		if (res) return ''
		return fallbackRuleMsg(
			rule,
			label.length > 0
				? msTF('formValidateFailField', { label }, label + '校验不通过')
				: msT('formValidateFail', '校验不通过'),
		)
	}
	return res
}

export function evaluateFormItemSync(
	cfg: MsFormBuiltinConfig,
	rules: MsFormRule[],
	trigger: MsFormRuleTrigger = 'submit',
	includeBuiltin: boolean = false,
): string {
	if (cfg.errorMessage.length > 0) return cfg.errorMessage
	if (trigger == 'submit' || includeBuiltin) {
		const builtinErr = evaluateBuiltinRules(cfg, rules, trigger)
		if (builtinErr.length > 0) return builtinErr
	}
	const numericRule = cfg.rule == 'number'
	for (let i = 0; i < rules.length; i++) {
		const rule = rules[i]
		if (!matchTrigger(rule, trigger)) continue
		const staticErr = checkStaticRule(rule, cfg.value, cfg.label, numericRule)
		if (staticErr.length > 0) return staticErr
		if (rule.validator != null) {
			try {
				const res = rule.validator(cfg.value)
				if (isPromiseLike(res)) {
					// 同步调用无法等待结果，但仍须接住本次调用产生的拒绝。
					Promise.resolve(res).catch(() => false)
					return getMsLocale() == 'en-US'
						? 'Use validateAsync() for asynchronous rules.'
						: '异步规则请使用 validateAsync() 校验'
				}
				const err = interpretValidatorResult(res as boolean | string, rule, cfg.label)
				if (err.length > 0) return err
			} catch (_e) {
				return fallbackRuleMsg(rule, msT('formValidateFail', '校验不通过'))
			}
		}
	}
	return ''
}

export async function evaluateFormItemAsync(
	cfg: MsFormBuiltinConfig,
	rules: MsFormRule[],
	trigger: MsFormRuleTrigger = 'submit',
	includeBuiltin: boolean = false,
): Promise<string> {
	if (cfg.errorMessage.length > 0) return cfg.errorMessage
	if (trigger == 'submit' || includeBuiltin) {
		const builtinErr = evaluateBuiltinRules(cfg, rules, trigger)
		if (builtinErr.length > 0) return builtinErr
	}
	const numericRule = cfg.rule == 'number'
	for (let i = 0; i < rules.length; i++) {
		const rule = rules[i]
		if (!matchTrigger(rule, trigger)) continue
		const staticErr = checkStaticRule(rule, cfg.value, cfg.label, numericRule)
		if (staticErr.length > 0) return staticErr
		if (rule.validator != null) {
			const rawRes = rule.validator(cfg.value)
			const resolved = isPromiseLike(rawRes)
				? await (rawRes as Promise<boolean | string>)
				: (rawRes as boolean | string)
			const err = interpretValidatorResult(resolved, rule, cfg.label)
			if (err.length > 0) return err
		}
	}
	return ''
}
