## 1.1.7 (2027-01-02)

- 升级 ms-table 触底加载体验：支持滚动到底部自动触发加载、加载中防重入、失败态点击重试与到底部无更多提示，并修复 Android 16 嵌套滚动容器原生触底事件漏触发与加载条文案重复问题
- 升级 ms-table 自适应行高能力：默认保留移动端紧凑单行，按需开启列换行、最大行数省略、函数式动态行高虚拟滚动及左右冻结列同步测量，支持文本变长撑高与变短回缩，在 Android 16、iOS 26.5 与 Web 浅色和暗黑模式下三栏对齐无错位
- 补齐 ms-loading 的 xs 尺寸支持与局部 ms-config-provider 字体缩放透传，新增表格触底加载与自适应行高交互示例，并同步刷新 AI 索引、类型声明与组件技能文档至 1.1.7

## 1.1.6 (2027-01-02)

- 完成 Android 16、iOS 26.5、HarmonyOS 7.0（Mate 60）与 Web 四端真机实测与修复：解决 ms-page 滚动后弹 showMsToast 引起的顶栏越界重绘、ms-modal-page / ms-image-viewer / ms-view-tofull 状态栏重叠、ms-modal-page 鸿蒙动态挂载隐身，以及 ms-form 校验滚动、必填提示文案和 ms-between-time 底部触发条露边问题
- 优化多端视觉与交互细节：标定明暗主题占位符与辅助字对比度，修复 ms-rolling-number / ms-countdown / ms-devtool 在 iOS 下的粗体字重，修正 ms-devtool 中文状态分类、单行时分秒、警告边框与英文单复数，补齐 ms-tabbar 鸿蒙磨砂与底部安全区去重、ms-sign-board 连续快速落笔与暗色底色对比、ms-popover 侧向限高、ms-barrage 页面显隐共享清理、ms-dropdown 空列表隐藏及 common/feedback.ts 兜底加载态归属清理
- 改善工程接入体验：清零核心工具模块在严格 tsc --noEmit 下的 19 处报错，统一入口补齐 onMsDiagnosticsChanged 导出，升级 ms-ui-doctor.mjs 检测 app.defaultAppTheme、vapor-render-target 与 msThemeClass() 调用，并同步全套 10 个官方包及 AI 资产至 1.1.6

## 1.1.5 (2027-01-01)

- 全面加固五端空值与异常数据容错：新增统一安全解析工具，修复 57 处以上属性传空值、数组含空元素及循环树引起的挂载报错与原生输入框异常，实机验证多组件同时传入空数据也能正常渲染并在数据回填后平滑恢复
- 新增可选运行期诊断与事件回调能力（默认关闭、零隐私采集、撤回隐私同意立即清空），ms-devtool 新增中英文诊断面板，业务侧几行代码即可对接自有日志或监控平台
- 修复多项跨端蒸汽真机与业务场景问题：解决 iOS 蒸汽模式多图表并发冷启卡死与非 setup 脚本编译问题，清零 Android 嵌套文本样式告警与孤立弹窗白框，修复 Web 端吸顶与滚动数字观察器警告及电话邮件外链死锁，完善表单嵌套路径校验、对话栏双倍留白、鸿蒙虚拟列表插槽、弹层层级统一及微信分包登记兼容
- 同步升级 ms-ui-doctor 体检脚本、58 项静态与跨端真机巡检门禁及全量 AI 索引至 1.1.5

## 1.1.4 (2027-01-01)

- 修复 ms-footer 在 Android 蒸汽模式下的渲染兼容性问题与空值报错：改用插槽判断显式分流自定义内容与默认视图，去掉链接上的拍平属性、Android 端透明度过渡及多余变换原点，补齐 links 与 text 等空值兜底并显式复位底部安全区内边距
- 补齐 ms-overlay 滚动锁引用计数、页面窗口尺寸同步组合函数及表单项异步失焦校验序号防串写
- 同步更新强类型组件暴露方法契约、ms-ui-doctor 体检规则及全量 AI 资产至 1.1.4

## 1.1.3 (2026-12-31)

