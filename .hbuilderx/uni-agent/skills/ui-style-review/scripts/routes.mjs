// 读 uni-app 的 pages.json（或一份路由数组 JSON），返回页面路由列表，如 ['pages/index/index', 'pages/demo/basic/button']。
import fs from 'node:fs'

export function readRoutes(file) {
	const json = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, ''))
	if (Array.isArray(json)) return json
	const out = (json.pages ?? []).map((p) => p.path)
	for (const sub of json.subPackages ?? json.subpackages ?? []) {
		const root = String(sub.root ?? '').replace(/\/+$/, '')
		for (const p of sub.pages ?? []) out.push(root + '/' + p.path)
	}
	return out
}
