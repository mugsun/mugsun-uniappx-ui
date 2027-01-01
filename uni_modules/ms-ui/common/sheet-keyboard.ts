import { bindMsA11y } from './a11y'

// -1 为取消按钮，非负值直接对应原列表下标（包括禁用项）。
export function bindMsSheetAction(el: any, index: number, label: string, disabled: boolean): void {
	// #ifdef WEB
	bindMsA11y(el, {
		role: 'button',
		tabindex: disabled ? -1 : 0,
		'aria-label': label,
		'aria-disabled': disabled ? 'true' : 'false',
		'data-ms-sheet-index': index,
	})
	// #endif
}

// #ifdef WEB
const actionSelector = '[data-ms-sheet-index]'

function actionIndex(el: HTMLElement): number {
	return Number(el.getAttribute('data-ms-sheet-index'))
}

function enabledActions(root: HTMLElement): HTMLElement[] {
	return Array.from(root.querySelectorAll<HTMLElement>(actionSelector))
		.filter((el) => el.getAttribute('aria-disabled') != 'true')
}

// 上下优先保持列，目标列禁用或末行不满时取该行最近的可用项。
function nextRow(items: HTMLElement[], index: number, columns: number, direction: number): HTMLElement {
	const rowCount = Math.floor(actionIndex(items[items.length - 1]) / columns) + 1
	const row = Math.floor(index / columns)
	const col = index % columns
	let best = items[0]
	let bestDistance = Infinity
	for (const item of items) {
		const pos = actionIndex(item)
		const delta = (Math.floor(pos / columns) - row) * direction
		const steps = (delta + rowCount) % rowCount || rowCount
		const distance = steps * columns + Math.abs(pos % columns - col)
		if (distance < bestDistance) {
			bestDistance = distance
			best = item
		}
	}
	return best
}

export function createMsSheetKeyboard(activate: (index: number) => void) {
	let root: HTMLElement | null = null
	let previous: HTMLElement | null = null

	function open(el: any): void {
		const dom = el?.$el ?? el
		if (dom == null || dom == root || typeof document == 'undefined') return
		if (root == null) previous = document.activeElement as HTMLElement | null
		root = dom
		dom.setAttribute('tabindex', '-1')
		const initial = enabledActions(dom)[0] ?? dom
		initial.focus()
	}

	function close(): void {
		const target = previous
		const sheet = root
		root = null
		previous = null
		if (sheet == null || target == null || !target.isConnected || typeof target.focus != 'function') return
		// 若另一个弹层已经接管焦点，后台关闭不能把焦点抢走。
		if (document.activeElement == document.body || sheet.contains(document.activeElement)) target.focus()
	}

	function keydown(evt: KeyboardEvent, columns: number): void {
		if (root == null || evt.isComposing || evt.defaultPrevented || evt.altKey || evt.ctrlKey || evt.metaKey) return
		const key = evt.key
		// Escape 始终交给共享栈，以防焦点还在下层面板时越过受保护的栈顶。
		if (key == 'Escape') return
		const target = (evt.target as HTMLElement).closest<HTMLElement>(actionSelector)
		if (target != null && !root.contains(target)) return
		if (key == 'Enter' || key == ' ' || key == 'Spacebar') {
			evt.preventDefault()
			if (!evt.repeat && target != null && target.getAttribute('aria-disabled') != 'true') {
				activate(actionIndex(target))
			}
			return
		}

		const horizontal = columns > 1 && (key == 'ArrowLeft' || key == 'ArrowRight')
		if (!horizontal && !['ArrowDown', 'ArrowUp', 'Home', 'End', 'Tab'].includes(key)) return
		evt.preventDefault()
		const actions = enabledActions(root)
		// Tab 包含独立取消按钮；方向键和首尾键只在选项间移动。
		const items = key == 'Tab' ? actions : actions.filter((item) => actionIndex(item) >= 0)
		if (items.length == 0) {
			const fallback = actions[0] ?? root
			fallback.focus()
			return
		}
		const current = target == null ? -1 : items.indexOf(target)
		const backward = key == 'ArrowUp' || key == 'ArrowLeft' || (key == 'Tab' && evt.shiftKey)
		if (key == 'Home' || key == 'End' || current < 0) {
			items[key == 'End' || backward ? items.length - 1 : 0].focus()
		} else if (columns > 1 && (key == 'ArrowUp' || key == 'ArrowDown')) {
			nextRow(items, actionIndex(items[current]), columns, backward ? -1 : 1).focus()
		} else {
			items[(current + (backward ? -1 : 1) + items.length) % items.length].focus()
		}
	}

	return { open, close, keydown }
}
// #endif
