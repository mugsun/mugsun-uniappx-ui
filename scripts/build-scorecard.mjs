#!/usr/bin/env node
/**
 * ms-ui 五端 × Demo 独立 0~100 评分卡账本与可视化看板生成器。
 *
 * 铁律：
 * 1. 本脚本绝不自动编造或估计分数——只负责初始化 151 组件 × 6 评分格（web / mpWeixin / android / ios / harmony / demo），
 *    强制执行硬封顶（Hard Caps）与截图证据校验，并编译生成 SCORECARD.md 与零依赖交互看板 scorecard.html。
 * 2. 任何平台分若无真实截图证据（evidenceShots 非空），强制置为 null（未实测），严禁凭“编译通过”填高分。
 *
 * 用法：
 *   node scripts/build-scorecard.mjs [--dir ../.verify/v10-scorecard]
 */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'

const args = process.argv.slice(2)
let outDir = path.resolve(process.cwd(), '../.verify/v10-scorecard')
let strict98 = false
let baselinePath = path.resolve(process.cwd(), '../.verify/v11-98plus/v10-baseline-snapshot.json')
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--dir' && args[i + 1]) {
		outDir = path.resolve(args[i + 1])
		i++
	} else if (args[i] === '--strict-98') {
		strict98 = true
	} else if (args[i] === '--baseline' && args[i + 1]) {
		baselinePath = path.resolve(args[i + 1])
		i++
	}
}

const REPO_ROOT = process.cwd()
const LLMS_INDEX = path.join(REPO_ROOT, 'uni_modules/ms-ui/llms-index.json')
const SCORECARD_JSON = path.join(outDir, 'SCORECARD.json')
const SCORECARD_MD = path.join(outDir, 'SCORECARD.md')
const SCORECARD_HTML = path.join(outDir, 'scorecard.html')

const PLATFORMS = ['web', 'mpWeixin', 'android', 'ios', 'harmony']
const PLATFORM_LABELS = {
	web: 'Web',
	mpWeixin: '微信小程序',
	android: 'Android',
	ios: 'iOS',
	harmony: '鸿蒙',
	demo: 'Demo 页',
}

const POPUP_COMPONENTS = new Set([
	'ms-popup',
	'ms-share-sheet',
	'ms-action-sheet',
	'ms-pay-sheet',
	'ms-modal',
	'ms-picker',
	'ms-picker-date',
	'ms-picker-city',
	'ms-picker-selected',
	'ms-between-time',
	'ms-cascader',
	'ms-calendar',
	'ms-drawer',
	'ms-citation',
	'ms-privacy-modal',
	'ms-auth-bar',
	'ms-floating-panel',
	'ms-dropdown',
	'ms-modal-page',
	'ms-popover',
])

const HARD_CAPS = {
	runtimeError: 55,
	staticOnly: 60,
	visualDefect: 69,
	platformGap: 72,
	matrixDefect: 78,
}

function emptyPlatformEntry() {
	return {
		status: 'unverified', // unverified | verified
		compiled: null, // true | false | null
		score: null, // 0..100 | null
		rawScore: null,
		hardCapApplied: null,
		hardCapFlags: [],
		breakdown: {
			engineering: null, // /15
			interactionNative: null, // /25
			geometry: null, // /20
			visualAesthetics: null, // /25
			motionDx: null, // /15
		},
		deductions: [],
		improvements: [],
		fixCommit: null,
		beforeShots: [],
		evidenceShots: [],
		criticVerdict: null, // APPROVE | REJECT | null
		updatedAt: null,
	}
}

function emptyDemoEntry() {
	return {
		status: 'unverified',
		score: null,
		rawScore: null,
		hardCapApplied: null,
		hardCapFlags: [],
		breakdown: {
			defaultLook: null, // /20
			realInteraction: null, // /25
			humanCopy: null, // /15
			layoutSymmetry: null, // /20
			variantCoverage: null, // /20
		},
		deductions: [],
		improvements: [],
		fixCommit: null,
		beforeShots: [],
		evidenceShots: [],
		criticVerdict: null,
		updatedAt: null,
	}
}

