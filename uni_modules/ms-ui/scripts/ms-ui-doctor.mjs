#!/usr/bin/env node
/**
 * ms-ui-doctor — 零依赖下游工程一键体检脚本（纯 Node fs/path，可直接随 uni_modules/ms-ui 分发）。
 * 用法：
 *   node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs [目标工程根目录] [--strict] [--json]
 */
import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
let targetDir = '.'
let strictMode = false
let jsonMode = false

for (const a of argv) {
	if (a === '--strict') strictMode = true
	else if (a === '--json') jsonMode = true
	else if (!a.startsWith('-')) targetDir = a
}

const ROOT = path.resolve(targetDir)
const results = []

function add(level, id, title, detail, fix = '') {
	results.push({ level, id, title, detail, fix })
}

function stripJsonComments(raw) {
	let out = ''
	let i = 0
	let inStr = false
	let quote = ''
	while (i < raw.length) {
		const ch = raw[i]
		const next = raw[i + 1]
		if (inStr) {
			out += ch
			if (ch === '\\' && i + 1 < raw.length) {
				out += next
				i += 2
				continue
			}
			if (ch === quote) inStr = false
			i++
			continue
		}
		if (ch === '"' || ch === "'") {
			inStr = true
			quote = ch
			out += ch
			i++
			continue
		}
		if (ch === '/' && next === '*') {
			const end = raw.indexOf('*/', i + 2)
			i = end < 0 ? raw.length : end + 2
			continue
		}
		if (ch === '/' && next === '/') {
			const nl = raw.indexOf('\n', i + 2)
			i = nl < 0 ? raw.length : nl
			continue
		}
		out += ch
		i++
	}
	return out.replace(/,\s*([}\]])/g, '$1')
}

function readJsonLoose(filePath) {
	try {
		return JSON.parse(stripJsonComments(fs.readFileSync(filePath, 'utf8')))
	} catch {
		return null
	}
}

function walkFiles(dir, exts, out = []) {
	if (!fs.existsSync(dir)) return out
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		if (e.name === 'node_modules' || e.name === 'unpackage' || e.name === 'dist' || e.name === '.git') continue
		const full = path.join(dir, e.name)
		if (e.isDirectory()) walkFiles(full, exts, out)
		else if (exts.some((ext) => e.name.endsWith(ext))) out.push(full)
	}
	return out
}

// 1. Check uni_modules/ms-ui presence & integrity
const msUiDir = path.join(ROOT, 'uni_modules/ms-ui')
if (!fs.existsSync(msUiDir)) {
	add(
		'ERROR',
		'ms-ui-missing',
		'未找到 uni_modules/ms-ui 目录',
		`目标工程 ${ROOT} 下缺少 uni_modules/ms-ui`,
		'将 ms-ui 目录复制到工程根目录的 uni_modules/ms-ui',
	)
} else {
	const coreFiles = ['index.ts', 'styles/index.scss', 'styles/tokens-core.scss', 'styles/tokens.scss']
	const missingCore = coreFiles.filter((f) => !fs.existsSync(path.join(msUiDir, f)))
	if (missingCore.length === 0) {
		const pkg = readJsonLoose(path.join(msUiDir, 'package.json'))
		add('PASS', 'ms-ui-install', 'ms-ui 核心包完整', `已安装版本 ${pkg?.version ?? 'unknown'}`)
	} else {
		add(
			'ERROR',
			'ms-ui-incomplete',
			'ms-ui 核心文件缺失',
			`缺失: ${missingCore.join(', ')}`,
			'重新同步完整的 uni_modules/ms-ui 目录',
		)
	}
}

