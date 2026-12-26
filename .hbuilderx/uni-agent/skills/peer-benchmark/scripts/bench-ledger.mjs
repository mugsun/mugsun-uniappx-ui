#!/usr/bin/env node
/**
 * 对标台账：把对标库（蒸汽模式 + 标准 ts 的那一代）的入口、底层文件和组件逐个列出来，
 * 配上本库对应的模块，记下每一项读到哪一步、结论是什么。用来保证整轮对标不漏项。
 *
 * 只读对标库。台账写在仓库外（默认 ../.verify/peer-bench/）：对标库的名字和路径不进仓库。
 *
 * 用法（仓库根目录）：
 *   node bench-ledger.mjs                         刷新台账并打印汇总
 *   node bench-ledger.mjs --list unread           按状态列出：unread / read / compared / done / all
 *   node bench-ledger.mjs --mark <模块>=<状态>[:<结论>[:<备注>]] …    登记进度，可以写多个
 *   node bench-ledger.mjs --alias <对标模块>=<本库模块或 -> …           名字对不上的手工配对；- 表示本库有意不做
 *   选项：--peer <目录>  --project <工程目录名>  --out <目录>
 *
 * 模块名就是台账第一列的写法，可以只写末尾一段（文件名或组件目录名），有重名时要写全。
 * 状态：unread 没读 → read 逐行读完 → compared 和本库对比完 → done 结论已落地（改完，或确认不用改）
 * 结论：keep 本库更好，保留 / absorb 吸收对方的做法 / fill 本库缺，补齐 / merge 各取所长 /
 *       redesign 两边都不够好，重新设计 / skip 不采用
 * 退出码：没有对标库目录、参数写错为 2；其余为 0。
 */
import fs from 'node:fs'
import path from 'node:path'
import { peerDirs } from '../../peer-reference/scripts/peer-dir.mjs'

const STATUSES = ['unread', 'read', 'compared', 'done']
const VERDICTS = ['keep', 'absorb', 'fill', 'merge', 'redesign', 'skip']
const STATUS_ZH = { unread: '没读', read: '已读', compared: '已对比', done: '已落地' }
const VERDICT_ZH = { keep: '保留本库', absorb: '吸收', fill: '补齐', merge: '融合', redesign: '重新设计', skip: '不采用' }
const SOURCE_EXT = new Set(['.ts', '.uts', '.uvue', '.vue', '.scss', '.js'])
const SKIP_DIR = new Set(['node_modules', '.git', 'unpackage', 'dist', 'static', 'hybrid'])

const args = process.argv.slice(2)
const flags = { mark: [], alias: [] }
for (let i = 0; i < args.length; i++) {
	const name = args[i].replace(/^--/, '')
	if (!args[i].startsWith('--') || args[i + 1] == null) fail('参数写错：' + args[i])
	if (name === 'mark' || name === 'alias') {
		while (args[i + 1] != null && !args[i + 1].startsWith('--')) flags[name].push(args[++i])
	} else {
		flags[name] = args[++i]
	}
}

function fail(message) {
	console.error(message)
	console.error('用法见文件开头的注释。')
	process.exit(2)
}

function isModern(dir) {
	const manifest = path.join(dir, 'manifest.json')
	if (!fs.existsSync(manifest)) return false
	const text = fs.readFileSync(manifest, 'utf8')
	const lang = /"vapor-default-script-lang"\s*:\s*"([a-z]+)"/.exec(text)
	const standard = lang != null ? lang[1] !== 'uts' : fs.existsSync(path.join(dir, 'main.ts'))
	return /"vapor"\s*:\s*true/.test(text) && standard
}

function countLines(file) {
	return fs.readFileSync(file, 'utf8').split('\n').length
}

function sourceFiles(dir, out) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name)
		if (entry.isDirectory()) {
			if (!SKIP_DIR.has(entry.name)) sourceFiles(full, out)
		} else if (SOURCE_EXT.has(path.extname(entry.name)) && !/\.min\.|\.map$/.test(entry.name)) {
			out.push(full)
		}
	}
	return out
}

