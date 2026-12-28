// 主题一致性检查（只读）。
// 用法：node theme-check.mjs [仓库根目录]        有不一致时退出码 1
// 变量的取值只写在 styles/theme-vars.scss 的两个 mixin 里（ms-theme-vars-light / ms-theme-vars-dark），
// theme.scss、theme-auto.scss（如果有）和 ms-config-provider 用 @include 取。
// 检查：
//   1. 亮色、暗色两个 mixin 的变量是否成对；theme.scss 的 page 块取到的是亮色、.ms-theme-dark 块取到的是暗色
//   2. tokens.scss 的令牌是否等于亮色同名变量（回退值必须等于亮色值）；没有同名令牌时，看组件实际拿哪个令牌做回退
//   3. ms-config-provider 的局部暗色、theme-auto.scss 的各块取到的变量是否齐全、一致；这几处不能直接写变量，只能 @include
//   4. 组件里每个 var(--ms-*) 是否有回退值，回退值是否等于亮色值。扫 .uvue、.scss，以及组件目录下拼样式串的 .ts / .uts；
//      回退写成令牌的比令牌值，写成字面量的比十六进制和 rgb() / rgba()（.ts 里用不了令牌，只能写字面量）
//   5. 组件用到、theme-vars.scss 却没定义的变量：故意不跟随主题的要登记在 ../theme-fixed-vars.json 并写明理由，没登记的按漏定义报
//   6. 品牌色：四个语义色的浅底、禁用色、压在上面的字和主色的浅色是按比例算出来的。theme-vars.scss 里写的值、
//      common/brand.ts 的 msBrandVars() 算的、ms-brand-light / ms-brand-dark 两个 mixin 算的，三处要一样。
//      读 brand.ts 要 Node 22.18 以上；核对 mixin 要有 sass 编译器：先找仓库的 node_modules，再找环境变量 MS_SASS 指的包目录，
//      最后找 HBuilderX 自带的。找不到时这一项写「没核对」，不算不一致
//   7. 文本灰阶亮度单调性：亮色下严格满足 L(text) < L(text-secondary) < L(text-tertiary) < L(placeholder)，
//      暗色下严格满足 L(text) > L(text-secondary) > L(text-tertiary) > L(placeholder)，防止灰阶层级倒挂
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(process.argv[2] ?? '.')
const stylesDir = path.join(root, 'uni_modules/ms-ui/styles')
const themeFile = path.join(stylesDir, 'theme.scss')
const varsFile = path.join(stylesDir, 'theme-vars.scss')
const autoFile = path.join(stylesDir, 'theme-auto.scss')
const tokensFile = path.join(stylesDir, 'tokens.scss')
const providerFile = path.join(root, 'uni_modules/ms-ui/components/ms-config-provider/ms-config-provider.uvue')
const brandFile = path.join(root, 'uni_modules/ms-ui/common/brand.ts')
for (const f of [themeFile, varsFile, tokensFile]) {
	if (!fs.existsSync(f)) {
		console.error('找不到 ' + f)
		process.exit(2)
	}
}

const readStyle = (f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

// theme-vars.scss 里的 mixin：名字 → 变量表
const mixins = new Map()
for (const m of readStyle(varsFile).matchAll(/@mixin\s+([a-z0-9-]+)\s*\{([^}]*)\}/g)) {
	const vars = new Map()
	for (const d of m[2].matchAll(/(--ms-[a-z0-9-]+)\s*:\s*([^;]+);/g)) vars.set(d[1], d[2].trim().toLowerCase())
	mixins.set(m[1], vars)
}

