import type { GlobalComponents } from 'vue'
import type { MsFormValidateOptions, MsFormValidateResult, MsFormFieldError, useMsWindowResizeSync } from '../../uni_modules/ms-ui/index'

type Form = InstanceType<GlobalComponents['MsForm']>
type Popup = InstanceType<GlobalComponents['MsPopup']>
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Assert<T extends true> = T
type IsAny<T> = 0 extends (1 & T) ? true : false

type AsyncValidation = (names?: string | string[], options?: MsFormValidateOptions) => Promise<MsFormValidateResult>
type ValidateSignature = Assert<Equal<Form['validateAsync'], AsyncValidation>>
type TypedResult = Assert<Equal<IsAny<Awaited<ReturnType<Form['validateAsync']>>>, false>>
type PopupOpen = Assert<Equal<Popup['open'], () => void>>
type FieldErrors = Assert<Equal<ReturnType<Form['getErrors']>, MsFormFieldError[]>>
type PullRefresh = InstanceType<GlobalComponents['MsPullRefresh']>
type OptionalDefault = Assert<Equal<PullRefresh['scrollTo'], (top: number, animated?: boolean) => void>>
type SafeArea = InstanceType<GlobalComponents['MsSafeArea']>
type RefValue = Assert<Equal<SafeArea['metrics']['bottom'], number>>
type ComputedSize = Assert<Equal<SafeArea['size'], number>>
type ComposableMethod = Assert<Equal<SafeArea['refresh'], () => void>>

declare const form: Form
declare const popup: Popup
declare const sync: ReturnType<typeof useMsWindowResizeSync>
sync({ size: { windowWidth: 640, windowHeight: 360 } })
sync()
const validation: Promise<MsFormValidateResult> = form.validateAsync(['a'], { silent: true })
const opened: void = popup.open()
// @ts-expect-error field names must be strings
form.validateAsync([1])
// @ts-expect-error silent is boolean
form.validateAsync('a', { silent: 'v1' })
// @ts-expect-error validateAsync is asynchronous
const badResult: MsFormValidateResult = form.validateAsync()
// @ts-expect-error only the synchronous validate returns a boolean
const valid: boolean = form.validateAsync()
const syncValid: boolean = form.validate()
// @ts-expect-error open takes no arguments
popup.open(true)
// @ts-expect-error a message is required
form.setFieldError('a')
// @ts-expect-error the modelValue prop remains nullable boolean
const badVisible: Popup['$props']['modelValue'] = 'v1'
const nullableVisible: Popup['$props']['modelValue'] = null
