---
name: ms-systematic-debugging
description: 四阶段系统化根因排障技能（借鉴 superpowers 系统调试铁律）：发现任何渲染缺陷、真机卡顿、白帧、切页异常或跨端差异时，先定位唯一根因再动手修改，严禁盲猜试错或打页面补丁掩盖。
---

# 四阶段系统化根因排障（Systematic Debugging）

## 最高铁律（Iron Law）

```
在完成根因定位之前，严禁提出修改方案或改动组件/页面源码。
```

随机试改（“先加个 setTimeout 试试”“先给页面补个 margin 盖住”）只会制造隐蔽回归与跨端割裂。

## 四阶段排障纪律

### Phase 1 · 证据还原（Root Cause Investigation）
1. **读全错误与真机证据**：收集完整堆栈、`hilog` / `logcat` / 控制台日志、以及 `video-motion-gate.mjs` 产出的具体问题帧号（如 `F21` 白帧、`F08` 裁切）。
2. **核查官方文档事实基线**：涉及 uni-app x 蒸汽模式 API / CSS 行为，先查阅本机 HBuilderX 5.39 官方文档 `/Applications/HBuilderX.app/Contents/HBuilderX/plugins/hbuilderx-ai-chat/uni-agent/knowledges/uni-app-x/docs/`，禁止凭 Web 经验猜测。
3. **区分组件问题 vs 页面问题（`component-first`）**：若缺陷源于组件默认值、布局约束、事件穿透或平台兼容，必须锁定组件源码而非演示页。

### Phase 2 · 对比与模式分析（Pattern Analysis）
1. **对照正常端与同类组件**：对比同一组件在 HarmonyOS / Android / iOS / 微信小程序 / Web 的表现差异，并检索全库是否存在同源隐患（例如相同的 `transition` 透明底色、`v-for` 动态 key、`min-height + padding`、`flatten` 误用）。
2. **明确最小触发条件**：确认精确复现路径（操作序列、主题模式、字号档位、屏幕宽度）。

### Phase 3 · 单一假设验证（Hypothesis & Minimal Fix）
1. 写清一句话假设：「因为 `<具体代码与机理>` 导致 `<观测现象>`，修改 `<具体位置>` 后预期 `<具体帧级/DOM 变化>`」。
2. 只落地**最小、干净、符合 `AGENTS.md` 蒸汽红线**的根因修复，同步排查并修复同源兄弟组件；若是可泛化的共性防呆，补一条 AST 规则进 `scripts/systemic-audit.mjs` + 负样本夹具进 `scripts/test-systemic-audit.mjs`。

### Phase 4 · 回归验证与闭环（Fresh Verification）
1. 跑全量 `npm run verify`（确保 0 编译错、0 AST 违例、0 外部词命中）。
2. 在原故障平台按**完全相同操作序列**重录修复后视频，经 `video-motion-gate.mjs` 抽帧并用 `read_file` 对照前后帧图确认根治。
3. 若连续 2 次修复未命中根因，立刻停手重新审视架构前提与官方文档，绝不堆叠补丁。