// 2. Check manifest.json
const manifestPath = path.join(ROOT, 'manifest.json')
if (!fs.existsSync(manifestPath)) {
	add('ERROR', 'manifest-missing', '未找到 manifest.json', '目标目录不是标准 uni-app x 工程根')
} else {
	const manifest = readJsonLoose(manifestPath)
	if (!manifest) {
		add('ERROR', 'manifest-invalid', 'manifest.json 解析失败', '请检查 JSON 语法')
	} else {
		const uax = manifest['uni-app-x'] ?? {}
		if (uax['vapor'] === true || manifest['vapor'] === true) {
			add('PASS', 'manifest-vapor', '已开启蒸汽模式（vapor: true）', '符合 ms-ui 运行要求')
		} else {
			add(
				'WARN',
				'manifest-vapor',
				'manifest.json 未显式声明 vapor: true',
				'ms-ui 面向 uni-app x 蒸汽模式构建',
				'在 manifest.json 的 "uni-app-x" 下配置 "vapor": true',
			)
		}

		const scriptLang = uax['vapor-default-script-lang']
		if (scriptLang === 'ts') {
			add('PASS', 'manifest-ts', '默认脚本语言为标准 TypeScript', 'vapor-default-script-lang: "ts"')
		} else {
			add(
				'WARN',
				'manifest-ts',
				'建议配置 vapor-default-script-lang: "ts"',
				`当前值: ${String(scriptLang ?? '未设置')}`,
				'在 manifest.json 的 "uni-app-x" 下添加 "vapor-default-script-lang": "ts"',
			)
		}

		const styleIso = uax['styleIsolationVersion']
		if (String(styleIso ?? '') === '2') {
			add('PASS', 'manifest-style-isolation', '已开启样式隔离 2.0', 'uni-app-x.styleIsolationVersion: "2"')
		} else {
			add(
				'WARN',
				'manifest-style-isolation',
				'建议配置 styleIsolationVersion: "2"',
				`当前值: ${String(styleIso ?? '未设置')}`,
				'在 manifest.json 的 "uni-app-x" 下添加 "styleIsolationVersion": "2"',
			)
		}

		const mp = manifest['mp-weixin'] ?? {}
		if (mp['lazyCodeLoading'] === 'requiredComponents') {
			add('PASS', 'manifest-mp-lazy', '微信小程序已启用按需注入', 'lazyCodeLoading: "requiredComponents"')
		} else {
			add(
				'WARN',
				'manifest-mp-lazy',
				'微信小程序未启用 lazyCodeLoading',
				'未开启按需注入会导致主包体积膨胀',
				'在 manifest.json 的 "mp-weixin" 下添加 "lazyCodeLoading": "requiredComponents"',
			)
		}

		const themeLoc = String(mp['themeLocation'] ?? 'theme.json')
		if (mp['darkmode'] === true && fs.existsSync(path.join(ROOT, themeLoc))) {
			add('PASS', 'manifest-mp-darkmode', '微信小程序暗黑导航配置就绪', `darkmode: true，${themeLoc} 已存在`)
		} else {
			add(
				'WARN',
				'manifest-mp-darkmode',
				'微信小程序未完整配置 darkmode + theme.json',
				'缺少 darkmode / theme.json 时，小程序原生导航栏无法随暗色主题同步',
				'在 manifest.json 的 "mp-weixin" 下配置 "darkmode": true、"themeLocation": "theme.json"，并在工程根目录创建 theme.json',
			)
		}
	}
}

// 3. Check pages.json (ms-feedback-dialog registration)
const pagesPath = path.join(ROOT, 'pages.json')
const srcPagesPath = path.join(ROOT, 'src/pages.json')
const resolvedPagesPath = fs.existsSync(pagesPath) ? pagesPath : fs.existsSync(srcPagesPath) ? srcPagesPath : ''
if (resolvedPagesPath) {
	const pagesObj = readJsonLoose(resolvedPagesPath)
	const pagesList = Array.isArray(pagesObj?.pages) ? pagesObj.pages : []
	const dialogEntry = pagesList.find(
		(p) => p && typeof p.path === 'string' && p.path.includes('uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog'),
	)
	if (dialogEntry) {
		if (dialogEntry.style?.disableScroll === true) {
			add('PASS', 'pages-feedback-dialog', '已注册全局顶层弹窗页 ms-feedback-dialog', 'showMsToast / showMsModal 可覆盖原生导航栏与 tabBar（disableScroll: true）')
		} else {
			add(
				'WARN',
				'pages-feedback-dialog-scroll',
				'ms-feedback-dialog 缺少 disableScroll: true',
				'未禁用滚动时，弹出顶层提示在部分移动端可能引发底层弹性拖动',
				'在 pages.json 的 ms-feedback-dialog style 中补充 "disableScroll": true',
			)
		}
	} else {
		add(
			'WARN',
			'pages-feedback-dialog',
			'pages.json 未注册 ms-feedback-dialog（将回退页内宿主或原生弹窗）',
			'注册后 App / Web 端命令式弹窗可通过 uni.openDialogPage 覆盖 tabBar',
			'在 pages.json 的 pages 数组中加入 { "path": "uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog", "style": { "navigationStyle": "custom", "disableScroll": true } }',
		)
	}
}

// 4. Check App.uvue (index.scss + setupMsUI)
const appUvuePath = fs.existsSync(path.join(ROOT, 'App.uvue'))
	? path.join(ROOT, 'App.uvue')
	: fs.existsSync(path.join(ROOT, 'src/App.uvue'))
		? path.join(ROOT, 'src/App.uvue')
		: ''