- 修复 Android 16 真机 4 项 P0 崩溃（图片预览、调试面板、滑块、拖拽排序）并全量复核 433 处动态样式绑定
- 优化弹层/选择器/键盘/对话栏 32px 底部手势留白、通透胶囊 Toast、12px 圆角滑动单元格、暗色弹窗珊瑚红高对比与 354px 窄屏体验
- 修复表单异步校验序号乱序、下拉动态禁用草稿清理及 `ms-page`/`ms-footer-bar` 跨端安全区去重认领
- 新增 `revokeMsConsent()` 撤回隐私同意并门控系统主题监听；新增 `MsChatMessageInput` 与异步泛型 `MsFormRule<T>`，补齐全部公开方法与跨目录模板依赖索引

## 1.1.2 (2026-12-30)

- 更新 DCloud 插件市场与仓库全套亮/暗展示预览图，文档与演示链接统一切至 `mugsun.com` 规范域名
- 完善插件市场 `1.1.x` 更新说明格式并同步刷新 151 个组件 AI 索引与 154 页示例工程

## 1.1.1 (2026-12-30)

- 新增 `--ms-color-primary-text` 与提亮暗色 `--ms-color-danger-text`，校准品牌暗态前景色对比度并消除冷启闪白与切题闪屏
- 升级 `ms-feedback-dialog` 发丝线与挂载存活看门狗；新增 Web 物理返回键拦截与全局 LIFO Esc 管理；修复弹窗透字、底部 `#footer` 裁切及小程序端模态显隐问题
- 增强 `ms-page` 软键盘避让与鸿蒙 `scrollToTop()`，补齐 `useKeyboard` Web `visualViewport` 监听、输入字号 `16px` 防缩放、默认开启 `autoTheme` 及中文字体栈与 `ms-ui-doctor` 体检规则
- 修复 `ms-cell` / `ms-result` / `ms-picker` / `ms-swipe-cell` / `ms-search` / `ms-sign-board` / `ms-divider` 跨端渲染与无障碍细节

## 1.1.0 (2026-12-28)

- 重构亮/暗四阶文本灰阶与语义色板，新增 `--ms-color-control-border`、`--ms-color-placeholder` 与 `--ms-color-danger/success/warning-text` 高对比令牌
- 全库推广 `0.5px` 光学发丝线（`ms-divider` 默认 `hairline=true`）并校准圆角与 `14px` 表单比例
- 优化 `ms-button`（默认 `shape="rectangle"`）、`ms-modal`（默认 `buttonLayout="flush"`）、`ms-overlay`（默认 `fullScreen=true`）、`ms-form`（新增 `errorIcon`/`errorAlign`）、`ms-card`（新增 `headerBorder`）与 `ms-title`（新增 `tone="tertiary"`）
- 修复 Web 端弹层遮罩漏出顶栏、跑马灯首字裁切与时间轴断线，同步更新全部 IDE/AI 索引与 `SKILL.md`

## 1.0.4 (2026-12-27)

- 补齐 `a11yBarrage` 与 `chartTotal` 国际化键，消除 `en-US` 中文残留
- 增强 `components.d.ts`（事件/插槽类型并在 `index.ts` 自动挂接）与 `web-types.json` 模板补全
- 升级 `ms-ui-doctor.mjs` 体检规则并修复插件市场徽章显示问题

## 1.0.3 (2026-12-27)
- 完善 ms-ui-doctor.mjs 顶层弹窗页注册建议（补齐 disableScroll: true）并同步全部 IDE/AI 类型索引至 1.0.3。
## 1.0.2 (2026-12-27)
- 修复 ms-feedback-host 在 Web/小程序端因无 z-index 的 position:fixed 建层叠上下文导致命令式弹窗被 ms-navbar 反压。
- 为 ms-tag 补齐 variant="soft" 兼容别名与未知变体安全回退，避免暗黑态失明。
- 校准插件市场快速上手按钮文案并同步 IDE/AI 类型索引。
## 1.0.1 (2026-12-26)
- 更新开源许可协议版权署名、优化插件市场文档排版及微调基础动效与矢量插画参数。
## 1.0.0 (2026-12-26)
- 首个正式版本发布：提供 137 个 uni-app x 蒸汽模式核心组件（标准 TypeScript + 样式隔离 2.0），覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+。
- 内置亮暗双色主题、4 套品牌预设、大字号模式（.ms-scale-lg）、减动效与低端机性能分级引擎、双语国际化及 Remix Icon 4.6.0（Apache-2.0）离线图标字体。
- 支持隐私延迟采集网关（consentGranted / grantMsConsent）与全套 TypeScript / web-types 类型提示。
