# ms-webview

官方 `<web-view>` 的受控封装：定高容器 + 导航工具条（后退/前进/刷新）+ 一行状态文案 + **外链主机白名单**。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| src | `string` | `''` | 网页地址；外链只接受 `http`/`https`，为空显示空态 |
| height | `number` | `260` | 容器高度 px（蒸汽只吃 number/pixel，禁百分比） |
| showToolbar | `boolean` | `true` | 显示导航工具条 |
| showCopy | `boolean` | `false` | 在工具条显示「复制链接」按钮 |
| showStatus | `boolean` | `true` | 显示状态行 |
| loadingText | `string` | `'加载中…'` | 加载中文案 |
| loadTimeout | `number` | `12000` | Web 端 iframe 加载超时阈值（ms，`0` 关闭；防 `X-Frame-Options` 永久转圈） |
| progressColor | `string` | `'#1677ff'` | App 端原生顶部加载进度条颜色（`webview-styles.progress.color`） |
| allowHosts | `string[]` | `[]` | 主机白名单（精确、IPv6 或 `.suffix`）；**默认空 = 拒绝一切非空外链** |
| allowAnyHost | `boolean` | `false` | 跳过组件级白名单（仍受微信业务域名 / `urlCheck` 约束） |
| allowLocalStatic | `boolean` | `false` | 仅 App / Web 可显式放行 `/static/` 下的包内 HTML，微信小程序始终禁用 |
| haptic | `boolean` | `true` | 导航与复制链接时是否触发轻触觉 |
| customClass | `string` | `''` | 外部自定义样式类（支持 `externalClasses`） |

## slots

- `#toolbar` / `#empty` / `#blocked` / `#error`

## emits

- `load(payload)`：`url`
- `error(payload)`：`errMsg` 或白名单拦截时的 `url`/`reason`
- `blocked(payload)`：白名单拦截；`url` + `reason=allowHosts`
- `message(payload)`：`count` / `data`（Web 端不触发）
- `navigate(payload)`：`action` = `back` / `forward` / `reload` / `stop`
- `copy(url)`：复制当前合法链接成功时触发

## expose

`back()` · `forward()` · `reload()` · `stop()` · `evalJS(js)` · `copyUrl()`

## 安全默认

1. 外链：未命中 `allowHosts` 且 `allowAnyHost=false` → 同步推导拦截态、不把 URL 交给 `<web-view>`，状态「地址未在白名单」。
   包内示例为 `<ms-webview src="/static/help/index.v1.html" :allow-local-static="true" />`。目录和文件名各段只接受英数字、下划线和短横线，文件名可用单点分段并以 `.html` 结尾。禁止空白、查询串、片段、编码路径和相对路径。关掉开关后卸载本地页面，仍依次触发 `blocked` 和 `error`。
2. 微信层：演示工程 `manifest.json` → `mp-weixin.setting.urlCheck: true`；真机/提审还需在公众平台配置 **业务域名**（个人主体不可用 web-view 外链）。
3. 禁止 `javascript:` / `file:` / `data:` 等非 http(s) scheme。

## 平台差异（cite: https://doc.dcloud.net.cn/uni-app-x/component/web-view.html · create-webview-context.md）

- `src` / `@load`：Web、微信小程序、App、鸿蒙均可用。
- `@message` / `@error`：**Web 为 x**，只在 App 与小程序生效。
- App 端优先使用 `uni.createWebViewContext(id, proxy)` 驱动 `back` / `forward` / `reload` / `stop` / `evalJS`（兜底 `UniWebViewElement`）并追踪 `@load` 真实 `currentUrl`；Web 端隐藏无效前进/后退并通过重挂 `key` 刷新 iframe；微信小程序端遵循全页 `<web-view>` 规则自动隐藏会被覆盖的工具条与状态栏。

## 不做

schema 唤起白名单、JSSDK 双向桥配置、下载任务管理、自绘进度条。
