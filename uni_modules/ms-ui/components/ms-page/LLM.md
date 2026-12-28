# ms-page

统一页面骨架容器：集成导航栏、页面四态（loading/ready/empty/error）、安全区、键盘避让与命令式全局反馈（`msToast` / `msModal` / `msActionSheet`）。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` | `string` | `''` | 内置导航栏标题 |
| `showNavbar` | `boolean` | `false` | 是否渲染内置导航栏（非透明态走 flex 流，透明态悬浮于首屏之上） |
| `leftArrow` | `boolean` | `true` | 导航栏返回箭头 |
| `autoBack` | `boolean` | `true` | 导航栏自动判断页面栈深度返回或回首页 |
| `homeUrl` | `string` | `'/pages/index/index'` | `autoBack` 首页兜底路径 |
| `navbarTheme` | `'light' \| 'brand'` | `'light'` | 内置导航栏主题 |
| `navbarBorder` | `boolean` | `true` | 内置浅色导航栏底部分割线 |
| `navbarSafeAreaTop` | `boolean` | `true` | 内置导航栏顶部安全区留白 |
| `navbarTransparent` | `boolean` | `false` | 导航栏透明悬浮模式 |
| `surface` | `'page' \| 'card'` | `'page'` | 底色层级 |
| `autoTheme` | `boolean` | `true` | 自动在页面根节点挂载 `msThemeClass()`（暗色、品牌预设、适老化大字）；如需禁用可显式传 `:auto-theme="false"` |
| `scrollable` | `boolean` | `true` | 内容区是否内置纵向滚动 |
| `scrollTop` | `number` | `0` | 滚动区纵向位置 |
| `showScrollbar` | `boolean` | `false` | 是否显示滚动条 |
| `status` | `'ready' \| 'loading' \| 'empty' \| 'error'` | `'ready'` | 页面状态 |
| `emptyTitle` | `string` | `'暂无内容'` | 空态标题 |
| `emptyDescription` | `string` | `''` | 空态描述 |
| `errorTitle` | `string` | `'加载失败'` | 错误态标题 |
| `errorDescription` | `string` | `'请检查网络后重试'` | 错误态描述 |
| `retryText` | `string` | `'重新加载'` | 重试按钮文案 |
| `safeAreaInsetBottom` | `boolean` | `true` | 底部安全区适配（自动区分有无 `#footer`，绝不双倍叠加） |
| `keyboardAvoid` | `boolean` | `false` | 软键盘弹起时底部区自动抬起 |
| `feedbackHost` | `boolean` | `true` | 是否接管命令式 `msToast`/`msModal`/`msActionSheet`（嵌套子 `ms-page` 自动避免劫持父宿主） |
| `networkWatch` | `boolean` | `true` | 是否监听系统网络状态变化（`uni.getNetworkType` + `uni.onNetworkStatusChange`）并在断网时显示顶部提示条 |
| `offline` | `boolean` | `false` | 强制展示断网提示条（可与系统监听叠加用于调试或业务态） |
| `offlineText` | `string` | `'当前网络不可用，请检查网络连接'` | 断网提示条文案 |
| `haptic` | `boolean` | `true` | 重试按钮点击轻触觉反馈 |

## Events

- `go-back` / `go-home` / `retry` / `scroll` / `scrolltolower` / `network-change(payload: { isConnected: boolean, networkType: string })`

## Methods

- `scrollToTop()`: 将内置滚动区平滑复位至顶部（带序号守卫）
- `refreshNetwork()`: 主动重新查询当前网络状态

## Slots

- `navbar` / `header` / `default` / `loading` / `empty` / `error` / `footer`
