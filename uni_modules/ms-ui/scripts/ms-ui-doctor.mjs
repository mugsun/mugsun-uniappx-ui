#!/usr/bin/env node
/**
 * ms-ui-doctor — 零依赖下游工程一键体检脚本（纯 Node fs/path，可直接随 uni_modules/ms-ui 分发）。
 * 用法：
 *   node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs [目标工程根目录] [--hx-version <ver>] [--strict] [--json]
 */
import fs from 'node:fs'
import path from 'node:path'
import { extensionCoreImports, ignoredDirs, scriptBlocks, scriptImports, startsExpression, tokensOf, walkFiles } from './ms-ui-imports.mjs'

const argv = process.argv.slice(2)
let targetDir = '.'
let strictMode = false
let jsonMode = false
let printSnippets = false

let hxVersion = null
for (let i = 0; i < argv.length; i++) {
	const a = argv[i]
	if (a === '--hx-version') hxVersion = argv[i + 1]?.startsWith('-') ? '' : argv[++i] ?? ''
	else if (a.startsWith('--hx-version=')) hxVersion = a.slice('--hx-version='.length)
	else if (a === '--strict') strictMode = true
	else if (a === '--json') jsonMode = true
	else if (a === '--print-snippets') printSnippets = true
	else if (!a.startsWith('-')) targetDir = a
}

if (printSnippets) {
	console.log(`// =========================================================================
// ms-ui 最小闭环接入配置片段（直接复制合并到工程对应文件）
// 完整说明与排障：https://mugsun.com/uniappx/troubleshooting
// =========================================================================

// 1. manifest.json（核心蒸汽模式 + Web/微信小程序暗黑与按需注入）
{
  "uni-app-x": {
    "vapor": true,
    "vapor-render-target": "bytecode",
    "styleIsolationVersion": "2",
    "vapor-default-script-lang": "ts"
  },
  "app": { "defaultAppTheme": "auto" },
  "web": {
    "darkmode": true
  },
  "mp-weixin": {
    "darkmode": true,
    "themeLocation": "theme.json",
    "usingComponents": true,
    "lazyCodeLoading": "requiredComponents"
  }
}

// 2. theme.json（放在工程根目录，CLI 工程放 src/theme.json）
{
  "light": {
    "navBgColor": "#f5f5f7",
    "navTxtStyle": "black",
    "bgColor": "#f5f5f7",
    "bgTxtStyle": "dark",
    "backgroundColor": "#f5f5f7",
    "backgroundTextStyle": "dark"
  },
  "dark": {
    "navBgColor": "#000000",
    "navTxtStyle": "white",
    "bgColor": "#000000",
    "bgTxtStyle": "light",
    "backgroundColor": "#000000",
    "backgroundTextStyle": "light"
  }
}

// 3. pages.json（注册全局顶层弹窗页 + 微信小程序内部静态子组件）
// usingComponents 为完整对照表。仅保留已使用组件所需的映射，也可放到对应页面的 style 中。
{
  "pages": [
    {
      "path": "pages/index/index",
      "style": {
        "navigationBarTitleText": "首页",
        "disableScroll": true
      }
    },
    {
      "path": "uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog",
      "style": {
        "navigationStyle": "custom",
        "disableScroll": true
      }
    }
  ],
  "globalStyle": {
    "navigationBarTextStyle": "@navTxtStyle",
    "navigationBarBackgroundColor": "@navBgColor",
    "backgroundColor": "@bgColor",
    "backgroundTextStyle": "@bgTxtStyle",
    "mp-weixin": {
      "usingComponents": {
        "calendar-panel": "/uni_modules/ms-ui/components/ms-calendar/calendar-panel",
        "cascader-panel": "/uni_modules/ms-ui/components/ms-cascader/cascader-panel",
        "picker-city-panel": "/uni_modules/ms-ui/components/ms-picker-city/picker-city-panel",
        "ms-picker-date-panel": "/uni_modules/ms-ui/components/ms-picker-date/date-picker-panel",
        "ms-tabs-nav": "/uni_modules/ms-ui/components/ms-tabs/tabs-nav",
        "illustration-art": "/uni_modules/ms-ui/components/ms-empty/illustration-art"
      }
    }
  }
}

// 4. tsconfig.json（合并 include，保留已有入口。统一入口 index.ts 会自动引用组件声明）
{
  "include": [
    "**/*.ts",
    "**/*.d.ts",
    "**/*.uvue",
    "uni_modules/ms-ui/types/components.d.ts"
  ]
}

// 5. main.ts（可选，v1.1.5+ 在 createSSRApp 后接入 Vue 错误）
// import { attachMsErrorHandler } from '@/uni_modules/ms-ui'
// const detach = attachMsErrorHandler(app)

// App.uvue（合并到一次初始化，诊断默认关闭，按需启用）
// <script setup lang="ts">
// import { setupMsUI } from '@/uni_modules/ms-ui'
// onLaunch(() => {
//   const diagnostics = { enabled: true } // 最小配置为 setupMsUI({ diagnostics })
//   setupMsUI({ themeMode: 'auto', preset: 'default', scale: 'normal', locale: 'zh-CN', diagnostics })
// })
// </script>
// <style lang="scss">
// @import './uni_modules/ms-ui/styles/index.scss';
// </style>

// 6. 不用页面壳时，从统一入口导入 msThemeClass，在根 view 绑定 :class="msThemeClass('page')"
// pages/index/index.uvue（<ms-page> 默认开启 autoTheme，开箱适配亮暗/预设/大字）
// <template>
//   <ms-page title="首页">
//     <ms-button theme="primary" @click="onTap">开始使用</ms-button>
//     <template #overlay>
//       <ms-feedback-host />
//     </template>
//   </ms-page>
// </template>
// <script setup lang="ts">
// import { showMsToast, syncMsNavBar } from '@/uni_modules/ms-ui'
// onPageShow(() => { syncMsNavBar() })
// function onTap(): void { showMsToast({ message: '接入成功', type: 'success' }) }
// </script>
`)
	process.exit(0)
}

