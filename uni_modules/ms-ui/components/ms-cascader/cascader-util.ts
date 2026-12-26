/**
 * 级联选择器纯 TS 索引、树形/扁平双模式归一化、搜索与多选统计工具。
 * 同时兼容扁平 { value, label, parent } 与嵌套 { children: [...] } 树形 JSON，并支持自定义 fieldNames 与懒加载标记。
 */

export type CascaderFieldNames = {
	value?: string
	label?: string
	parent?: string
	children?: string
	disabled?: string
	isLeaf?: string
}

export type CascaderNode = {
	value: string
	label: string
	parent: string
	disabled: boolean
	isLeaf: boolean
	explicitChildren: boolean
	raw: Record<string, any>
}

export type CascaderIndex = {
	nodeMap: Map<string, CascaderNode>
	childrenMap: Map<string, CascaderNode[]>
}

export type CascaderSelectionStats = {
	selectedSet: Set<string>
	ancestorHighlight: Set<string>
	descendantCount: Map<string, number>
}

export type CascaderRowItem = {
	value: string
	label: string
	disabled: boolean
	hasChildren: boolean
	chosen: boolean
	selected: boolean
	ancestor: boolean
	descCount: number
	pathText?: string
}

function readStr(row: Record<string, any>, key: string): string {
	const raw = row[key]
	return raw == null ? '' : String(raw)
}

function readBool(row: Record<string, any>, key: string): boolean {
	return row[key] == true
}

function pushChild(childrenMap: Map<string, CascaderNode[]>, parent: string, node: CascaderNode): void {
	const bucket = childrenMap.get(parent)
	if (bucket != null) {
		bucket.push(node)
	} else {
		childrenMap.set(parent, [node])
	}
}

export function buildCascaderIndex(
	options: Record<string, any>[],
	fieldNames?: CascaderFieldNames | null,
	lazyCache?: Map<string, Record<string, any>[]> | null,
): CascaderIndex {
	const vKey = fieldNames?.value != null && fieldNames.value.length > 0 ? fieldNames.value : 'value'
	const lKey = fieldNames?.label != null && fieldNames.label.length > 0 ? fieldNames.label : 'label'
	const pKey = fieldNames?.parent != null && fieldNames.parent.length > 0 ? fieldNames.parent : 'parent'
	const cKey = fieldNames?.children != null && fieldNames.children.length > 0 ? fieldNames.children : 'children'
	const dKey = fieldNames?.disabled != null && fieldNames.disabled.length > 0 ? fieldNames.disabled : 'disabled'
	const leafKey = fieldNames?.isLeaf != null && fieldNames.isLeaf.length > 0 ? fieldNames.isLeaf : 'isLeaf'

	const nodeMap = new Map<string, CascaderNode>()
	const childrenMap = new Map<string, CascaderNode[]>()

	function walk(list: Record<string, any>[], inheritedParent: string, depth: number): void {
		if (depth > 20) return
		for (let i = 0; i < list.length; i++) {
			const row = list[i]
			if (row == null) continue
			const val = readStr(row, vKey)
			if (val.length == 0 || nodeMap.has(val)) continue
			const rawParent = inheritedParent.length > 0 ? inheritedParent : readStr(row, pKey)
			const kidsRaw = row[cKey]
			const hasInlineKids = Array.isArray(kidsRaw) && (kidsRaw as any[]).length > 0
			const cachedKids = lazyCache != null ? lazyCache.get(val) : null
			const hasCachedKids = cachedKids != null && cachedKids.length > 0
			const isCachedEmpty = cachedKids != null && cachedKids.length == 0
			const node: CascaderNode = {
				value: val,
				label: readStr(row, lKey),
				parent: rawParent,
				disabled: readBool(row, dKey),
				isLeaf: row[leafKey] == true || isCachedEmpty,
				explicitChildren: hasInlineKids || hasCachedKids,
				raw: row,
			}
			nodeMap.set(val, node)
			pushChild(childrenMap, rawParent, node)
			if (hasInlineKids) {
				walk(kidsRaw as Record<string, any>[], val, depth + 1)
			} else if (hasCachedKids && cachedKids != null) {
				walk(cachedKids, val, depth + 1)
			}
		}
	}

	walk(options, '', 0)
	return { nodeMap, childrenMap }
}

export function getCascaderChildren(index: CascaderIndex, parent: string): CascaderNode[] {
	const list = index.childrenMap.get(parent)
	return list != null ? list : ([] as CascaderNode[])
}

export function hasCascaderChildren(index: CascaderIndex, value: string, lazyMode: boolean = false): boolean {
	if (getCascaderChildren(index, value).length > 0) return true
	if (lazyMode) {
		const node = index.nodeMap.get(value)
		if (node != null && !node.isLeaf) return true
	}
	return false
}

export function findCascaderPath(index: CascaderIndex, value: string): string[] {
	const path: string[] = []
	const visited = new Set<string>()
	let cursor = value
	while (cursor.length > 0 && !visited.has(cursor)) {
		visited.add(cursor)
		const node = index.nodeMap.get(cursor)
		if (node == null) break
		path.unshift(node.value)
		cursor = node.parent
	}
	return path
}

export function formatCascaderPath(index: CascaderIndex, path: string[]): string {
	const parts: string[] = []
	for (let i = 0; i < path.length; i++) {
		const node = index.nodeMap.get(path[i])
		if (node != null) parts.push(node.label)
	}
	return parts.join(' / ')
}

export function formatCascaderValueLabel(index: CascaderIndex, value: string): string {
	return formatCascaderPath(index, findCascaderPath(index, value))
}

export function buildSelectionStats(index: CascaderIndex, selectedValues: string[]): CascaderSelectionStats {
	const selectedSet = new Set<string>()
	const ancestorHighlight = new Set<string>()
	const descendantCount = new Map<string, number>()

	for (let i = 0; i < selectedValues.length; i++) {
		const val = selectedValues[i]
		if (val.length == 0 || selectedSet.has(val)) continue
		selectedSet.add(val)
		const node = index.nodeMap.get(val)
		if (node == null) continue
		const visited = new Set<string>()
		visited.add(val)
		let anc = node.parent
		while (anc.length > 0 && !visited.has(anc)) {
			visited.add(anc)
			ancestorHighlight.add(anc)
			const prev = descendantCount.get(anc)
			descendantCount.set(anc, prev != null ? prev + 1 : 1)
			const ancNode = index.nodeMap.get(anc)
			anc = ancNode != null ? ancNode.parent : ''
		}
	}

	return { selectedSet, ancestorHighlight, descendantCount }
}

export function searchCascaderNodes(
	index: CascaderIndex,
	keyword: string,
	checkStrictly: boolean,
): { value: string; pathText: string; disabled: boolean }[] {
	const word = keyword.trim().toLowerCase()
	if (word.length == 0) return []
	const out: { value: string; pathText: string; disabled: boolean }[] = []
	index.nodeMap.forEach((node: CascaderNode) => {
		const hasKids = getCascaderChildren(index, node.value).length > 0
		if (!checkStrictly && hasKids) return
		const pathText = formatCascaderValueLabel(index, node.value)
		if (pathText.toLowerCase().indexOf(word) >= 0) {
			out.push({ value: node.value, pathText, disabled: node.disabled })
		}
	})
	return out
}
