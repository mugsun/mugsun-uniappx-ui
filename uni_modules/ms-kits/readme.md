# Mugsun UI 扩展：业务合规与场景套件（ms-kits）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方业务扩展套件，提供 **6 个** App 上架合规与高频业务场景组件，以及国内手机号、身份证号、车牌号校验与脱敏工具函数。独立拆包按需引入，避免向核心 UI 库引入额外业务依赖。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **在线文档**：https://docs.mugsun.com/uniappx/
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 包含组件（6 个）

| 组件 | 核心能力 |
| --- | --- |
| `ms-privacy-modal` | App 上架与微信小程序隐私合规弹窗：支持协议版本号变更重弹、长正文滚动、微信原生 `agreePrivacyAuthorization` 桥接与返回键防绕过 |
| `ms-permission-banner` | Android 权限申请用途顶部说明浮层：在 HBuilderX ≥ 5.39 自动绑定 `uni.createRequestPermissionListener()`，其余端支持手动调用 `show()` / `hide()` |
| `ms-china-input` | 国内手机号、18 位身份证号、燃油及新能源车牌号输入、自动分段格式化、脱敏与校验，已接入 `<ms-form-item>` 表单联动 |
| `ms-pay-sheet` | 底部收银台面板：支持金额展示、多支付渠道切换与可选 6 位密文支付密码键盘 |
| `ms-auth-bar` | 登录合规组合栏：内置协议勾选校验闭环，微信小程序端自动透传 `getPhoneNumber` 等原生 `open-type` |
| `ms-share-sheet` | 分享渠道与 2D `<canvas>` 海报生成面板：支持微信原生转发、导出 PNG 预览、保存相册与复制链接 |

---

## 快速上手

### 1. 导入插件

点击右上角 **「使用 HBuilderX 导入插件」**，HBuilderX 会自动同步安装依赖的核心库 `ms-ui`（要求 HBuilderX ≥ 5.38，Android 自动权限监听需 ≥ 5.39）。

### 2. 在页面中使用

组件通过 easycom 自动注册，直接书写标签即可：

```vue
<template>
  <ms-privacy-modal
    v-model="showPrivacy"
    version="1.0.0"
    @agree="onAgree"
    @disagree="onDisagree"
  />

  <ms-china-input
    v-model="phone"
    mode="phone"
    label="手机号"
    placeholder="请输入 11 位大陆手机号"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { grantMsConsent } from '@/uni_modules/ms-ui'

const showPrivacy = ref(true)
const phone = ref('')

function onAgree(): void {
  grantMsConsent()
}

function onDisagree(): void {
  console.log('仅浏览模式')
}
</script>
```

### 3. 校验与格式化工具函数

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

---

## 平台与权限说明

- 覆盖 Web、微信小程序、Android、iOS 与 HarmonyOS 6.0+，支持亮暗双主题与中英双语。
- 默认不主动请求敏感系统权限；仅当用户在 `ms-share-sheet` 主动点击保存相册或复制链接时，按需调用系统相册写入与剪贴板。

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
- 安全网页容器（展示隐私协议全文）：[Mugsun UI 扩展：安全网页容器 (`ms-webview`)](https://ext.dcloud.net.cn/plugin?name=ms-webview)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
