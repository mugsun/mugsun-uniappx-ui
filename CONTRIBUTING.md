# 贡献指南

欢迎参与 `mugsun-uniappx-ui` 的开发与文档改进。账号级通用规范见 [mugsun 贡献指南](https://github.com/mugsun/.github/blob/main/CONTRIBUTING.md)（[English](https://github.com/mugsun/.github/blob/main/CONTRIBUTING_EN.md)）。

安全漏洞请按 [SECURITY.md](./SECURITY.md) 通过私密渠道报告，不要公开创建 Issue。

## 快速开始

1. 准备 [HBuilderX](https://www.dcloud.io/hbuilderx.html) ≥ 5.38（推荐 5.39+）以及 Node.js ≥ 18（用于运行本地质量检查脚本）。
2. Fork 并克隆仓库，在根目录安装检查工具依赖（组件库本身不依赖 npm）：

```bash
npm install
```

3. 在 HBuilderX 中通过「文件 → 打开目录」打开仓库根目录，即可将演示工程运行到浏览器、微信开发者工具、Android、iOS 或 HarmonyOS。
4. 从最新 `main` 拉取工作分支，建议一个分支只聚焦一件事。

## 代码与样式约定

- **技术栈**：组件使用 uni-app x 蒸汽模式、标准 TypeScript（`<script setup lang="ts">`）与样式隔离 2.0，不使用 Options API，文档与源码中不出现外部 UI 组件库名称。
- **组件优先**：发现演示页或业务场景中的样式/交互缺陷时，优先修正组件默认实现与属性设计，不在页面层打补丁。
- **主题变量**：组件只通过 `var(--ms-*, #{$ms-*})` 消费设计变量，不引入 `common/theme.ts`，也不写变量嵌套引用（`--a: var(--b)`）。
- **大改动先讨论**：新增组件、调整公开 API 或变更许可证前，建议先开 Issue 同步方案。
- **敏感文件隔离**：真实商户证书、密钥和本地支付配置（如 `uni-pay` `config.js`）严禁提交入库。

## 本地验证

提交代码前，请在仓库根目录执行：

```bash
npm run verify -- --ci
```

脚本会依次运行静态规范检查、主题与截断检查、生命周期检查、演示页检查、状态机契约测试以及更新日志格式检查（如本机配置了外部对标目录，维护者可直接运行 `npm run verify`）。

涉及组件渲染或交互的改动，请在 HBuilderX 中实测受影响的演示页，并在 PR 描述中说明已验证的平台（Web / 微信小程序 / Android / iOS / HarmonyOS）。

## 提交信息与 Pull Request

- 默认分支：`main`。
- 提交信息采用 Conventional Commits，主题使用中文、句末不加句号、不使用 emoji，详见 [`.github/COMMIT_CONVENTION.md`](./.github/COMMIT_CONVENTION.md)。可执行 `git config commit.template .gitmessage` 启用本仓模板。
- 更新 [CHANGELOG.md](./CHANGELOG.md) 时，每行须不超过 80 字符、子项采用 2 空格缩进（由 `scripts/check-changelog.py` 自动校验）。
- 发起 PR 时请按模板勾选验证项；若包含破坏性变更，需附迁移说明。

## 维护者与 CI 约定

以下约定主要面向仓库维护者与调整 `.github/workflows/` 的贡献者：

- **CI 触发与并发**：`ci.yml` 与 `scheduled-scan.yml` 在任意分支 push 时运行（支持 `workflow_dispatch` 手动触发）。非 `main` 分支的新推送会取消同分支旧运行；`main` 分支按提交逐次完整运行安全与质量检查。`scheduled-scan` 每日 03:17（UTC+8）执行，仅定时运行失败时自动创建 Issue。
- **Workflow 写法约束**：顶层权限仅允许 `contents: read`，各 job 按需逐项声明，禁用 `read-all`、`write-all`、`{}`、YAML 锚点/别名与合并键 `<<`，job 须采用块语法；镜像（`docker://`、`container`、`services`）须固定 `@sha256:<64 位摘要>`（可保留可读 tag），禁止在镜像字段中使用 `${{ }}`。本地复现校验：

```bash
python3 -m venv .venv-ci
.venv-ci/bin/pip install --require-hashes --only-binary=:all: -r scripts/requirements-ci.txt
.venv-ci/bin/python scripts/check-workflows.py
.venv-ci/bin/python scripts/test-check-workflows.py
```

- **CHANGELOG 校验基线**：CI 默认以 `git merge-base origin/main HEAD` 为基线，在 `main` 上回退 `HEAD~1`（首次孤儿提交自动回退空树）。
- **本地提交身份**：维护者提交可使用 `git -c user.name=mugsun -c user.email=bydongxin@gmail.com commit`（或在 worktree 中单独配置），不修改全局 git 配置，也不改写已推送的历史。
