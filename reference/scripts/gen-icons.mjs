// 按 reference/icons/ 下的清单和码点表，生成 ms-icon 的码表和小程序用的内嵌字体。
// 运行：node reference/scripts/gen-icons.mjs
// 产物：uni_modules/ms-ui/components/ms-icon/icons.ts
//       uni_modules/ms-ui/styles/ms-icons-mp-face.scss
// 字体文件本身由 reference/scripts/build-icon-font.py 生成；这里只核对它和码点表对得上。
// CI 会跑本脚本并检查两个产物没有变化，所以改了清单或字体后要把重新生成的产物一起提交。
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const ui = join(root, 'uni_modules/ms-ui')
const MP_FONT_LIMIT = 64 * 1024
const PER_LINE = 6

function fail(message) {
	console.error('错误：' + message)
	process.exit(1)
}

/** 字体 cmap 表里有字形的码点 */
function cmapCodepoints(buf) {
	const numTables = buf.readUInt16BE(4)
	let cmap = -1
	for (let i = 0; i < numTables; i++) {
		const rec = 12 + i * 16
		if (buf.toString('latin1', rec, rec + 4) == 'cmap') {
			cmap = buf.readUInt32BE(rec + 8)
		}
	}
	if (cmap < 0) {
		fail('字体里没有 cmap 表')
	}
	const out = new Set()
	const subtables = buf.readUInt16BE(cmap + 2)
	for (let i = 0; i < subtables; i++) {
		const sub = cmap + buf.readUInt32BE(cmap + 4 + i * 8 + 4)
		const format = buf.readUInt16BE(sub)
		if (format == 4) {
			const segCount = buf.readUInt16BE(sub + 6) / 2
			const endAt = sub + 14
			const startAt = endAt + segCount * 2 + 2
			for (let s = 0; s < segCount; s++) {
				const end = buf.readUInt16BE(endAt + s * 2)
				const start = buf.readUInt16BE(startAt + s * 2)
				if (start == 0xffff) {
					continue
				}
				for (let c = start; c <= end; c++) {
					out.add(c)
				}
			}
		} else if (format == 12) {
			const groups = buf.readUInt32BE(sub + 12)
			for (let g = 0; g < groups; g++) {
				const start = buf.readUInt32BE(sub + 16 + g * 12)
				const end = buf.readUInt32BE(sub + 20 + g * 12)
				for (let c = start; c <= end; c++) {
					out.add(c)
				}
			}
		}
	}
	return out
}

/** 「|键:值」依次排开的字符串字面量，每行 PER_LINE 项，结尾补一个 | */
function packed(entries) {
	const lines = []
	for (let i = 0; i < entries.length; i += PER_LINE) {
		const chunk = entries.slice(i, i + PER_LINE).map(([k, v]) => '|' + k + ':' + v).join('')
		lines.push("\t'" + chunk + (i + PER_LINE >= entries.length ? '|' : '') + "'")
	}
	return lines.join(' +\n')
}

const manifest = JSON.parse(readFileSync(join(root, 'reference/icons/icons.json'), 'utf8'))
const codepoints = JSON.parse(readFileSync(join(root, 'reference/icons/codepoints.json'), 'utf8')).icons
const source = manifest.source
const family = manifest.font.family

const names = []
for (const group of Object.values(manifest.pairs)) {
	for (const base of Object.keys(group)) {
		names.push(base, base + '-fill')
	}
}
for (const group of Object.values(manifest.single)) {
	for (const base of Object.keys(group)) {
		names.push(base)
	}
}
names.sort()
for (const name of names) {
	if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
		fail('图标名只能用小写字母、数字和连字符：' + name)
	}
	if (codepoints[name] == null) {
		fail(name + ' 还没有码点，先跑 reference/scripts/build-icon-font.py')
	}
}
const known = new Set(names)
const aliases = Object.entries(manifest.aliases).sort((a, b) => a[0].localeCompare(b[0]))
for (const [old, name] of aliases) {
	if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(old)) {
		fail('旧名只能用小写字母、数字和连字符：' + old)
	}
	if (known.has(old)) {
		fail('旧名 ' + old + ' 和现有图标名相同')
	}
	if (!known.has(name)) {
		fail('旧名 ' + old + ' 指向的 ' + name + ' 不在清单里')
	}
}

