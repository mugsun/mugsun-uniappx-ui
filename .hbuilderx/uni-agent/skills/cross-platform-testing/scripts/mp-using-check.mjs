// 小程序产物静态检查：模板里用到的自定义组件标签，有没有在同名 .json 的 usingComponents / componentGenerics，
// 或者 app.json 的全局 usingComponents 里登记。
// 没登记的标签在小程序里是空节点：组件不渲染，编译和运行都不报错，只能这样查。
//
// 用法：node mp-using-check.mjs <小程序产物目录>          （如 unpackage/dist/dev/mp-weixin）
// 输出：一行汇总，后面每个有问题的模板一行（相对路径: 没登记的标签）。
// 退出码：0 全部登记；1 有标签没登记；2 参数不对、目录里没有 app.json，或者有 .json 读不了。
import fs from 'node:fs'
import path from 'node:path'

// 微信小程序的内置组件和模板语法标签，不需要登记
const BUILTIN = new Set(
	`view scroll-view swiper swiper-item movable-area movable-view cover-view cover-image text rich-text icon progress
	button checkbox checkbox-group editor form input label picker picker-view picker-view-column radio radio-group slider
	switch textarea navigator image video audio camera live-player live-pusher map canvas web-view ad official-account
	open-data block template slot wxs include import page-container share-element match-media root-portal keyboard-accessory
	page-meta navigation-bar functional-page-navigator voip-room ad-custom list-view grid-view sticky-header sticky-section
	nested-scroll-header nested-scroll-body draggable-sheet snapshot span open-container channel-live channel-video
	store-product store-home store-gift double-tap-gesture-handler force-press-gesture-handler horizontal-drag-gesture-handler
	long-press-gesture-handler pan-gesture-handler scale-gesture-handler tap-gesture-handler vertical-drag-gesture-handler
	selection`
		.split(/\s+/)
		.filter(Boolean),
)

const args = process.argv.slice(2)
if (args.length != 1 || args[0].startsWith('--')) {
	console.error('usage: node mp-using-check.mjs <mp dist dir>')
	process.exit(2)
}
const root = path.resolve(args[0])
const appFile = path.join(root, 'app.json')
if (!fs.existsSync(appFile)) {
	console.error(`不是小程序产物目录（没有 app.json）：${root}`)
	process.exit(2)
}

function readJson(file) {
	try {
		return JSON.parse(fs.readFileSync(file, 'utf8'))
	} catch (e) {
		console.error(`读不了 ${path.relative(root, file)}：${e.message}`)
		process.exit(2)
	}
}

function templates(dir) {
	const out = []
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name)
		if (entry.isDirectory()) out.push(...templates(full))
		else if (entry.name.endsWith('.wxml')) out.push(full)
	}
	return out
}

const globalUsing = new Set(Object.keys(readJson(appFile).usingComponents ?? {}))
const missing = []
let checked = 0
for (const wxml of templates(root)) {
	const cfgFile = wxml.slice(0, -'.wxml'.length) + '.json'
	// 没有同名 .json 的是被 include / import 的模板片段，组件登记跟着引用它的那个文件走，这里不查
	if (!fs.existsSync(cfgFile)) continue
	checked++
	const cfg = readJson(cfgFile)
	const known = new Set([...Object.keys(cfg.usingComponents ?? {}), ...Object.keys(cfg.componentGenerics ?? {})])
	// 注释和内联 wxs 脚本里的尖括号不是标签，先去掉。自闭合的 wxs 要先去，不然会和后面另一个 wxs 的结束标签配成一对
	const source = fs
		.readFileSync(wxml, 'utf8')
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<wxs\b[^>]*\/>/g, '')
		.replace(/<wxs\b[^>]*>[\s\S]*?<\/wxs>/g, '')
	const tags = new Set(Array.from(source.matchAll(/<([a-z][a-z0-9-]*)[\s/>]/g), (m) => m[1]))
	const lost = [...tags].filter((t) => !BUILTIN.has(t) && !known.has(t) && !globalUsing.has(t)).sort()
	if (lost.length > 0) missing.push({ file: path.relative(root, wxml).split(path.sep).join('/'), lost })
}
missing.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0))

console.log(`检查 ${checked} 个模板，全局注册 ${globalUsing.size} 个组件；有标签没登记的模板 ${missing.length} 个`)
for (const m of missing) console.log(`  ${m.file}: ${m.lost.join(', ')}`)
process.exit(missing.length > 0 ? 1 : 0)
