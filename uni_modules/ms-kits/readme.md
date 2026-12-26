# ms-kits

`ms-ui` 的可选业务合规与常用交互套件，包含 6 个面向应用上架合规和常见业务流程的组件，以及手机号、身份证号、车牌号格式化与校验工具函数。独立分包按需引入，不向核心库 `ms-ui` 注入额外系统权限或体积。

## 安装

将 `ms-kits` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`，需要 HBuilderX ≥ 5.38（在 Android 端使用 `ms-permission-banner` 的自动权限监听需 HBuilderX ≥ 5.39）。组件通过 easycom 自动按需注册。

## 包含的组件

| 组件 | 用途 | 详细文档 |
| --- | --- | --- |
| `ms-privacy-modal` | App 上架与微信小程序隐私合规弹窗（支持协议版本重弹与返回键防绕过） | [LLM.md](./components/ms-privacy-modal/LLM.md) |
| `ms-permission-banner` | Android 权限申请用途顶部说明浮层（绑定 `uni.createRequestPermissionListener()`） | [LLM.md](./components/ms-permission-banner/LLM.md) |
| `ms-china-input` | 中国大陆手机号、18 位身份证号、燃油及新能源车牌号输入与脱敏 | [LLM.md](./components/ms-china-input/LLM.md) |
| `ms-pay-sheet` | 底部收银台面板，支持多支付渠道切换与可选 6 位密文支付密码键盘 | [LLM.md](./components/ms-pay-sheet/LLM.md) |
| `ms-auth-bar` | 登录合规组合栏，透传小程序原生 `open-type` 并内置协议勾选校验闭环 | [LLM.md](./components/ms-auth-bar/LLM.md) |
| `ms-share-sheet` | 分享渠道与 2D `<canvas>` 海报生成面板，支持导出 PNG 与保存相册 | [LLM.md](./components/ms-share-sheet/LLM.md) |

## 工具函数

工具函数从套件入口按需导入：

```ts
import {
  cleanChinaPhone,
  formatChinaPhone,
  validateChinaPhone,
  formatChinaIdCard,
  validateChinaIdCard,
  validateChinaPlate,
  getDefaultPermissionGuide,
} from '@/uni_modules/ms-kits'
```

## 各平台说明

- **`ms-privacy-modal`**：微信小程序同意按钮绑定原生 `open-type="agreePrivacyAuthorization"`，自动桥接 `wx.onNeedPrivacyAuthorization` 与 `wx.openPrivacyContract`；App 端配合 `useMsBackStack` 防止系统返回键绕过。
- **`ms-permission-banner`**：Android 端在 HBuilderX ≥ 5.39 下自动监听权限请求并滑出用途说明；iOS、Web 与微信小程序可通过 `show()` / `hide()` 手动控制。
- **`ms-auth-bar` / `ms-share-sheet`**：微信小程序端按属性透传 `getPhoneNumber`、`getRealtimePhoneNumber`、`share` 等原生 `open-type`；其余平台走通用事件回调。

## 文档

套件总览见 [LLM.md](./LLM.md)，在线文档见 [docs.mugsun.com/uniappx](https://docs.mugsun.com/uniappx/)。
