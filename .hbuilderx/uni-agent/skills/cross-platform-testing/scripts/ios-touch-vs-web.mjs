// 把 iOS 真实点按的结果和 Chrome 真实点按的结果按测试锚点（id 以 probe- 开头）对照，只读。
// 同一个锚点在浏览器里点了有反应、在 iOS（蒸汽模式）上点了没反应，是「只在蒸汽模式下出问题」的候选，逐个列出来。
// 两边的屏幕宽度不同（浏览器 390、模拟器以实际机型为准），锚点中心落到的元素可能不一样；ios-touch 在中心没反应时
// 会改点锚点里带按压态的元素，所以这里列出的候选已经排除了「只是没点在点子上」的大部分情况。
// 浏览器报告里的节点数只在页面记录带 nodeScope: 'body' 时采信：早期的 web-interact 数的是整个文档，
// 开发服务器在后台往 head 里加的 style 也算了进去，几乎每一步都「有变化」，不能算反应。
// 用法：node ios-touch-vs-web.mjs <web 的 interact-report.json> <ios 的 touch-report.json>
// 退出码：0 没有候选；1 有候选；2 参数或文件不对
import fs from 'node:fs'

const [webFile, iosFile, ...rest] = process.argv.slice(2)
if (!webFile || !iosFile || rest.length > 0) {
	console.error('usage: node ios-touch-vs-web.mjs <web interact-report.json> <ios touch-report.json>')
	process.exit(2)
}
for (const f of [webFile, iosFile]) {
	if (!fs.existsSync(f)) {
		console.error('文件不存在：' + f)
		process.exit(2)
	}
}
const web = JSON.parse(fs.readFileSync(webFile, 'utf8'))
const ios = JSON.parse(fs.readFileSync(iosFile, 'utf8'))

// 和 web-interact.mjs 里判断「有反应」的口径一致；节点数只在统计范围是 body 时算
const nodesTrusted = (rec) => rec?.nodeScope === 'body'
const webReacted = (s, rec) =>
	!!(s.hit && ((s.changed?.length ?? 0) > 0 || (nodesTrusted(rec) && s.nodeDelta) || s.navigatedTo || s.value || (s.text && (s.text.addCount || s.text.delCount))))
const iosReacted = (s) => s.reacted === 'dom' || s.reacted === 'visual'
const anchorsOf = (rec) => new Map((rec?.steps ?? []).filter((s) => s.kind === 'anchor').map((s) => [s.target, s]))

