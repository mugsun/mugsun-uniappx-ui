# 更新日志

本文件记录 [mugsun-uniappx-ui](https://github.com/mugsun/mugsun-uniappx-ui)
的重要变更，格式参考
[Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [1.1.7] - 2027-01-02

### 新增

- `ms-table` 新增触底加载完整交互：支持 `loadMore`、`loadMoreStatus`、
  `loadMoreThreshold`、多态底栏文案、`#load-more` 插槽与
  `load-more` / `retry` 事件，自动防重入并在 `error` 态支持点击重试
- `ms-table` 新增全档位自适应行高能力：默认保持紧凑单行，支持 `autoRowHeight`、
  列 `wrap` / `maxLines`、函数式 `:row-height="(row, idx) => number"`
  前缀和虚拟滚动、左右冻结列三栏批量同高测量与文本变短动态回缩
- `ms-loading` 新增 `xs` 尺寸，局部 `ms-config-provider` 补齐 `fontScale`
  上下文透传，并在 `pages/demo/display/table.uvue` 新增触底加载与自适应行高
  交互示例

### 修复

- 修复 Android 16 蒸汽模式嵌套 `<scroll-view>` 原生 `@scrolltolower`
  漏触发问题，改由滚动位置滞回锁与原生事件双路去重触发
- 修复 `ms-table` 触底加载中底部文案重复显示、切列/切字号/改文本时旧行高
  缓存残留、重复 `rowKey` 覆盖取小及隐藏态全零批测污染等问题
- 清除 `ms-table.uvue` 全部 10 项 Android 静态样式复位基线（`243 -> 233`），
  刷新 `ms-ui` 的 AI 索引、类型声明与组件技能文档至 `1.1.7`

## [1.1.6] - 2027-01-02

### 新增

- 以 `skills/ms-ui/` 为 Agent Skill v2 唯一维护入口，通过 `npm run sync:skill`
  同步核心包技能文件并纳入全量门禁
- 新增 `scripts/check-module-release-parity.mjs` 发布一致性门禁，校验 10 个
  组件包的版本、更新日志、核心导入与 `MS_KITS_VERSION`
- 新增 `IosUnmountNativeContext` 第 59 条 AST 规则及独立 `APP-HARMONY` 静态
  遍历与 `scripts/baselines/systemic-harmony.json` 基线门禁
- `ms-webview` 新增 `allowLocalStatic` 可选开关，支持安全加载本地
  `/static/*.html` 离线页面（内置路径穿越校验）
- `ms-chart` 新增 `bordered` 属性、`ms-countdown` 新增 `separatorTone`、
  `ms-between-time` 新增 `showTrigger`，`uni_modules/ms-ui/index.ts` 补齐
  `onMsDiagnosticsChanged` 导出
- 升级 `ms-ui-doctor.mjs` 检测 `app.defaultAppTheme`、`vapor-render-target`
  与未调用的 `:class="msThemeClass"`，修正 `compile-summary.sh` 鸿蒙成功标记

### 修复

- 修复 iOS 26.5 蒸汽模式 `ms-webview` 离页卸载时调用原生上下文触发 `SIGSEGV`
  闪退，保留 Android 防弹窗泄漏保护
- 修复 Android 16 滚动后调用 `showMsToast` 导致 `ms-page` 滚出内容覆盖顶栏，
  并修复 `ms-modal-page` / `ms-image-viewer` / `ms-view-tofull` 状态栏遮挡
- 修复 HarmonyOS 7.0（Mate 60）`ms-modal-page` 动态挂载首帧尺寸归零隐身，并
  补齐 `ms-tabbar` 鸿蒙磨砂、`common/svg-src.ts` 缓存降级与 `ms-watermark`
  双画布代数防护
- 修复 `ms-form` 在 `ms-page` 内校验未滚动到首个报错项、必填提示覆盖自定义
  文案，以及 `ms-between-time` 底部触发条露边与 `ms-china-input` 重复标签
- 修复 `ms-graph` 纵滑把节点拖出视口、捏合切单指误触、画布获取异常锁死与
  底部工具条间距偏紧
- 修复 `ms-sign-board` 快速连笔丢第二笔、`touchcancel` 状态残留与暗色浅底
  对比度，修复 `ms-popover` 翻转限高与 Android 滚动区显式高度
- 修复 `ms-rolling-number` / `ms-countdown` / `ms-devtool` 在 iOS 下的粗体
  字重，修正 `ms-devtool` 中文状态分类、单行时分秒、警告边框与英文单复数
- 修复 `ms-barrage` 页面显隐监听卸载泄漏、`ms-dropdown` 空列表残留占位条、
  `common/feedback.ts` 兜底加载态归属清理及 `ms-camera` / `ms-attachment-bar`
  防重入边界
- 标定明暗主题占位符与辅助字对比度，修复 `ms-progress`、`ms-pagination`、
  `ms-chat-composer`、`ms-attachment-bar` 细节，清零严格 `tsc` 19 处报错
- 同步全部 10 个 `uni_modules/ms-*` 包、更新日志、文档与 AI 资产至 `1.1.6`
## [1.1.5] - 2027-01-01

### 新增

- 新增统一运行时空值安全解析模块 `uni_modules/ms-ui/common/runtime-safe.ts`
  与默认关闭、零 PII、不自动发网的函数式诊断埋点模块
  `uni_modules/ms-ui/common/diagnostics.ts`（提供 `configureMsDiagnostics`、
  `setMsDiagnosticHandler`、`onMsDiagnostic`、`attachMsErrorHandler` 等 API）
- `ms-devtool` 新增中英文「诊断 / Diagnostics」标签页，支持按级别筛选、
  复制脱敏报告与撤回隐私同意时自动清空记录
- 沉淀永久化 Android 真机全量巡检脚本 `android-crawl.mjs`、离线爬虫工具
  契约测试 `crawl-tooling.mjs`，并在 `systemic-audit.mjs` 新增 6 条 AST
  规则及全量 `#ifdef` 导入/非 `setup` 脚本检查（升级至 58 项规则、15 项门禁）

### 修复

- 修复全库 57 处以上 `:prop="null"`、稀疏 `[null]` 数组、循环树及原生
  `<input>`/`<textarea>` 透传 `null` 导致的同步挂载报错与空白塌陷，涵盖
  `ms-image`、`ms-table`、`ms-tabs`、`ms-chart`、`ms-barrage`、`ms-search`、
  `ms-dropdown`、`ms-picker*`、`ms-upload`、`ms-tree*`、`ms-barcode` 等高频组件
- 修复 iOS 蒸汽模式 `ms-chart` 非 `setup` 脚本编译报错并拆出
  `ios-draw-queue.ts` 错峰队列与 `measureText` 缓存缓解多画布冷启 GL 争用
- 清零 Android 16 蒸汽真机 `ms-text` / `ms-html` / `ms-markdown` 嵌套文本
  `StyleTransferManager` 样式告警（11 → 0），修复 `ms-webview` 卸载泄漏与
  固定高度塌陷、三端 `ms-feedback-dialog` 孤立路由白框及 `ms-card`/`ms-mention`
  等插槽回退与持久节点样式复位隐患
- 修复 Web 端 `ms-sticky`/`ms-rolling-number`/`ms-animation` 观察器 `ownKeys`
  警告与 `ms-text`/`ms-link` 的 `tel:`/`mailto:` 导航阻塞；修复 `ms-form`
  嵌套点路径校验与过期异步结果、`ms-chat-composer` 双倍键盘/安全区留白、
  `ms-virtual-list` 鸿蒙作用域插槽与分页截断、`ms-pagination` 缩容卡死、
  全局 `zIndexCursor` 统一及 `manifest.json` 微信分包登记配置

## [1.1.4] - 2027-01-01

### 修复

- 修复 `ms-footer` 在 Android 蒸汽模式下的渲染隐患与空值崩溃：改用
  `useSlots()` 显式分流自定义插槽与默认内容，避免重型 `<slot>` 回退子树
  与拍平/透明度过渡冲突；补齐 `links`、`text`、`logoTitle` 等属性空值守卫，
  显式输出 `padding-bottom` 消除 `safeArea` 关闭后的内联样式残留，并将
  Web 专用 `syncA11y` 监听收敛至 `WEB` 分支
- 补齐 `ms-overlay` 响应式 `lockScroll` 引用计数、`useMsWindowResizeSync()`
  与 `ms-form-item` 异步失焦校验序号作废，避免并发遮罩或慢校验误写状态

### 工程与质量

- 新增 3 项 AST 永久防退化门禁并补齐负样本自测（`systemic-audit` 升至 51 项）：
  `DynamicStyleNullable`（禁 `:style` 产 `undefined`/`null`）、
  `TouchCancelPair`（`@touchstart`+`@touchend` 必配 `@touchcancel`）、
  `StatefulRegExpReuse`（禁 `/g`/`/y` 正则 `.test()` 漏置 `lastIndex = 0`）
- `android-audit-regressions.mjs` 补齐 Android 16 P0 崩溃及 `ms-footer` 契约
- 新增 AST 强类型组件暴露方法签名提取与负向契约测试
  （`tests/contracts/exposed-methods.ts`），升级 `ms-ui-doctor` 配置解析
- 同步刷新 AI 资产与 `ms-ui` 插件市场元数据至 `1.1.4`

## [1.1.3] - 2026-12-31

### 修复

- 修复 Android 16 真机 4 项 P0 崩溃（`ms-image-viewer`/`ms-devtool`/
  `ms-slider`/`ms-drag`）并复核全仓 433 处 `:style` 绑定
- 适配 Android 16 手势与原生质感：弹层/选择器/键盘 32px 留白、胶囊 Toast、
  12px 圆角滑动项、高对比暗色提示、354px 窄屏、密文脱敏与安全区去重认领
- 修复表单异步校验序号、正则 `lastIndex`、下拉草稿清理及 6 场景页与 7 子包
  边界问题（`ms-kits`/`ms-camera`/`ms-chart`/`ms-editor`/`ms-graph`/
  `ms-svg`/`ms-webview`）
- 增加 `revokeMsConsent()` 复位 UI 授权，撤回期间忽略系统主题通知并门控监听
- 再授权时刷新主题，固定模式切回自动时补读系统设置并联动 `ms-config-provider`
- 保留 `MsChatMessage`，新增 `MsChatMessageInput`，隔离数字、字符串与匿名键
- 表单公共规则 `MsFormRule<T>` 统一支持泛型与异步校验，兼容旧路径字段推断
- 补齐 `registry.json` 跨目录/内部模板依赖并标明 `ms-chat` 可选 `ms-markdown`
- `llms-index.json` 输出完整公开方法名并由 `AiAssetsSync` 双向校验源码一致

### 工程与质量

- 将 49 条 Android 16 回归契约 `android-audit-regressions` 接入 `verify-all`
- 新增 `tsconfig.contracts.json` 并将严格 TypeScript 公开 API 契约接入 `verify-all`
- 补充 `WeakMap`/泛型面向蒸汽字节码模式运行时说明并同步 10 子包与 AI 资产至 `1.1.3`
- 升级 CI 工作流 `actions/setup-node` 至 `v7.2.0`（SHA 钉死）

## [1.1.2] - 2026-12-30

### 变更

- 刷新全部 10 个组件包 DCloud 插件市场亮/暗实拍图与仓库展示横幅
- 统一 10 个子包说明文档与体检脚本链接至 `mugsun.com` 规范域名
- 同步 10 个组件包版本与全量 AI 资产至 `1.1.2`

## [1.1.1] - 2026-12-30

### 修复与体验优化

- **暗色对比度、主题零闪烁与令牌一致性**
  - 新增 `--ms-color-primary-text` 与提亮暗色 `--ms-color-danger-text`，
    修复深色及品牌预设下的前景色 WCAG AA 对比度
  - 校准 `ms-brand-on` 与 `ms-brand-primary-text` 阈值（同步
    `brand.ts` 与 `theme-vars.scss`），修复翠绿等饱和主色暗态白字与
    前景色对比度
  - 注入首帧暗色预设与移除 `background-color` / `color` 慢过渡，
    消除暗色冷启闪白及 `ms-segmented` / `ms-tabs` 切题白底闪屏
- **弹层、命令式反馈与五端交互可靠性**
  - `ms-feedback-dialog` 升级通栏 `0.5px` 发丝线与 Web 端 `z-index: 9999`，
    新增挂载存活检测与看门狗自动回收，修复轻提示卡死静默
  - 新增捕获阶段 `pushMsWebBackGuard` 与全局 LIFO `pushMsWebEsc`，
    拦截 Android Chrome 物理返回键关闭顶层弹窗而不弹出底层页面
  - `ms-popup` 与 `ms-feedback-dialog` 进场保持不透明、退场瞬时隐去，
    消除居中模态框透字；小程序端改走响应式类名彻底消除模态隐形陷阱
  - 修复 `ms-popup` 底部 `#footer` 高度裁切与 `ms-permission-banner`
    跨实例互斥协调
- **页面容器、表单输入与跨端渲染打磨**
  - `ms-page` 引入 `perf.scss`、优先消费 `handleMsBackPress()`、支持无
    `#footer` 软键盘避让，修复鸿蒙 `scrollToTop()` 合并失效并补充
    `refresherrestore` / `refresherabort` 事件透传
  - `useKeyboard` 补充 Web 端 `visualViewport` 实时差值监听（精确适配
    iOS Safari 并规避 Android Chrome 双重裁切）；Web 端输入框保底
    `16px` 避免 iOS Safari 聚焦缩放
  - 修复 `ms-cell` 英文单词硬断与右备注向左溢出、`ms-result` 操作区
    在小程序端塌缩、`ms-picker` 选区指示线、`ms-swipe-cell` 左缘手势
    冲突、`ms-search` IME Esc 误关、`ms-sign-board` 暗底墨色自适应、
    `ms-divider` 发丝线及装饰矢量图无障碍漏读问题
  - 升级开发依赖 `playwright` 至 `^1.66.1`，补充 10 项状态机与跨端
    回归契约守卫

## [1.1.0] - 2026-12-28

### 变更

- 全库视觉精致化与跨端光学比例升级（覆盖全部 151 个组件、首页与场景页）：
  - **全局令牌与色彩阶梯**
    - 重构亮/暗四阶灰阶保持亮度单调（亮 `#1d2129` → `#646566` →
      `#969799` → `#b8bcc4`），消除三阶灰阶倒挂
    - 在 `theme-check.mjs` 增加亮/暗灰阶亮度单调性机器护栏
    - 新增 `--ms-color-control-border`、`--ms-color-placeholder` 与
      `--ms-color-danger/success/warning-text` 高对比语义令牌
    - 校准圆角阶梯（`xs: 4 / sm: 6 / md: 10 / lg: 12 / sheet: 18`、
      `$ms-btn-radius: 8px`），柔和边框 `#ebedf0` 与浅底 `#f2f3f5`
    - 提亮语义成功与警告色（`#07c160` / `#ed6a0c`，暗色同步）
  - **全局 `0.5px` 光学发丝线**
    - `ms-divider` 默认 `hairline` 改为 `true`，统一使用 `scaleY(0.5)` /
      `scaleX(0.5)` 光学细线
    - 推广至 `ms-cell`、`ms-form-item`、`ms-picker`、`ms-popup`、
      `ms-modal`、`ms-action-sheet`、`ms-navbar`、`ms-tabbar`、`ms-tabs`、
      `ms-dropdown`、`ms-swipe-cell`、`ms-card`、`ms-collapse`、
      `ms-descriptions`、`ms-table`、`ms-tree*`、`ms-grid`、`ms-sidebar`
      等全库分割线场景
  - **表单与基础组件优化**
    - `ms-form` / `ms-form-item` 统一 `14px/24px` 字号与 `44px/66px`
      对称行高（大字模式自动放大），报错态右列 `4px` 衔接并原地替代
      `help` 提示
    - 新增 `errorIcon`（默认 `false`）与 `errorAlign`
      （`auto/left/right`）属性及上下文继承，增强显隐淡入微位移动效
    - `ms-input` / `ms-textarea` 统一 `14px` 标尺、危险色光标与暗色占位
      同步，移除 `filled` 常态多余描边；`ms-search` 收紧至
      `44px / 36px / 14px` 并修复居中占位偏深问题
    - `ms-button` 默认 `shape` 调整为 `'rectangle'`（`8px` 圆角，保留
      `round` 胶囊），`md` 为 `40px / 14px / 500`，修复加载文案字号突变
    - `ms-cell` 收紧至 `48px / 14px`、`20px` 图标与 `size="md"` 右箭头；
      同步收紧 `ms-tag`（`18/22/26px`）、`ms-radio` / `ms-checkbox`
      （`18px`）、`ms-stepper`、`ms-switch` 与 `ms-picker` 头部（`46px`）
  - **导航、弹层与展示组件优化及修复**
    - 修复 Web 端 `ms-popup`、`ms-overlay`（`fullScreen` 默认 `true`）、
      `ms-guide`、`ms-view-tofull` 与 `ms-devtool` 遮罩漏出 `44px` 顶栏
    - `ms-modal` 默认采用 `buttonLayout="flush"` 通栏发丝线操作栏，保留
      `inset` / `vertical` 布局
    - `ms-action-sheet` 收紧行高至 `48px` 并修复取消区隔断不可见问题；
      `ms-navbar` 收紧至 `44px`；`ms-tabbar` 收紧至 `50px / 20px` 图标
      并修复中间按钮遮字与徽标贴边问题
    - `ms-tabs` 收紧 `tag`/`card` 形态至 `36px`；`ms-segmented` 改为
      `10px` 圆角矩形并区分未选中次要文字色
    - `ms-notice-bar` 收紧至 `38px` 无边框并修复跑马灯首字裁切；
      `ms-alert` 统一成功图标为 `checkmark-circle`；`ms-card` 移除亮色
      投影外边框并新增 `headerBorder`
    - `ms-collapse` 头部收紧至 `46px` 并清除 Web 悬停灰条残留；
      `ms-descriptions` 修复复制图标对齐；`ms-timeline` 修复竖线断点与
      绿点蓝字冲突；`ms-result` 简化为单层柔和圆底图标
  - **全量 151 组件与首页/场景页全覆盖**
    - 表单选择器与输入拓展统一 `46px` 顶栏、发丝线、`14px` 标尺与
      `--ms-color-placeholder` / `--ms-color-control-border`
    - 基础与导航拓展统一圆角、暗色投影描边与发丝线，`ms-title` 新增
      向后兼容 `tone="tertiary"`
    - 反馈拓展与 `ms-kits` 业务套件统一发丝线、`28px` 圆形关闭热区与
      语义文字色，`ms-permission-banner` 新增向后兼容 `tone` 属性
    - 数据展示、AI 对话、音视频与独立扩展包（`ms-markdown` /
      `ms-editor` / `ms-chart` / `ms-graph` / `ms-camera` / `ms-webview`）
      全量同步新令牌与发丝线，`ms-webview` 补充 `2px` 顶部进度条
    - 优化 `styles/demo-common.scss`、`pages/index/index.uvue`、全部
      9 个场景页与组件演示页的视觉层次与暗色适配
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