const ttf = readFileSync(join(ui, 'static/app/fonts/ms-icons.ttf'))
const inFont = cmapCodepoints(ttf)
const wanted = new Set(names.map((n) => parseInt(codepoints[n], 16)))
for (const cp of wanted) {
	if (!inFont.has(cp)) {
		fail('字体里没有 U+' + cp.toString(16) + '，字体和码点表对不上，重新跑 reference/scripts/build-icon-font.py')
	}
}
for (const cp of inFont) {
	if (!wanted.has(cp)) {
		fail('字体里多出 U+' + cp.toString(16) + '，字体和码点表对不上，重新跑 reference/scripts/build-icon-font.py')
	}
}

const table = `/**
 * ms-icon 的图标码表与自定义图标字体注册表。
 * 本文件由 reference/scripts/gen-icons.mjs 按 reference/icons/ 下的清单生成，不要手改。
 * 图标来自 ${source.name} ${source.version}（${source.license}）：默认无后缀为线性，加 -fill 为实心。
 */

/** 「|图标名:四位十六进制码点」依次排开；按名字查用 indexOf，比逐个比较省体积 */
const ICON_TABLE: string =
${packed(names.map((n) => [n, codepoints[n]]))}

/** 「|别名:标准名」。兼容旧版 -outline / RemixIcon 原始名 */
const ICON_ALIASES: string =
${packed(aliases)}

/** 外部自定义图标字体注册表：family → (iconName → hexCode) */
const customFonts = new Map<string, Map<string, string>>()

/**
 * 注册自定义图标字体（如第三方 iconfont），注册后可用：
 * - <ms-icon font-family="iconfont" name="vip" />
 * - <ms-button icon="iconfont:vip">开通会员</ms-button>
 */
export function registerIconFont(family: string, glyphs: Record<string, string>): void {
	if (family.length == 0) {
		return
	}
	let bucket = customFonts.get(family)
	if (bucket == null) {
		bucket = new Map<string, string>()
		customFonts.set(family, bucket)
	}
	const keys = Object.keys(glyphs)
	for (let i = 0; i < keys.length; i++) {
		const k = keys[i]
		const v = glyphs[k]
		if (v != null && v.length > 0) {
			bucket.set(k, v)
		}
	}
}

/** 将十六进制码点（如 "e601"、"0xe601"、"\\ue601"）或单字符转为可渲染字符 */
export function hexToIconChar(code: string): string {
	const raw = code.trim()
	if (raw.length == 0) {
		return ''
	}
	if (raw.length == 1) {
		return raw
	}
	let hex = raw
	if (hex.indexOf('\\\\u') == 0 || hex.indexOf('0x') == 0 || hex.indexOf('0X') == 0) {
		hex = hex.substring(2)
	} else if (hex.indexOf('&#x') == 0) {
		hex = hex.substring(3).replace(';', '')
	}
	const parsed = parseInt(hex, 16)
	if (isNaN(parsed) || parsed <= 0) {
		return raw
	}
	return String.fromCharCode(parsed)
}

/** 解析 "family:name" 前缀写法；无冒号时返回 fallbackFamily */
export function parseIconRef(name: string, fallbackFamily: string): string[] {
	if (isIconUrl(name)) {
		return [fallbackFamily, name]
	}
	const sep = name.indexOf(':')
	if (sep > 0 && sep < name.length - 1) {
		return [name.substring(0, sep), name.substring(sep + 1)]
	}
	return [fallbackFamily, name]
}

export function getCustomIconChar(family: string, name: string): string {
	const bucket = customFonts.get(family)
	if (bucket == null) {
		return ''
	}
	const code = bucket.get(name)
	if (code == null) {
		return ''
	}
	return hexToIconChar(code)
}

function lookup(table: string, key: string): string {
	if (key.length == 0 || key.indexOf('|') >= 0 || key.indexOf(':') >= 0) {
		return ''
	}
	const head = '|' + key + ':'
	const at = table.indexOf(head)
	if (at < 0) {
		return ''
	}
	const start = at + head.length
	return table.substring(start, table.indexOf('|', start))
}

/** 别名换成标准名；旧版 -outline 后缀自动回退到默认线性款 */
export function normalizeIconName(name: string): string {
	const current = lookup(ICON_ALIASES, name)
	if (current.length > 0) {
		return current
	}
	if (name.length > 8 && name.lastIndexOf('-outline') == name.length - 8) {
		const base = name.substring(0, name.length - 8)
		if (lookup(ICON_TABLE, base).length > 0) {
			return base
		}
		const aliased = lookup(ICON_ALIASES, base)
		if (aliased.length > 0) {
			return aliased
		}
	}
	return name
}

/** 图标名对应的四位十六进制码点；码表里没有这个名字时返回 null */
export function getIconHex(name: string): string | null {
	const hex = lookup(ICON_TABLE, normalizeIconName(name))
	return hex.length > 0 ? hex : null
}

/**
 * 图标名对应的字符；码表里没有这个名字时返回空串。
 * 码点都不超过 U+FFFF，一个 UTF-16 码元就能表示，各端统一用 String.fromCharCode。
 */
export function getIconChar(name: string): string {
	const hex = getIconHex(name)
	if (hex == null) {
		return ''
	}
	return String.fromCharCode(parseInt(hex, 16))
}

/** 码表里的全部图标名（不含别名），按字母顺序 */
export function getIconNames(): string[] {
	const out: string[] = []
	const parts = ICON_TABLE.split('|')
	for (let i = 0; i < parts.length; i++) {
		const colon = parts[i].indexOf(':')
		if (colon > 0) {
			out.push(parts[i].substring(0, colon))
		}
	}
	return out
}

export function isIconUrl(name: string): boolean {
	if (name.length == 0) {
		return false
	}
	return (
		name.indexOf('/') >= 0 ||
		name.indexOf('http:') == 0 ||
		name.indexOf('https:') == 0 ||
		name.indexOf('data:image') == 0
	)
}
`
writeFileSync(join(ui, 'components/ms-icon/icons.ts'), table)

