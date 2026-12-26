# 本仓 `.agents/skills/` × 硬约束优先序

本目录存放本项目的交付与 QA 工程纪律技能：
- `ms-verification-before-completion`：无本轮新鲜证据禁宣称完成/通过；
- `ms-ledger-driven-qa`：由 `pages.json` 自动展开全量台账 + 逐页 `[x]` 打卡 + 独立双阶段审查；
- `ms-systematic-debugging`：四阶段根因排障铁律（未定根因不动手改代码）。

发生冲突时，**本仓硬约束优先**，不得被任何流程或外部启发覆盖：

1. `DESIGN-BLUEPRINTS.md` — 视觉与嵌套蓝图真源
2. `uni_modules/ms-ui/styles/tokens.scss` — 设计令牌真源
3. `.cursor/rules/ms-redline.mdc` & `AGENTS.md` — HBuilderX 5.39 蒸汽模式硬红线（禁关系选择器、非授权 `@media`、大写 `@keyframes`、动态 `flatten`、变量引变量等；`@media` 仅允许 `prefers-color-scheme`）
4. `npm run verify`（`scripts/verify-all.mjs`）& `verify-four-platform-video-qa` — 交付门禁
