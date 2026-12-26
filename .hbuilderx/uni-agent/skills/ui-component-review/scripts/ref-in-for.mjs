// 找出模板里写在 v-for 内部的 ref（只读）。
// v-for 内的 ref 取到的是数组；脚本里把它当单个节点用（el.animate、el.style …）会在运行时报错。
// 用法：node ref-in-for.mjs [目录...]     默认扫 uni_modules 和 pages；有命中时退出码 1
import fs from 'node:fs'
import path from 'node:path'

const roots = process.argv.slice(2)
if (roots.length == 0) roots.push('uni_modules', 'pages')

function walk(dir, out) {
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		if (e.name == 'node_modules' || e.name == 'unpackage') continue
		const p = path.join(dir, e.name)
		if (e.isDirectory()) walk(p, out)
		else if (/\.(uvue|vue)$/.test(e.name)) out.push(p)
	}
	return out
}

const VOID = new Set(['input', 'img', 'br', 'hr'])
const hits = []
let filesWithRef = 0
for (const root of roots) {
	if (!fs.existsSync(root)) continue
	for (const file of walk(root, [])) {
		const src = fs.readFileSync(file, 'utf8')
		const open = src.indexOf('<template')
		const close = src.lastIndexOf('</template>')
		if (open < 0 || close < 0) continue
		const tpl = src.slice(open, close).replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
		if (!/\sref="/.test(tpl)) continue
		filesWithRef++
		const baseLine = src.slice(0, open).split('\n').length
		const stack = []
		// 逐个标签扫：属性值里可能有 > ，所以属性段按引号成对匹配
		const re = /<(\/?)([A-Za-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g
		let m
		while ((m = re.exec(tpl)) != null) {
			const [, closing, tag, attrs, selfClose] = m
			if (closing) {
				for (let i = stack.length - 1; i >= 0; i--) {
					if (stack[i].tag == tag) {
						stack.length = i
						break
					}
				}
				continue
			}
			const isFor = /\sv-for="/.test(attrs)
			const ref = attrs.match(/\sref="([^"]+)"/)
			const inFor = isFor || stack.some((s) => s.isFor)
			if (ref && inFor) {
				const line = baseLine + tpl.slice(0, m.index).split('\n').length - 1
				const name = ref[1]
				// 脚本里是否按数组声明或按数组处理
				const decl = src.match(new RegExp('const\\s+' + name + '\\s*=\\s*ref<([^>]*(?:<[^>]*>)?[^>]*)>'))
				const asArray = (decl != null && /\[\]|Array</.test(decl[1])) || new RegExp('Array\\.isArray\\(\\s*' + name).test(src)
				hits.push({ file, line, tag, name, type: decl ? decl[1] : '?', asArray })
			}
			if (!selfClose && !VOID.has(tag)) stack.push({ tag, isFor })
		}
	}
}

const bad = hits.filter((h) => !h.asArray)
console.log(`模板里用了 ref 的文件 ${filesWithRef} 个；写在 v-for 内的 ref ${hits.length} 处，其中没有按数组处理的 ${bad.length} 处`)
for (const h of hits) console.log(`  ${h.asArray ? '已按数组处理' : '当单个节点用'}  ${h.file}:${h.line}  <${h.tag} ref="${h.name}">  ref<${h.type}>`)
process.exit(bad.length > 0 ? 1 : 0)
