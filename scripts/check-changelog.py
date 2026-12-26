#!/usr/bin/env python3
# 用法: check-changelog.py <base_sha> [file]
# 来源：mugsun 机械检查清单 3.3，只查本次 diff 新增行（行宽 ≤80、子项两格缩进）
import subprocess, sys

EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
base = sys.argv[1]
f = sys.argv[2] if len(sys.argv) > 2 else "CHANGELOG.md"
if set(base) == {"0"}:  # 新分支首推
    r = subprocess.run(["git", "rev-parse", "-q", "--verify", "HEAD~1^{commit}"], capture_output=True, text=True)
    base = r.stdout.strip() if r.returncode == 0 else EMPTY_TREE
diff = subprocess.run(
    ["git", "diff", "-U0", base, "HEAD", "--", f],
    capture_output=True, text=True, check=True).stdout
bad, ln = [], 0
for line in diff.splitlines():
    if line.startswith("@@"):
        ln = int(line.split("+")[1].split(",")[0].split(" ")[0])
        continue
    if line.startswith("+") and not line.startswith("+++"):
        text = line[1:]
        s = text.lstrip()
        if len(text) > 80:
            bad.append(f"{f}:{ln} 超 80 字({len(text)})")
        # 条目体：顶层 "- " 是说明句，子项须缩进
        indent = len(text) - len(s)
        if s.startswith("- ") and indent and indent % 2:
            bad.append(f"{f}:{ln} 子项缩进应为两格（实际 {indent} 格）")
        ln += 1
if bad:
    print("\n".join(bad)); sys.exit(1)
