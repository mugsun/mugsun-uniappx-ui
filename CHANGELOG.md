# 更新日志

本文件记录 [mugsun-uniappx-ui](https://github.com/mugsun/mugsun-uniappx-ui)
的重要变更，格式参考
[Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [1.0.0] - 2026-12-26

### 新增

- **首个正式开源版本（MIT 许可）**
  - 发布 `ms-ui` 核心库、`ms-kits` 业务合规套件及 8 个按需扩展包（`ms-blur`
    / `ms-camera` / `ms-chart` / `ms-editor` / `ms-graph` / `ms-markdown` /
    `ms-svg` / `ms-webview`），全库共 151 个组件与 9 个生产级场景演示页
  - 全量基于 HBuilderX ≥ 5.38（推荐 5.39+）uni-app x 蒸汽模式、标准 TS
    （`<script setup lang="ts">`）与样式隔离 2.0，五端（Web / 微信小程序 /
    Android / iOS / HarmonyOS 6.0+）实测通过
- **视觉体系、主题与原生体验**
  - 内置亮/暗双模式、4 套品牌气质（`default` / `obsidian` / `wechat` /
    `indigo`）、适老化大字（`.ms-scale-lg`）与纯 JS 减动效运行时
  - 支持 WCAG AA 对比度计算、暗黑光学抬升浮层表面（`--ms-color-bg-elevated`）
    与深色遮罩恒定前景色（`--ms-color-on-overlay`）
  - 支持 iOS 26 原生 `<glass-effect-view>` 液态玻璃、输入组件品牌色光标
    （`caret-color`）、滚轮 `indicator-class`、Android 原生刷新色与纯 CSS
    `@keyframes` 微动效
  - 内置 16 场景统一双色分层 SVG 1.1 矢量插画，五端一致渲染并支持暗黑与
    品牌色自适应
- **架构、合规与性能**
  - `<ms-page>` 轻量化解耦架构：按需 `<ms-feedback-host>`、持久 `#overlay`
    弹层槽、`autoTheme` 与 `beforeBack` 导航拦截
  - 隐私合规一等公民：`setupMsUI({ consentGranted: false })` 与
    `grantMsConsent()` 阻断同意前设备/主题采集；核心 `ms-ui` 零敏感权限依赖
  - 智能低端机感知与动态 FPS 自适应降级引擎（`common/perf-tier.ts` 与
    `styles/perf.scss`），高端保留材质质感、低端自动剥离重特效防掉帧
  - 高频核心路径优化：`ms-table` 排序、`ms-markdown` 5 万字解析与
    `<rich-text>` `fastMode`、`ms-virtual-list`、`ms-waterfall` 与
    `ms-tree-flat` 画布批渲染
  - 支持双语（`zh-CN` / `en-US`）与第三方自定义语言包扩展
    （`registerMsMessages`）
- **工程门禁与 AI-Native 分发资产**
  - 全自动质量门禁（`npm run verify`）：48 项 AST 静态检查、62 组负样本自测、
    主题/截断/生命周期/演示/状态机属性测试与 GitHub Actions CI 联动
  - 单一事实源生成全套 AI 检索与 IDE 资产（`llms.txt`、`llms-index.json`、
    `llms-full.txt`、`registry.json`、`types/components.d.ts`、
    `web-types.json`）及下游一键体检脚本 `ms-ui-doctor.mjs`
