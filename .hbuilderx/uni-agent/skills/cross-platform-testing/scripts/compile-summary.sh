#!/bin/bash
# 用法：compile-summary.sh <日志> [平台] [编译器退出码]
if [ $# -lt 1 ] || [ ! -r "$1" ]; then
	echo "usage: compile-summary.sh <log-file> [platform] [compiler-rc]" >&2
	exit 1
fi

# 用 Node 统一处理 macOS / Linux 的 Unicode、终端控制序列和正则边界。
exec node - "$@" <<'NODE'
const { readFileSync } = require('node:fs')
const { stripVTControlCharacters } = require('node:util')
const [log, rawPlatform = '', rc = '0'] = process.argv.slice(2)
const platform = rawPlatform.trim()
const text = stripVTControlCharacters(readFileSync(log, 'utf8'))
	.replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\r\n?/g, '\n').replace(/：/g, ':')
const lines = text.split('\n')
const mode = text.match(/蒸汽模式|VDOM模式/)?.[0] ?? '?'
const target = text.match(/字节码|原生码|bytecode|nativecode/i)?.[0] ?? ''
const lang = text.match(/script lang\s*:\s*([a-z]+)/i)?.[1]
const pages = text.match(/当前工程\s*\d+\s*个页面/)?.[0] ?? ''

// 鸿蒙生成工程后仍可能在原生构建阶段失败，不能用前段的“编译成功”代替制包。
const generated = /已从\s*uni-app\s*x\s*项目编译生成鸿蒙项目/i.exec(text)
const harmony = platform
	? /^(?:app-)?harmony(?:\s|$)/i.test(platform)
	: /鸿蒙项目|鸿蒙工程|\bapp-harmony\b|\bhvigor\b|运行包制作成功/i.test(text)
const ok = harmony
	? Number(!!generated && text.includes('运行包制作成功', generated.index + generated[0].length))
	: lines.filter(line => /编译成功|\bBuild complete\b/i.test(line)).length

const nativeFailure = /\bBUILD\s+FAILED\b|\bhvigor\s+(?:ERROR|FATAL)\b|\bArkTS\s*[:：]?\s*(?:ERROR|FATAL)\b|\bERROR\s+(?:TS\d+|ArkTS)\b/i
const chineseFailure = /编译失败|运行包制作失败|生成鸿蒙项目失败|安装鸿蒙工程依赖失败/
const cssError = /\[plugin:uni:app-uvue-css\]\s*ERROR\b/i
const cssWarning = /uni:app-uvue-css\]\s*WARNING\b/i
const otherFailure = /SyntaxError|\[plugin:[^\]]+\]\s*[^WE\s]|Cannot find|is not defined|not exported|Could not resolve|Failed to resolve|Unexpected token|^[^[]*(?:^|[^a-zA-Z])error:/
const errors = lines.filter(line => nativeFailure.test(line) || chineseFailure.test(line) || cssError.test(line) ||
	(!cssWarning.test(line) && otherFailure.test(line)))
const warnings = lines.filter(line => cssWarning.test(line))
const properties = lines.filter(line => line.includes("is not supported on '<"))
const notices = text.match(/未正确配置鸿蒙应用的包名|没有配置签名证书/g) ?? []

const seconds = process.env.COMPILE_SECONDS
const title = platform && !/\src=/.test(platform)
	? `${platform} rc=${rc}${seconds ? ' 用时=' + seconds + 's' : ''}`
	: platform || log
const info = [mode, target, lang && 'script lang：' + lang, pages].filter(Boolean).join(' ')
console.log(`== ${title} | 模式=${info} | 编译成功标记=${ok} 编译错误=${errors.length} 样式告警=${warnings.length} 属性告警=${properties.length} 鸿蒙调试提示=${notices.length}`)
function summarize(messages, limit) {
	const counts = new Map()
	for (const message of messages) {
		if (message) counts.set(message, (counts.get(message) ?? 0) + 1)
	}
	for (const [message, count] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit)) {
		console.log('  ' + count + ' ' + message)
	}
}
summarize(errors.map(line => line.slice(0, 300)), 15)
summarize(warnings.map(line => line.match(/WARNING\b[^（(]{0,90}/i)?.[0]), 8)
summarize(properties.map(line => line.match(/Property '[a-z-]+' is not supported on '<[a-z-]+>'/)?.[0]), 6)
summarize(notices, 2)
const compilerRc = Number(rc)
process.exitCode = errors.length || !ok || rc.trim() === '' || !Number.isFinite(compilerRc) || compilerRc !== 0 ? 1 : 0
NODE
