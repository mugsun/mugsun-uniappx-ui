// 运行：node reference/scripts/test-webview-url-allow.mjs
// 把 url-allow.ts 复制到临时目录，用 node 的类型剥离加载后跑用例。
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const src = readFileSync(join(root, 'uni_modules/ms-webview/components/ms-webview/url-allow.ts'), 'utf8')
const tmp = join(mkdtempSync(join(tmpdir(), 'url-allow-')), 'url-allow.ts')
writeFileSync(tmp, src)
const { isUrlAllowed } = await import(pathToFileURL(tmp).href)

const EX = ['example.com']
const cases = [
  ['https://evil.com\\@example.com/', EX, false],
  ['https://example.com\\evil.com', EX, false],
  ['https://user@example.com/', EX, false],
  ['https://evil.com@example.com/', EX, false],
  ['https://exa\tmple.com/', EX, false],
  ['https://example.com/\n', EX, false],
  ['https://example.com/a\u007f', EX, false],
  ['javascript:alert(1)', EX, false],
  ['JavaScript:alert(1)', EX, false],
  ['file:///etc/passwd', EX, false],
  ['data:text/html,<script>1</script>', EX, false],
  ['https://evil.com.example.com', EX, false],
  ['https://example.com.evil.com', EX, false],
  ['https://example.com/a?b#c', EX, true],
  ['https://example.com/p/22419fa7-7c8c-4f92-a573-5bc5a529a156', EX, true],
  ['HTTPS://EXAMPLE.COM:8443/x', EX, true],
  ['https://a.mugsun.com', ['.mugsun.com'], true],
  ['https://mugsun.com', ['.mugsun.com'], true],
  ['https://evilmugsun.com', ['.mugsun.com'], false],
  ['https://example.com/', [], false],
  ['', [], true],
]
let fail = 0
for (const [url, hosts, want] of cases) {
  const got = isUrlAllowed(url, hosts, false)
  const ok = got === want
  if (!ok) fail++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${JSON.stringify(url)} hosts=${JSON.stringify(hosts)} -> ${got}`)
}
// allowAnyHost 也不能放过协议/字符/userinfo 违规
assert.equal(isUrlAllowed('javascript:alert(1)', [], true), false)
assert.equal(isUrlAllowed('https://u@x.com/', [], true), false)
assert.equal(isUrlAllowed('https://x.com/', [], true), true)
console.log(fail ? `${fail} failed` : `all ${cases.length + 3} passed`)
process.exit(fail ? 1 : 0)