function normalizeEntry(entry, isDemo) {
	const base = isDemo ? emptyDemoEntry() : emptyPlatformEntry()
	const e = Object.assign(base, entry || {})
	e.hardCapFlags = Array.isArray(e.hardCapFlags) ? e.hardCapFlags : []
	e.deductions = Array.isArray(e.deductions) ? e.deductions : []
	e.improvements = Array.isArray(e.improvements) ? e.improvements : []
	e.fixCommit = typeof e.fixCommit === 'string' && e.fixCommit.trim().length > 0 ? e.fixCommit.trim() : null
	e.beforeShots = Array.isArray(e.beforeShots) ? e.beforeShots : []
	e.evidenceShots = Array.isArray(e.evidenceShots) ? e.evidenceShots : []

	// 防作弊校验：无真实截图证据禁止记为 verified / 禁止给分
	const validShots = e.evidenceShots.filter((p) => typeof p === 'string' && p.length > 0 && fs.existsSync(p))
	if (e.status !== 'verified' || validShots.length === 0) {
		e.status = 'unverified'
		e.score = null
		e.rawScore = null
		e.hardCapApplied = null
		return e
	}

	const bd = e.breakdown || {}
	const keys = isDemo
		? [
				['defaultLook', 20],
				['realInteraction', 25],
				['humanCopy', 15],
				['layoutSymmetry', 20],
				['variantCoverage', 20],
			]
		: [
				['engineering', 15],
				['interactionNative', 25],
				['geometry', 20],
				['visualAesthetics', 25],
				['motionDx', 15],
			]

	let sum = 0
	let allPresent = true
	for (const [k, max] of keys) {
		const v = bd[k]
		if (typeof v !== 'number' || Number.isNaN(v)) {
			allPresent = false
		} else {
			sum += Math.max(0, Math.min(max, Math.round(v)))
		}
	}

	const raw = allPresent ? sum : typeof e.rawScore === 'number' ? Math.max(0, Math.min(100, Math.round(e.rawScore))) : null
	if (raw === null) {
		e.status = 'unverified'
		e.score = null
		e.rawScore = null
		e.hardCapApplied = null
		return e
	}

	let cap = 100
	let appliedFlag = null
	for (const flag of e.hardCapFlags) {
		if (HARD_CAPS[flag] != null && HARD_CAPS[flag] < cap) {
			cap = HARD_CAPS[flag]
			appliedFlag = `${flag}<=${cap}`
		}
	}
	e.rawScore = raw
	e.hardCapApplied = raw > cap ? appliedFlag : null
	e.score = Math.min(raw, cap)
	return e
}

function loadComponents() {
	const idx = JSON.parse(fs.readFileSync(LLMS_INDEX, 'utf8'))
	return idx.components.map((c) => ({
		name: c.n,
		category: c.c || 'other',
		title: c.d || '',
		module: c.m || 'ms-ui',
		isOverlay: POPUP_COMPONENTS.has(c.n),
	}))
}

fs.mkdirSync(outDir, { recursive: true })
const catalog = loadComponents()

let existing = { version: 1, updatedAt: new Date().toISOString(), components: {} }
if (fs.existsSync(SCORECARD_JSON)) {
	try {
		existing = JSON.parse(fs.readFileSync(SCORECARD_JSON, 'utf8'))
	} catch {
		/* reset corrupted json */
	}
}
if (!existing.components || typeof existing.components !== 'object') {
	existing.components = {}
}

const merged = {}
for (const item of catalog) {
	const prev = existing.components[item.name] || {}
	const rec = {
		name: item.name,
		category: item.category,
		title: item.title,
		module: item.module,
		isOverlay: item.isOverlay,
		platforms: {},
		demo: normalizeEntry(prev.demo, true),
		minVerifiedScore: null,
		verifiedCount: 0,
	}
	let minScore = null
	let verifiedCount = 0
	for (const p of PLATFORMS) {
		const norm = normalizeEntry(prev.platforms ? prev.platforms[p] : null, false)
		rec.platforms[p] = norm
		if (norm.score !== null) {
			verifiedCount++
			minScore = minScore === null ? norm.score : Math.min(minScore, norm.score)
		}
	}
	if (rec.demo.score !== null) {
		minScore = minScore === null ? rec.demo.score : Math.min(minScore, rec.demo.score)
	}
	rec.minVerifiedScore = minScore
	rec.verifiedCount = verifiedCount
	merged[item.name] = rec
}