/** 一个工程里要对标的模块：工程入口、每个插件的底层文件（逐个）、每个组件目录（整个算一项） */
function collectProject(projectDir, prefix) {
	const items = []
	for (const name of ['main.ts', 'main.uts', 'App.uvue', 'uni.scss']) {
		const file = path.join(projectDir, name)
		if (fs.existsSync(file)) items.push({ key: prefix + '入口/' + name, kind: '入口', lines: countLines(file), files: 1 })
	}
	const modulesDir = path.join(projectDir, 'uni_modules')
	if (!fs.existsSync(modulesDir)) return items
	for (const moduleName of fs.readdirSync(modulesDir).sort()) {
		const moduleDir = path.join(modulesDir, moduleName)
		if (!fs.statSync(moduleDir).isDirectory()) continue
		const componentsDir = path.join(moduleDir, 'components')
		for (const file of sourceFiles(moduleDir, [])) {
			if (file.startsWith(componentsDir + path.sep)) continue
			const rel = path.relative(moduleDir, file).split(path.sep).join('/')
			items.push({ key: prefix + moduleName + '/' + rel, kind: '底层', lines: countLines(file), files: 1 })
		}
		if (!fs.existsSync(componentsDir)) continue
		for (const componentName of fs.readdirSync(componentsDir).sort()) {
			const componentDir = path.join(componentsDir, componentName)
			if (!fs.statSync(componentDir).isDirectory()) continue
			const files = sourceFiles(componentDir, [])
			const lines = files.reduce((sum, file) => sum + countLines(file), 0)
			items.push({ key: prefix + moduleName + '/components/' + componentName, kind: '组件', lines, files: files.length, base: componentName })
		}
	}
	return items
}

/** 本库的模块：ms-ui 里的组件目录和独立插件 */
function ownModules() {
	const names = new Set()
	const bundled = 'uni_modules/ms-ui/components'
	if (fs.existsSync(bundled)) for (const name of fs.readdirSync(bundled)) names.add(name)
	if (fs.existsSync('uni_modules')) {
		for (const name of fs.readdirSync('uni_modules')) if (name.startsWith('ms-') && name !== 'ms-ui') names.add(name)
	}
	return names
}

const roots = peerDirs(flags.peer).map((dir) => path.resolve(dir))
if (roots.length === 0) fail('没有对标库目录：用 --peer、环境变量 MS_PEER_DIR 或 peer-reference 技能目录下的 peer-dir.local 指定。')
const projects = []
for (const root of roots) {
	if (!fs.existsSync(root)) continue
	const candidates = fs.existsSync(path.join(root, 'manifest.json'))
		? [root]
		: fs.readdirSync(root).map((name) => path.join(root, name)).filter((dir) => fs.statSync(dir).isDirectory())
	for (const dir of candidates) {
		if (isModern(dir) && (flags.project == null || path.basename(dir) === flags.project)) projects.push(dir)
	}
}
if (projects.length === 0) fail('对标库目录里没有「蒸汽模式 + 标准 ts」的工程（看的是 manifest.json）。')

const outDir = path.resolve(flags.out ?? '../.verify/peer-bench')
fs.mkdirSync(outDir, { recursive: true })
const stateFile = path.join(outDir, 'ledger.json')
const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { alias: {}, items: {} }

const items = []
for (const dir of projects) items.push(...collectProject(dir, projects.length > 1 ? path.basename(dir) + ':' : ''))

/** 允许只写末尾一段；对不上或者对上不止一个就报错 */
function resolveKey(word) {
	const exact = items.filter((item) => item.key === word)
	const hits = exact.length > 0 ? exact : items.filter((item) => item.key.endsWith('/' + word))
	if (hits.length !== 1) fail((hits.length === 0 ? '台账里没有这个模块：' : '模块名有重名，要写全：') + word)
	return hits[0].key
}

