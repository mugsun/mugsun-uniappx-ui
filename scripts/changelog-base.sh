#!/usr/bin/env bash
# 输出 CHANGELOG 检查的基线提交：默认 merge-base origin/main HEAD；
# 在 main 上或 merge-base 等于 HEAD 时回退 HEAD~1；首个孤儿根提交自动回退 Git 空树。
set -euo pipefail
EMPTY_TREE="4b825dc642cb6eb9a060e54bf8d69288fbee4904"
ref="${1:-${GITHUB_REF:-}}"
head=$(git rev-parse HEAD)
if ! git rev-parse -q --verify 'origin/main^{commit}' >/dev/null; then
  if git rev-parse -q --verify 'HEAD~1^{commit}' >/dev/null; then
    git rev-parse HEAD~1
  else
    echo "$EMPTY_TREE"
  fi
  exit 0
fi
base=$(git merge-base origin/main HEAD)
if [ "$ref" = refs/heads/main ] || [ "$base" = "$head" ]; then
  if git rev-parse -q --verify 'HEAD~1^{commit}' >/dev/null; then
    base=$(git rev-parse HEAD~1)
  else
    base="$EMPTY_TREE"
  fi
fi
echo "$base"
