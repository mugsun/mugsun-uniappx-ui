// 比较两份组件清单（uniappx-vapor-migration/scripts/audit.mjs 生成的 inventory.json）：
// 逐组件对比属性（名字、是否可选、类型）、事件、插槽、对外方法，列出新增、删除和改动。
// 用法：node api-diff.mjs <改动前 inventory.json> <改动后 inventory.json> [--strict-types]
//   默认把 UTSJSONObject 与 Record<string, any> 视为同一类型（uts 转 ts 时的等价替换）；加 --strict-types 按字面比较。
// 有差异时退出码为 1。删除或改动属于破坏性变更，必须有理由并写进 CHANGELOG。
import fs from 'node:fs'

const [beforeFile, afterFile, ...rest] = process.argv.slice(2)
if (!beforeFile || !afterFile) {
	console.error('usage: node api-diff.mjs <before inventory.json> <after inventory.json> [--strict-types]')
	process.exit(2)
}
const strict = rest.includes('--strict-types')
const isComponent = (r) => r.kind === 'uvue' && /(^|\/)components\/[^/]+\/[^/]+\.uvue$/.test(r.file) && !/^uni_modules\/(uni-|uts-)/.test(r.file)
const load = (f) => new Map(JSON.parse(fs.readFileSync(f, 'utf8')).filter(isComponent).map((r) => [r.file, r]))
const normType = (t) => (strict ? String(t) : String(t).replace(/\bUTSJSONObject\b/g, 'Record<string, any>')).replace(/\s+/g, ' ').trim()

const before = load(beforeFile)
const after = load(afterFile)
const lines = []
const totals = { components: 0, props: 0, emits: 0, slots: 0, expose: 0 }
let breaking = 0
let additive = 0

const diffNames = (file, label, a, b) => {
	const sa = new Set(a)
	const sb = new Set(b)
	for (const n of sa) {
		if (!sb.has(n)) {
			breaking++
			lines.push(`删除 ${label} ${file} :: ${n}`)
		}
	}
	for (const n of sb) {
		if (!sa.has(n)) {
			additive++
			lines.push(`新增 ${label} ${file} :: ${n}`)
		}
	}
}

for (const [file, b] of before) {
	totals.components++
	totals.props += b.props.length
	totals.emits += b.emits.length
	totals.slots += b.slots.length
	totals.expose += b.expose.length
	const a = after.get(file)
	if (!a) {
		breaking++
		lines.push(`删除 组件 ${file}`)
		continue
	}
	const pb = new Map(b.props.map((p) => [p.name, p]))
	const pa = new Map(a.props.map((p) => [p.name, p]))
	diffNames(file, '属性', [...pb.keys()], [...pa.keys()])
	for (const [name, p] of pb) {
		const q = pa.get(name)
		if (!q) continue
		if (normType(p.type) !== normType(q.type)) {
			breaking++
			lines.push(`改动 属性类型 ${file} :: ${name}: ${p.type} -> ${q.type}`)
		}
		if (p.optional !== q.optional) {
			breaking++
			lines.push(`改动 属性是否可选 ${file} :: ${name}: ${p.optional} -> ${q.optional}`)
		}
	}
	diffNames(file, '事件', b.emits, a.emits)
	diffNames(file, '插槽', b.slots, a.slots)
	diffNames(file, '对外方法', b.expose, a.expose)
}
for (const file of after.keys()) {
	if (!before.has(file)) {
		additive++
		lines.push(`新增 组件 ${file}`)
	}
}

for (const l of lines) console.log(l)
console.log(
	`改动前：组件 ${totals.components} 属性 ${totals.props} 事件 ${totals.emits} 插槽 ${totals.slots} 对外方法 ${totals.expose} | 破坏性差异 ${breaking} 新增 ${additive}`,
)
process.exit(breaking + additive > 0 ? 1 : 0)
