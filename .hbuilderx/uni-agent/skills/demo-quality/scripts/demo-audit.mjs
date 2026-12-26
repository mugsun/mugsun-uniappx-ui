#!/usr/bin/env node
/**
 * 演示页体检：把每个组件和它的演示页对上，数出演示页覆盖了多少属性和事件、
 * 有没有放「什么都不传」的默认样子、页面自己写了多少样式和写死的颜色，按「最该先看」排序。
 * 用来保证逐页检查时一个组件都不漏。只读源码，不运行页面：好不好看要看截图。
 *
 * 用法（仓库根目录）：
 *   node demo-audit.mjs                     全部组件
 *   node demo-audit.mjs --only form,input   只看名字里带这些词的组件
 *   node demo-audit.mjs --missing           把每个组件没演示到的属性、事件全列出来
 *   node demo-audit.mjs --json <文件>       另存一份 JSON
 * 退出码：有组件找不到演示用例为 1；参数写错为 2；其余为 0。
 */
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const flags = {}
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--missing') flags.missing = true
	else if ((args[i] === '--only' || args[i] === '--json') && args[i + 1] != null) flags[args[i].slice(2)] = args[++i]
	else {
		console.error('参数写错：' + args[i] + '（用法见文件开头的注释）')
		process.exit(2)
	}
}
const only = flags.only == null ? [] : flags.only.split(',').map((word) => word.trim()).filter((word) => word !== '')

/** 模板里不算组件属性的写法 */
const NOT_PROP = new Set(['class', 'id', 'style', 'ref', 'key', 'slot', 'is'])

function walk(dir, out) {
	if (!fs.existsSync(dir)) return out
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name)
		if (entry.isDirectory()) walk(full, out)
		else if (entry.name.endsWith('.uvue')) out.push(full)
	}
	return out
}

function camel(name) {
	return name.replace(/-([a-z0-9])/g, (_, letter) => letter.toUpperCase())
}

/** 取一段标签之间的内容；模板会嵌套 <template>，所以取到最后一个结束标签 */
function section(text, tag) {
	const start = text.search(new RegExp('<' + tag + '[\\s>]'))
	const end = text.lastIndexOf('</' + tag + '>')
	return start < 0 || end < start ? '' : text.slice(start, end)
}

/** 组件声明的属性：type Props = { … } 里第一层的键 */
function declaredProps(source) {
	const start = source.search(/type\s+Props\s*=\s*\{/)
	if (start < 0) return []
	const names = []
	let depth = 0
	let inBlockComment = false
	for (const line of source.slice(start).split('\n')) {
		const trimmed = line.trim()
		if (inBlockComment) {
			if (trimmed.includes('*/')) inBlockComment = false
			continue
		}
		if (trimmed.startsWith('/*') && !trimmed.includes('*/')) {
			inBlockComment = true
			continue
		}
		if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) continue
		if (depth === 1) {
			const hit = /^([A-Za-z_][A-Za-z0-9_]*)\??\s*:/.exec(trimmed)
			if (hit != null) names.push(hit[1])
		}
		for (const char of trimmed) {
			if (char === '{') depth++
			else if (char === '}') depth--
		}
		if (depth === 0 && names.length > 0) break
		if (depth === 0 && trimmed.endsWith('}')) break
	}
	return names
}

function declaredEvents(source) {
	const hit = /defineEmits\(\s*\[([^\]]*)\]/.exec(source)
	if (hit == null) return []
	return (hit[1].match(/['"]([^'"]+)['"]/g) || []).map((word) => camel(word.slice(1, -1)))
}

