// 读 git diff -U0，过滤掉「只是 UTSJSONObject → Record<string, any>」和 lang 声明的行，剩下的结构性改动按类别统计并列出未归类的。
// 用法：node diff-structural.mjs [git diff 的参数...]     在仓库根目录执行；脚本自己调用 git diff -U0，不读标准输入
//   例：node diff-structural.mjs -- uni_modules/ms-ui/components/ms-tree          工作区里还没提交的改动
//   例：node diff-structural.mjs main...HEAD -- uni_modules pages                 整个分支相对 main 的改动
import { execFileSync } from 'node:child_process'
const args = process.argv.slice(2)
const diff = execFileSync('git', ['diff', '-U0', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
let file = ''
let minus = []
let plus = []
const kinds = {}
const odd = []
const flush = () => {
	const n = Math.max(minus.length, plus.length)
	for (let i = 0; i < n; i++) {
		const a = minus[i] ?? ''
		const b = plus[i] ?? ''
		const t = a.replaceAll('UTSJSONObject', 'Record<string, any>')
		let kind = ''
		if (t === b) kind = 'type'
		else if (a.replace('lang="uts"', 'lang="ts"') === b) kind = 'lang'
		else if (/new UTSJSONObject\(\)/.test(a) && (/: Record<string, any> = \{\}/.test(b) || /ref<Record<string, any>>\(\{\}\)/.test(b) || /\{\}/.test(b))) kind = 'newObj'
		else if (/\.set\(/.test(a) && /\] = /.test(b)) kind = 'set'
		else if (/UTSJSONObject\.keys\(/.test(a) && /Object\.keys\(/.test(b)) kind = 'keys'
		else if (/\.uts/.test(a) && a.replace(/\.uts/g, '.ts') === b) kind = 'renameRef'
		else if (/from '.*\.uts'/.test(a)) kind = 'import'
		if (kind) kinds[kind] = (kinds[kind] ?? 0) + 1
		else odd.push(`${file}\n  - ${a.trim()}\n  + ${b.trim()}`)
	}
	minus = []
	plus = []
}
for (const line of diff.split('\n')) {
	if (line.startsWith('+++ b/')) {
		flush()
		file = line.slice(6)
	} else if (line.startsWith('@@')) flush()
	else if (line.startsWith('-') && !line.startsWith('---')) minus.push(line.slice(1))
	else if (line.startsWith('+') && !line.startsWith('+++')) plus.push(line.slice(1))
}
flush()
console.log('kinds', JSON.stringify(kinds))
console.log('unclassified', odd.length)
for (const o of odd.slice(0, 40)) console.log(o.slice(0, 400))
