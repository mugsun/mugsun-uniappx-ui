#!/usr/bin/env bash
# check-uni-pay.sh 自测：在临时 git 仓里造用例，正例 rc=0，反例 rc=1。
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/check-uni-pay.sh"
fail=0
# 十六进制样例运行时拼出，避免仓库里出现字面量被 gitleaks 当成密钥
h16=0123456789abcdef
hex31="${h16}${h16:0:15}"
hex32="${h16}${h16}"
run() {  # 名称 期望rc 文件名 内容
  local d; d="$(mktemp -d)"
  ( cd "$d" && git init -q && mkdir -p u/uni-config-center/uni-pay \
    && printf '%s\n' "$4" > "u/uni-config-center/uni-pay/$3" && git add -f . )
  local rc=0; ( cd "$d" && bash "$script" >/dev/null ) || rc=$?
  rm -rf "$d"
  if [[ "$rc" == "$2" ]]; then echo "ok   $1"; else echo "FAIL $1 (rc=$rc)"; fail=1; fi
}
run "占位值示例"            0 config.example.js 'module.exports = { mchId: "YOUR_MCH_ID" }'
run "31 位十六进制不误报"   0 a.example.ts      "k = \"${hex31}\""
run "32 位十六进制"         1 b.example.json    "{\"key\":\"${hex32}\"}"
run "私钥块"                1 c.example.ts      '-----BEGIN RSA PRIVATE KEY-----'
run "非 example 文件"       1 config.js         'x'
run "example 后缀不合法"    1 d.example.p12     'x'
exit "$fail"