const ROOT = path.resolve(targetDir)
const results = []

function add(level, id, title, detail, fix = '', extra = {}) {
	results.push({ level, id, title, detail, fix, ...extra })
}

function stripJsonComments(raw) {
	// Collect pages from both branches. A pair of alternative page entries
	// separated by #else may omit the comma between them.
	raw = raw.replace(/^\uFEFF/, '').replace(/^[ \t]*(#(?:ifdef|ifndef|else|endif)\b[^\r\n]*)/gm, '//$1')
	let out = ''
	let i = 0
	let inStr = false
	let quote = ''
	let alternative = false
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
		if (ch === '/' && next === '*') {
			const end = raw.indexOf('*/', i + 2)
			i = end < 0 ? raw.length : end + 2
			continue
		}
		if (ch === '/' && next === '/') {
			const nl = raw.indexOf('\n', i + 2)
			if (/^\s*#else\b/.test(raw.slice(i + 2, nl < 0 ? raw.length : nl))) alternative = true
			i = nl < 0 ? raw.length : nl
			continue
		}
		if (/\s/.test(ch)) {
			i++
			continue
		}
		if (alternative && '}]"'.includes(out.at(-1)) && '{["'.includes(ch)) out += ','
		alternative = false
		if ((ch === '}' || ch === ']') && out.endsWith(',')) out = out.slice(0, -1)
		if (ch === '"' || ch === "'") {
			inStr = true
			quote = ch
		}
		out += ch
		i++
	}
	return out
}

function readJsonLoose(filePath) {
	try {
		return JSON.parse(stripJsonComments(fs.readFileSync(filePath, 'utf8')))
	} catch {
		return null
	}
}

const rootManifest = path.join(ROOT, 'manifest.json')
const manifestPath = fs.existsSync(rootManifest) ? rootManifest : path.join(ROOT, 'src/manifest.json')
const manifestDir = path.dirname(manifestPath)
const modulesDir = fs.existsSync(path.join(manifestDir, 'uni_modules/ms-ui')) ? path.join(manifestDir, 'uni_modules') : path.join(ROOT, 'uni_modules')

// 1. Check uni_modules/ms-ui presence & integrity
const msUiDir = path.join(modulesDir, 'ms-ui')
if (!fs.existsSync(msUiDir)) {
	add(
		'ERROR',
		'ms-ui-present',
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

	const coreImports = extensionCoreImports(modulesDir)
	const extensionIssues = [...coreImports.missing]
	if (coreImports.inconsistent.length) extensionIssues.push('请核对包名和 uni_modules.dependencies 中的 ms-ui 声明 ' + coreImports.inconsistent.join(', '))
	add(coreImports.missing.length ? 'ERROR' : extensionIssues.length ? 'WARN' : 'PASS',
		'extension-core-imports', '扩展包核心依赖',
		extensionIssues.join('，') || `共 ${coreImports.extensions.length} 个扩展包，${coreImports.count} 处核心引用均可解析`,
		extensionIssues.length ? '同步扩展所需的 ms-ui 核心文件，并核对扩展 package.json' : '')
}

if (hxVersion === null) {
	add('INFO', 'hx-version', '未指定 HBuilderX 版本', '可传入 --hx-version 5.39 检查版本')
} else {
	const match = /^(\d+)\.(\d+)(?:\.\d+)*(?:-alpha)?$/.exec(hxVersion)
	const major = Number(match?.[1])
	const minor = Number(match?.[2])
	if (!match || major < 5 || (major === 5 && minor < 38)) {
		add('ERROR', 'hx-version', '请使用 HBuilderX 5.38 或更高版本', hxVersion || '缺少数字版本号', '建议升级至 5.39 或更高版本')
	} else {
		add('PASS', 'hx-version', 'HBuilderX ' + hxVersion, major === 5 && minor === 38 ? '满足最低要求，建议升级至 5.39 或更高版本' : '满足推荐版本要求')
	}
}

// 2. Check manifest.json
const appUvuePath = entryFile('App.uvue')
const mainTsPath = entryFile('main.ts')
const appSrc = appUvuePath ? fs.readFileSync(appUvuePath, 'utf8') : ''
const mainSrc = mainTsPath ? fs.readFileSync(mainTsPath, 'utf8') : ''

function entryFile(name) {
	return [manifestDir, ROOT, path.join(ROOT, 'src')].map(dir => path.join(dir, name)).find(f => fs.existsSync(f))
}

const themeModes = ['light', 'dark', 'auto']

// Only top-level, literal setup options are comparable to a static manifest.
function setupThemeMode(tokens, start) {
	if (tokens[start] === ')') return 'auto'
	if (tokens[start] !== '{') return null
	let depth = 0
	let mode = 'auto'
	for (let i = start + 1; i < tokens.length; i++) {
		const t = tokens[i]
		if (depth === 0 && t === '}') return mode
		if (depth === 0 && ['{', ','].includes(tokens[i - 1])) {
			if (t === '...' || t === '[') mode = null
			if (['themeMode', "'themeMode'", '"themeMode"'].includes(t)) {
				const value = tokens[i + 2]
				mode = tokens[i + 1] === ':' && /^['"](?:light|dark|auto)['"]$/.test(value) &&
					[',', '}'].includes(tokens[i + 3]) ? value.slice(1, -1) : null
			}
		}
		if (['(', '[', '{'].includes(t)) depth++
		if ([')', ']', '}'].includes(t)) depth--
	}
	return null
}

function checkAppTheme(manifest) {
	const id = 'manifest-app-default-theme'
	const title = 'App 启动主题'
	const platforms = ['app-ios', 'app-android', 'app-harmony']
	const keys = ['app', ...platforms].filter(key => manifest[key]?.defaultAppTheme !== undefined)
	const invalid = keys.filter(key => !themeModes.includes(manifest[key].defaultAppTheme))
	if (invalid.length) {
		add('ERROR', id, title, invalid.join(', ') + ' 的 defaultAppTheme 无效', '只可使用 auto、light 或 dark')
		return
	}
	const modes = new Set()
	for (const script of [...scriptBlocks(appSrc, true), mainSrc]) {
		const tokens = tokensOf(script)
		tokens.forEach((token, i) => {
			if (token === 'setupMsUI' && tokens[i + 1] === '(') modes.add(setupThemeMode(tokens, i + 2))
		})
	}
	if (modes.size !== 1 || modes.has(null)) return
	const [mode] = modes
	const mismatch = keys.filter(key => manifest[key].defaultAppTheme !== mode)
	const appDef = manifest.app?.defaultAppTheme
	const uncovered = mode === 'light' ? [] : platforms.filter(key => !(manifest[key]?.defaultAppTheme ?? appDef))
	if (uncovered.length || mismatch.length) {
		const issues = []
		if (uncovered.length) issues.push(uncovered.join('、') + ' 未设置或继承 defaultAppTheme')
		if (mismatch.length) issues.push(mismatch.join(', ') + ' 的 defaultAppTheme 不匹配')
		add('WARN', id, title, issues.join('，') + '，setupMsUI 使用 ' + mode,
			'将 app.defaultAppTheme 和平台覆盖值与 themeMode 对齐为 "' + mode + '"')
	} else {
		add('PASS', id, title, '启动主题与 setupMsUI 一致（' + mode + '）')
	}
}

if (!fs.existsSync(manifestPath)) {
	add('ERROR', 'manifest-missing', '未找到 manifest.json', '目标目录不是标准 uni-app x 工程根')
} else {
	const manifest = readJsonLoose(manifestPath)
	if (!manifest) {
		add('ERROR', 'manifest-invalid', 'manifest.json 解析失败', '请检查 JSON 语法')
	} else {
		const uax = manifest['uni-app-x'] ?? {}
		checkAppTheme(manifest)
		const target = Object.hasOwn(uax, 'vapor-render-target') ? uax['vapor-render-target'] : manifest['vapor-render-target']
		const valid = target === undefined || target === 'bytecode'
		add(valid ? 'PASS' : 'ERROR', 'vapor-render-target', '蒸汽渲染目标',
			valid ? (target ?? 'bytecode（默认）') : 'ms-ui 需要字节码模式，当前为 ' + JSON.stringify(target),
			valid ? '' : '在 manifest.json 的 "uni-app-x" 下设置 "vapor-render-target": "bytecode"')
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

		const webDark = manifest.web?.darkmode === true
		add(webDark ? 'PASS' : 'WARN', 'manifest-web-darkmode', 'Web 暗黑模式',
			webDark ? '已开启' : '请设置 manifest.json 的 web.darkmode 为 true')

		const mp = manifest['mp-weixin'] ?? {}
		const risk = mp.optimization?.subPackages === true
		add(risk ? 'WARN' : 'PASS', 'manifest-mp-subpackage-risk', '微信小程序分包优化',
			risk ? '可能丢失组件登记，编译后运行 mp-using-check.mjs，详见 upstream-issues.md #4' : '未开启高风险分包优化',
			risk ? '设置 mp-weixin.optimization.subPackages 为 false' : '')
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
		if (mp['darkmode'] === true && fs.existsSync(path.join(manifestDir, themeLoc))) {
			add('PASS', 'manifest-mp-darkmode', '微信小程序暗黑导航配置就绪', `darkmode: true，${themeLoc} 已存在`)
		} else {
			add(
				'WARN',
				'manifest-mp-darkmode',
				'微信小程序未完整配置 darkmode + theme.json',
				'缺少 darkmode / theme.json 时，小程序原生导航栏无法随暗色主题同步',
				'在 manifest.json 的 "mp-weixin" 下配置 "darkmode": true、"themeLocation": "theme.json"，并在 manifest.json 同目录创建对应主题文件',
			)
		}
	}
}

// 3. Check pages.json (ms-feedback-dialog registration)
const pagesPath = path.join(ROOT, 'pages.json')
const srcPagesPath = path.join(ROOT, 'src/pages.json')
const resolvedPagesPath = fs.existsSync(pagesPath) ? pagesPath : fs.existsSync(srcPagesPath) ? srcPagesPath : ''
const pagesObj = resolvedPagesPath ? readJsonLoose(resolvedPagesPath) : null
if (resolvedPagesPath) {
	const pagesList = Array.isArray(pagesObj?.pages) ? pagesObj.pages : []
	const dialogRoute = 'uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog'
	const pageRoute = (p) => typeof p?.path === 'string' ? p.path.trim().replace(/^\/+/, '').replace(/\.uvue$/, '') : ''
	const dialogEntry = pagesList.find(p => pageRoute(p) === dialogRoute)
	const homeRoute = pageRoute(pagesList[0])
	if (!homeRoute) {
		add('WARN', 'pages-feedback-dialog-first', '冷启动入口检查', '未找到有效的首页路径', '在 pages[0] 配置业务首页')
	} else if (homeRoute === dialogRoute) {
		add('ERROR', 'pages-feedback-dialog-first', '冷启动入口检查', '弹窗宿主页占用了首页，冷启动可能显示空弹窗', '将业务首页移至 pages[0]')
	} else {
		add('PASS', 'pages-feedback-dialog-first', '冷启动入口检查', '首页不是弹窗宿主页')
	}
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
let appHasMsStylesOrSetup = false
if (appUvuePath) {
	const hasIndexScss =
		appSrc.includes('uni_modules/ms-ui/styles/index.scss') ||
		(appSrc.includes('uni_modules/ms-ui/styles/theme') && appSrc.includes('ms-ui'))
	if (hasIndexScss) {
		appHasMsStylesOrSetup = true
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

	const hasSetup = appSrc.includes('setupMsUI') || mainSrc.includes('setupMsUI')
	if (hasSetup) {
		appHasMsStylesOrSetup = true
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

// 4b. Keep this check dependency-free so it also works in a freshly imported HBuilderX project.
const declarations = 'uni_modules/ms-ui/types/components.d.ts'
const relativePath = file => path.relative(ROOT, file).split(path.sep).join('/')
const configPath = (dir, name) => relativePath(path.resolve(dir, name.replaceAll('\\', '/')))

// A child replaces each inherited list independently. Paths belong to the declaring config.
function projectConfig(file, seen = new Set()) {
	if (seen.has(file) || !isConsumerPath(path.relative(ROOT, file)) || !file.endsWith('.json') ||
		!fs.existsSync(file) || !isConsumerPath(path.relative(fs.realpathSync(ROOT), fs.realpathSync(file)))) return {}
	const config = readJsonLoose(file)
	if (!config) return {}
	const dir = path.dirname(file)
	const result = {}
	seen.add(file)
	for (const base of [config.extends].flat()) {
		if (typeof base !== 'string' || !base) continue
		const parent = path.resolve(dir, base.endsWith('.json') ? base : base + '.json')
		Object.assign(result, projectConfig(parent, seen))
	}
	seen.delete(file)
	for (const key of ['include', 'files', 'exclude', 'types']) {
		const list = key === 'types' ? config.compilerOptions?.types : config[key]
		if (!Array.isArray(list)) continue
		result[key] = list.filter(p => typeof p === 'string').map(p =>
			key === 'types' && !p.startsWith('.') ? p : configPath(dir, p))
	}
	return result
}

function matchesFile(file, pattern) {
	if (file === pattern) return true
	// TypeScript treats a directory as a recursive include. A single * stops at a separator.
	if (!/[.*?]/.test(path.posix.basename(pattern))) pattern = (pattern ? pattern + '/' : '') + '**/*'
	const glob = pattern.replace(/[.+^$(){}|[\]\\]/g, '\\$&').replace(/\*\*\/|\*|\?/g,
		part => part === '**/' ? '(?:[^/]+/)*' : part === '*' ? '[^/]*' : '[^/]')
	return new RegExp('^' + glob + '$').test(file)
}

function included(file, config) {
	if (config.files?.includes(file)) return true
	if (config.exclude?.some(pattern => matchesFile(file, pattern))) return false
	return config.include ? config.include.some(pattern => matchesFile(file, pattern)) : !config.files
}

function checkComponentTypes() {
	const config = projectConfig(path.join(ROOT, 'tsconfig.json'))
	const isDeclaration = name => name === declarations || name === 'uni_modules/ms-ui/types/components'
	if (config.types?.some(isDeclaration) || ((config.files || config.include) && included(declarations, config))) return 'PASS'
	let level = 'WARN'
	const files = walkFiles(ROOT, ['.ts', '.js', '.mts', '.mjs', '.cts', '.cjs', '.tsx', '.jsx', '.uvue', '.vue'])
	for (const file of files) {
		const rel = relativePath(file)
		const sfc = /\.u?vue$/.test(file)
		const declaration = file.endsWith('.d.ts')
		if (!declaration && /^(?:scripts|tests|docs)\//.test(rel)) continue
		if (!sfc && !/^(?:src\/)?main\.[jt]s$/.test(rel) && !included(rel, config)) continue
		const source = fs.readFileSync(file, 'utf8')
		if (!source.includes('ms-ui')) continue
		if (declaration) {
			// A triple-slash directive is active only in the leading comments of the file.
			const header = source.match(/^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/)?.[0].replace(/\/\*[\s\S]*?\*\//g, '') ?? ''
			for (const [, ref] of header.matchAll(/^\s*\/\/\/\s*<reference\s+(?:path|types)\s*=\s*["']([^'"]+)["'][^>]*\/>/gm)) {
				if (isDeclaration(configPath(path.dirname(file), ref))) return 'PASS'
			}
		}
		for (const { spec } of scriptImports(source, sfc)) {
			const name = spec.startsWith('.') ? configPath(path.dirname(file), spec) : spec.replace(/^@\//, '')
			if (/^uni_modules\/ms-ui(?:\/index(?:\.[jt]s)?|\/)?$/.test(name) || isDeclaration(name)) return 'PASS'
			if (/^uni_modules\/ms-ui\/(?!styles\/).+/.test(name) && !/\.(?:s?css|sass|less|vue|uvue)$/.test(name)) level = 'INFO'
		}
	}
	return level
}

const typesLevel = checkComponentTypes()
if (typesLevel === 'PASS') {
	add('PASS', 'ts-components-types', 'TypeScript 全局组件类型已接线', '已检测到组件声明或 ms-ui 统一入口')
} else {
	const subpaths = typesLevel === 'INFO'
	add(typesLevel, 'ts-components-types', subpaths ? '仅检测到 ms-ui 子路径导入' : '未检测到 TypeScript 全局组件类型接线',
		subpaths ? '可保留按需导入，单独接入模板和实例方法类型，不增加运行时代码' : '仅引入主题样式不会加载组件声明',
		'统一入口 index.ts 自动引用组件声明。按需合并 tsconfig.json 的 "include": ["**/*.ts", "**/*.d.ts", "**/*.uvue", "' + declarations + '"]，或在已纳入编译的声明文件顶部添加 /// <reference path="./' + declarations + '" />')
}

// 5. Scan consumer code and merge page paths registered outside conventional folders.
const scanDirs = ['pages', 'subpackages', 'components', 'src/pages', 'src/subpackages', 'src/components']
const consumerFiles = new Set()
const pageUvueFiles = new Set()
const pageUsing = new Map()
const sourceRoot = resolvedPagesPath ? path.dirname(resolvedPagesPath) : ROOT

// Only follow host .uvue files inside this project, never dependency or build trees.
function consumerUvue(base, name) {
	const file = path.resolve(base, name.endsWith('.uvue') ? name : name + '.uvue')
	if (!isConsumerPath(path.relative(ROOT, file))) return null
	if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null
	const real = path.relative(fs.realpathSync(ROOT), fs.realpathSync(file))
	return isConsumerPath(real) && real.endsWith('.uvue') ? file : null
}

function isConsumerPath(relative) {
	return !path.isAbsolute(relative) && !relative.split(path.sep).some((part) => part.startsWith('.') || ignoredDirs.has(part))
}

for (const dir of scanDirs) {
	for (const file of walkFiles(path.join(ROOT, dir), ['.uvue', '.scss'])) {
		consumerFiles.add(file)
		if (file.endsWith('.uvue') && !path.relative(ROOT, file).split(path.sep).includes('components')) {
			pageUvueFiles.add(file)
		}
	}
}

function registerPages(pages, prefix = '') {
	if (!Array.isArray(pages) || typeof prefix !== 'string') return
	for (const page of pages) {
		const name = typeof page === 'string' ? page : page?.path
		if (typeof name !== 'string' || !name) continue
		const file = consumerUvue(sourceRoot, path.join(prefix, name).replace(/^[/\\]+/, ''))
		if (file) {
			pageUvueFiles.add(file)
			consumerFiles.add(file)
			pageUsing.set(file, page?.style?.['mp-weixin']?.usingComponents ?? {})
		}
	}
}
registerPages(pagesObj?.pages)
for (const groups of [pagesObj?.subPackages, pagesObj?.subpackages]) {
	if (Array.isArray(groups)) {
		for (const group of groups) registerPages(group?.pages, group?.root)
	}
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
	add('PASS', 'consumer-vapor-redlines', `业务源码蒸汽规范扫描通过（${consumerFiles.size} 个文件）`, '0 非授权 @media、0 flatten+v-if、0 无回退 --ms-* 变量')
} else {
	add(
		'WARN',
		'consumer-vapor-redlines',
		`业务源码发现蒸汽规范隐患（@media=${illegalMedia}, flatten+v-if=${flattenVif}, var无回退=${varNoFallback}）`,
		sampleIssues.join(' ; '),
		'按 ms-ui/SKILL.md 蒸汽红线逐条修正（动效敏感请改用 setMsReducedMotion 而非 @media）',
	)
}

// 6. Check actual usage. An unused import or an unrelated component cannot bind a page.
const normalizeTag = (tag) => tag.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
const componentCache = new Map()
const sourceCache = new Map()

function resolveWrapper(file, tag, imports) {
	const spec = imports.get(tag)
	if (spec) {
		if (spec.startsWith('@/')) return consumerUvue(sourceRoot, spec.slice(2))
		if (spec.startsWith('.')) return consumerUvue(path.dirname(file), spec)
		return null
	}
	if (!componentCache.has(tag)) {
		const name = path.join('components', tag, tag)
		const bases = new Set([sourceRoot, ROOT, path.join(ROOT, 'src')])
		let resolved = null
		for (const base of bases) {
			resolved = consumerUvue(base, name)
			if (resolved) break
		}
		componentCache.set(tag, resolved)
	}
	return componentCache.get(tag)
}

// Theme detection sees every branch. For MP usage, ignore inactive template
// branches while retaining both sides of unknown custom build conditions.
function templateTags(source) {
	const template = source.match(/<template\b[^>]*>([\s\S]*)<\/template\s*>/i)?.[1] ?? ''
	const tags = new Set()
	const mpTags = new Set()
	const conditions = []
	for (const [, comment, tag] of template.matchAll(/<!--([\s\S]*?)-->|<([a-z][\w-]*)(?=[\s/>])/gi)) {
		if (tag) {
			const name = normalizeTag(tag)
			tags.add(name)
			if (!conditions.includes(false)) mpTags.add(name)
			continue
		}
		const directive = comment.trim().match(/^#(ifdef|ifndef|else|endif)\b\s*(.*)$/)
		if (!directive) continue
		const [, kind, expression] = directive
		if (kind === 'endif') conditions.pop()
		else if (kind === 'else') {
			if (conditions.at(-1) != null) conditions.push(!conditions.pop())
		} else {
			const targets = expression.split(/\s*\|\|\s*/)
			const known = targets.every((t) => /^(?:WEB|H5|MP|APP|VUE[23]|UNI-APP-X|(?:MP|APP)-[\w-]+)$/.test(t))
			const active = targets.some((t) => ['MP', 'MP-WEIXIN', 'VUE3', 'UNI-APP-X'].includes(t))
			conditions.push(known ? (kind === 'ifdef' ? active : !active) : null)
		}
	}
	return { tags, mpTags }
}

// Distinguish a function reference from a call, member name or object property key.
function classReferences(source, template) {
	const confirmed = new Set()
	for (const { spec, bindings } of scriptImports(source, true)) {
		if (!/(?:^|\/)(?:uni_modules\/)?ms-ui(?:\/(?:index|common\/theme)(?:\.[jt]s)?)?\/?$/.test(spec)) continue
		for (let i = 1; i < bindings.length; i++) {
			if (bindings[i] === 'msThemeClass' && ['{', ','].includes(bindings[i - 1])) {
				confirmed.add(bindings[i + 1] === 'as' ? bindings[i + 2] : 'msThemeClass')
			}
		}
	}
	const names = new Set(['msThemeClass', ...confirmed])
	const bare = new Map()
	const bound = new Set()
	let called = false
	// Consume complete attributes, including quoted '>' and other attributes containing examples.
	for (const [tag] of template.matchAll(/<[a-z][\w-]*(?:"[^"]*"|'[^']*'|[^'">])*>/gi)) {
		for (const [, attr, double, single] of tag.matchAll(/\s([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
			if (attr !== ':class' && attr !== 'v-bind:class') continue
			const tokens = tokensOf(double ?? single, true)
			for (let i = 0; i < tokens.length; i++) {
				const name = tokens[i]
				if (['.', '?.'].includes(tokens[i - 1])) continue
				if (tokens[i + 1] === ':' && ['{', ','].includes(tokens[i - 1])) continue
				bound.add(name)
				if (!names.has(name)) continue
				// Unwrap grouping only. In foo(msThemeClass) the parentheses belong to foo.
				let a = i, b = i + 1
				while (tokens[a - 1] === '(' && tokens[b] === ')' && startsExpression(tokens[a - 2])) {
					a--
					b++
				}
				const comparison = (tokens[b] === '=' || tokens[b] === '!') && tokens[b + 1] === '='
				if (tokens[b] === '(' || (tokens[b] === '?.' && tokens[b + 1] === '(')) called = true
				else if (!comparison && tokens[a - 1] !== 'typeof' && tokens[b] !== '&&' && tokens[b] !== '?') {
					bare.set(name, confirmed.has(name))
				}
			}
		}
	}
	return { bare, bound, called }
}

function hostSource(file) {
	if (!sourceCache.has(file)) {
		const source = fs.readFileSync(file, 'utf8')
		const code = stripCodeCommentsPreserveLines(source)
		const template = source.replace(/<!--[\s\S]*?-->/g, '').match(/<template\b[^>]*>([\s\S]*)<\/template\s*>/i)?.[1] ?? ''
		const { tags, mpTags } = templateTags(source)
		const imports = new Map()
		for (const [, alias, spec] of code.matchAll(/\bimport\s+([\w$]+)\s+from\s+['"]([^'"]+)['"]/g)) {
			imports.set(normalizeTag(alias), spec)
		}
		const { bare, bound, called } = classReferences(source, template)
		const usesThemeClass = called ||
			[...code.matchAll(/\b(?:const|let)\s+(\w+)\s*=\s*(?:(?!\b(?:const|let|function)\b)[\s\S]){0,300}?\bmsThemeClass\s*\(/g)]
				.some(([, name]) => bound.has(name))
		const direct = tags.has('ms-page') || tags.has('ms-config-provider') || usesThemeClass ||
			/\s:?auto-theme(?=[\s=/>])(?!\s*=\s*['"]false['"])/.test(template)
		sourceCache.set(file, { direct, imports, tags, mpTags, bare })
	}
	return sourceCache.get(file)
}

function themeBinding(file, unknown, seen = new Set()) {
	if (seen.has(file)) return null
	seen.add(file)
	const { direct, imports, tags } = hostSource(file)
	if (direct) return []
	const root = tags.values().next().value
	for (const tag of tags) {
		const child = resolveWrapper(file, tag, imports)
		if (!child) {
			// An unresolved host wrapper is not proof of either coverage or a missing binding.
			if (tag === root && !tag.startsWith('ms-') &&
				(imports.has(tag) || (tag.includes('-') && !nativeRoots.has(tag)))) unknown.add(tag)
			continue
		}
		const chain = themeBinding(child, unknown, seen)
		if (chain) return [tag, ...chain]
	}
	return null
}

const nativeRoots = new Set(['scroll-view', 'swiper-item', 'list-view', 'list-item', 'page-container',
	'root-portal', 'movable-area', 'movable-view', 'web-view', 'cover-view', 'rich-text', 'page-meta'])

const uninvoked = []
for (const file of pageUvueFiles) {
	for (const [name, confirmed] of hostSource(file).bare) {
		uninvoked.push({ page: relativePath(file), name, confirmed })
	}
}
const classLevel = uninvoked.some(issue => issue.confirmed) ? 'ERROR' : uninvoked.length ? 'WARN' : 'PASS'
add(classLevel, 'ms-theme-class-call', '页面主题函数调用',
	uninvoked.length ? uninvoked.map(issue => issue.page + ' 未调用 ' + issue.name).join('，') :
		`已检查 ${pageUvueFiles.size} 个页面，未发现未调用的 msThemeClass`,
	uninvoked.length ? '在 :class 中调用函数，例如 :class="msThemeClass(\'page\')"。使用别名时调用对应别名。' : '', { uninvoked })

if (appHasMsStylesOrSetup && pageUvueFiles.size > 0) {
	const pages = []
	const wrappers = new Set()
	for (const file of [...pageUvueFiles].sort()) {
		const unknown = new Set()
		const chain = themeBinding(file, unknown)
		const status = chain ? (chain.length ? 'wrapped' : 'direct') : (unknown.size ? 'unknown' : 'unbound')
		pages.push({ page: relativePath(file), status, wrappers: chain ?? [...unknown] })
		for (const tag of chain ?? []) wrappers.add('<' + tag + '>')
	}
	const direct = pages.filter(p => p.status === 'direct').length
	const wrapped = pages.filter(p => p.status === 'wrapped').length
	const missing = pages.filter(p => p.status === 'unbound')
	const unresolved = pages.filter(p => p.status === 'unknown')
	const summary = (label, rows) => rows.length ? '，' + label + ' ' + rows.length + ' 个（' +
		rows.slice(0, 5).map(p => [p.page, ...p.wrappers].join(' → ')).join(', ') + (rows.length > 5 ? ' 等' : '') + '）' : ''
	const detail = `已扫描 ${pages.length} 个页面文件，直接绑定 ${direct} 个，包装组件绑定 ${wrapped} 个` +
		(wrappers.size ? '，识别到 ' + [...wrappers].join(' / ') : '') +
		summary('未绑定', missing) + summary('包装组件待确认', unresolved)
	const level = missing.length ? 'WARN' : unresolved.length ? 'INFO' : 'PASS'
	const title = missing.length ? '部分页面未检测到主题根类' : unresolved.length ? '存在无法解析的页面包装组件' : '全部页面已检测到主题绑定'
	add(level, 'pages-theme-binding', title, detail,
		level === 'PASS' ? '' : '核对列出的页面根组件，使用 <ms-page> 或绑定 msThemeClass()', { pages })
}

// 7. Static MP children are not easycom tags. The generated registry describes
// the remaining component graph, including dependencies inside private panels.
const mpChildren = new Map([
	['ms-calendar', 'calendar-panel'],
	['ms-cascader', 'cascader-panel'],
	['ms-picker-city', 'picker-city-panel'],
	['ms-picker-date', 'ms-picker-date-panel'],
	['ms-tabs', 'ms-tabs-nav'],
	['ms-empty', 'illustration-art'],
	['ms-image', 'illustration-art'],
	['ms-image-viewer', 'illustration-art'],
	['ms-cropper', 'illustration-art'],
	['ms-waterfall', 'illustration-art'],
])
const mpChildNames = new Set(mpChildren.values())

function requiredMpChildren(page, dependencies) {
	// Walk only wrappers rendered by this page. Unused files in components/
	// must not force extra entries into the mini program's main package.
	const files = new Set([page])
	const components = new Set()
	for (const file of files) {
		const { mpTags, imports } = hostSource(file)
		for (const tag of mpTags) {
			const wrapper = resolveWrapper(file, tag, imports)
			if (wrapper) {
				files.add(wrapper)
				continue
			}
			const alias = imports.get(tag)?.match(/\/components\/(ms-[\w-]+)\/\1(?:\.uvue)?$/)
			components.add(alias?.[1] ?? tag)
		}
	}
	// Set iteration visits newly added dependencies once, including indirect
	// paths such as ms-page -> ms-empty -> illustration-art.
	const required = new Set()
	for (const tag of components) {
		if (mpChildren.has(tag)) required.add(mpChildren.get(tag))
		if (mpChildNames.has(tag)) required.add(tag)
		for (const dependency of dependencies.get(tag) ?? []) components.add(dependency)
	}
	return required
}

if (resolvedPagesPath) {
	const registry = readJsonLoose(path.join(msUiDir, 'registry.json')) ?? readJsonLoose(new URL('../registry.json', import.meta.url))
	const dependencies = new Map()
	for (const item of Array.isArray(registry?.items) ? registry.items : []) {
		if (Array.isArray(item?.registryDependencies)) dependencies.set(item.name, item.registryDependencies)
	}
	const globalUsing = pagesObj?.globalStyle?.['mp-weixin']?.usingComponents ?? {}
	const required = new Set()
	const missing = new Map()
	for (const file of pageUvueFiles) {
		const local = pageUsing.get(file)
		for (const child of requiredMpChildren(file, dependencies)) {
			required.add(child)
			if (globalUsing[child] || local?.[child]) continue
			if (!missing.has(child)) missing.set(child, [])
			missing.get(child).push(path.relative(ROOT, file).split(path.sep).join('/'))
		}
	}
	const summary = `已核验 ${required.size - missing.size}/${required.size} 项必需映射`
	if (missing.size === 0) {
		const unused = mpChildNames.size - required.size
		add('PASS', 'pages-mp-using-components', '微信小程序内部静态子组件按需登记检查通过',
			summary + (unused ? `，未使用的 ${unused} 项可省略以保留 tree-shaking` : '（全部 6 项）'))
	} else {
		const locations = [...missing].map(([name, files]) =>
			`${name}（${files.slice(0, 3).join(', ')}${files.length > 3 ? ' 等 ' + files.length + ' 页' : ''}）`)
		add('WARN', 'pages-mp-using-components', 'pages.json 缺少已使用的微信小程序内部静态子组件登记',
			`${summary}，缺失: ${locations.join('、')}`,
			'对照 --print-snippets，仅在对应页面 style 或 globalStyle 的 ["mp-weixin"].usingComponents 补充缺失映射')
	}
}

const errors = results.filter((r) => r.level === 'ERROR')
const warns = results.filter((r) => r.level === 'WARN')
const passes = results.filter((r) => r.level === 'PASS')
const infos = results.filter((r) => r.level === 'INFO')

if (jsonMode) {
	console.log(JSON.stringify({ root: ROOT, passes: passes.length, infos: infos.length, warns: warns.length, errors: errors.length, results }, null, 2))
} else {
	console.log(`ms-ui-doctor: ${ROOT}`)
	for (const r of results) {
		const tag = r.level === 'ERROR' ? '[FAIL]' : '[' + r.level + ']'
		console.log(`${tag} ${r.id} — ${r.title}`)
		if (r.detail) console.log(`       ${r.detail}`)
		if (r.fix) console.log(`       修复: ${r.fix}`)
	}
	console.log(`\nMS_UI_DOCTOR_SUMMARY: ${passes.length} PASS, ${infos.length} INFO, ${warns.length} WARN, ${errors.length} ERROR`)
}

if (errors.length > 0 || (strictMode && warns.length > 0)) {
	process.exit(1)
}