const data = {
	version: 1,
	updatedAt: new Date().toISOString(),
	totalComponents: catalog.length,
	platforms: PLATFORMS,
	hardCaps: HARD_CAPS,
	components: merged,
}

fs.writeFileSync(SCORECARD_JSON, JSON.stringify(data, null, '\t') + '\n', 'utf8')

// Compute per-platform summary
const stats = {}
for (const key of [...PLATFORMS, 'demo']) {
	let verified = 0
	let sum = 0
	let elite98 = 0
	let lt98 = 0
	let pass85 = 0
	let elite90 = 0
	let fail85 = 0
	let min = null
	for (const c of Object.values(merged)) {
		const e = key === 'demo' ? c.demo : c.platforms[key]
		if (e.score !== null) {
			verified++
			sum += e.score
			if (e.score >= 98) elite98++
			else lt98++
			if (e.score >= 90) elite90++
			if (e.score >= 85) pass85++
			else fail85++
			min = min === null ? e.score : Math.min(min, e.score)
		}
	}
	stats[key] = {
		label: PLATFORM_LABELS[key],
		verified,
		total: catalog.length,
		avg: verified > 0 ? Number((sum / verified).toFixed(1)) : null,
		min,
		elite98,
		lt98,
		elite90,
		pass85,
		fail85,
	}
}

// Sort rows: lowest verified score first, then overlays, then unverified
const rows = Object.values(merged).sort((a, b) => {
	const aHas = a.minVerifiedScore !== null
	const bHas = b.minVerifiedScore !== null
	if (aHas && bHas && a.minVerifiedScore !== b.minVerifiedScore) return a.minVerifiedScore - b.minVerifiedScore
	if (aHas !== bHas) return aHas ? -1 : 1
	if (a.isOverlay !== b.isOverlay) return a.isOverlay ? -1 : 1
	return a.name.localeCompare(b.name)
})

const fmtScore = (s) => {
	if (s === null) return '未实测'
	if (s >= 98) return `💎 ${s}`
	if (s >= 90) return `🟢 ${s}`
	if (s >= 85) return `🟡 ${s}`
	if (s >= 70) return `🟠 ${s}`
	return `🔴 ${s}`
}

const mdLines = [
	'# ms-ui 五端 × Demo 独立 0~100 评分卡总览（SCORECARD）',
	'',
	`- 更新时间：${data.updatedAt}`,
	`- 组件总数：${catalog.length}（每个组件 5 个平台独立 0~100 分 + 1 个 Demo 页 0~100 分，共 ${catalog.length * 6} 个评分格）`,
	`- 交互看板：\`file://${SCORECARD_HTML}\``,
	'',
	'## 各端统计总览',
	'',
	'| 维度 | 已实测 / 总数 | 均分 | 最低分 | ≥98 卓越 | <98 待冲 | ≥90 标杆 | <85 待改 |',
	'| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
]
for (const key of [...PLATFORMS, 'demo']) {
	const st = stats[key]
	mdLines.push(
		`| **${st.label}** | ${st.verified} / ${st.total} | ${st.avg ?? '—'} | ${st.min ?? '—'} | ${st.elite98} | ${st.lt98} | ${st.elite90} | ${st.fail85} |`,
	)
}
mdLines.push(
	'',
	'## 全量 151 组件分端评分表（最低分置顶）',
	'',
	'| 组件 | 分类 | 弹层 | Web | 微信小程序 | Android | iOS | 鸿蒙 | Demo 页 | 最低实测 |',
	'| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |',
)
for (const r of rows) {
	mdLines.push(
		`| \`${r.name}\` | ${r.category} | ${r.isOverlay ? '★' : ''} | ${fmtScore(r.platforms.web.score)} | ${fmtScore(r.platforms.mpWeixin.score)} | ${fmtScore(r.platforms.android.score)} | ${fmtScore(r.platforms.ios.score)} | ${fmtScore(r.platforms.harmony.score)} | ${fmtScore(r.demo.score)} | ${fmtScore(r.minVerifiedScore)} |`,
	)
}
fs.writeFileSync(SCORECARD_MD, mdLines.join('\n') + '\n', 'utf8')

