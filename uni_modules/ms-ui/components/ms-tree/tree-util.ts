export type TreeFlatRow = {
	id: string
	label: string
	depth: number
	disabled: boolean
	hasChildren: boolean
	expanded: boolean
	node: Record<string, any>
}

export type MsTreeCheckedDetail = {
	checkedIds: string[]
	parentIds: string[]
	leafIds: string[]
	halfCheckedIds: string[]
}

export type TreeLinkStates = {
	checkedSet: Set<string>
	indeterminateSet: Set<string>
}

export type TreeFilterResult = {
	visibleSet: Set<string>
	expandSet: Set<string>
	matchedSet: Set<string>
}

function readString(row: Record<string, any>, key: string): string {
	const value = row[key]
	return value == null ? '' : '' + value
}

function readBoolean(row: Record<string, any>, key: string): boolean {
	const value = row[key]
	return value == null ? false : value == true
}

export function readChildren(
	row: Record<string, any>,
	idKey: string = 'id',
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): Record<string, any>[] {
	const raw = row[childrenKey]
	if (Array.isArray(raw) && raw.length > 0) {
		return raw as Record<string, any>[]
	}
	if (loadedMap != null) {
		const id = readString(row, idKey)
		const cached = loadedMap.get(id)
		if (cached != null) {
			return cached
		}
	}
	return [] as Record<string, any>[]
}

export function hasNativeChildren(
	row: Record<string, any>,
	childrenKey: string = 'children',
): boolean {
	const raw = row[childrenKey]
	return Array.isArray(raw) && raw.length > 0
}

export function nodeHasChildren(
	row: Record<string, any>,
	idKey: string,
	hasChildrenKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): boolean {
	const children = readChildren(row, idKey, loadedMap, childrenKey)
	if (children.length > 0) {
		return true
	}
	const id = readString(row, idKey)
	if (loadedMap != null && loadedMap.has(id)) {
		return false
	}
	return readBoolean(row, hasChildrenKey)
}

/**
 * 收集 target 及其祖先 id（target 在前，根在后）。
 */
export function collectAncestorIds(
	list: Record<string, any>[],
	targetId: string,
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): string[] {
	for (let i = 0; i < list.length; i++) {
		const node = list[i]
		const id = readString(node, idKey)
		if (id == targetId) {
			return [id] as string[]
		}
		const children = readChildren(node, idKey, loadedMap, childrenKey)
		if (children.length > 0) {
			const childResult = collectAncestorIds(children, targetId, idKey, loadedMap, childrenKey)
			if (childResult.length > 0) {
				childResult.push(id)
				return childResult
			}
		}
	}
	return [] as string[]
}

/** 单趟 O(N) 构建父索引表（id -> parentId）及同级表，供 expandFolderIds / accordion 复用 */
export function buildParentMap(
	list: Record<string, any>[],
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): Map<string, string> {
	const map = new Map<string, string>()
	const walk = (nodes: Record<string, any>[], parentId: string): void => {
		for (let i = 0; i < nodes.length; i++) {
			const node = nodes[i]
			const id = readString(node, idKey)
			if (id.length > 0) {
				map.set(id, parentId)
			}
			const children = readChildren(node, idKey, loadedMap, childrenKey)
			if (children.length > 0) {
				walk(children, id)
			}
		}
	}
	walk(list, '')
	return map
}

/** O(N) 单趟将 folderIds 中深层 id 的祖先一并补齐，去重 */
export function expandFolderIds(
	list: Record<string, any>[],
	folderIds: string[],
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): string[] {
	if (folderIds.length == 0) {
		return [] as string[]
	}
	const parentMap = buildParentMap(list, idKey, loadedMap, childrenKey)
	const seen = new Set<string>()
	const next: string[] = [] as string[]
	for (let i = 0; i < folderIds.length; i++) {
		let cur = folderIds[i]
		if (cur.length == 0 || !parentMap.has(cur)) {
			continue
		}
		let guard = 0
		while (cur.length > 0 && guard < 128) {
			guard++
			if (!seen.has(cur)) {
				seen.add(cur)
				next.push(cur)
			}
			const p = parentMap.get(cur)
			cur = p != null ? p : ''
		}
	}
	return next
}

