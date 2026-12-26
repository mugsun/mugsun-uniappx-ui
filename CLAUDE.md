# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**唯一权威规范入口**：请先阅读 [AGENTS.md](./AGENTS.md)、[DESIGN-BLUEPRINTS.md](./DESIGN-BLUEPRINTS.md) 与 `.cursor/rules/*.mdc`；任何细节冲突时均以它们为准。

## 快速基线

- **定位**：`mugsun-uniappx-ui`（`ms-` 前缀），基于 **HBuilderX ≥ 5.38（推荐 5.39+）** 的 uni-app x **蒸汽模式（Vapor）** + **标准 TypeScript（`<script setup lang="ts">`）** + **样式隔离 2.0** 跨端 UI 组件库，全库 **151 组件 / 154 页面**（`uni_modules/ms-ui` 核心库 + `ms-kits` 业务合规套件 + 8 个按需扩展包）。
- **支持平台**：Web、微信小程序、Android（蒸汽）、iOS（蒸汽）、HarmonyOS 6.0+（蒸汽）；未实测平台必须如实标注「未验证」。
- **质量门禁**：每次修改后务必在仓库根目录执行 `npm run verify`（含 48 项 AST 静态检查、62 组负样本自测、主题/截断/生命周期/演示/状态机属性测试等全套门禁）；Web 运行态行为契约跑 `npm run test:contracts`。
- **关键红线摘要**：
  - 仅 `<script setup lang="ts">` 与 `.ts`，禁 `UTSJSONObject`，用 `==`/`!=` 替代 `===`/`!==`；
  - 仅单类 `.class` / `.a, .b`（BEM），禁关系选择器、`:root`、Options API、mixin、样式透传 props；
  - 颜色纯消费 `var(--ms-*, #{$ms-*})`（禁变量引变量），`@media` 仅允许 `prefers-color-scheme`，`@keyframes` 须全小写 kebab-case，禁对动态/事件/动画节点使用 `flatten`；
  - 坚持 `component-first`（先修组件默认值，不打页面补丁）；提交使用 Conventional Commits（中文主题，无 emoji）。
