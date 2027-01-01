/**
 * ms-ui 公共 TypeScript 类型定义：覆盖高频选项、表单校验、导航、展示与样式对象，
 * 供业务代码强类型引入及组件内部复用。
 */

export type MsSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export type MsCompactSize = 'sm' | 'md' | 'lg'
export type MsTone = 'default' | 'primary' | 'brand' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'danger' | 'error' | 'inverse'
export type MsTheme = 'default' | 'primary' | 'brand' | 'success' | 'warning' | 'danger' | 'error'
export type MsDirection = 'horizontal' | 'vertical'
export type MsAlign = 'left' | 'center' | 'right'
export type MsPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center'
export type MsStyleObject = Record<string, string | number>

export type MsOption = {
	label: string
	value: string | number
	desc?: string
	icon?: string
	disabled?: boolean
}

export type MsSelectOption = string | MsOption

export type MsTabItem = {
	label?: string
	title?: string
	value?: string | number
	name?: string | number
	icon?: string
	badge?: string | number
	dot?: boolean
	disabled?: boolean
}

export type MsSegmentedOption = string | {
	label: string
	value?: string | number
	icon?: string
	disabled?: boolean
}

export type MsDropdownOption = {
	label: string
	value: string | number
	desc?: string
	disabled?: boolean
}

export type MsSwiperItem = string | {
	image?: string
	src?: string
	url?: string
	label?: string
	title?: string
	tone?: 'muted' | 'brand' | 'success' | 'warning'
}

export type MsStepItem = {
	title: string
	desc?: string
	description?: string
	time?: string
	icon?: string
	status?: 'wait' | 'process' | 'finish' | 'error'
}

export type MsCascaderOption = {
	label: string
	value: string | number
	disabled?: boolean
	children?: MsCascaderOption[]
}

export type MsTreeNode = {
	id: string | number
	label: string
	disabled?: boolean
	children?: MsTreeNode[]
}

export type MsUploadFile = {
	uid?: string
	url: string
	name?: string
	size?: number
	status?: 'ready' | 'uploading' | 'done' | 'error'
	progress?: number
	message?: string
}

export type MsFormRuleTrigger = 'change' | 'blur' | 'submit'

export type MsFormFieldError = {
	name: string
	label?: string
	message: string
}

export type MsFormValidateOptions = {
	silent?: boolean
}

export type MsFormValidateResult = {
	valid: boolean
	errors: MsFormFieldError[]
}

export type MsFormRule<T = unknown> = {
	required?: boolean
	message?: string
	min?: number
	max?: number
	pattern?: RegExp | string
	trigger?: MsFormRuleTrigger
	/** 异步规则请用 validateAsync() 等待结果。字段值由各输入组件决定。 */
	validator?(value: T): boolean | string | Promise<boolean | string>
}

/** 历史消息契约，保留必填字符串及原有三种角色。 */
export type MsChatMessage = {
	id: string
	role: 'user' | 'assistant' | 'system'
	content: string
	name?: string
	avatar?: string
	time?: string
	thinking?: string
	thinkingDone?: boolean
	streaming?: boolean
	markdown?: boolean
}

/** ms-chat 可渲染的输入。旧消息也可直接传入，新字段优先于同义旧字段。 */
export type MsChatMessageInput = Omit<MsChatMessage, 'id' | 'role' | 'content'> & {
	id?: string | number
	role: MsChatMessage['role'] | 'tool'
	text?: string
	datetime?: string
	format?: 'text' | 'markdown'
	status?: '' | 'pending' | 'error' | 'streaming' | 'done'
	image?: string
	images?: string[]
	content?: string
}

export type MsTimelineItem = {
	title: string
	desc?: string
	time?: string
	tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger'
	icon?: string
	active?: boolean
	lineStyle?: 'solid' | 'dashed'
}

export type MsDescriptionItem = {
	label: string
	value?: string | number
	span?: number
	copyable?: boolean
	mono?: boolean
	tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger'
}

export type MsActionBarIcon = {
	key: string
	label: string
	icon: string
	activeIcon?: string
	badge?: string | number
	count?: number
	dot?: boolean
	active?: boolean
	disabled?: boolean
}

export type MsActionBarButton = {
	key: string
	text: string
	theme?: MsTheme
	variant?: 'solid' | 'soft' | 'outline'
	loading?: boolean
	disabled?: boolean
	openType?: string
}
