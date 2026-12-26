# ms-link

文字链接：主题色、下划线、前后缀图标、尺寸、禁用；`content` 文案或默认插槽；支持应用内 `href` + `openType` 路由（`navigate` / `redirect` / `switchTab` / `reLaunch` / `navigateBack`）。Web 端外部 `http(s)://` 协议自动新窗口打开，不依赖任何第三方原生插件。根节点占位、内容在 `.ms-link__body`，竖排不拉宽、横排随父容器垂直居中。

## 路由补充

- `openType`：`'navigate' | 'redirect' | 'switchTab' | 'reLaunch' | 'navigateBack'`，默认 `'navigate'`（失败自动回退 `switchTab`）
- `delta`：`number`，默认 `1`，仅 `openType="navigateBack"` 时生效（内部钳位 `Math.max(1, Math.floor(delta))`）；此模式下 `href` 可留空直接调用 `uni.navigateBack({ delta })`
- `copyExternal`：`boolean`，默认 `true`，在非 Web 端点击 `http(s)://` 外链时自动复制链接并轻提示，免外部浏览器插件依赖
- `tel:` / `mailto:` 协议：`href` 以 `tel:` 开头自动调 `uni.makePhoneCall`（Web 走 `tel:`），以 `mailto:` 开头自动拉起或复制邮箱地址并轻提示
- `haptic`：`boolean`，默认 `true`，点击可用链接触发轻触觉反馈

## 规格
