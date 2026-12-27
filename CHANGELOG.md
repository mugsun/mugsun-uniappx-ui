# 更新日志

本文件记录 [mugsun-uniappx-ui](https://github.com/mugsun/mugsun-uniappx-ui)
的重要变更，格式参考
[Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [Unreleased]

### 变更

- 补齐五端全套品牌图标与鸿蒙分层启动图标（`unpackage/res/icons/`、
  `harmony-configs/`、`static/logo.png`、`static/favicon.png` 与
  `docs/assets/brand/`），并在 `manifest.json` 与 `.gitignore` 登记保留

## [1.0.4] - 2026-12-27

### 修复与体验优化

- **零依赖图表与国际化修复**
  - 修复 `ms-chart` 内置 2D Canvas 引擎非堆叠对比柱状图漏绘、堆叠柱状图
    重复绘制、折线/面积图对比序列缺失及通用 `:option` 降级空白问题
  - 补齐 `chartTotal` 与 `a11yBarrage` 国际化键，消除 `en-US` 中文残留
- **IDE 补全、诊断工具与插件市场治理**
  - `components.d.ts` 新增事件与插槽类型并在 `ms-ui/index.ts` 自动挂接；
    `web-types.json` 补齐 kebab-case 模板属性与扩展包来源提示
  - 升级 `ms-ui-doctor.mjs` 体检规则（样式隔离 2.0、`disableScroll`、
    小程序 `darkmode/theme.json` 与 CLI `src/` 目录扫描）并补齐 `SKILL.md`
  - 修复 DCloud 市场全部 10 个插件页面徽章被清洗破坏问题，补充 9 个扩展包
    蒸汽前置配置、中文搜索标签、`i18n` 平台标志与生态互链
  - 补齐 4 项永久回归门禁并把 `echarts` 移至开发依赖、更新文档站与示例工程

## [1.0.3] - 2026-12-27

### 修复与体验优化

- **全量 151 组件零依赖空白工程实测修复**
  - 修复 `ms-markdown` 文档快速上手示例的属性与事件名（`:value` / `@link`），
    并在组件内新增 `content`、`source` 与 `link-click` 零破坏兼容别名
  - 为 `ms-china-input` 补齐 `type` 兼容别名（映射 `mode`），避免按表单习惯
    传 `type="idcard"` 或 `type="plate"` 时静默回落手机号模式
  - 补齐 `ms-ui-doctor.mjs` 注册 `ms-feedback-dialog` 时的 `disableScroll`
    配置并同步 `MS_KITS_VERSION`
  - 新增 README 代码示例 AST 校验与版本号一致性永久回归门禁

## [1.0.2] - 2026-12-27

### 修复与体验优化

- **DCloud 插件市场空白工程导入实测修复**
  - 修复 `ms-chart` 在未安装 `echarts` 的空白工程编译 Web 时静态引入报错，
    改为五端默认零依赖 2D Canvas 直出，Web 端保留可选 `enableMsChartECharts()`
    接入 Apache ECharts 6
  - 修复 `ms-feedback-host` 因无 `z-index` 的 `position: fixed` 创建层叠
    上下文，导致命令式弹窗遮罩被 `ms-navbar` 反压的问题
  - 为 `ms-tag` 补齐 `variant="soft"` 兼容别名与未知变体安全回退，避免样式丢失
  - 校准全部 10 个插件 README 中的 DCloud 网页导入按钮文案并补齐回归测试

## [1.0.1] - 2026-12-26

### 优化与维护

- **文档与插件市场展示优化**
  - 重构中英文 `README` 与全部 10 个 `uni_modules` 插件市场说明页，适配窄栏排版
  - 新增五端界面实拍预览图并精简组件包元数据关键字
- **开源许可与基础样式微调**
  - 统一仓库与全部 10 个组件包 `LICENSE` 版权署名为 `mugsun`
  - 微调核心动效缓动曲线与矢量插画基线坐标参数，同步更新 IDE 与 AI 检索资产

## [1.0.0] - 2026-12-26

### 新增

- **首个开源正式版（MIT 许可）**
  - 发布核心库 `ms-ui`（137 个组件，无额外系统权限依赖）、业务合规套件
    `ms-kits`（6 个组件）与 8 个按需扩展包（`ms-blur` / `ms-camera` /
    `ms-chart` / `ms-editor` / `ms-graph` / `ms-markdown` / `ms-svg` /
    `ms-webview`），全库共 151 个组件及 9 个完整场景示例页
  - 基于 HBuilderX ≥ 5.38（推荐 5.39+）uni-app x 蒸汽模式、标准 TypeScript
    （`<script setup lang="ts">`）与样式隔离 2.0，完成 Web、微信小程序、
    Android、iOS 与 HarmonyOS 6.0+ 五端验证
- **主题、图标与原生视觉能力**
  - 内置亮/暗双模式、4 套品牌预设（`default` / `obsidian` / `wechat` /
    `indigo`）、大字模式（`.ms-scale-lg`）与纯 JS 减动效运行时
  - 采用 WCAG AA 对比度规范，提供暗黑浮层背景变量
    （`--ms-color-bg-elevated`）与深色遮罩前景色（`--ms-color-on-overlay`）
  - 内置 Remix Icon 4.6.0（Apache-2.0）精选字体子集（388 个图标名称）及
    16 场景双色分层 SVG 1.1 矢量插画，支持亮暗与品牌色自适应
  - 支持 iOS 26 原生 `<glass-effect-view>` 液态玻璃、输入光标色
    （`caret-color`）、滚轮 `indicator-class`、Android 刷新色与纯 CSS
    `@keyframes` 动效
- **页面框架、合规与性能**
  - `<ms-page>` 轻量化页面框架：按需挂载 `<ms-feedback-host>`、持久
    `#overlay` 弹层槽、`autoTheme` 与 `beforeBack` 返回拦截
  - 隐私延迟采集：`setupMsUI({ consentGranted: false })` 与
    `grantMsConsent()` 在用户授权前阻断设备与主题信息读取
  - 性能分级降级引擎（`common/perf-tier.ts` 与 `styles/perf.scss`）：
    按设备档位与帧率动态调整视觉特效，低端机自动剥离高开销效果
  - 长数据场景渲染优化：覆盖 `ms-table`、`ms-virtual-list`、`ms-waterfall`、
    `ms-tree-flat` 以及 `ms-markdown` 长文档 `<rich-text>` `fastMode`
  - 内置中英双语（`zh-CN` / `en-US`）并支持 `registerMsMessages` 注册自定义
    语言包
- **工程工具与 IDE / AI 资产**
  - 提供一键质量检查脚本 `npm run verify`（静态规范、主题、截断、生命周期、
    演示页、状态机契约与更新日志格式校验）及 GitHub Actions CI 工作流
  - 随库生成 `types/components.d.ts`、`web-types.json`、`llms.txt`、
    `llms-index.json`、`llms-full.txt`、`registry.json` 与下游工程体检脚本
    `ms-ui-doctor.mjs`
