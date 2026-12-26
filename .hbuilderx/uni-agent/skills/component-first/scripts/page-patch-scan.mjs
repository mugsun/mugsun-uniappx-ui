#!/usr/bin/env node
/**
 * 页面补丁体检：逐页统计页面自己写了多少条样式规则、多少处手写按压态、
 * 多少处「包一层只放一个组件」，用来找页面在替组件打补丁的地方。
 *
 * 只是线索：数字大的页面优先看，是不是补丁要人判断。有没有命中都退出码 0。
 *
 * 用法（仓库根目录）：
 *   node page-patch-scan.mjs [目录或 .uvue 文件 ...]     默认扫 pages/scene
 *   node page-patch-scan.mjs pages/scene --detail        把每一处包裹的行号也列出来
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const detail = args.includes('--detail')
const targets = args.filter((arg) => !arg.startsWith('--'))
if (targets.length === 0) {
	targets.push('pages/scene')
}

function collect(path, out) {
	let stat
	try {
		stat = statSync(path)
	} catch (error) {
		console.error('读不到：' + path)
		process.exit(2)
	}
	if (stat.isDirectory()) {
		for (const name of readdirSync(path).sort()) {
			collect(join(path, name), out)
		}
	} else if (path.endsWith('.uvue')) {
		out.push(path)
	}
}

/** 取一段标签之间的内容和它在文件里的起始行号；模板里会嵌套 <template>，所以取到最后一个结束标签 */
function section(text, tag) {
	const start = text.search(new RegExp('<' + tag + '[\\s>]'))
	const end = text.lastIndexOf('</' + tag + '>')
	if (start < 0 || end < start) {
		return { body: '', line: 0 }
	}
	return { body: text.slice(start, end), line: text.slice(0, start).split('\n').length }
}

function lineOf(body, index, base) {
	return base + body.slice(0, index).split('\n').length - 1
}

/** 只带一个 class、里面只放了一个 ms 组件的 view：多半是为了给组件补间距或对齐 */
const WRAP_PATTERNS = [
	/<view class="[^"]*">\s*<ms-[a-z-]+\b[^<>]*\/>\s*<\/view>/g,
	/<view class="[^"]*">\s*<ms-([a-z-]+)\b[^<>]*>[^<]*<\/ms-\1>\s*<\/view>/g,
]

function scan(path) {
	const text = readFileSync(path, 'utf8')
	const template = section(text, 'template')
	const style = section(text, 'style')
	const rules = style.body.split('\n').filter((line) => /^\s*[.&][^{}]*\{\s*$/.test(line)).length
	const hover = (template.body.match(/hover-class="(?!none")[^"]+"/g) || []).length
	const wraps = []
	for (const pattern of WRAP_PATTERNS) {
		pattern.lastIndex = 0
		let hit = pattern.exec(template.body)
		while (hit != null) {
			const name = (hit[0].match(/<(ms-[a-z-]+)/) || [])[1]
			const wrapper = (hit[0].match(/class="([^"]*)"/) || [])[1]
			wraps.push({ line: lineOf(template.body, hit.index, template.line), name, wrapper })
			hit = pattern.exec(template.body)
		}
	}
	wraps.sort((left, right) => left.line - right.line)
	const components = new Set(template.body.match(/<ms-[a-z-]+/g) || [])
	return { path, rules, hover, wraps, components: components.size }
}

const files = []
for (const target of targets) {
	collect(target, files)
}
const rows = files.map(scan).sort((left, right) => right.rules - left.rules)

const total = rows.reduce(
	(sum, row) => ({ rules: sum.rules + row.rules, hover: sum.hover + row.hover, wraps: sum.wraps + row.wraps.length }),
	{ rules: 0, hover: 0, wraps: 0 },
)
console.log(
	`页面 ${rows.length} 个：自己写的样式规则 ${total.rules} 条，手写按压态 ${total.hover} 处，单组件包裹 ${total.wraps} 处`,
)
console.log('规则  按压  包裹  组件  页面')
for (const row of rows) {
	const cells = [row.rules, row.hover, row.wraps.length, row.components].map((value) => String(value).padStart(4))
	console.log(cells.join('  ') + '  ' + row.path)
	if (detail) {
		for (const wrap of row.wraps) {
			console.log(`                        ${row.path}:${wrap.line}  <view class="${wrap.wrapper}"> 只包了 ${wrap.name}`)
		}
	}
}