/** 模板里某个标签的每一次使用：返回它写了哪些属性和事件 */
function usages(template, tag) {
	const found = []
	const open = '<' + tag
	let from = template.indexOf(open)
	while (from >= 0) {
		const next = template[from + open.length]
		if (next === ' ' || next === '\n' || next === '\t' || next === '\r' || next === '>' || next === '/') {
			let index = from + open.length
			let quote = ''
			while (index < template.length) {
				const char = template[index]
				if (quote !== '') {
					if (char === quote) quote = ''
				} else if (char === '"' || char === "'") {
					quote = char
				} else if (char === '>') {
					break
				}
				index++
			}
			const attrs = template.slice(from + open.length, index).replace(/"[^"]*"|'[^']*'/g, '""')
			const props = new Set()
			const events = new Set()
			for (const raw of attrs.match(/[^\s="'/]+(?==""|\s|$)/g) || []) {
				if (raw.startsWith('@') || raw.startsWith('v-on:')) {
					events.add(camel(raw.replace(/^@|^v-on:/, '').split('.')[0]))
				} else if (raw === 'v-model') {
					props.add('modelValue')
					events.add('update:modelValue')
				} else if (raw.startsWith('v-model:')) {
					props.add(camel(raw.slice(8)))
					events.add('update:' + camel(raw.slice(8)))
				} else if (!raw.startsWith('v-') && !raw.startsWith('#')) {
					const name = camel(raw.replace(/^:|^v-bind:/, ''))
					if (!NOT_PROP.has(name)) props.add(name)
				}
			}
			found.push({ props, events })
			from = template.indexOf(open, index)
		} else {
			from = template.indexOf(open, from + open.length)
		}
	}
	return found
}

/** 页面样式里写死的颜色：去掉注释和 var() 的回退值以后还剩下的 #rgb / rgb() */
function fixedColors(style) {
	const bare = style.replace(/\/\*[\s\S]*?\*\//g, '').replace(/var\([^()]*(\([^()]*\))?[^()]*\)/g, '')
	return (bare.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g) || []).length
}

const components = []
for (const file of [...walk('uni_modules/ms-ui/components', []), ...walk('uni_modules', []).filter((item) => /uni_modules\/ms-(?!ui\/)[a-z-]+\/components\//.test(item.split(path.sep).join('/')))]) {
	const tag = path.basename(file, '.uvue')
	if (!tag.startsWith('ms-') || path.basename(path.dirname(file)) !== tag) continue
	if (only.length > 0 && !only.some((word) => tag.includes(word))) continue
	const source = fs.readFileSync(file, 'utf8')
	components.push({ tag, file, props: declaredProps(source), events: declaredEvents(source) })
}

const demoPages = walk('pages/demo', []).map((file) => {
	const text = fs.readFileSync(file, 'utf8')
	return { file, name: path.basename(file, '.uvue'), template: section(text, 'template'), style: section(text, 'style') }
})
const scenePages = walk('pages/scene', []).map((file) => ({ file, template: section(fs.readFileSync(file, 'utf8'), 'template') }))

const rows = []
for (const component of components) {
	const shownProps = new Set()
	const shownEvents = new Set()
	let bare = false
	let best = null
	let pagesUsing = 0
	for (const page of demoPages) {
		const list = usages(page.template, component.tag)
		if (list.length === 0) continue
		pagesUsing++
		for (const use of list) {
			use.props.forEach((name) => shownProps.add(name))
			use.events.forEach((name) => shownEvents.add(name))
			// 默认样子：除了数据（值、列表、文字、绑定数据源）以外什么外观属性都没传
			const look = [...use.props].filter((name) => component.props.includes(name) && !/^(modelValue|value|visible|show|items|options|columns|list|data|title|label|text|name|src|content|placeholder|description|current|total|scrollTop|steps|images|fileList|itemCount|messages|nodes|edges|order)$/.test(name))
			if (look.length === 0) bare = true
		}
		const own = page.name === component.tag.slice(3)
		if (best == null || own || (!best.own && list.length > best.count)) {
			if (best == null || !best.own) best = { page, count: list.length, own }
		}
	}
	for (const page of scenePages) if (usages(page.template, component.tag).length > 0) pagesUsing++
	const missingProps = component.props.filter((name) => !shownProps.has(name))
	const missingEvents = component.events.filter((name) => !shownEvents.has(name) && !name.startsWith('update:'))
	const parts = best == null ? 0 : (best.page.template.match(/class="demo-part"/g) || []).length
	const rules = best == null || !best.own ? 0 : best.page.style.split('\n').filter((line) => /^\s*[.&][^{}]*\{\s*$/.test(line)).length
	const colors = best == null || !best.own ? 0 : fixedColors(best.page.style)
	const propRatio = component.props.length === 0 ? 1 : 1 - missingProps.length / component.props.length
	let score = 0
	if (best == null) score += 100
	score += Math.round((1 - propRatio) * 40)
	score += Math.min(missingEvents.length * 4, 16)
	if (best != null && !bare) score += 15
	if (best != null && best.own && parts < 3) score += 10
	score += Math.min(colors * 5, 15)
	if (rules > 25) score += 10
	rows.push({ tag: component.tag, page: best == null ? '' : best.page.file, own: best != null && best.own, parts, uses: best == null ? 0 : best.count, pagesUsing, props: component.props.length, missingProps, events: component.events.length, missingEvents, bare, rules, colors, score })
}
rows.sort((left, right) => right.score - left.score || left.tag.localeCompare(right.tag))

const noDemo = rows.filter((row) => row.page === '')
const noBare = rows.filter((row) => row.page !== '' && !row.bare)
const totalProps = rows.reduce((sum, row) => sum + row.props, 0)
const totalMissing = rows.reduce((sum, row) => sum + row.missingProps.length, 0)
console.log(`组件 ${rows.length} 个：没有演示用例的 ${noDemo.length} 个，没放默认样子的 ${noBare.length} 个；属性 ${totalProps} 项，演示页没用到的 ${totalMissing} 项；演示页写死的颜色 ${rows.reduce((sum, row) => sum + row.colors, 0)} 处`)
console.log('分数  例数  属性(缺/总)  事件(缺/总)  默认  样式  死色  组件  → 演示页')
for (const row of rows) {
	const cells = [
		String(row.score).padStart(4),
		String(row.parts).padStart(4),
		(row.missingProps.length + '/' + row.props).padStart(11),
		(row.missingEvents.length + '/' + row.events).padStart(11),
		(row.page === '' ? ' -' : row.bare ? '有' : '无').padStart(3),
		String(row.rules).padStart(4),
		String(row.colors).padStart(4),
	]
	const where = row.page === '' ? '（没有演示用例）' : row.page + (row.own ? '' : '（借用）')
	console.log(cells.join('  ') + '  ' + row.tag + '  → ' + where)
	if (flags.missing) {
		if (row.missingProps.length > 0) console.log('        没演示的属性：' + row.missingProps.join('、'))
		if (row.missingEvents.length > 0) console.log('        没演示的事件：' + row.missingEvents.join('、'))
	}
}
if (flags.json != null) {
	fs.mkdirSync(path.dirname(path.resolve(flags.json)), { recursive: true })
	fs.writeFileSync(flags.json, JSON.stringify(rows, null, '\t') + '\n')
}
process.exit(noDemo.length > 0 ? 1 : 0)