// Build zero-dependency interactive HTML dashboard
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ms-ui 五端 × Demo 0~100 评分卡看板</title>
<style>
  :root {
    --bg: #0b0c10; --panel: #14161c; --card: #1b1e27; --border: rgba(255,255,255,0.09);
    --text: #f3f4f6; --muted: #9ca3af; --accent: #3b82f6;
    --green: #22c55e; --yellow: #eab308; --orange: #f97316; --red: #ef4444;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif; background: var(--bg); color: var(--text); font-size: 13px; }
  header { padding: 20px 24px 12px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 12px; }
  h1 { margin: 0; font-size: 20px; font-weight: 700; }
  .meta { color: var(--muted); font-size: 12px; }
  .stats { display: grid; grid-template-columns: repeat(6, minmax(140px, 1fr)); gap: 12px; padding: 16px 24px; }
  @media (max-width: 960px) { .stats { grid-template-columns: repeat(2, 1fr); } }
  .stat { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; }
  .stat-title { color: var(--muted); font-size: 12px; margin-bottom: 6px; }
  .stat-val { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .stat-sub { color: var(--muted); font-size: 11px; margin-top: 4px; }
  .toolbar { padding: 0 24px 12px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  input[type=search] { background: var(--panel); border: 1px solid var(--border); color: var(--text); border-radius: 8px; padding: 7px 12px; width: 240px; outline: none; }
  .chip { background: var(--panel); border: 1px solid var(--border); color: var(--muted); border-radius: 999px; padding: 6px 12px; cursor: pointer; font-size: 12px; }
  .chip.active { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .table-wrap { padding: 0 24px 40px; overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; background: var(--panel); border-radius: 12px; overflow: hidden; border: 1px solid var(--border); }
  th, td { padding: 9px 10px; text-align: left; border-bottom: 1px solid var(--border); white-space: nowrap; }
  th { background: var(--card); color: var(--muted); font-weight: 600; cursor: pointer; user-select: none; position: sticky; top: 0; }
  th:hover { color: var(--text); }
  tr:hover td { background: rgba(255,255,255,0.03); }
  .pill { display: inline-flex; align-items: center; justify-content: center; min-width: 58px; padding: 3px 8px; border-radius: 999px; font-weight: 600; font-variant-numeric: tabular-nums; cursor: pointer; font-size: 12px; border: 1px solid transparent; }
  .pill:hover { filter: brightness(1.15); border-color: rgba(255,255,255,0.25); }
  .s-null { background: rgba(156,163,175,0.12); color: var(--muted); font-weight: 500; }
  .s-diamond { background: rgba(16,185,129,0.24); color: #34d399; border-color: rgba(52,211,153,0.35); }
  .s-elite { background: rgba(34,197,94,0.18); color: #4ade80; }
  .s-pass { background: rgba(234,179,8,0.18); color: #facc15; }
  .s-warn { background: rgba(249,115,22,0.2); color: #fb923c; }
  .s-fail { background: rgba(239,68,68,0.22); color: #f87171; }
  .bar-wrap { margin: 12px 0; display: flex; flex-direction: column; gap: 8px; }
  .bar-row { display: grid; grid-template-columns: 118px 1fr 48px; align-items: center; gap: 8px; }
  .bar-track { height: 8px; background: rgba(255,255,255,0.08); border-radius: 999px; overflow: hidden; }
  .bar-fill { height: 100%; background: linear-gradient(90deg, #3b82f6, #34d399); border-radius: 999px; }
  .compare-tabs { display: flex; gap: 6px; margin: 12px 0 8px; }
  .compare-btn { background: var(--card); border: 1px solid var(--border); color: var(--muted); border-radius: 8px; padding: 5px 10px; cursor: pointer; font-size: 12px; }
  .compare-btn.active { background: var(--accent); border-color: var(--accent); color: #fff; }
  .compare-split { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  ul.imp { padding-left: 18px; color: #86efac; line-height: 1.6; }
  .tag { font-size: 11px; padding: 2px 6px; border-radius: 6px; background: rgba(59,130,246,0.16); color: #93c5fd; margin-left: 6px; }
  .drawer-mask { position: fixed; inset: 0; background: rgba(0,0,0,0.55); display: none; justify-content: flex-end; z-index: 99; }
  .drawer-mask.open { display: flex; }
  .drawer { width: min(640px, 96vw); height: 100%; background: var(--panel); border-left: 1px solid var(--border); padding: 20px 22px; overflow-y: auto; }
  .drawer h2 { margin: 0 0 6px; font-size: 18px; }
  .close-btn { float: right; background: var(--card); border: 1px solid var(--border); color: var(--text); border-radius: 8px; padding: 5px 10px; cursor: pointer; }
  .kv { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin: 14px 0; }
  .kv-item { background: var(--card); border-radius: 8px; padding: 8px 10px; border: 1px solid var(--border); }
  .kv-k { color: var(--muted); font-size: 11px; }
  .kv-v { font-size: 15px; font-weight: 700; margin-top: 2px; font-variant-numeric: tabular-nums; }
  .shots { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; margin-top: 10px; }
  .shot-card { background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 6px; }
  .shot-card img { width: 100%; border-radius: 6px; display: block; background: #000; }
  .shot-cap { font-size: 11px; color: var(--muted); margin-top: 4px; word-break: break-all; }
  ul.ded { padding-left: 18px; color: #fca5a5; line-height: 1.6; }
</style>
</head>
<body>
<header>
  <div>
    <h1>ms-ui 五端 × Demo 独立 0~100 评分卡看板</h1>
    <div class="meta" id="metaLine"></div>
  </div>
  <div class="meta">规则：单组件 5 端各自独立 0~100 分 + Demo 页 0~100 分 · 无真实截图禁止给分 · 触发硬伤自动封顶</div>
</header>

<section class="stats" id="statsGrid"></section>

<section class="toolbar">
  <input id="q" type="search" placeholder="搜索组件名 / 中文名 / 分类…" />
  <button class="chip active" data-filter="all">全部 (${catalog.length})</button>
  <button class="chip" data-filter="lt98">任意端 &lt; 98 待冲</button>
  <button class="chip" data-filter="overlay">弹层/浮层 (${rows.filter((r) => r.isOverlay).length})</button>
  <button class="chip" data-filter="lt85">任意端 &lt; 85 待改</button>
  <button class="chip" data-filter="unverified">含未实测端</button>
  <button class="chip" data-filter="capped">触发硬封顶</button>
</section>

<div class="table-wrap">
  <table>
    <thead>
      <tr>
        <th data-sort="name">组件名</th>
        <th data-sort="category">分类</th>
        <th data-sort="web">Web</th>
        <th data-sort="mpWeixin">微信小程序</th>
        <th data-sort="android">Android</th>
        <th data-sort="ios">iOS</th>
        <th data-sort="harmony">鸿蒙</th>
        <th data-sort="demo">Demo 页</th>
        <th data-sort="min">最低实测</th>
      </tr>
    </thead>
    <tbody id="tbody"></tbody>
  </table>
</div>

<div class="drawer-mask" id="mask">
  <div class="drawer" id="drawer"></div>
</div>

<script>
const DATA = ${JSON.stringify({ updatedAt: data.updatedAt, stats, rows })};
const LABELS = ${JSON.stringify(PLATFORM_LABELS)};
let filter = 'all';
let sortKey = 'min';
let sortAsc = true;
let query = '';

document.getElementById('metaLine').textContent = '更新时间：' + DATA.updatedAt + ' · 共 ' + DATA.rows.length + ' 组件 × 6 评分格 = ' + (DATA.rows.length * 6) + ' 格';

const statsGrid = document.getElementById('statsGrid');
for (const k of ['web', 'mpWeixin', 'android', 'ios', 'harmony', 'demo']) {
  const s = DATA.stats[k];
  const div = document.createElement('div');
  div.className = 'stat';
  div.innerHTML = '<div class="stat-title">' + s.label + '</div>'
    + '<div class="stat-val">' + (s.avg === null ? '未实测' : s.avg + ' 分') + '</div>'
    + '<div class="stat-sub">实测 ' + s.verified + '/' + s.total + ' · ≥98 ' + s.elite98 + ' · <98 ' + s.lt98 + '</div>';
  statsGrid.appendChild(div);
}

function pillClass(score) {
  if (score === null) return 's-null';
  if (score >= 98) return 's-diamond';
  if (score >= 90) return 's-elite';
  if (score >= 85) return 's-pass';
  if (score >= 70) return 's-warn';
  return 's-fail';
}

const MAX_MAP = {
  engineering: ['A 编译工程', 15],
  interactionNative: ['B 交互原生', 25],
  geometry: ['C 空间几何', 20],
  visualAesthetics: ['D 视觉多态', 25],
  motionDx: ['E 动效手感', 15],
  defaultLook: ['默认态颜值', 20],
  realInteraction: ['真交互闭环', 25],
  humanCopy: ['人话文案', 15],
  layoutSymmetry: ['排版零补丁', 20],
  variantCoverage: ['高频多态', 20],
};

function getScore(r, k) {
  if (k === 'demo') return r.demo.score;
  if (k === 'min') return r.minVerifiedScore;
  return r.platforms[k].score;
}

window.setCompareMode = (mode) => {
  const b = document.getElementById('cmpBefore');
  const a = document.getElementById('cmpAfter');
  const box = document.getElementById('cmpBox');
  document.querySelectorAll('.compare-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.mode === mode));
  if (!b || !a || !box) return;
  if (mode === 'split') { box.className = 'compare-split'; b.style.display = ''; a.style.display = ''; }
  else if (mode === 'before') { box.className = ''; b.style.display = ''; a.style.display = 'none'; }
  else { box.className = ''; b.style.display = 'none'; a.style.display = ''; }
};

function openDrawer(compName, key) {
  const r = DATA.rows.find(x => x.name === compName);
  const e = key === 'demo' ? r.demo : r.platforms[key];
  const bdHtml = '<div class="bar-wrap">' + Object.entries(e.breakdown || {}).map(([k, v]) => {
    const meta = MAX_MAP[k] || [k, 25];
    const pct = v === null ? 0 : Math.min(100, Math.round((v / meta[1]) * 100));
    return '<div class="bar-row"><span class="kv-k">' + meta[0] + '</span><div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div><span style="text-align:right;font-variant-numeric:tabular-nums">' + (v === null ? '—' : v + '/' + meta[1]) + '</span></div>';
  }).join('') + '</div>';
  const impHtml = (e.improvements && e.improvements.length)
    ? '<h3>整改记录' + (e.fixCommit ? ' (' + e.fixCommit.slice(0, 7) + ')' : '') + '</h3><ul class="imp">' + e.improvements.map(d => '<li>' + d + '</li>').join('') + '</ul>'
    : '';
  const dedHtml = (e.deductions && e.deductions.length)
    ? '<ul class="ded">' + e.deductions.map(d => '<li>' + d + '</li>').join('') + '</ul>'
    : '<p class="meta">暂无扣分记录</p>';
  const renderShotList = (arr) => (arr || []).map(p =>
    '<div class="shot-card"><a href="file://' + p + '" target="_blank"><img src="file://' + p + '" /></a><div class="shot-cap">' + p.split('/').pop() + '</div></div>'
  ).join('');
  const hasBefore = e.beforeShots && e.beforeShots.length > 0;
  const hasAfter = e.evidenceShots && e.evidenceShots.length > 0;
  let shotsHtml = '';
  if (hasBefore && hasAfter) {
    shotsHtml = '<h3>前后对比实拍</h3><div class="compare-tabs">'
      + '<button class="compare-btn active" data-mode="split" onclick="setCompareMode(\\'split\\')">并排对比</button>'
      + '<button class="compare-btn" data-mode="before" onclick="setCompareMode(\\'before\\')">仅看改前</button>'
      + '<button class="compare-btn" data-mode="after" onclick="setCompareMode(\\'after\\')">仅看改后</button></div>'
      + '<div id="cmpBox" class="compare-split">'
      + '<div id="cmpBefore"><div class="meta">改前（Before）</div><div class="shots">' + renderShotList(e.beforeShots) + '</div></div>'
      + '<div id="cmpAfter"><div class="meta">改后（After）</div><div class="shots">' + renderShotList(e.evidenceShots) + '</div></div>'
      + '</div>';
  } else if (hasAfter) {
    shotsHtml = '<h3>实拍证据（After）</h3><div class="shots">' + renderShotList(e.evidenceShots) + '</div>';
  } else if (hasBefore) {
    shotsHtml = '<h3>历史实拍（Before）</h3><div class="shots">' + renderShotList(e.beforeShots) + '</div>';
  }
  document.getElementById('drawer').innerHTML =
    '<button class="close-btn" onclick="closeDrawer()">关闭</button>' +
    '<h2>' + r.name + ' · ' + LABELS[key] + '</h2>' +
    '<div class="meta">' + r.title + '（' + r.category + '） · 状态：' + e.status + (e.criticVerdict ? ' · Critic：' + e.criticVerdict : '') + '</div>' +
    '<div class="kv">' +
      '<div class="kv-item"><div class="kv-k">最终分（0~100）</div><div class="kv-v">' + (e.score === null ? '未实测' : e.score) + '</div></div>' +
      '<div class="kv-item"><div class="kv-k">硬封顶触发</div><div class="kv-v">' + (e.hardCapApplied || '无') + '</div></div>' +
    '</div>' +
    '<h3>五维分项明细</h3>' + bdHtml +
    impHtml +
    '<h3>扣分与问题清单</h3>' + dedHtml +
    shotsHtml;
  document.getElementById('mask').classList.add('open');
}
window.closeDrawer = () => document.getElementById('mask').classList.remove('open');
document.getElementById('mask').addEventListener('click', (ev) => { if (ev.target.id === 'mask') closeDrawer(); });

function render() {
  const list = DATA.rows.filter(r => {
    if (query) {
      const hay = (r.name + ' ' + r.title + ' ' + r.category).toLowerCase();
      if (!hay.includes(query)) return false;
    }
    const allEntries = [...Object.values(r.platforms), r.demo];
    if (filter === 'lt98') return allEntries.some(e => e.score === null || e.score < 98);
    if (filter === 'overlay') return r.isOverlay;
    if (filter === 'lt85') return allEntries.some(e => e.score !== null && e.score < 85);
    if (filter === 'unverified') return allEntries.some(e => e.score === null);
    if (filter === 'capped') return allEntries.some(e => !!e.hardCapApplied);
    return true;
  }).sort((a, b) => {
    let av, bv;
    if (sortKey === 'name' || sortKey === 'category') {
      av = a[sortKey]; bv = b[sortKey];
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    av = getScore(a, sortKey); bv = getScore(b, sortKey);
    const an = av === null ? 999 : av;
    const bn = bv === null ? 999 : bv;
    return sortAsc ? an - bn : bn - an;
  });

  const tb = document.getElementById('tbody');
  tb.innerHTML = list.map(r => {
    const cell = (k) => {
      const s = getScore(r, k);
      const e = k === 'demo' ? r.demo : r.platforms[k];
      const cap = e && e.hardCapApplied ? ' ⚠' : '';
      return '<td><span class="pill ' + pillClass(s) + '" onclick="openDrawer(\\'' + r.name + '\\',\\'' + k + '\\')">' + (s === null ? '未实测' : s + cap) + '</span></td>';
    };
    return '<tr>' +
      '<td><b>' + r.name + '</b> <span class="meta">' + r.title + '</span>' + (r.isOverlay ? '<span class="tag">弹层</span>' : '') + '</td>' +
      '<td class="meta">' + r.category + '</td>' +
      cell('web') + cell('mpWeixin') + cell('android') + cell('ios') + cell('harmony') + cell('demo') +
      '<td><span class="pill ' + pillClass(r.minVerifiedScore) + '">' + (r.minVerifiedScore === null ? '—' : r.minVerifiedScore) + '</span></td>' +
      '</tr>';
  }).join('');
}

document.getElementById('q').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); render(); });
document.querySelectorAll('.chip').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.chip').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  filter = btn.dataset.filter;
  render();
}));
document.querySelectorAll('th[data-sort]').forEach(th => th.addEventListener('click', () => {
  const k = th.dataset.sort;
  if (sortKey === k) sortAsc = !sortAsc; else { sortKey = k; sortAsc = true; }
  render();
}));
render();
</script>
</body>
</html>
`
fs.writeFileSync(SCORECARD_HTML, html, 'utf8')
console.log(`SCORECARD_BUILT: ${catalog.length} components x 6 cells (${catalog.length * 6} total) -> ${SCORECARD_HTML}`)

if (strict98) {
	let baseline = null
	if (fs.existsSync(baselinePath)) {
		try {
			baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'))
		} catch {
			baseline = null
		}
	}
	const commitValidCache = new Map()
	const isValidCommit = (sha) => {
		if (!sha || !/^[0-9a-f]{7,40}$/i.test(sha)) return false
		if (commitValidCache.has(sha)) return commitValidCache.get(sha)
		let ok = false
		try {
			execSync(`git cat-file -e ${sha}^{commit}`, { stdio: 'ignore' })
			ok = true
		} catch {
			ok = false
		}
		commitValidCache.set(sha, ok)
		return ok
	}

	let nullCells = 0
	let lt98Cells = 0
	let hardCapCells = 0
	let missingBreakdownCells = 0
	const inflationViolations = []

	for (const c of Object.values(merged)) {
		for (const key of [...PLATFORMS, 'demo']) {
			const e = key === 'demo' ? c.demo : c.platforms[key]
			const isDemo = key === 'demo'
			if (e.score === null) {
				nullCells++
				continue
			}
			if (e.hardCapApplied) hardCapCells++
			if (e.score < 98) lt98Cells++

			const bdKeys = isDemo
				? ['defaultLook', 'realInteraction', 'humanCopy', 'layoutSymmetry', 'variantCoverage']
				: ['engineering', 'interactionNative', 'geometry', 'visualAesthetics', 'motionDx']
			const bd = e.breakdown || {}
			let bdSum = 0
			let bdComplete = true
			for (const k of bdKeys) {
				if (typeof bd[k] !== 'number' || Number.isNaN(bd[k])) bdComplete = false
				else bdSum += Math.round(bd[k])
			}
			if (!bdComplete || bdSum !== e.rawScore) {
				missingBreakdownCells++
			}

			// Anti-free-inflation check against V10 baseline
			if (baseline && baseline.components && baseline.components[c.name]) {
				const bComp = baseline.components[c.name]
				const bEntry = isDemo ? bComp.demo : bComp.platforms?.[key]
				if (bEntry && typeof bEntry.score === 'number' && bEntry.score < 98 && e.score > bEntry.score) {
					const bShots = new Set(bEntry.evidenceShots || [])
					const hasFreshShot = (e.evidenceShots || []).some((p) => !bShots.has(p) && fs.existsSync(p))
					const hasBefore = (e.beforeShots || []).length > 0
					const hasImprovements = (e.improvements || []).length > 0
					const hasCommit = isValidCommit(e.fixCommit)
					if (!hasFreshShot || !hasBefore || !hasImprovements || !hasCommit) {
						inflationViolations.push(
							`${c.name}.${key} (${bEntry.score}->${e.score}): freshShot=${hasFreshShot}, before=${hasBefore}, improvements=${hasImprovements}, fixCommit=${hasCommit}`,
						)
					}
				}
			}
		}
	}

	const totalCells = catalog.length * 6
	const pass98 = totalCells - nullCells - lt98Cells
	console.log(
		`STRICT_98_CHECK: total=${totalCells} pass98=${pass98} null=${nullCells} lt98=${lt98Cells} hardCaps=${hardCapCells} badBreakdown=${missingBreakdownCells} inflationViolations=${inflationViolations.length}`,
	)
	if (inflationViolations.length > 0) {
		console.error('INFLATION_VIOLATIONS:\n  ' + inflationViolations.slice(0, 20).join('\n  '))
	}
	if (nullCells > 0 || lt98Cells > 0 || hardCapCells > 0 || missingBreakdownCells > 0 || inflationViolations.length > 0) {
		process.exit(1)
	}
}
