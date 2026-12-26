---
name: ms-ledger-driven-qa
description: 全页面台账驱动验收与双阶段独立审查技能（借鉴 superpowers 子代理驱动与双阶段评审纪律）：从 pages.json 自动生成 100% 页面×四端勾选台账，小批新鲜子代理逐页实录打卡，经「证据合规审查 + 视觉/代码质量审查」双阶段放行，机械杜绝漏页漏端与长上下文疲劳偷懒。
---

# 全页面台账驱动验收（Ledger-Driven Multi-Platform QA）

## 为什么必须用台账 + 新鲜子代理

单一大上下文连续测试上百个页面时，必然出现注意力衰减、末尾凑合、跳过难测平台（Android / iOS / 微信小程序）或切页失败后浑然不觉等问题。本技能用三道机制彻底封死这些漏洞：

1. **单一真相台账（Single Source of Truth）**：永远从 `pages.json` 自动生成全量台账，**不手工挑子集、不靠脑子记测过哪几页**。
2. **一页一打卡（One-Page-One-Checkmark）**：每测完 1 页、通过硬件/模拟器真交互录屏 + `video-motion-gate.mjs` 抽帧 + 独立审查，立刻用 `qa-ledger.mjs mark` 勾选 `[x]` 并刷新 `LEDGER.md`。
3. **新鲜子代理 + 双阶段审查（Fresh Subagent + Two-Stage Review）**：每小批（5–8 页、单平台独占内存）派发干净上下文执行，避免长上下文疲劳；提交前必须先后通过两道独立审查。

## 标准执行流程

### 1. 初始化全量台账（强制对齐 `pages.json`）

```bash
node scripts/qa-ledger.mjs init \
  --out ../.verify/<run-id> \
  --pages-json pages.json \
  --platforms harmony,android,ios,mp-weixin
```

生成两个文件：
- `LEDGER.json`：机器可校验台账，按 `pages.json` 动态展开全部可导航页 × 4 端（及内置 `dialog-host` 页），默认置为 `PENDING`。
- `LEDGER.md`：人类随时可打开核对的进度看板与逐页 `[x]` / `[ ]` / `[!]` 勾选表。

### 2. 查询下一批未测页面（绝不跳页）

```bash
node scripts/qa-ledger.mjs next \
  --ledger ../.verify/<run-id>/LEDGER.json \
  --platform ios --limit 6
```

遵守 **16GB 单重平台独占原则**：同一时刻只运行 1 个重型平台（HarmonyOS 模拟器 / Android 真机 / iOS 模拟器 / 微信开发者工具），切换前关闭上一个重型进程。

### 3. 逐页真交互录屏与帧门禁

对队列中每一页：
1. 导航至目标路由并**先用 DevTools / 自动化接口读取当前活跃路由**，确认等于预期路由（防止键盘/弹层吞掉跳转停在旧页）。
2. 启动真实屏幕录制并执行**真实用户交互**（点击、切换、输入、滑动、展开/关闭、必要时切暗黑/按返回键）。
3. 跑 `scripts/video-motion-gate.mjs`（带 `--platform`、`--expected-route`、`--actual-route`、`--actions-count`），生成带 `F01 0.00s` 水印的序列帧联系图与绑定 SHA-256 的 `*-motion-report.json`。
4. 用 `read_file` **逐张肉眼审阅联系图每一帧**，记录精确到帧号/时间点的观察结论（如 `F01 0.00s 初始态正常；F11 1.00s 点击展开平滑无抖动无白帧`）。
5. 发现任何视觉/交互/性能缺陷 → 立即切换至 `ms-systematic-debugging` 技能按 `component-first` 根治，修复后重新录屏复审。

### 4. 双阶段独立审查（Two-Stage Independent Review）

每小批（5–8 页）完成后，派发独立上下文审查子代理依次完成两阶段审查，**严禁合并跳步**：

- **Stage 1 · 证据与台账合规审查（Spec & Evidence Compliance）**：
  - 核对本批每一个路由是否真实存在独立 `.mp4`、带水印联系图与 `motion-report.json`；
  - 核对 `routeMatched === true`、`hadRealInteraction === true`、`runtimeErrors === 0`、无跨路由重复哈希；
  - 核对是否漏测本批任何页面的核心交互态。
- **Stage 2 · 视觉工艺与源码质量审查（Visual & Code Quality）**：
  - 独立调用 `read_file` 肉眼审阅本批全部联系图，对照 `DESIGN-BLUEPRINTS.md` 与十大不爽点清单排查光学偏心、省略号截断、暗黑失明、闪动/白帧、双重留白；
  - 若本批修改了源码，核对 `AGENTS.md` 蒸汽红线、`component-first` 与 `npm run verify` 全绿；
  - 仅当两阶段均无阻塞问题，签发 `VERDICT: APPROVE`。

### 5. 校验打卡并刷新 `LEDGER.md`

拿到 `VERDICT: APPROVE` 后执行：

```bash
node scripts/qa-ledger.mjs mark \
  --ledger ../.verify/<run-id>/LEDGER.json \
  --route pages/demo/basic/badge \
  --platform ios \
  --video /path/to/ios-badge.mp4 \
  --filmstrip /path/to/ios-badge-filmstrip.png \
  --report /path/to/ios-badge-motion-report.json \
  --actions 2 --runtime-errors 0 \
  --notes "F01 0.00s 初始态对齐；F08 0.70s 点击计数递增与圆点切换平滑无白帧" \
  --verdict APPROVE
```

### 6. 终局机器封口门禁

全部页面打卡完成后，必须执行且看到 `FOUR_PLATFORM_VIDEO_QA_PASS`（exit 0）：

```bash
node scripts/verify-four-platform-video-qa.mjs \
  --ledger ../.verify/<run-id>/LEDGER.json \
  --pages-json pages.json \
  --platforms harmony,android,ios,mp-weixin
```

只要有任意 1 页不在台账、任意 1 端处于 `PENDING`/`FAIL`、任意 1 个视频为静止画面或路由不匹配，门禁即刻 `exit 1` 拦截放行。