/** O(N) 过滤树节点：保留命中词条及其祖先链路 */
export function computeFilterSets(
	list: Record<string, any>[],
	keyword: string,
	idKey: string,
	labelKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): TreeFilterResult {
	const visibleSet = new Set<string>()
	const expandSet = new Set<string>()
	const matchedSet = new Set<string>()
	const q = keyword.trim().toLowerCase()
	if (q.length == 0) {
		return { visibleSet, expandSet, matchedSet } as TreeFilterResult
	}
	const walk = (nodes: Record<string, any>[]): boolean => {
		let anyMatch = false
		for (let i = 0; i < nodes.length; i++) {
			const node = nodes[i]
			const id = readString(node, idKey)
			const label = readString(node, labelKey).toLowerCase()
			const selfHit = label.indexOf(q) >= 0
			const children = readChildren(node, idKey, loadedMap, childrenKey)
			const childHit = children.length > 0 ? walk(children) : false
			if (selfHit) {
				matchedSet.add(id)
			}
			if (selfHit || childHit) {
				visibleSet.add(id)
				if (childHit) {
					expandSet.add(id)
				}
				anyMatch = true
			}
		}
		return anyMatch
	}
	walk(list)
	return { visibleSet, expandSet, matchedSet } as TreeFilterResult
}

/** 按 folderIds（Set O(1) 查询）扁平化当前可见行 */
export function flattenVisible(
	list: Record<string, any>[],
	folderIds: string[],
	idKey: string,
	labelKey: string,
	hasChildrenKey: string = 'hasChildren',
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
	visibleFilterSet: Set<string> | null = null,
): TreeFlatRow[] {
	const openSet = new Set<string>(folderIds)
	const rows: TreeFlatRow[] = [] as TreeFlatRow[]
	walkVisible(list, openSet, idKey, labelKey, hasChildrenKey, loadedMap, childrenKey, visibleFilterSet, 0, rows)
	return rows
}

function walkVisible(
	nodes: Record<string, any>[],
	openSet: Set<string>,
	idKey: string,
	labelKey: string,
	hasChildrenKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null,
	childrenKey: string,
	visibleFilterSet: Set<string> | null,
	depth: number,
	out: TreeFlatRow[],
): void {
	for (let i = 0; i < nodes.length; i++) {
		const node = nodes[i]
		const id = readString(node, idKey)
		if (visibleFilterSet != null && !visibleFilterSet.has(id)) {
			continue
		}
		const children = readChildren(node, idKey, loadedMap, childrenKey)
		const hasKids = nodeHasChildren(node, idKey, hasChildrenKey, loadedMap, childrenKey)
		const expanded = hasKids && openSet.has(id)
		out.push({
			id: id,
			label: readString(node, labelKey),
			depth: depth,
			disabled: readBoolean(node, 'disabled'),
			hasChildren: hasKids,
			expanded: expanded,
			node: node,
		} as TreeFlatRow)
		if (expanded && children.length > 0) {
			walkVisible(
				children,
				openSet,
				idKey,
				labelKey,
				hasChildrenKey,
				loadedMap,
				childrenKey,
				visibleFilterSet,
				depth + 1,
				out,
			)
		}
	}
}

/** 收集某节点自身及全部后代 id（不忽略 disabled，用于收起节点/手风琴时彻底清理子孙展开态） */
export function collectSubtreeIds(
	node: Record<string, any>,
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): Set<string> {
	const out = new Set<string>()
	const walk = (cur: Record<string, any>): void => {
		const id = readString(cur, idKey)
		if (id.length > 0) out.add(id)
		const children = readChildren(cur, idKey, loadedMap, childrenKey)
		for (let i = 0; i < children.length; i++) {
			walk(children[i])
		}
	}
	walk(node)
	return out
}

/** 收集启用状态的子孙 id（不含自身）；遇到 disabled 父节点立即止步，不穿透其孙子树 */
export function allDescendantIds(
	node: Record<string, any>,
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): string[] {
	const result: string[] = [] as string[]
	collectDescendants(node, idKey, loadedMap, childrenKey, result)
	return result
}

