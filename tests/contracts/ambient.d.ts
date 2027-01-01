declare module 'vue' {
	export interface Ref<T = any> {
		value: T
	}
	export interface ComputedRef<T = any> {
		readonly value: T
	}
	export type DefineComponent<Props = Record<string, any>, Exposed = Record<string, any>> = {
		new (): {
			$props: Props
		} & Exposed
	}
	export function ref<T>(value: T): Ref<T>
	export function ref<T = any>(): Ref<T | undefined>
	export function computed<T>(getter: () => T): ComputedRef<T>
	export function reactive<T extends object>(target: T): T
	export function provide<T>(key: string | symbol, value: T): void
	export function inject<T>(key: string | symbol): T | undefined
	export function inject<T>(key: string | symbol, defaultValue: T): T
	export function watch<T>(
		source: Ref<T> | ComputedRef<T> | (() => T),
		cb: (val: T, oldVal: T) => void,
		options?: { immediate?: false; deep?: boolean },
	): () => void
	export function watch<T>(
		source: Ref<T> | ComputedRef<T> | (() => T),
		cb: (val: T, oldVal: T | undefined) => void,
		options: { immediate: true; deep?: boolean },
	): () => void
	export function nextTick(fn?: () => void): Promise<void>
	export function onMounted(fn: () => void): void
	export function onUnmounted(fn: () => void): void
	export function onBeforeUnmount(fn: () => void): void
	export function getCurrentInstance(): Record<string, any> | null
}

declare interface UniElement {
	style?: Record<string, any>
	setAttribute?: (name: string, value: string) => void
	removeAttribute?: (name: string, value: string) => void
	getBoundingClientRect?: () => Record<string, number>
}

declare interface UniPage {
	route?: string
	$vm?: Record<string, any>
}

declare interface OnKeyboardHeightChangeCallbackResult {
	height: number
	duration?: number
}

declare const uni: {
	showModal?: (opts: {
		title?: string
		content?: string
		showCancel?: boolean
		confirmText?: string
		cancelText?: string
		confirmColor?: string
		cancelColor?: string
		editable?: boolean
		placeholderText?: string
		success?: (res: { confirm?: boolean; cancel?: boolean; content?: string }) => void
		fail?: (err: any) => void
	}) => void
	showActionSheet?: (opts: {
		itemList: string[]
		alertText?: string
		title?: string
		itemColor?: string
		success?: (res: { tapIndex: number }) => void
		fail?: (err: any) => void
	}) => void
	onOsThemeChange?: (cb: (res: { osTheme?: string }) => void) => number
	onHostThemeChange?: (cb: (res: { hostTheme?: string }) => void) => number
	[key: string]: any
}
declare const wx: Record<string, any> | undefined
declare const __wxConfig: Record<string, any> | undefined
declare function getCurrentPages(): UniPage[]
declare interface UniAnimation { cancel(): void }
