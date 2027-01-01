// DevTools can fail on large trees or a single native extension. Preserve readable
// siblings, progressively isolate bad nodes, and never recurse on a truncated root.
const CHUNK_DEPTH = 8

export function readCrawlTree(readNode, stat, nodeId = null, pending = new Set(), expectedChildren = 0, previous = []) {
	if (pending.has(nodeId)) {
		stat.lost++
		return null
	}
	pending.add(nodeId)
	try {
		let root = readNode(nodeId, -1)
		if (!root) {
			stat.chunks++
			for (let depth = CHUNK_DEPTH; depth >= 1; depth /= 2) {
				root = readNode(nodeId, depth)
				if (root) break
			}
		}
		if (!root) {
			stat.lost++
			return null
		}
		// Choose the fuller snapshot before descending. Otherwise a shrinking refetch
		// visits shared descendants twice and counts their read failures twice.
		if ((root.children?.length ?? 0) < previous.length) root.children = previous
		const queue = [root]
		while (queue.length) {
			const n = queue.pop()
			// A refetch can omit childNodeCount. Keep the parent's lower bound.
			const expected = Math.max(n.childNodeCount ?? 0, n === root ? expectedChildren : 0)
			if ((n.children?.length ?? 0) < expected) {
				if (n.nodeId == null || (n === root && nodeId != null)) {
					stat.lost++
				} else {
					const sub = readCrawlTree(readNode, stat, n.nodeId, pending, expected, n.children)
					if (sub) {
						n.children = sub.children ?? []
						continue // The recursive call already traversed these children.
					}
				}
			}
			for (const child of n.children ?? []) queue.push(child)
		}
		return root
	} finally {
		pending.delete(nodeId)
	}
}
