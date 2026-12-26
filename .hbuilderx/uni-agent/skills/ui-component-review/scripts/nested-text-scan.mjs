#!/usr/bin/env node
// 静态检查：模板里嵌套在 <text> 里的 <text>（嵌套子节点），标出运行时会变的那些。
// App 蒸汽模式下嵌套子节点建好以后再原地改动不可靠（HBuilderX 5.34 实测，见 docs/vapor-upgrade/upstream-issues.md）：
//   iOS 移除一个子节点后整段文字消失，再变一次应用崩溃；
//   Android 同一次更新里既改子节点文字、又改它的类名或增删兄弟节点时，屏幕上有时还是旧字。
// 用法：node nested-text-scan.mjs [目录或文件，默认当前目录] [--all]
//   默认只列运行时会变的嵌套子节点；--all 连静态的也列出
// 每个嵌套子节点标出：增删（v-if / v-else-if / v-else / v-for）、动态文字（{{ }}、v-text）、动态类名或样式（:class、:style）。
// 首行给出总数。退出码：有「增删」或「文字和类名（样式）都是动态的」子节点就是 1，否则 0；参数不对是 2。
// 只读源码，不改任何文件。命中的不一定有问题：外层按内容换 key、内容一变整段重建的写法（ms-markdown）是合规的，逐条看过再定性。
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const args = process.argv.slice(2)
const all = args.includes('--all')
const target = args.find((a) => !a.startsWith('--')) ?? '.'

let rootStat
try {
	rootStat = statSync(target)
} catch (e) {
	console.error('找不到 ' + target)
	process.exit(2)
}

const SKIP = new Set(['node_modules', 'unpackage', '.git', 'dist'])
const files = []

function walk(dir) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (SKIP.has(entry.name)) continue
		const file = join(dir, entry.name)
		if (entry.isDirectory()) walk(file)
		else if (entry.name.endsWith('.uvue') || entry.name.endsWith('.vue')) files.push(file)
	}
}

if (rootStat.isDirectory()) walk(target)
else files.push(target)

const lines = []
let nestedFiles = 0
let addRemove = 0
let both = 0
let single = 0
let statics = 0

for (const file of files) {
	const src = readFileSync(file, 'utf8')
	const m = /<template[^>]*>([\s\S]*)<\/template>/.exec(src)
	if (m == null) continue
	// 注释换成等长的空白，行号不变
	const tpl = m[1].replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '))
	const firstLine = src.slice(0, m.index).split('\n').length - 1
	// 只看 text 标签的开闭；属性值里可能有 >，按引号配对跳过
	const re = /<(\/?)text(?=[\s>\/])((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
	let depth = 0
	let hit = false
	let t
	while ((t = re.exec(tpl)) != null) {
		if (t[1] === '/') {
			depth = Math.max(0, depth - 1)
			continue
		}
		const attrs = t[2]
		const selfClose = /\/\s*$/.test(attrs)
		if (depth >= 1) {
			hit = true
			const dir = /(^|\s)(v-if|v-else-if|v-else|v-for)(=|\s|$)/.exec(attrs)
			const dynClass = /(^|\s)(:class|v-bind:class|:style|v-bind:style)\s*=/.test(attrs)
			// 紧跟在开标签后面、下一个标签之前的文字
			const after = tpl.slice(t.index + t[0].length)
			const own = selfClose ? '' : after.slice(0, Math.max(0, after.indexOf('<')))
			const dynText = /(^|\s)v-text\s*=/.test(attrs) || own.includes('{{')
			const marks = []
			if (dir != null) marks.push('增删(' + dir[2] + ')')
			if (dynText) marks.push('动态文字')
			if (dynClass) marks.push('动态类名或样式')
			if (dir != null) addRemove++
			else if (dynText && dynClass) both++
			else if (dynText || dynClass) single++
			else statics++
			if (marks.length > 0 || all) {
				const line = firstLine + tpl.slice(0, t.index).split('\n').length
				lines.push(relative('.', file) + ':' + line + '  ' + (marks.join('+') || '静态') + '  ' + attrs.replace(/\s+/g, ' ').trim().slice(0, 90))
			}
		}
		if (!selfClose) depth++
	}
	if (hit) nestedFiles++
}

console.log(
	'模板文件 ' + files.length + ' 个，有嵌套 text 的 ' + nestedFiles + ' 个；嵌套子节点：会增删的 ' + addRemove + ' 个，文字和类名（样式）都是动态的 ' + both +
		' 个，只有一样是动态的 ' + single + ' 个，静态 ' + statics + ' 个',
)
for (const line of lines) console.log(line)
process.exit(addRemove + both > 0 ? 1 : 0)