const iosByPage = new Map(ios.map((r) => [r.page, r]))
const webByPage = new Map(web.map((r) => [r.page, r]))
const out = { both: [], webOnly: [], iosNotHit: [], iosOnly: [], none: [], neitherHit: [], missingOnIos: [], missingOnWeb: [] }
for (const w of web) {
	const i = iosByPage.get(w.page)
	if (i == null) continue
	const wa = anchorsOf(w)
	const ia = anchorsOf(i)
	for (const [target, ws] of wa) {
		const is = ia.get(target)
		const row = { page: w.page, target, web: ws, ios: is }
		const wr = webReacted(ws, w)
		if (is == null) out.missingOnIos.push(row)
		else if (wr && iosReacted(is)) out.both.push(row)
		else if (wr && !is.hit) out.iosNotHit.push(row)
		else if (wr) out.webOnly.push(row)
		else if (iosReacted(is)) out.iosOnly.push(row)
		else if (!ws.hit && !is.hit) out.neitherHit.push(row)
		else out.none.push(row)
	}
	for (const [target, is] of ia) if (!wa.has(target)) out.missingOnWeb.push({ page: w.page, target, ios: is })
}
const short = (p) => p.replace(/^pages\/demo\//, '')
const webWhat = (s) => {
	const parts = []
	if (s.changed?.length) parts.push('探针 ' + s.changed.join(','))
	if (s.text?.add?.length) parts.push('新增文字 ' + JSON.stringify(s.text.add.slice(0, 3)))
	if (s.navigatedTo) parts.push('跳转 ' + s.navigatedTo)
	if (parts.length == 0 && s.nodeDelta) parts.push('节点数 ' + (s.nodeDelta > 0 ? '+' : '') + s.nodeDelta)
	return parts.join('；')
}
const iosWhat = (s) => {
	const parts = []
	if (s.via) parts.push('改点 ' + s.via)
	if (s.text?.add?.length) parts.push('新增文字 ' + JSON.stringify(s.text.add.slice(0, 3)))
	if (s.routeTo) parts.push('跳转 ' + s.routeTo)
	if (s.alert) parts.push('系统弹窗 ' + s.alert)
	if (parts.length == 0 && s.attrChanged) parts.push('属性变化 ' + s.attrChanged + ' 处')
	if (parts.length == 0 && s.pixel) parts.push('画面变化 ' + s.pixel + ' 像素')
	return parts.join('；')
}

const pagesOnlyWeb = web.filter((r) => !iosByPage.has(r.page)).map((r) => short(r.page))
const pagesOnlyIos = ios.filter((r) => !webByPage.has(r.page)).map((r) => short(r.page))
console.log(`浏览器 ${web.length} 页，iOS ${ios.length} 页，两边都有的 ${web.filter((r) => iosByPage.has(r.page)).length} 页`)
if (pagesOnlyWeb.length) console.log(`只在浏览器跑过（iOS 未覆盖）：${pagesOnlyWeb.join(' ')}`)
if (pagesOnlyIos.length) console.log(`只在 iOS 跑过：${pagesOnlyIos.join(' ')}`)
const untrusted = web.filter((r) => !nodesTrusted(r)).length
if (untrusted > 0) console.log(`注意：浏览器报告里 ${untrusted} 页没有标明节点数的统计范围（旧版 web-interact 生成），这些页不采信节点数，只看探针状态、文字、跳转和输入值`)

const section = (title, rows, fmt) => {
	if (rows.length == 0) return
	console.log(`\n${title}（${rows.length}）`)
	for (const r of rows) console.log('  ' + short(r.page) + ' ' + r.target + fmt(r))
}
section('浏览器有反应、iOS 没反应 —— 要逐个查', out.webOnly, (r) => `\n      浏览器：${webWhat(r.web)}\n      iOS：点在 ${JSON.stringify(r.ios.at ?? [])}，又试了 ${(r.ios.inner ?? []).map((x) => x.target + '=' + (x.reacted ?? x.skip ?? '?')).join('、') || '0 个内部元素'}`)
section('浏览器有反应、iOS 没点成 —— 要换个办法点', out.iosNotHit, (r) => `：${r.ios.skip ?? r.ios.error ?? ''}；浏览器：${webWhat(r.web)}`)
section('浏览器没反应或没点成、iOS 有反应', out.iosOnly, (r) => `：${iosWhat(r.ios)}${r.web.skip ? '；浏览器：' + r.web.skip : ''}`)
section('两边都点了、都没反应', out.none, () => '')
section('两边都没点成', out.neitherHit, (r) => `：浏览器 ${r.web.skip ?? ''}，iOS ${r.ios.skip ?? ''}`)
section('iOS 的报告里没有这个锚点（超过 --max-anchors 或页面上没渲染）', out.missingOnIos, () => '')
section('浏览器的报告里没有这个锚点', out.missingOnWeb, () => '')

const total = out.both.length + out.webOnly.length + out.iosNotHit.length + out.iosOnly.length + out.none.length + out.neitherHit.length
console.log(
	`\nSUMMARY 两边都有的锚点=${total} 都有反应=${out.both.length} 浏览器有反应iOS没反应=${out.webOnly.length} 浏览器有反应iOS没点成=${out.iosNotHit.length}` +
		` 仅iOS有反应=${out.iosOnly.length} 都没反应=${out.none.length} 都没点成=${out.neitherHit.length} iOS缺锚点=${out.missingOnIos.length} 浏览器缺锚点=${out.missingOnWeb.length}`,
)
process.exit(out.webOnly.length > 0 ? 1 : 0)
