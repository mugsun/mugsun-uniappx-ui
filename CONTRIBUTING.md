# 贡献指南

本仓库的贡献流程以账号默认指南为准（中文）：

**[贡献指南](https://github.com/mugsun/.github/blob/main/CONTRIBUTING.md)** · [English](https://github.com/mugsun/.github/blob/main/CONTRIBUTING_EN.md)

安全漏洞请按 [SECURITY.md](https://github.com/mugsun/.github/blob/main/SECURITY.md) 私密报告，不要公开开 Issue。

## 本仓要点

- 默认分支：`main`
- 提交信息：Conventional Commits，主题中文；详见 [`.github/COMMIT_CONVENTION.md`](./.github/COMMIT_CONVENTION.md)（若存在）
- 变更记录：见 [CHANGELOG.md](./CHANGELOG.md)
- 文档：[docs.mugsun.com](https://docs.mugsun.com/)
- uni-app x 蒸汽模式 UI 组件库（MIT 开源许可）
- 仓库 `.github/` 内置中文 Issue / PR 模板与自动化质量门禁 CI
- 密钥与商户配置：真实的商户证书和 uni-pay 配置（`config.js`）放在仓库外，不要提交
- workflow 权限：顶层只写 `contents: read`，job 需要的权限逐项列出；不允许写 `read-all`、`write-all` 或 `{}`，也不许用 YAML 锚点/别名，`scripts/check-workflows.py` 会在 CI 里检查
- CI 触发：`ci.yml` 与 `scheduled-scan.yml` 在 push 到任意分支时运行，
  也可手动 `workflow_dispatch`
- 定时扫描：`scheduled-scan` 每天 03:17（UTC+8）跑，仅定时运行失败才自动开 issue
- 取消规则：非 main 分支的新推送取消同分支旧的 push 运行；
  main 上的 push 不取消，每个 SHA 独占一组，gitleaks 与安全检查都要跑完；
  定时/手动运行不受影响
- CHANGELOG 检查基线：`git merge-base origin/main HEAD`，在 main 上回退 `HEAD~1`（首次孤儿提交自动回退空树）
- workflow 写法：不允许用合并键 `<<`；每个 job 必须用块写法，不许写成 `a: {…}` 一行
- 本地跑 workflow 检查：`python3 -m venv .venv-ci && .venv-ci/bin/pip install --require-hashes --only-binary=:all: -r scripts/requirements-ci.txt`，再用 `.venv-ci/bin/python scripts/check-workflows.py` 和 `scripts/test-check-workflows.py`
- 镜像（`docker://`、`container`、`services`）必须钉 `@sha256:<64 位摘要>`；可以同时写 tag（如 `node:22@sha256:…`）便于阅读，实际拉取以摘要为准；不许用 `${{ }}` 表达式
- 提交身份：新提交用 `mugsun <bydongxin@gmail.com>`，不强制 noreply 邮箱
- 做法：`git -c user.name=mugsun -c user.email=bydongxin@gmail.com commit`，
  或在自己的 worktree 里设 worktree 级 config；不改全局配置
- 已推送的历史不改写；作者不对不判阻塞