if (appUvuePath) {
	const appSrc = fs.readFileSync(appUvuePath, 'utf8')
	const hasIndexScss =
		appSrc.includes('uni_modules/ms-ui/styles/index.scss') ||
		(appSrc.includes('uni_modules/ms-ui/styles/theme') && appSrc.includes('ms-ui'))
	if (hasIndexScss) {
		add('PASS', 'app-styles', 'App.uvue 已引入 ms-ui 主题样式', '明暗主题、品牌预设、大字与减动效样式就绪')
	} else {
		add(
			'WARN',
			'app-styles',
			'App.uvue 未检测到 ms-ui styles/index.scss 引入',
			'缺少全局主题变量引入时，暗色主题/品牌预设/大字模式将不生效',
			'在 App.uvue <style lang="scss"> 顶部添加 @import "@/uni_modules/ms-ui/styles/index.scss";',
		)
	}

	const mainTsPath = fs.existsSync(path.join(ROOT, 'main.ts'))
		? path.join(ROOT, 'main.ts')
		: fs.existsSync(path.join(ROOT, 'src/main.ts'))
			? path.join(ROOT, 'src/main.ts')
			: ''
	const mainSrc = mainTsPath ? fs.readFileSync(mainTsPath, 'utf8') : ''
	const hasSetup = appSrc.includes('setupMsUI') || mainSrc.includes('setupMsUI')
	if (hasSetup) {
		add('PASS', 'app-setup', '已检测到 setupMsUI() 初始化调用', '全局主题、预设、语言与触觉已接管')
	} else {
		add(
			'WARN',
			'app-setup',
			'未在 App.uvue / main.ts 检测到 setupMsUI()',
			'组件仍可通过默认值正常工作，但无法统一配置主题模式、隐私延迟采集与品牌预设',
			'在 App.uvue onLaunch 或 main.ts 中调用 setupMsUI({ themeMode: "auto", preset: "default" })',
		)
	}
}

// 5. Scan consumer pages/ & components/ (plus CLI src/pages & src/components) for common Vapor & ms-ui pitfalls
const scanDirs = ['pages', 'components', 'src/pages', 'src/components']
const consumerFiles = []
for (const d of scanDirs) {
	walkFiles(path.join(ROOT, d), ['.uvue', '.scss'], consumerFiles)
}

let illegalMedia = 0
let flattenVif = 0
let varNoFallback = 0
const sampleIssues = []

function stripCodeCommentsPreserveLines(raw) {
	return raw
		.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
		.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
		.replace(/(^|[^:\\])\/\/[^\n]*/g, (m, p1) => p1)
}

for (const f of consumerFiles) {
	const rel = path.relative(ROOT, f)
	const src = stripCodeCommentsPreserveLines(fs.readFileSync(f, 'utf8'))
	const lines = src.split('\n')
	for (let i = 0; i < lines.length; i++) {
		const ln = lines[i]
		if (/@media\s*\(/.test(ln) && !/prefers-color-scheme/.test(ln)) {
			illegalMedia++
			if (sampleIssues.length < 8) sampleIssues.push(`${rel}:${i + 1} 非授权 @media（蒸汽仅允许 prefers-color-scheme）`)
		}
		if (f.endsWith('.uvue') && /\bflatten\b/.test(ln) && /\bv-(?:if|else-if|else|show)\b/.test(ln)) {
			flattenVif++
			if (sampleIssues.length < 8) sampleIssues.push(`${rel}:${i + 1} flatten 不可与 v-if/v-show 共用`)
		}
		const mVar = ln.match(/var\(\s*--ms-[a-z0-9-]+\s*\)/)
		if (mVar) {
			varNoFallback++
			if (sampleIssues.length < 8) sampleIssues.push(`${rel}:${i + 1} ${mVar[0]} 缺少回退值`)
		}
	}
}

if (illegalMedia === 0 && flattenVif === 0 && varNoFallback === 0) {
	add('PASS', 'consumer-vapor-redlines', `业务源码蒸汽规范扫描通过（${consumerFiles.length} 个文件）`, '0 非授权 @media、0 flatten+v-if、0 无回退 --ms-* 变量')
} else {
	add(
		'WARN',
		'consumer-vapor-redlines',
		`业务源码发现蒸汽规范隐患（@media=${illegalMedia}, flatten+v-if=${flattenVif}, var无回退=${varNoFallback}）`,
		sampleIssues.join(' ; '),
		'按 ms-ui/SKILL.md 蒸汽红线逐条修正（动效敏感请改用 setMsReducedMotion 而非 @media）',
	)
}

const errors = results.filter((r) => r.level === 'ERROR')
const warns = results.filter((r) => r.level === 'WARN')
const passes = results.filter((r) => r.level === 'PASS')

if (jsonMode) {
	console.log(JSON.stringify({ root: ROOT, passes: passes.length, warns: warns.length, errors: errors.length, results }, null, 2))
} else {
	console.log(`ms-ui-doctor: ${ROOT}`)
	for (const r of results) {
		const tag = r.level === 'PASS' ? '[PASS]' : r.level === 'WARN' ? '[WARN]' : '[FAIL]'
		console.log(`${tag} ${r.id} — ${r.title}`)
		if (r.detail) console.log(`       ${r.detail}`)
		if (r.fix) console.log(`       修复: ${r.fix}`)
	}
	console.log(`\nMS_UI_DOCTOR_SUMMARY: ${passes.length} PASS, ${warns.length} WARN, ${errors.length} ERROR`)
}

if (errors.length > 0 || (strictMode && warns.length > 0)) {
	process.exit(1)
}