function collectDescendants(
	node: Record<string, any>,
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null,
	childrenKey: string,
	out: string[],
): void {
	const children = readChildren(node, idKey, loadedMap, childrenKey)
	for (let i = 0; i < children.length; i++) {
		const child = children[i]
		if (readBoolean(child, 'disabled')) {
			continue
		}
		const id = readString(child, idKey)
		if (id.length > 0) {
			out.push(id)
		}
		collectDescendants(child, idKey, loadedMap, childrenKey, out)
	}
}

/**
 * 单趟 O(N) 自底向上计算全树 parentLink 下的选中态与半选态（零 O(N²) 重复扫描）。
 */
export function computeLinkStates(
	list: Record<string, any>[],
	selectedIds: string[],
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): TreeLinkStates {
	const selectedSet = new Set<string>(selectedIds)
	const checkedSet = new Set<string>()
	const indeterminateSet = new Set<string>()

	const walk = (nodes: Record<string, any>[]): { total: number; checked: number; anyHalf: boolean } => {
		let total = 0
		let checked = 0
		let anyHalf = false
		for (let i = 0; i < nodes.length; i++) {
			const node = nodes[i]
			const id = readString(node, idKey)
			const disabled = readBoolean(node, 'disabled')
			const children = readChildren(node, idKey, loadedMap, childrenKey)
			if (disabled) {
				if (id.length > 0 && selectedSet.has(id)) {
					checkedSet.add(id)
				}
				// 仍遍历 disabled 父节点下可交互的子树以维护其自身勾选/半选展示，但不向上计入父级联动总数
				if (children.length > 0) {
					walk(children)
				}
				continue
			}
			if (children.length > 0) {
				const sub = walk(children)
				if (sub.total > 0) {
					if (sub.checked == sub.total) {
						if (id.length > 0) checkedSet.add(id)
					} else if (sub.checked > 0 || sub.anyHalf) {
						if (id.length > 0) indeterminateSet.add(id)
						anyHalf = true
					}
					total = total + sub.total
					checked = checked + sub.checked
					if (sub.anyHalf) anyHalf = true
				} else {
					// 子节点全部被禁用：不计入可联动总数，仅保留显式受控值
					if (id.length > 0 && selectedSet.has(id)) {
						checkedSet.add(id)
					}
				}
			} else {
				const selfOn = id.length > 0 && selectedSet.has(id)
				if (selfOn) {
					checkedSet.add(id)
				}
				total = total + 1
				if (selfOn) {
					checked = checked + 1
				}
			}
		}
		return { total, checked, anyHalf }
	}

	walk(list)
	return { checkedSet, indeterminateSet } as TreeLinkStates
}

/** 兼容导出：判断单节点是否半选（内部复用 O(N) Set 查询） */
export function isIndeterminate(
	node: Record<string, any>,
	selected: string[],
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): boolean {
	const states = computeLinkStates([node], selected, idKey, loadedMap, childrenKey)
	const id = readString(node, idKey)
	return states.indeterminateSet.has(id)
}

export function findNode(
	list: Record<string, any>[],
	id: string,
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): Record<string, any> | null {
	for (let i = 0; i < list.length; i++) {
		const node = list[i]
		if (readString(node, idKey) == id) {
			return node
		}
		const children = readChildren(node, idKey, loadedMap, childrenKey)
		if (children.length > 0) {
			const found = findNode(children, id, idKey, loadedMap, childrenKey)
			if (found != null) {
				return found
			}
		}
	}
	return null
}

/**
 * O(N) 单趟自底向上同步父节点勾选状态（遇 disabled 子树不穿透）。
 */
export function syncParentChecked(
	list: Record<string, any>[],
	selected: string[],
	idKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): string[] {
	const set = new Set<string>(selected)
	const walk = (nodes: Record<string, any>[]): { total: number; checked: number } => {
		let total = 0
		let checked = 0
		for (let i = 0; i < nodes.length; i++) {
			const node = nodes[i]
			if (readBoolean(node, 'disabled')) {
				continue
			}
			const id = readString(node, idKey)
			const children = readChildren(node, idKey, loadedMap, childrenKey)
			if (children.length > 0) {
				const sub = walk(children)
				if (sub.total > 0) {
					if (sub.checked == sub.total) {
						if (id.length > 0) set.add(id)
					} else {
						if (id.length > 0) set.delete(id)
					}
					total = total + sub.total
					checked = checked + sub.checked
				}
			} else {
				total = total + 1
				if (id.length > 0 && set.has(id)) {
					checked = checked + 1
				}
			}
		}
		return { total, checked }
	}
	walk(list)
	const out: string[] = [] as string[]
	set.forEach((v: string) => {
		out.push(v)
	})
	return out
}

