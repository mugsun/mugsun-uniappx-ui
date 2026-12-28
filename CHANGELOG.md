# 更新日志

本文件记录 [mugsun-uniappx-ui](https://github.com/mugsun/mugsun-uniappx-ui)
的重要变更，格式参考
[Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [Unreleased]

### 变更

- 全库视觉精致化与跨端光学比例升级（设计令牌、发丝线、基础/表单/导航/弹层/展示组件与场景演示页）：
  - **全局令牌与色彩阶梯**：重构亮/暗四阶文本灰阶严格单调递增/递减（亮 `#1d2129` → `#646566` → `#969799` → `#b8bcc4`，彻底消除三阶灰阶倒挂），并在 `theme-check.mjs` 增加机器单调性护栏；新增 `--ms-color-control-border`（未选中单选/复选描边）、`--ms-color-success-text` / `--ms-color-warning-text` 语义文字令牌与 `$ms-radius-xs: 4px`；校准全局圆角阶梯（`xs: 4 / sm: 6 / md: 10 / lg: 12 / sheet: 18`、`$ms-btn-radius: 8px`），柔和边框（`#ebedf0`）与浅底填充（`#f2f3f5`），提亮语义成功/警告色（`#07c160` / `#ed6a0c`）
  - **全局 `0.5px` 光学发丝线**：`ms-divider` 默认 `hairline` 改为 `true` 并统一采用 `scaleY(0.5)` / `scaleX(0.5)` 光学细线；同步推广至 `ms-cell`、`ms-picker`、`ms-popup`、`ms-modal`、`ms-action-sheet`、`ms-navbar`、`ms-tabbar`、`ms-tabs`、`ms-dropdown`、`ms-swipe-cell`、`ms-card`、`ms-collapse` 与 `ms-descriptions`
  - **基础与表单组件默认值及细节优化**：
    - `ms-button` 默认 `shape` 调整为 `'rectangle'`（`8px` 圆角矩形，保留 `shape="round"` 胶囊），默认 `md` 高 `40px` / 字号 `14px` / 字重 `500`，修复加载文案字号字重缩小不一致问题，柔和默认实心按钮描边并统一非实心语义色使用 `-text` 令牌
    - `ms-cell` 收紧行高至 `48px`、标题统一 `14px`（大字模式随 `--ms-font-md` 放大）、裸图标 `20px`、右箭头 `size="md"`（同步调整 `ms-form-item` 右箭头与 AST Rule 30）
    - `ms-tag` 收紧三档尺寸（`18 / 22 / 26px`，`11 / 12 / 14px`，`$ms-radius-xs: 4px`，`font-weight: 400`）
    - `ms-input` / `ms-textarea` 独立使用字号与占位样式统一为 `14px`，移除 `filled` 变体常态多余描边；`ms-search` 收紧至 `44px / 36px / 14px` 并修复居中占位灰阶偏深问题
    - `ms-radio` / `ms-checkbox` 收紧至 `18px` 并采用 `--ms-color-control-border`；`ms-stepper` 收紧按钮与输入宽度（`md: 28px / 40px / 14px`）；`ms-switch` 校准三档轨道比例（`40×24 / 46×28 / 52×32px`）；`ms-picker` 头部收紧至 `46px` 并修复禁用滚轮项灰阶倒挂
  - **导航、弹层与展示组件优化及修复**：
    - 修复 Web 端 `ms-popup` 与 `ms-overlay`（`fullScreen` 默认 `true`）遮罩避让 `44px` 顶部导航栏导致的未压暗白带问题
    - `ms-modal` 新增并默认采用 `buttonLayout="flush"` 通栏 `0.5px` 发丝线操作栏（保留 `inset` / `vertical` 布局）
    - `ms-action-sheet` 收紧行高至 `48px`、升级内缩发丝线并修复取消区隔断不可见问题；`ms-navbar` 收紧至 `44px`；`ms-tabbar` 收紧至 `50px` / `20px` 图标并修复中间凸起按钮遮挡文字与徽标贴边问题；`ms-tabs` 收紧 `tag`/`card` 形态至 `36px` 并校准底条贴边；`ms-segmented` 改为 `10px` 圆角矩形并区分未选中次要文字色
    - `ms-notice-bar` 收紧至 `38px` 无边框并修复跑马灯首字裁切；`ms-alert` 统一成功图标为 `checkmark-circle`；`ms-card` 移除亮色投影态冗余外边框并新增 `headerBorder` 细线属性；`ms-collapse` 头部收紧至 `46px` 并消除 Web 悬停灰条残留；`ms-descriptions` 修复复制图标对齐偏差；`ms-timeline` 修复竖线断点与绿点蓝字冲突；`ms-result` 简化为单层柔和圆底图标
    - 优化 `styles/demo-common.scss`、`pages/demo/basic/{cell,button,empty}.uvue`、`pages/demo/form/{input,form}.uvue` 及 `pages/scene/{settings,feed-list,form-login}.uvue` 视觉层次与暗色适配
  - **全量 151 组件与主页/场景全覆盖精修**：
    - **表单选择器与输入拓展**：`ms-picker-city` / `ms-picker-date` / `ms-picker-selected` / `ms-between-time` / `ms-cascader` / `ms-calendar` / `ms-keyboard` 统一 `46px` 顶栏、`0.5px` 发丝线与 `--ms-color-placeholder` 禁用/占位灰阶；`ms-color-picker` / `ms-input-tag` / `ms-mention` / `ms-verify-code` / `ms-code-input` / `ms-otp-input` / `ms-weekbar` / `ms-upload` / `ms-slider` / `ms-rate` / `ms-slide-verify` / `ms-sign-board` 统一 `14px` 输入与占位标尺、`--ms-color-control-border` 常态描边及语义 `-text` 提示色
    - **基础与导航拓展**：`ms-badge` / `ms-empty` / `ms-sheet` / `ms-link` / `ms-copy` / `ms-image` / `ms-text` 统一圆角、暗色投影描边与语义 `-text` 对比度；`ms-action-bar`（`52px`）/ `ms-footer-bar`（`54px`）/ `ms-grid` / `ms-grid-item` / `ms-sidebar`（`46px`）/ `ms-indexbar` / `ms-pagination` / `ms-more` / `ms-footer` / `ms-backtop`（`44px`）/ `ms-page` 升级 `0.5px` 光学发丝线与轻盈比例；`ms-title` 新增向后兼容 `tone="tertiary"`
    - **反馈拓展与 `ms-kits` 业务套件**：`ms-drawer` / `ms-popover` / `ms-floating-panel` / `ms-snackbar` / `ms-modal-page` / `ms-fab` / `ms-pull-refresh` 统一 `0.5px` 发丝线、`28px` 圆形关闭热区与语义 `-text` 文字色，修复 Web 端 `ms-guide` 全屏遮罩顶栏留白；`ms-pay-sheet` / `ms-share-sheet` / `ms-privacy-modal` / `ms-auth-bar` / `ms-china-input` / `ms-permission-banner` 统一发丝线、`$ms-btn-radius`、`--ms-color-control-border` 与暗色隔断，`ms-permission-banner` 新增向后兼容 `tone` 属性（`default` / `primary` / `warning` / `danger`）
    - **数据展示拓展**：`ms-table` / `ms-tree` / `ms-tree-flat` / `ms-tree-select` / `ms-list-page` / `ms-virtual-list` / `ms-waterfall` / `ms-image-viewer` / `ms-cropper` / `ms-image-resizer` / `ms-image-group` / `ms-swiper` / `ms-swiper-fx` / `ms-qrcode` / `ms-barcode` / `ms-avatar` / `ms-avatar-group` / `ms-progress` / `ms-countdown` / `ms-money` / `ms-rolling-number` / `ms-skeleton` / `ms-paragraph` / `ms-read-more` / `ms-html` / `ms-text-cloud` / `ms-watermark` / `ms-scroll-x` 全量统一 `0.5px` 发丝线、`$ms-radius-md` 圆角、`--ms-color-bg-muted` 轨道/骨架填充与高对比语义 `-text` 文本色
    - **AI 对话、媒体与独立扩展包**：`ms-chat` / `ms-chat-composer` / `ms-ai-toolbar` / `ms-attachment-bar` / `ms-prompts` / `ms-citation` / `ms-thinking` / `ms-voice-input` / `ms-audio` / `ms-barrage` / `ms-devtool` / `ms-view-tofull` 以及扩展包 `ms-markdown` / `ms-editor` / `ms-chart` / `ms-graph` / `ms-camera` / `ms-webview` 统一 `14px` 文本标尺、`0.5px` 发丝线与画布主题色板，修复 Web 端 `ms-view-tofull` 与 `ms-devtool` 顶栏覆盖层次，并为 `ms-webview` 补充 `2px` 顶部加载进度条
    - **首页、场景页与演示页精修**：全面优化 `pages/index/index.uvue`（去除黑曜石暗色下蓝色阴影冲突、升级发丝线与层级比例）、6 个场景页（`form-create` / `app-shell` / `content-waterfall` / `drawer-panel` / `nav-search-header` / `perf-lab`）及 9 个组件演示页的发丝线、标签筛选与语义对比度
- 优化 `ms-form` / `ms-form-item` / `ms-input` / `ms-textarea` 排版精致度与校验态视觉交互：
  - 表单项与表单内输入/多行输入统一采用 `14px/24px` 精致字号阶梯（适老化 `.ms-scale-lg` 自动放大至 `17px`），收紧行内基准为 `10px + 24px + 10px = 44px` 对称节奏、报错态右列同轴 `4px` 紧凑衔接（`66px`）并升级 `0.5px` 物理细分隔线
  - 新增 `--ms-color-placeholder` 语义占位色令牌（亮 `#b8bcc4` / 暗 `#636366`）同步 `msPlaceholderStyle()` 与点选行占位态，显著拉清标签与占位文案的层级对比
  - 新增 `errorIcon`（默认 `false` 保持纯 `12px` 危险文案克制清爽，按需开启 `xs` 警示图标）与 `errorAlign`（`auto/left/right`，默认跟随 `contentAlign`）属性及上下文继承，报错时同位替代 `help` 提示并升级显隐微位移淡入淡出动效
  - 新增 `--ms-color-danger-text` 主题变量提升暗色小字与图标危险色对比度；`ms-input` / `ms-textarea` 报错态自动切换危险色光标，并补齐多行输入占位暗色同步与 `ms-radio` 表单横排 `24px` 等高对齐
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
