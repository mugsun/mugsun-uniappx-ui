# ms-kits (`uni_modules/ms-kits`)

> `ms-ui` 官方可选增强包：专注 App 上架合规与高频业务闭环，按需引入，不向核心库 `ms-ui` 注入任何额外系统权限或重模块。

## 安装与引入

1. 将 `uni_modules/ms-kits` 放入工程 `uni_modules/` 目录（依赖同级 `uni_modules/ms-ui`）。
2. 组件遵循 `easycom` 自动按需引入，无需手动 `import`。
3. 工具函数按需引入：

```ts
import {
	validateChinaPhone,
	formatChinaPhone,
	validateChinaIdCard,
	validateChinaPlate,
} from '@/uni_modules/ms-kits'
```

## 组件一览

| 组件 | 定位 | 原生能力绑定 |
| --- | --- | --- |
| `ms-privacy-modal` | App / 小程序隐私合规弹窗 | `open-type="agreePrivacyAuthorization"` + `wx.onNeedPrivacyAuthorization` LIFO 桥接 + `wx.openPrivacyContract` + 版本号重弹 |
| `ms-permission-banner` | Android 权限用途顶部浮层 | HX 5.39 `uni.createRequestPermissionListener()` |
| `ms-china-input` | 手机号 / 身份证 / 燃油及新能源车牌输入 | GB 11643-1999 校验 + `ms-keyboard` 专用键盘 |
| `ms-pay-sheet` | 底部安全收银台 + 6 位支付密码 | 多渠道单选 + `ms-otp-input` 密文键盘闭环 |
| `ms-auth-bar` | 一键登录 / 微信登录合规容器 | 透传 `openType`（`getPhoneNumber`/`getRealtimePhoneNumber`）+ 可点击 `agreements` 数组 + 未勾选抖动与弹窗续跑 |
| `ms-share-sheet` | 分享渠道与二维码海报面板 | 小程序微信好友 `open-type="share"` + 2D `<canvas>` 真海报绘制导出存相册 + 剪贴板复制 |