// 取某个选择器后面第一个大括号块：@include 的 mixin 展开成变量，直接写在块里的 --ms-* 另外记在 direct 里
function blockInfo(text, selector, from = 0) {
	const at = text.indexOf(selector, from)
	if (at < 0) return null
	const open = text.indexOf('{', at)
	const close = text.indexOf('}', open)
	const info = { vars: new Map(), direct: [], includes: [] }
	for (const m of text.slice(open + 1, close).matchAll(/@include\s+([a-z0-9-]+)\s*;|(--ms-[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
		if (m[1] != null) {
			info.includes.push(m[1])
			for (const [k, v] of mixins.get(m[1]) ?? []) info.vars.set(k, v)
		} else {
			info.direct.push(m[2])
			info.vars.set(m[2], m[3].trim().toLowerCase())
		}
	}
	return info
}

const problems = []
const note = (s) => problems.push(s)

const light = mixins.get('ms-theme-vars-light')
const dark = mixins.get('ms-theme-vars-dark')
if (!light || !dark) {
	console.error('theme-vars.scss 里没找到 ms-theme-vars-light 或 ms-theme-vars-dark 这两个 mixin')
	process.exit(2)
}
for (const k of light.keys()) if (!dark.has(k)) note(`暗色缺 ${k}（亮色 ${light.get(k)}）`)
for (const k of dark.keys()) if (!light.has(k)) note(`亮色缺 ${k}（暗色 ${dark.get(k)}）`)

// 文本灰阶亮度单调性检查：亮色严格递增（text < secondary < tertiary < placeholder），暗色严格递减
function hexRelativeLuminance(raw) {
	if (typeof raw != 'string') return null
	const s = raw.trim().toLowerCase()
	const m6 = s.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/)
	const m3 = !m6 ? s.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/) : null
	if (!m6 && !m3) return null
	const channels = m6
		? [parseInt(m6[1], 16), parseInt(m6[2], 16), parseInt(m6[3], 16)]
		: [parseInt(m3[1] + m3[1], 16), parseInt(m3[2] + m3[2], 16), parseInt(m3[3] + m3[3], 16)]
	const lin = channels.map((c) => {
		const v = c / 255
		return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
	})
	return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}
const textScaleKeys = ['--ms-color-text', '--ms-color-text-secondary', '--ms-color-text-tertiary', '--ms-color-placeholder']
const textScaleSummary = []
for (const [label, vars, expectAscending] of [
	['亮色', light, true],
	['暗色', dark, false],
]) {
	const entries = textScaleKeys.map((k) => {
		const hex = vars.get(k)
		const lum = hexRelativeLuminance(hex)
		if (lum == null) note(`${label}文本灰阶 ${k} = ${hex ?? '缺失'} 不是有效的 #rgb/#rrggbb 颜色`)
		return { key: k, hex, lum }
	})
	if (entries.every((e) => e.lum != null)) {
		let ok = true
		for (let i = 0; i < entries.length - 1; i++) {
			const a = entries[i]
			const b = entries[i + 1]
			const valid = expectAscending ? a.lum < b.lum : a.lum > b.lum
			if (!valid) {
				ok = false
				note(
					`${label}文本灰阶亮度倒挂：${a.key}(${a.hex}, L=${a.lum.toFixed(4)}) 应${expectAscending ? '深于' : '亮于'} ${b.key}(${b.hex}, L=${b.lum.toFixed(4)})`,
				)
			}
		}
		if (ok) {
			textScaleSummary.push(
				`${label}(${entries.map((e) => `${e.hex}[L=${e.lum.toFixed(3)}]`).join(expectAscending ? ' < ' : ' > ')})`,
			)
		}
	}
}

// 用 @include 取变量的各处：取到的要和期望的那一套一模一样，而且不能自己再写变量
const blocks = []
function expectBlock(label, info, want, wantName) {
	if (info == null) {
		note(`${label}没找到`)
		return
	}
	blocks.push(label)
	for (const k of info.direct) note(`${label}直接写了 ${k}：取值只写在 theme-vars.scss，这里用 @include`)
	for (const [k, v] of want) {
		if (!info.vars.has(k)) note(`${label}缺 ${k}（${wantName} ${v}）`)
		else if (info.vars.get(k) != v) note(`${label}的 ${k} = ${info.vars.get(k)}，${wantName} = ${v}`)
	}
	for (const k of info.vars.keys()) if (!want.has(k)) note(`${label}多出 ${k}（${wantName}里没有）`)
}
const theme = readStyle(themeFile)
expectBlock('theme.scss 的 page 块', blockInfo(theme, 'page {') ?? blockInfo(theme, 'page{'), light, '亮色')
expectBlock('theme.scss 的 .ms-theme-dark 块', blockInfo(theme, '.ms-theme-dark'), dark, '暗色')

const tokens = new Map()
function loadTokensFile(filePath, seen = new Set()) {
	if (seen.has(filePath) || !fs.existsSync(filePath)) return
	seen.add(filePath)
	const raw = fs.readFileSync(filePath, 'utf8')
	for (const imp of raw.matchAll(/@(?:import|use|forward)\s+['"]([^'"]+)['"]/g)) {
		const target = path.resolve(path.dirname(filePath), imp[1])
		loadTokensFile(target.endsWith('.scss') ? target : target + '.scss', seen)
	}
	for (const m of raw.matchAll(/^\$(ms-[a-z0-9-]+)\s*:\s*([^;]+);/gm)) {
		tokens.set(m[1], m[2].trim().toLowerCase())
	}
}
loadTokensFile(tokensFile)
// 令牌的值写成另一个令牌（$a: $b;）时取到最终的字面量
function tokenValue(name, depth = 0) {
	const v = tokens.get(name)
	if (v == null || depth > 8) return v
	const ref = v.match(/^\$(ms-[a-z0-9-]+)$/)
	return ref ? tokenValue(ref[1], depth + 1) : v
}
let tokenPairs = 0
const noSameToken = []
for (const [k, v] of light) {
	const t = tokenValue(k.slice(2))
	if (t == null) {
		noSameToken.push(k)
	} else {
		tokenPairs++
		if (t != v) note(`$${k.slice(2)} = ${t}，但亮色变量 ${k} = ${v}（回退值与亮色不一致）`)
	}
}

if (fs.existsSync(providerFile)) {
	expectBlock('ms-config-provider 的局部暗色块', blockInfo(readStyle(providerFile), '.ms-config-provider--dark'), dark, '暗色')
}
if (fs.existsSync(autoFile)) {
	const auto = readStyle(autoFile)
	const media = auto.indexOf('@media')
	expectBlock('theme-auto.scss 的 page 块', blockInfo(auto, 'page {'), light, '亮色')
	expectBlock('theme-auto.scss 的 .ms-theme-dark 块', blockInfo(auto, '.ms-theme-dark'), dark, '暗色')
	expectBlock('theme-auto.scss 媒体查询里的 page 块', media < 0 ? null : blockInfo(auto, 'page {', media), dark, '暗色')
}

// 品牌色：写在 theme-vars.scss 里的派生值、msBrandVars() 算的、mixin 算的，三处要一样
const brandNames = ['primary', 'danger', 'success', 'warning']
const brandLines = []
if (fs.existsSync(brandFile)) {
	let msBrandVars = null
	// 复制成临时目录下的 .mts 再读：.mts 一定按模块处理，Node 不用去猜 uni_modules/ms-ui/package.json 的模块类型，也就不打警告
	const brandCopy = path.join(os.tmpdir(), `ms-theme-check-brand-${process.pid}.mts`)
	const colorFile = path.join(path.dirname(brandFile), 'color.ts')
	const colorCopy = path.join(os.tmpdir(), `ms-theme-check-color-${process.pid}.mts`)
	try {
		if (fs.existsSync(colorFile)) {
			fs.writeFileSync(colorCopy, fs.readFileSync(colorFile, 'utf8'))
		}
		const brandSrc = fs
			.readFileSync(brandFile, 'utf8')
			.replace(/^import\s*\{\s*ref\s*\}\s*from\s*['"]vue['"]\s*$/m, 'const ref = <T>(v: T) => ({ value: v })')
			.replace(/from\s*['"]\.\/color['"]/g, `from './${path.basename(colorCopy)}'`)
		fs.writeFileSync(brandCopy, brandSrc)
		msBrandVars = (await import(pathToFileURL(brandCopy).href)).msBrandVars
	} catch (e) {
		brandLines.push(`品牌色：没核对。读不了 common/brand.ts（要 Node 22.18 以上，现在是 ${process.version}）：${String(e.message).split('\n')[0]}`)
	} finally {
		fs.rmSync(brandCopy, { force: true })
		fs.rmSync(colorCopy, { force: true })
	}
	if (typeof msBrandVars == 'function') {
		// 写在 theme-vars.scss 里的值：拿四个语义色去算，算出来的每一个变量都要等于写的那个值
		let derived = 0
		for (const [label, vars, isDark] of [['亮色', light, false], ['暗色', dark, true]]) {
			const colors = {}
			for (const name of brandNames) colors[name] = vars.get('--ms-color-' + name)
			const out = msBrandVars(colors, isDark)
			for (const name of brandNames) {
				if (out['--ms-color-' + name] == null) note(`${label}的 --ms-color-${name} = ${colors[name]}，msBrandVars() 认不出这个写法（要 #rgb 或 #rrggbb）`)
			}
			for (const [k, v] of Object.entries(out)) {
				if (!brandNames.includes(k.slice('--ms-color-'.length))) derived++
				if (!vars.has(k)) note(`msBrandVars() 输出了 ${k}，但 theme-vars.scss 的${label}里没有这个变量`)
				else if (vars.get(k) != v) note(`${label}的 ${k} = ${vars.get(k)}，按品牌色的比例算出来是 ${v}（改了语义色，派生的值要一起改）`)
			}
		}
		// mixin 用的两个底色要等于 --ms-color-bg 的亮暗两个值
		const varsText = readStyle(varsFile)
		for (const [name, want, label] of [['ms-brand-surface-light', light.get('--ms-color-bg'), '亮色'], ['ms-brand-surface-dark', dark.get('--ms-color-bg'), '暗色']]) {
			const m = varsText.match(new RegExp('\\$' + name + '\\s*:\\s*([^;]+);'))
			if (m == null) note(`theme-vars.scss 里没找到 $${name}`)
			else if (m[1].trim().toLowerCase() != want) note(`$${name} = ${m[1].trim()}，但${label}的 --ms-color-bg = ${want}（派生色是盖在卡片底色上算的，两处要一样）`)
		}
		brandLines.push(`品牌色：theme-vars.scss 里由语义色算出来的 ${derived} 个值（亮暗各 ${derived / 2} 个）已和 msBrandVars() 核对`)

		// mixin：默认的语义色加一批固定的颜色，亮暗各算一遍，和 msBrandVars() 逐个变量比
		let sass = null
		const sassFrom = [path.join(root, 'package.json'), process.env.MS_SASS, '/Applications/HBuilderX.app/Contents/HBuilderX/plugins/compile-dart-sass/node_modules/sass']
		for (let i = 0; i < sassFrom.length && sass == null; i++) {
			if (sassFrom[i] == null || sassFrom[i] == '') continue
			try {
				sass = i == 0 ? createRequire(sassFrom[i])('sass') : createRequire(import.meta.url)(sassFrom[i])
			} catch {
				sass = null
			}
		}
		if (sass == null) {
			brandLines.push('品牌色：ms-brand-light / ms-brand-dark 两个 mixin 没核对（没找到 sass 编译器：装 HBuilderX，或者用 MS_SASS 指向 sass 包的目录）')
		} else {
			const samples = new Set()
			for (const vars of [light, dark]) for (const name of brandNames) samples.add(vars.get('--ms-color-' + name))
			for (const c of ['#000000', '#ffffff', '#808080', '#ffcc00', '#34c759', '#ff9500', '#6155f5', '#00c8b3', '#f0f8ff', '#1c1c1e']) samples.add(c)
			// 再加一批固定种子的颜色，每次跑都是同一批
			let seed = 20261122
			for (let i = 0; i < 240; i++) {
				seed = (seed * 1103515245 + 12345) % 2147483648
				samples.add('#' + (seed % 16777216).toString(16).padStart(6, '0'))
			}
			const list = [...samples]
			let data = "@import 'theme-vars';\n"
			list.forEach((c, i) => {
				const name = brandNames[i % brandNames.length]
				data += `.l${i} { @include ms-brand-light(${name}, ${c}); }\n.d${i} { @include ms-brand-dark(${name}, ${c}); }\n`
			})
			let css = null
			try {
				css = typeof sass.renderSync == 'function'
					? sass.renderSync({ data, includePaths: [stylesDir] }).css.toString()
					: sass.compileString(data, { loadPaths: [stylesDir] }).css
			} catch (e) {
				note(`ms-brand-light / ms-brand-dark 编译失败：${String(e.formatted ?? e.message).split('\n')[0]}`)
			}
			if (css != null) {
				const got = new Map()
				for (const m of css.matchAll(/\.([ld])(\d+)\s*\{([^}]*)\}/g)) {
					const vars = {}
					for (const d of m[3].matchAll(/(--ms-[a-z0-9-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim()
					got.set(m[1] + m[2], vars)
				}
				let differ = 0
				list.forEach((c, i) => {
					const name = brandNames[i % brandNames.length]
					for (const [prefix, isDark] of [['l', false], ['d', true]]) {
						const want = msBrandVars({ [name]: c }, isDark)
						const have = got.get(prefix + i) ?? {}
						const bad = [...new Set([...Object.keys(want), ...Object.keys(have)])].filter((k) => want[k] != have[k])
						if (bad.length > 0 && differ++ < 5) {
							note(`${isDark ? 'ms-brand-dark' : 'ms-brand-light'}(${name}, ${c}) 和 msBrandVars() 算的不一样：` + bad.map((k) => `${k} mixin ${have[k] ?? '没输出'}、msBrandVars ${want[k] ?? '没输出'}`).join('；'))
						}
					}
				})
				if (differ > 5) note(`mixin 和 msBrandVars() 算的不一样的还有 ${differ - 5} 组，没有逐条列出`)
				brandLines.push(`品牌色：ms-brand-light / ms-brand-dark 在 ${list.length} 个颜色上已和 msBrandVars() 核对（sass ${String(sass.info ?? '').split('\n')[0].replace(/\s+/g, ' ')}）`)
			}
		}
	}
}

// 组件里对变量的使用
function walk(dir, out) {
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name)
		if (e.isDirectory()) walk(p, out)
		else if (/\.(uvue|scss|ts|uts)$/.test(e.name)) out.push(p)
	}
	return out
}
const files = []
for (const mod of fs.readdirSync(path.join(root, 'uni_modules'))) {
	if (!mod.startsWith('ms-')) continue
	for (const sub of ['components', 'styles']) {
		const d = path.join(root, 'uni_modules', mod, sub)
		if (fs.existsSync(d)) walk(d, files)
	}
}
// 一行里的 var(--ms-*)：按括号配对取到整个 var(...)，回退值里可以再带括号（rgba(...)），后面跟引号、括号还是分号都不影响
function varUses(line) {
	const out = []
	const re = /var\(\s*(--ms-[a-z0-9-]+)\s*/g
	let m
	while ((m = re.exec(line)) != null) {
		let depth = 1
		let j = re.lastIndex
		for (; j < line.length && depth > 0; j++) {
			if (line[j] == '(') depth++
			else if (line[j] == ')') depth--
		}
		if (depth > 0) continue
		const rest = line.slice(re.lastIndex, j - 1).trim()
		if (rest != '' && !rest.startsWith(',')) continue
		out.push({ name: m[1], fallback: rest.replace(/^,/, '').trim() })
	}
	return out
}
const sameColor = (a, b) => a.toLowerCase().replace(/\s+/g, '') == b.toLowerCase().replace(/\s+/g, '')
const used = new Map()
const fallbackTokens = new Map()
let uses = 0
let noFallback = 0
let tokenFallback = 0
let literalFallback = 0
for (const f of files) {
	if (f == themeFile || f == varsFile || f == autoFile) continue
	const rel = path.relative(root, f)
	const lines = fs.readFileSync(f, 'utf8').split('\n')
	let inComment = false
	for (let i = 0; i < lines.length; i++) {
		let line = lines[i]
		// 去掉注释里的内容，注释中提到 var(--ms-*) 不算使用
		if (inComment) {
			const end = line.indexOf('*/')
			if (end < 0) continue
			line = line.slice(end + 2)
			inComment = false
		}
		line = line.replace(/\/\*.*?\*\//g, '')
		const start = line.indexOf('/*')
		if (start >= 0) {
			line = line.slice(0, start)
			inComment = true
		}
		line = line.replace(/(^|\s)\/\/.*$/, '')
		for (const use of varUses(line)) {
			uses++
			const name = use.name
			const fb = use.fallback
			const e = used.get(name) ?? { n: 0, where: rel + ':' + (i + 1) }
			e.n++
			used.set(name, e)
			if (fb == '') {
				noFallback++
				note(`${rel}:${i + 1} ${name} 没有回退值`)
				continue
			}
			const tk = fb.match(/^#\{\$(ms-[a-z0-9-]+)\}$/)
			if (tk) {
				tokenFallback++
				const set = fallbackTokens.get(name) ?? new Set()
				set.add(tk[1])
				fallbackTokens.set(name, set)
				if (light.has(name) && tk[1] != name.slice(2)) {
					const tv = tokenValue(tk[1])
					if (tv != light.get(name)) note(`${rel}:${i + 1} ${name} 的回退用了 $${tk[1]}（${tv ?? '未定义'}），与亮色值 ${light.get(name)} 不一致`)
				}
			} else {
				literalFallback++
				if (light.has(name) && /^(#[0-9a-f]{3,8}|rgba?\([^()]*\))$/i.test(fb) && !sameColor(fb, light.get(name))) {
					note(`${rel}:${i + 1} ${name} 的回退字面量 ${fb} 与亮色值 ${light.get(name)} 不一致`)
				}
			}
		}
	}
}
// 没有同名令牌的主题变量：组件拿别的令牌做回退且值一致就算配上了，否则组件只能抄字面量
const aliasPairs = []
for (const k of noSameToken) {
	const set = [...(fallbackTokens.get(k) ?? [])]
	if (set.length > 0 && set.every((t) => tokenValue(t) == light.get(k))) aliasPairs.push(`${k} ↔ $${set.join('、$')}`)
	else note(`${k} 在 tokens.scss 里没有同名令牌 $${k.slice(2)}，也没有组件用值相同的令牌做回退，写回退值时只能抄字面量`)
}

// 用到但 theme-vars.scss 没定义的变量：要么是漏定义（暗色下不会变），要么是故意不跟随主题，后者必须登记理由
const fixedFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'theme-fixed-vars.json')
let fixed = {}
if (fs.existsSync(fixedFile)) {
	try {
		fixed = JSON.parse(fs.readFileSync(fixedFile, 'utf8')).vars ?? {}
	} catch (e) {
		console.error('读不了 ' + fixedFile + '：' + e.message)
		process.exit(2)
	}
}
const isFixed = (k) => typeof fixed[k] == 'string' && fixed[k].trim().length >= 8
const undefinedVars = [...used.entries()].filter(([k]) => !light.has(k)).sort((a, b) => b[1].n - a[1].n)
const fixedVars = undefinedVars.filter(([k]) => isFixed(k))
const missingVars = undefinedVars.filter(([k]) => !isFixed(k))
for (const [k, e] of missingVars) note(`${k} 组件在用（${e.n} 处，如 ${e.where}），但 theme-vars.scss 没定义、也没登记为「不跟随主题」：暗色下不会变`)
for (const k of Object.keys(fixed)) {
	if (light.has(k)) note(`${k} 登记为「不跟随主题」，但 theme-vars.scss 里又定义了它，两者只能留一个`)
	else if (!used.has(k)) note(`${k} 登记为「不跟随主题」，但已经没有组件在用，从 theme-fixed-vars.json 里删掉`)
}
const unusedVars = [...light.keys()].filter((k) => !used.has(k))

console.log(`theme-vars.scss：亮色 ${light.size} 个变量，暗色 ${dark.size} 个；与 tokens.scss 同名令牌配对 ${tokenPairs} 个${aliasPairs.length ? '，靠别名令牌配对 ' + aliasPairs.length + ' 个（' + aliasPairs.join('；') + '）' : ''}`)
if (textScaleSummary.length > 0) console.log(`文本灰阶单调性：${textScaleSummary.join('；')}`)
console.log(`用 @include 取变量的 ${blocks.length} 处：${blocks.join('、')}`)
for (const line of brandLines) console.log(line)
console.log(`组件与样式文件 ${files.length} 个，var(--ms-*) 使用 ${uses} 处：令牌回退 ${tokenFallback}，字面量回退 ${literalFallback}，无回退 ${noFallback}`)
console.log(`不跟随主题的变量（已登记理由）${fixedVars.length} 个${fixedVars.length ? '：' : ''}`)
for (const [k, e] of fixedVars) console.log(`  ${k}  ${e.n} 处  ${fixed[k]}`)
console.log(`用到但 theme-vars.scss 没定义、也没登记的变量 ${missingVars.length} 个${missingVars.length ? '（见下方不一致）' : ''}`)
console.log(`theme-vars.scss 定义了但组件没用到的变量 ${unusedVars.length} 个${unusedVars.length ? '：' + unusedVars.join(' ') : ''}`)
console.log(`\n不一致 ${problems.length} 项${problems.length ? '：' : ''}`)
for (const p of problems) console.log('  - ' + p)
process.exit(problems.length > 0 ? 1 : 0)