const woff2 = readFileSync(join(ui, 'static/web/fonts/ms-icons.woff2'))
if (woff2.length > MP_FONT_LIMIT) {
	fail(`ms-icons.woff2 有 ${woff2.length} 字节，超过 ${MP_FONT_LIMIT}：它要内嵌进小程序的样式，先精简清单`)
}
const b64 = woff2.toString('base64')
const face = `/* 微信小程序用的图标字体：把 static/web/fonts/ms-icons.woff2 以 base64 内嵌在 @font-face 里。
 * 由 reference/scripts/gen-icons.mjs 生成，不要手改。
 * 小程序的样式引用不了包内的字体文件，只认 https 地址和 base64。
 * 图标来自 ${source.name} ${source.version}（${source.license}），清单见 reference/icons/icons.json。
 */
@font-face {
	font-family: ${family};
	src: url('data:font/woff2;charset=utf-8;base64,${b64}') format('woff2');
	font-weight: normal;
	font-style: normal;
}
`
writeFileSync(join(ui, 'styles/ms-icons-mp-face.scss'), face)

console.log(`码表 ${names.length} 个图标名、${aliases.length} 个别名，icons.ts ${Buffer.byteLength(table)} 字节`)
console.log(`woff2 ${woff2.length} 字节 -> 小程序内嵌样式 ${Buffer.byteLength(face)} 字节`)
