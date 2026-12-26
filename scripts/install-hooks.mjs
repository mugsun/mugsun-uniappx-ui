#!/usr/bin/env node
/**
 * 可选本地 Git pre-commit 钩子安装脚本（严禁改动 .github/，仅写入本机 .git/hooks/pre-commit）。
 * 用法：node scripts/install-hooks.mjs
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const hooksDir = path.join(ROOT, '.git/hooks')
if (!fs.existsSync(hooksDir)) {
	console.error('未找到 .git/hooks 目录，请在 Git 仓库根目录执行。')
	process.exit(1)
}

const hookFile = path.join(hooksDir, 'pre-commit')
const content = `#!/usr/bin/env bash
set -euo pipefail
echo "[ms-ui pre-commit] Running node scripts/verify-all.mjs ..."
node scripts/verify-all.mjs
`

fs.writeFileSync(hookFile, content, { mode: 0o755 })
console.log(`INSTALLED_PRE_COMMIT_HOOK: ${hookFile}`)
