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
