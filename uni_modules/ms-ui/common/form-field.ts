/**
 * 表单控件与 <ms-form> / <ms-form-item> 的轻量联动挂钩：
 * 自动继承父级 disabled / readonly 与校验错误状态，并在值变更/失焦时触发对应规则校验。
 */
import { computed, inject, nextTick } from 'vue'
import type { ComputedRef } from 'vue'

export type MsFormFieldBinding = {
	formDisabled: ComputedRef<boolean>
	formReadonly: ComputedRef<boolean>
	formItemDisabled: ComputedRef<boolean>
	inFormItem: boolean
	formStatus: ComputedRef<string>
	notifyChange: () => void
	notifyBlur: () => void
}

export function useMsFormField(): MsFormFieldBinding {
	const formDisabled = inject<ComputedRef<boolean>>('msFormDisabled', computed((): boolean => false))
	const formReadonly = inject<ComputedRef<boolean>>('msFormReadonly', computed((): boolean => false))
	const formItemDisabled = inject<ComputedRef<boolean>>('msFormItemDisabled', computed((): boolean => false))
	const inFormItem = inject<boolean>('msInFormItem', false)
	const formStatus = inject<ComputedRef<string>>('msFormItemStatus', computed((): string => 'default'))
	const onChange = inject<(() => Promise<string>) | null>('msFormItemChange', null)
	const onBlur = inject<(() => Promise<string>) | null>('msFormItemBlur', null)
	return {
		formDisabled,
		formReadonly,
		formItemDisabled,
		inFormItem,
		formStatus,
		notifyChange: (): void => {
			if (onChange != null) {
				nextTick(() => {
					onChange()
				})
			}
		},
		notifyBlur: (): void => {
			if (onBlur != null) {
				nextTick(() => {
					onBlur()
				})
			}
		},
	}
}
