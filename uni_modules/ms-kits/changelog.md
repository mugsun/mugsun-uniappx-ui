## 1.1.6 (2027-01-02)

- 修复 ms-china-input 嵌入 ms-form-item 时的重复标签与输入区底色差异，切换输入模式时自动收起自定义键盘与焦点
- 补齐 ms-auth-bar、ms-pay-sheet、ms-privacy-modal 的空值与异常列表容错，同步 MS_KITS_VERSION 至 1.1.6

## 1.1.3 (2026-12-31)

- 升级 `ms-pay-sheet` 微信绿/支付宝蓝品牌识别色与 PIN 输入渠道快照锁，防切渠道串单
- 修复 `ms-china-input` 禁用态拦截键盘回调与 11 位手机号精确校验，优化 `ms-share-sheet` 三宫格居中及 `ms-auth-bar`/`ms-permission-banner`/`ms-privacy-modal` 交互细节
- 同步套件版本至 `1.1.3`，与 `ms-ui` 1.1.3 保持一致

## 1.1.2 (2026-12-30)

- 更新 DCloud 插件市场亮/暗交互实拍截图，文档与在线演示链接统一切至 `mugsun.com`，同步版本至 `1.1.2`

## 1.1.1 (2026-12-30)

- 新增 `ms-permission-banner` 跨实例互斥协调总线，修复多权限提示条叠层冲突
- 适配 `ms-ui` 1.1.1 `--ms-color-primary-text` 高对比文本令牌（`ms-auth-bar` / `ms-china-input` / `ms-privacy-modal`），同步 `MS_KITS_VERSION` 至 `1.1.1`

## 1.1.0 (2026-12-28)

- `ms-permission-banner` 新增向后兼容 `tone` 语义色调属性并优化浮层细节
- 全部 6 个套件组件同步 `0.5px` 发丝线、`28px` 关闭热区与 `--ms-color-placeholder`/`--ms-color-control-border` 新令牌
- 同步 `MS_KITS_VERSION` 与套件版本至 `1.1.0`

## 1.0.4 (2026-12-27)

- 同步 `MS_KITS_VERSION` 至 `1.0.4` 并补充 `types` 类型声明入口
- 修复插件市场徽章显示，补充首次安装蒸汽配置与示例项目入口

## 1.0.3 (2026-12-27)
- 为 ms-china-input 新增 type 兼容别名（映射 mode），支持 phone / idcard / plate 两种写法。
- 同步导出常量 MS_KITS_VERSION 至 1.0.3。
## 1.0.2 (2026-12-27)
- 校准插件市场网页导入按钮文案并同步套件版本至 1.0.2。
## 1.0.1 (2026-12-26)
- 更新开源许可协议版权署名、同步套件版本号并优化插件市场文档排版。
## 1.0.0 (2026-12-26)
- 首个正式版本发布：包含隐私合规弹窗、Android 权限用途说明浮层、国内证件/手机号/车牌输入、收银台面板、登录协议勾选栏与分享海报面板 6 个业务组件。
- 适配 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+，支持亮暗双主题与中英双语。
