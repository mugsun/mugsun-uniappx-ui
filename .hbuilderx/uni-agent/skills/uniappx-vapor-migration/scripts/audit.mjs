#!/usr/bin/env node
// Read-only inventory of a uni-app x project: per-file script lang, UTS-only constructs,
// and per-component props / emits / slots / expose / dependencies.
// usage: node audit.mjs <projectRoot> <outDir>
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const root = process.argv[2]
const outDir = process.argv[3]
if (!root || !outDir) {
  console.error('usage: node audit.mjs <projectRoot> <outDir>')
  process.exit(2)
}
mkdirSync(outDir, { recursive: true })

const files = execSync('git ls-files', { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter((f) => /\.(uvue|uts|ts|js)$/.test(f))

// Constructs whose behaviour differs between the uts and ts pipelines of vapor mode.
const UTS_PATTERNS = {
  UTSJSONObject: /\bUTSJSONObject\b/g,
  utsJsonGetters: /\.(getString|getNumber|getBoolean|getArray|getJSON|getAny|toMap)\s*[<(]/g,
  jsonParseTyped: /\bJSON\.(parseObject|parseArray)\b|\bJSON\.parse\s*</g,
  instanceofUse: /\binstanceof\b/g,
  strictNull: /[!=]==\s*null\b|\bnull\s*[!=]==/g,
  strictUndefined: /[!=]==\s*undefined\b|typeof\s+[\w.]+\s*[!=]=+\s*['"]undefined['"]/g,
  nullableBuiltins: /\.(pop|shift|find|findLast|at|codePointAt)\s*\(/g,
  mapGet: /\.get\s*\(/g,
  utsNumberApi: /\.(toInt|toFloat|toDouble|toLong|toShort|toByte|toUInt)\s*\(/g,
  utsTypes: /\b(UTSArray|UTSNumber|UTSError|UTSPromise|Int|Long|Float|Double)\b(?!\s*[:=(]\s*['"])/g,
  asAny: /\bas\s+any\b/g,
  typeDecl: /^\s*(export\s+)?type\s+\w+\s*=\s*\{/gm,
  importUtsExt: /from\s+['"][^'"]+\.uts['"]/g,
  getCurrentInstance: /\bgetCurrentInstance\s*\(/g,
  provideInject: /\b(provide|inject)\s*[<(]/g,
}

const CSS_PATTERNS = {
  keyframes: /@keyframes\b/g,
  animation: /\banimation(-[a-z-]+)?\s*:/g,
  calc: /\bcalc\(/g,
  transition: /\btransition(-[a-z-]+)?\s*:/g,
  cssVar: /\bvar\(--/g,
  media: /@media\b/g,
  vBind: /\bv-bind\(/g,
}

function count(re, text) {
  const m = text.match(re)
  return m ? m.length : 0
}

function block(text, tag) {
  const m = text.match(new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)</${tag}>`))
  return m ? { attrs: m[1], body: m[2] } : { attrs: '', body: '' }
}

function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, (m) => (/#(ifdef|ifndef|endif)/.test(m) ? m : ''))
    .replace(/(^|[^:'"`])\/\/(?!\s*#(ifdef|ifndef|endif)).*$/gm, '$1')
}

// Body of the first `type <name> = { ... }` literal, brace-matched.
function typeBody(script, name) {
  const m = script.match(new RegExp(`type\\s+${name}\\s*=\\s*\\{`))
  if (!m) return null
  let i = m.index + m[0].length
  let depth = 1
  const start = i
  while (i < script.length && depth > 0) {
    const ch = script[i]
    if (ch === '{') depth++
    else if (ch === '}') depth--
    i++
  }
  return script.slice(start, i - 1)
}

function parseProps(script) {
  const generic = script.match(/defineProps\s*<\s*([A-Za-z_]\w*)\s*>/)
  let body = null
  if (generic) body = typeBody(script, generic[1])
  if (body == null) {
    const inline = script.match(/defineProps\s*<\s*\{/)
    if (inline) {
      let i = inline.index + inline[0].length
      let depth = 1
      const start = i
      while (i < script.length && depth > 0) {
        if (script[i] === '{') depth++
        else if (script[i] === '}') depth--
        i++
      }
      body = script.slice(start, i - 1)
    }
  }
  const props = []
  if (body != null) {
    const clean = stripComments(body)
    let depth = 0
    for (const line of clean.split('\n')) {
      if (depth === 0) {
        const m = line.match(/^\s*([A-Za-z_]\w*)\s*(\?)?\s*:\s*(.+?)\s*[,;]?\s*$/)
        if (m) props.push({ name: m[1], optional: m[2] === '?', type: m[3] })
      }
      depth += count(/[{(\[]/g, line) - count(/[})\]]/g, line)
      if (depth < 0) depth = 0
    }
    return props
  }
  // Runtime declaration: defineProps({ a: { type: String, default: '' } })
  const rt = script.match(/defineProps\s*\(\s*\{/)
  if (rt) {
    let i = rt.index + rt[0].length
    let depth = 1
    const start = i
    while (i < script.length && depth > 0) {
      if (script[i] === '{') depth++
      else if (script[i] === '}') depth--
      i++
    }
    const clean = stripComments(script.slice(start, i - 1))
    let d = 0
    for (const line of clean.split('\n')) {
      if (d === 0) {
        const m = line.match(/^\s*([A-Za-z_]\w*)\s*:/)
        if (m) props.push({ name: m[1], optional: true, type: 'runtime' })
      }
      d += count(/[{(\[]/g, line) - count(/[})\]]/g, line)
      if (d < 0) d = 0
    }
  }
  return props
}

function parseEmits(script) {
  const out = new Set()
  const arr = script.match(/defineEmits\s*\(\s*\[([\s\S]*?)\]\s*\)/)
  if (arr) for (const m of arr[1].matchAll(/['"]([^'"]+)['"]/g)) out.add(m[1])
  const typed = script.match(/defineEmits\s*<\s*\{([\s\S]*?)\}\s*>\s*\(/)
  if (typed) {
    for (const m of typed[1].matchAll(/\(\s*e(?:vent)?\s*:\s*['"]([^'"]+)['"]/g)) out.add(m[1])
    for (const m of typed[1].matchAll(/^\s*['"]?([\w:-]+)['"]?\s*:\s*\[/gm)) out.add(m[1])
  }
  for (const m of script.matchAll(/defineModel\s*(?:<[^>]*>)?\s*\(\s*(?:['"]([^'"]+)['"])?/g)) {
    out.add(`update:${m[1] || 'modelValue'}`)
  }
  return [...out]
}

function parseExpose(script) {
  const m = script.match(/defineExpose\s*\(\s*\{([\s\S]*?)\}\s*\)/)
  if (!m) return []
  return [...stripComments(m[1]).matchAll(/(?:^|[,\n])\s*([A-Za-z_]\w*)\s*(?=[,:\n(]|$)/g)].map((x) => x[1])
}

function parseSlots(template) {
  const out = new Set()
  for (const m of template.matchAll(/<slot\b([^>]*)>/g)) {
    const n = m[1].match(/\bname=["']([^"']+)["']/)
    const dyn = m[1].match(/:name=["']([^"']+)["']/)
    out.add(n ? n[1] : dyn ? `[${dyn[1]}]` : 'default')
  }
  return [...out]
}

const records = []
for (const rel of files) {
  const text = readFileSync(join(root, rel), 'utf8')
  const isSfc = rel.endsWith('.uvue')
  const script = isSfc ? block(text, 'script') : { attrs: '', body: text }
  const template = isSfc ? block(text, 'template').body : ''
  const style = isSfc ? block(text, 'style') : { attrs: '', body: '' }
  const code = stripComments(script.body)
  const langMatch = script.attrs.match(/lang=["'](\w+)["']/)
  const rec = {
    file: rel,
    kind: isSfc ? 'uvue' : rel.split('.').pop(),
    lines: text.split('\n').length,
    scriptLang: isSfc ? (langMatch ? langMatch[1] : script.body ? '(default)' : '(none)') : rel.split('.').pop(),
    setup: isSfc ? /\bsetup\b/.test(script.attrs) : null,
    styleLang: isSfc ? ((style.attrs.match(/lang=["'](\w+)["']/) || [])[1] || (style.body ? 'css' : '')) : '',
    uts: Object.fromEntries(Object.entries(UTS_PATTERNS).map(([k, re]) => [k, count(re, code)])),
    css: Object.fromEntries(Object.entries(CSS_PATTERNS).map(([k, re]) => [k, count(re, style.body)])),
    conditional: [...new Set([...text.matchAll(/#ifn?def\s+([A-Z0-9_\-| &]+)/g)].map((m) => m[1].trim()))],
  }
  if (isSfc) {
    rec.props = parseProps(script.body)
    rec.emits = parseEmits(code)
    rec.slots = parseSlots(template)
    rec.expose = parseExpose(code)
    const self = basename(rel, '.uvue')
    rec.deps = [...new Set([...template.matchAll(/<(ms-[a-z0-9-]+)\b/g)].map((m) => m[1]))].filter((d) => d !== self)
    rec.imports = [...code.matchAll(/import\s+[^'"]*from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])
    rec.builtins = [...new Set([...template.matchAll(/<([a-z][a-z0-9-]*)\b/g)].map((m) => m[1]))].filter((t) => !t.startsWith('ms-'))
  } else {
    rec.imports = [...code.matchAll(/import\s+[^'"]*from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])
  }
  records.push(rec)
}

writeFileSync(join(outDir, 'inventory.json'), JSON.stringify(records, null, 1))

const sum = (key, group) => records.reduce((n, r) => n + (r[group][key] || 0), 0)
const filesWith = (key, group) => records.filter((r) => (r[group][key] || 0) > 0).length
const lines = []
lines.push(`files: ${records.length}`)
const langs = {}
for (const r of records) langs[`${r.kind}:${r.scriptLang}`] = (langs[`${r.kind}:${r.scriptLang}`] || 0) + 1
lines.push('script langs: ' + JSON.stringify(langs))
lines.push('--- uts-sensitive constructs (occurrences / files)')
for (const k of Object.keys(UTS_PATTERNS)) lines.push(`${k}: ${sum(k, 'uts')} / ${filesWith(k, 'uts')}`)
lines.push('--- css features (occurrences / files)')
for (const k of Object.keys(CSS_PATTERNS)) lines.push(`${k}: ${sum(k, 'css')} / ${filesWith(k, 'css')}`)
const comps = records.filter((r) => /uni_modules\/ms-[^/]+\/components\//.test(r.file) && r.kind === 'uvue')
lines.push(`--- ms components: ${comps.length}`)
lines.push(`props total: ${comps.reduce((n, r) => n + r.props.length, 0)}, emits total: ${comps.reduce((n, r) => n + r.emits.length, 0)}, slots total: ${comps.reduce((n, r) => n + r.slots.length, 0)}`)
lines.push('components without parsed props: ' + comps.filter((r) => r.props.length === 0).map((r) => basename(r.file, '.uvue')).join(', '))
writeFileSync(join(outDir, 'summary.txt'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