type ClassifyStat = {
	enabledTotal: number
	enabledChecked: number
	anyHalf: boolean
}

function classifyWalk(
	nodes: Record<string, any>[],
	checkedSet: Set<string>,
	idKey: string,
	hasChildrenKey: string,
	loadedMap: Map<string, Record<string, any>[]> | null,
	childrenKey: string,
	parentIds: string[],
	leafIds: string[],
	halfCheckedIds: string[],
): ClassifyStat {
	let total = 0
	let checked = 0
	let anyHalf = false
	for (let i = 0; i < nodes.length; i++) {
		const node = nodes[i]
		const id = readString(node, idKey)
		const disabled = readBoolean(node, 'disabled')
		const children = readChildren(node, idKey, loadedMap, childrenKey)
		const isParent = nodeHasChildren(node, idKey, hasChildrenKey, loadedMap, childrenKey)
		const selfChecked = id.length > 0 && checkedSet.has(id)

		let childStat: ClassifyStat = {
			enabledTotal: 0,
			enabledChecked: 0,
			anyHalf: false,
		}
		if (children.length > 0) {
			const subStat = classifyWalk(
				children,
				checkedSet,
				idKey,
				hasChildrenKey,
				loadedMap,
				childrenKey,
				parentIds,
				leafIds,
				halfCheckedIds,
			)
			if (!disabled) {
				childStat = subStat
			}
		}

		let selfHalf = false
		if (isParent) {
			if (selfChecked) {
				parentIds.push(id)
			} else if (
				childStat.anyHalf ||
				(childStat.enabledTotal > 0 &&
					childStat.enabledChecked > 0 &&
					childStat.enabledChecked < childStat.enabledTotal)
			) {
				selfHalf = true
				halfCheckedIds.push(id)
			}
		} else if (selfChecked) {
			leafIds.push(id)
		}

		if (!disabled) {
			if (children.length > 0 && childStat.enabledTotal > 0) {
				total = total + childStat.enabledTotal
				checked = checked + childStat.enabledChecked
			} else if (children.length == 0) {
				total = total + 1
				if (selfChecked) {
					checked = checked + 1
				}
			}
		}
		if (selfHalf || childStat.anyHalf) {
			anyHalf = true
		}
	}
	return {
		enabledTotal: total,
		enabledChecked: checked,
		anyHalf: anyHalf,
	} as ClassifyStat
}

/**
 * 一次 O(N) 深度优先遍历产出结构化选中分类：全选 / 父节点 / 叶节点 / 半选父节点。
 */
export function classifyChecked(
	list: Record<string, any>[],
	checkedIds: string[],
	idKey: string,
	hasChildrenKey: string = 'hasChildren',
	loadedMap: Map<string, Record<string, any>[]> | null = null,
	childrenKey: string = 'children',
): MsTreeCheckedDetail {
	const checkedSet = new Set<string>()
	const uniqueChecked: string[] = [] as string[]
	for (let i = 0; i < checkedIds.length; i++) {
		const id = checkedIds[i]
		if (!checkedSet.has(id)) {
			checkedSet.add(id)
			uniqueChecked.push(id)
		}
	}
	const parentIds: string[] = [] as string[]
	const leafIds: string[] = [] as string[]
	const halfCheckedIds: string[] = [] as string[]
	classifyWalk(
		list,
		checkedSet,
		idKey,
		hasChildrenKey,
		loadedMap,
		childrenKey,
		parentIds,
		leafIds,
		halfCheckedIds,
	)
	return {
		checkedIds: uniqueChecked,
		parentIds: parentIds,
		leafIds: leafIds,
		halfCheckedIds: halfCheckedIds,
	} as MsTreeCheckedDetail
}
