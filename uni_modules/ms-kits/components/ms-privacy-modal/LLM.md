# ms-privacy-modal

App 上架 & 微信小程序隐私合规弹窗（位于可选增强包 `ms-kits`）：微信小程序同意按钮原生绑定 `open-type="agreePrivacyAuthorization"`，通过模块级 LIFO 栈桥接 `wx.onNeedPrivacyAuthorization` 回执与 `wx.openPrivacyContract` 官方指引，支持协议版本号重弹与拒绝仅浏览降级。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `visible` / `modelValue` | `boolean` | `false` | 控制显隐（支持 `v-model:visible` / `v-model`） |
| `title` | `string` | `'服务协议与隐私政策'` | 标题 |
| `appName` | `string` | `'本应用'` | 应用名称（用于默认摘要） |
| `summary` | `string` | 默认合规说明 | 正文摘要（超长自动启用定高滚动） |
| `links` | `PrivacyLink[]` | 服务协议 + 隐私指引 | 高亮协议链接列表（`mpContract: true` 可直调 `wx.openPrivacyContract`） |
| `agreeText` | `string` | `'同意并继续'` | 同意按钮文案 |
| `rejectText` | `string` | `'暂不同意（仅浏览）'` | 拒绝降级按钮文案 |
| `showReject` | `boolean` | `true` | 是否显示拒绝按钮 |
| `storageKey` | `string` | `''` | 自动记录同意态的存储键 |
| `version` | `string` | `'1.0'` | 协议版本号（升级版本号后自动重弹） |
| `autoCheckOnMount` | `boolean` | `false` | 挂载时未同意当前版本则自动弹出 |
| `autoListenMpPrivacy` | `boolean` | `true` | 微信小程序自动监听 `wx.onNeedPrivacyAuthorization` |
| `zIndex` | `number` | `1000` | 弹层层级 |
| `customClass` | `string` | `''` | 外部自定义类名（支持 `externalClasses`） |

## Events

- `update:visible(val)` / `update:modelValue(val)` / `agree({ version })` / `reject()` / `link(item: PrivacyLink)`

## Expose & 返回键拦截

- 方法：`open()` / `close()` / `checkAndOpen(): boolean` / `hasAgreedCurrentVersion(): boolean`
- 返回键防绕过：弹窗打开时自动向 `useMsBackStack` 注册空关闭回调（配合页面 `onBackPress(() => handleMsBackPress())`），既禁止系统返回键绕过合规弹窗，又消费返回事件防止穿透触发退出应用提示。
