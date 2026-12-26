// 在对标库里找和某个问题相关的实现（只读，不改任何文件）。
// 用法：node peer-find.mjs <关键词...> [--top 12] [--ext uvue,vue,uts,ts,scss] [--peer 目录]
//   对标库目录：--peer、环境变量 MS_PEER_DIR、或技能目录下的 peer-dir.local（见 peer-dir.mjs）。
//   关键词不区分大小写，中英文都可以；例：node peer-find.mjs sign 签名 canvas
// 输出：
//   一、按相关程度排序的文件：所在工程是哪一代、路径里命中几个关键词、内容里有多少行命中、文件总行数；
//       「蒸汽模式 + 标准 ts」工程里的排在前面：只有这一代实现能当新写法的依据。
//       哪一代要看工程的 manifest.json 和入口文件，不能看文件里的 lang：5.33 之前写 lang="ts" 也按 uts 编译；
//   二、排在最前的几个文件里的「线索行」：对外属性、事件、对外方法、条件编译、触摸与画布相关的行，带行号，方便直接翻到位置。
// 看懂以后再动手：它的写法可以借，但落进仓库的要改写成本库自己的（命名、拆分、逻辑都换），不原样搬，并且要比它好。对照笔记放在仓库外。
// 退出码：没给对标库目录或没给关键词为 2；一个都没找到为 1；其余为 0。
import fs from 'node:fs'
import path from 'node:path'
import { peerDirs } from './peer-dir.mjs'

const args = process.argv.slice(2)
const valueFlags = new Set(['--top', '--ext', '--peer'])
const flags = {}
const words = []
for (let i = 0; i < args.length; i++) {
	if (valueFlags.has(args[i])) {
		flags[args[i].slice(2)] = args[i + 1]
		i++
	} else if (!args[i].startsWith('--')) {
		words.push(args[i].toLowerCase())
	}
}
const peerRoots = peerDirs(flags.peer).map((s) => path.resolve(s))
if (peerRoots.length === 0 || words.length === 0) {
	console.error('用法：node peer-find.mjs <关键词...> [--top 12] [--ext uvue,vue,uts,ts,scss] [--peer 对标库目录]')
	console.error('对标库目录用 --peer、环境变量 MS_PEER_DIR 或技能目录下的 peer-dir.local 指定。')
	console.error('没有对标库目录就向维护者要，不要凭记忆写「对标库是怎么做的」。')
	process.exit(2)
}
const top = parseInt(flags.top ?? '12', 10)
const exts = new Set((flags.ext ?? 'uvue,vue,uts,ts,scss').split(',').map((s) => '.' + s.trim()))
const SKIP = new Set(['node_modules', '.git', 'unpackage', 'dist', '.hbuilderx', '.idea', '.vscode'])
const MAX_BYTES = 600 * 1024

function walk(dir, out) {
	let entries = []
	try {
		entries = fs.readdirSync(dir, { withFileTypes: true })
	} catch {
		return
	}
	for (const e of entries) {
		const full = path.join(dir, e.name)
		if (e.isDirectory()) {
			if (!SKIP.has(e.name)) walk(full, out)
		} else if (exts.has(path.extname(e.name))) {
			out.push(full)
		}
	}
}

// 文件所在的工程是哪一代：往上找最近的 manifest.json，看是否开了蒸汽模式、默认脚本语言和入口文件
const kindCache = new Map()
function projectKind(root, file) {
	let dir = path.dirname(file)
	const visited = []
	let kind = null
	while (dir.startsWith(root)) {
		if (kindCache.has(dir)) {
			kind = kindCache.get(dir)
			break
		}
		visited.push(dir)
		const manifest = path.join(dir, 'manifest.json')
		if (fs.existsSync(manifest)) {
			let text = ''
			try {
				text = fs.readFileSync(manifest, 'utf8')
			} catch {
				text = ''
			}
			const vapor = /"vapor"\s*:\s*true/.test(text)
			const dflt = /"vapor-default-script-lang"\s*:\s*"([a-z]+)"/.exec(text)
			const standard = dflt != null ? dflt[1] !== 'uts' : fs.existsSync(path.join(dir, 'main.ts'))
			if (vapor && standard) kind = { label: '蒸汽模式 + 标准 ts', modern: true }
			else if (vapor) kind = { label: '蒸汽模式 + uts（旧写法）', modern: false }
			else kind = { label: '未开蒸汽模式（旧写法）', modern: false }
			break
		}
		const up = path.dirname(dir)
		if (up === dir) break
		dir = up
	}
	if (kind == null) kind = { label: '不是 uni-app x 工程', modern: false }
	for (const d of visited) kindCache.set(d, kind)
	return kind
}

