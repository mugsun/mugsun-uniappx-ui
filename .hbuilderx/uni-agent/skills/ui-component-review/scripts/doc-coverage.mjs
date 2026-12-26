// 文档覆盖检查：对照组件清单（audit.mjs 生成的 inventory.json），列出每个组件在同目录 LLM.md 里没有提到的属性和事件。
// 用法：node doc-coverage.mjs <inventory.json> <仓库根目录> [--only 组件名子串]
// 只做「名字有没有出现」的判断（属性同时认驼峰和短横线两种写法），类型和默认值是否写对仍要人工核。
// 有遗漏时退出码为 1。
import fs from 'node:fs'
import path from 'node:path'

const [inventoryFile, root, ...rest] = process.argv.slice(2)
if (!inventoryFile || !root) {
	console.error('usage: node doc-coverage.mjs <inventory.json> <repoRoot> [--only substr]')
	process.exit(2)
}
const onlyAt = rest.indexOf('--only')
const only = onlyAt >= 0 ? rest[onlyAt + 1] : ''
const kebab = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
const mentioned = (doc, name) => new RegExp(`(^|[^A-Za-z0-9_-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^A-Za-z0-9_-])`).test(doc)

const comps = JSON.parse(fs.readFileSync(inventoryFile, 'utf8')).filter(
	(r) => r.kind === 'uvue' && /(^|\/)components\/[^/]+\/[^/]+\.uvue$/.test(r.file) && !/^uni_modules\/(uni-|uts-)/.test(r.file) && (!only || r.file.includes(only)),
)
let noDoc = 0
let gaps = 0
let checked = 0
for (const c of comps) {
	const docFile = path.join(root, path.dirname(c.file), 'LLM.md')
	if (!fs.existsSync(docFile)) {
		noDoc++
		console.log(`无 LLM.md  ${c.file}`)
		continue
	}
	const doc = fs.readFileSync(docFile, 'utf8')
	const missProps = c.props.map((p) => p.name).filter((n) => !mentioned(doc, n) && !mentioned(doc, kebab(n)))
	const missEmits = c.emits.filter((n) => !mentioned(doc, n))
	checked += c.props.length + c.emits.length
	if (missProps.length + missEmits.length > 0) {
		gaps += missProps.length + missEmits.length
		console.log(`${path.basename(c.file, '.uvue')}  属性未提及: ${missProps.join(', ') || '-'}  事件未提及: ${missEmits.join(', ') || '-'}`)
	}
}
console.log(`组件 ${comps.length}，无说明文件 ${noDoc}，检查属性与事件 ${checked} 项，未提及 ${gaps} 项`)
process.exit(noDoc + gaps > 0 ? 1 : 0)
