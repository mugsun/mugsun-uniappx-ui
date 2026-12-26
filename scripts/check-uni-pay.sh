#!/usr/bin/env bash
# uni-pay 目录（uni-config-center/uni-pay/）下只允许跟踪 *.example.js / .ts / .json 示例文件，
# 且示例文件里不许出现私钥块（BEGIN … PRIVATE KEY）或 ≥32 位十六进制串（疑似真实密钥）。
set -euo pipefail
tracked="$(git ls-files)"  # git 出错即失败，不吞错
# grep 无匹配返回 1 属正常，>1 才是出错
paypaths="$(printf '%s\n' "$tracked" | grep -E '(^|/)uni-config-center/uni-pay/')" || [[ $? -eq 1 ]]
bad="$(printf '%s\n' "$paypaths" | grep -vE '(^|/)[^/]+\.example\.(js|ts|json)$' | grep -v '^$')" || [[ $? -eq 1 ]]
if [[ -n "$bad" ]]; then
  echo "uni-pay 目录下不许跟踪真实配置/证书（只许 *.example.js/.ts/.json）："
  echo "$bad"
  exit 1
fi
leak=""
while IFS= read -r f; do
  [[ -z "$f" ]] && continue
  hits="$(grep -nE 'BEGIN [A-Z0-9 ]*PRIVATE KEY|[0-9A-Fa-f]{32,}' -- "$f" | cut -d: -f1 | tr '\n' ' ')" || [[ $? -eq 1 ]]
  [[ -n "$hits" ]] && leak+="$f 行 ${hits}"$'\n'
done <<< "$paypaths"
if [[ -n "$leak" ]]; then
  echo "uni-pay 示例文件疑似含真实密钥（私钥块或 ≥32 位十六进制串，只报行号）："
  printf '%s' "$leak"
  exit 1
fi
echo "uni-pay 跟踪检查通过"