for (const pair of flags.alias) {
	const cut = pair.lastIndexOf('=')
	if (cut < 1) fail('--alias 的写法是 <对标模块>=<本库模块或 ->：' + pair)
	state.alias[resolveKey(pair.slice(0, cut))] = pair.slice(cut + 1)
}
for (const pair of flags.mark) {
	const cut = pair.indexOf('=')
	if (cut < 1) fail('--mark 的写法是 <模块>=<状态>[:<结论>[:<备注>]]：' + pair)
	const [status, verdict, ...note] = pair.slice(cut + 1).split(':')
	if (!STATUSES.includes(status)) fail('状态只能是 ' + STATUSES.join(' / ') + '：' + pair)
	if (verdict != null && verdict !== '' && !VERDICTS.includes(verdict)) fail('结论只能是 ' + VERDICTS.join(' / ') + '：' + pair)
	const key = resolveKey(pair.slice(0, cut))
	const record = state.items[key] ?? {}
	record.status = status
	if (verdict != null && verdict !== '') record.verdict = verdict
	if (note.length > 0) record.note = note.join(':')
	state.items[key] = record
}

const own = ownModules()
for (const item of items) {
	const record = state.items[item.key] ?? {}
	item.status = record.status ?? 'unread'
	item.verdict = record.verdict ?? ''
	item.note = record.note ?? ''
	const alias = state.alias[item.key]
	if (alias != null) {
		item.own = alias
	} else if (item.kind === '组件') {
		// 去掉对方的前缀，按本库的命名找同名模块
		const guess = 'ms-' + item.base.replace(/^[a-z]+-/, '')
		item.own = own.has(guess) ? guess : ''
	} else {
		item.own = ''
	}
}

fs.writeFileSync(stateFile, JSON.stringify(state, null, '\t') + '\n')
const rows = ['| 对标库模块 | 类别 | 行数 | 本库对应 | 状态 | 结论 | 备注 |', '| --- | --- | ---: | --- | --- | --- | --- |']
for (const item of items) {
	const ownCell = item.own === '-' ? '有意不做' : item.own === '' ? '（没找到）' : item.own
	rows.push(`| ${item.key} | ${item.kind} | ${item.lines} | ${ownCell} | ${STATUS_ZH[item.status]} | ${VERDICT_ZH[item.verdict] ?? ''} | ${item.note} |`)
}
fs.writeFileSync(path.join(outDir, 'ledger.md'), rows.join('\n') + '\n')

const totalLines = items.reduce((sum, item) => sum + item.lines, 0)
const readLines = items.filter((item) => item.status !== 'unread').reduce((sum, item) => sum + item.lines, 0)
const count = (status) => items.filter((item) => item.status === status).length
console.log(`模块 ${items.length} 个，共 ${totalLines} 行：没读 ${count('unread')}，已读 ${count('read')}，已对比 ${count('compared')}，已落地 ${count('done')}；读过的行数 ${readLines}（${Math.round((readLines * 100) / totalLines)}%）`)
console.log(`本库没找到对应模块的 ${items.filter((item) => item.own === '').length} 个（名字对不上的用 --alias 配对，有意不做的配成 -）`)
for (const verdict of VERDICTS) {
	const hit = items.filter((item) => item.verdict === verdict).length
	if (hit > 0) console.log(`  ${VERDICT_ZH[verdict]} ${hit} 个`)
}
console.log('台账：' + path.join(outDir, 'ledger.md'))

if (flags.list != null) {
	if (flags.list !== 'all' && !STATUSES.includes(flags.list)) fail('--list 只能是 all / ' + STATUSES.join(' / '))
	for (const item of items) {
		if (flags.list !== 'all' && item.status !== flags.list) continue
		const tail = [item.own === '' ? '本库没找到' : item.own === '-' ? '有意不做' : item.own, VERDICT_ZH[item.verdict] ?? '', item.note].filter((cell) => cell !== '')
		console.log(`  ${String(item.lines).padStart(6)}  ${STATUS_ZH[item.status]}  ${item.key}  → ${tail.join('；')}`)
	}
}