// 线索行：帮助快速看清一个组件对外给了什么、在哪些平台做了分支、用了哪些交互和绘制接口
const CLUE = /defineProps|defineEmits|defineExpose|^\s*props\s*:|^\s*emits\s*:|#ifdef|#ifndef|@touch\w+=|@mouse\w+=|getContext\(|createCanvasContext|requestAnimationFrame|IntersectionObserver|createSelectorQuery/

const rows = []
for (const root of peerRoots) {
	if (!fs.existsSync(root)) {
		console.error('对标库目录不存在：' + root)
		continue
	}
	const files = []
	walk(root, files)
	for (const file of files) {
		const rel = path.relative(root, file)
		const relLower = rel.toLowerCase()
		const nameHits = words.filter((w) => relLower.includes(w)).length
		let stat
		try {
			stat = fs.statSync(file)
		} catch {
			continue
		}
		if (stat.size > MAX_BYTES) continue
		const lines = fs.readFileSync(file, 'utf8').split('\n')
		let contentHits = 0
		const wordsSeen = new Set()
		for (const line of lines) {
			const lower = line.toLowerCase()
			let hit = false
			for (const w of words) {
				if (lower.includes(w)) {
					hit = true
					wordsSeen.add(w)
				}
			}
			if (hit) contentHits++
		}
		if (nameHits === 0 && contentHits === 0) continue
		// 路径命中最值钱（组件目录名就是主题），其次是命中了几个不同的关键词，最后才是命中行数；
		// 组件实现排在示例页前面：要看的是怎么做的，不是怎么用的；同等条件下标准 ts 的那一代排在旧实现前面
		const inComponent = relLower.split(path.sep).includes('components') ? 30 : 0
		const kind = projectKind(root, file)
		const score = nameHits * 100 + wordsSeen.size * 20 + Math.min(contentHits, 40) + inComponent + (kind.modern ? 25 : 0)
		rows.push({ root, rel, file, lines: lines.length, nameHits, contentHits, kinds: wordsSeen.size, score, kind: kind.label })
	}
}

if (rows.length === 0) {
	console.log('对标库里没有找到和「' + words.join(' ') + '」相关的文件。换几个关键词（英文组件名、中文功能名、平台接口名）再试。')
	process.exit(1)
}
rows.sort((a, b) => b.score - a.score || a.rel.localeCompare(b.rel))

console.log(`一、相关文件（共 ${rows.length} 个，列出前 ${Math.min(top, rows.length)} 个；路径相对对标库目录）`)
for (const r of rows.slice(0, top)) {
	console.log(`  ${r.rel}`)
	console.log(`      ${r.kind}；路径命中 ${r.nameHits} 个词，内容命中 ${r.contentHits} 行（${r.kinds} 个不同的词），共 ${r.lines} 行`)
}

console.log('')
console.log('二、排在最前的文件里的线索行（对外接口、条件编译、触摸与画布）')
for (const r of rows.slice(0, 3)) {
	console.log(`  ${r.rel}`)
	const lines = fs.readFileSync(r.file, 'utf8').split('\n')
	let shown = 0
	for (let i = 0; i < lines.length && shown < 14; i++) {
		if (CLUE.test(lines[i])) {
			console.log(`      ${String(i + 1).padStart(5)}  ${lines[i].trim().slice(0, 110)}`)
			shown++
		}
	}
	if (shown === 0) console.log('      （没有线索行，直接打开文件看）')
}

console.log('')
console.log('接下来：打开上面的文件只读地看，用自己的话记下「它解决什么问题、怎么做的、哪里没处理好」。它的写法可以借，落笔时改写成本库自己的（命名、拆分、逻辑都换），并且要比它好。')
